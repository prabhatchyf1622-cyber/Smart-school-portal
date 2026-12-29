import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ANNOUNCEMENT_TRANSITIONS,
  AnnouncementAudience,
  AnnouncementState,
  ERROR_CODES,
  canTransition
} from '@smart-school/contracts';
import { AccessScopeService } from '../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../common/http-envelope';
import { loadConfig } from '../config/env';
import { DatabaseService, SqlExecutor } from '../database/database.service';
import { AuditService } from './audit/audit.service';

@Injectable()
export class NotificationsService {
  private readonly config = loadConfig();

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async listAnnouncements(auth: AuthenticatedContext, statusFilter?: string) {
    const isAdminOrDir = auth.role === 'DIRECTOR' || auth.role === 'ADMINISTRATOR';
    const clauses = ['a.school_id = $1'];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    if (!isAdminOrDir) {
      clauses.push(`a.status = 'PUBLISHED'`);
      const allowedAudiences: AnnouncementAudience[] =
        auth.role === 'TEACHER'
          ? ['ALL', 'STAFF', 'TEACHERS']
          : auth.role === 'PARENT'
            ? ['ALL', 'PARENTS']
            : ['ALL', 'STUDENTS'];
      clauses.push(`a.target_audience = ANY($${idx++}::text[])`);
      params.push(allowedAudiences);
    } else if (statusFilter) {
      clauses.push(`a.status = $${idx++}`);
      params.push(statusFilter);
    } else {
      clauses.push(`a.status <> 'ARCHIVED'`);
    }

    const res = await this.db.query(
      `SELECT a.*, u.display_name AS created_by_name
       FROM announcements a
       JOIN users u ON u.id = a.created_by
       WHERE ${clauses.join(' AND ')}
       ORDER BY COALESCE(a.published_at, a.created_at) DESC`,
      params
    );
    return res.rows;
  }

  private async resolveAudienceUserIds(
    tx: SqlExecutor,
    schoolId: string,
    audience: AnnouncementAudience
  ): Promise<string[]> {
    const roles: string[] =
      audience === 'ALL'
        ? ['DIRECTOR', 'ADMINISTRATOR', 'TEACHER', 'PARENT', 'STUDENT']
        : audience === 'STAFF'
          ? ['DIRECTOR', 'ADMINISTRATOR', 'TEACHER']
          : audience === 'TEACHERS'
            ? ['TEACHER']
            : audience === 'PARENTS'
              ? ['PARENT']
              : ['STUDENT'];

    const res = await tx.query<{ id: string }>(
      `SELECT u.id FROM users u
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
       WHERE u.school_id = $1 AND u.status = 'ACTIVE' AND ur.role_code = ANY($2::text[])`,
      [schoolId, roles]
    );
    return res.rows.map((r) => r.id);
  }

  async createAnnouncement(
    auth: AuthenticatedContext,
    payload: {
      title: string;
      content: string;
      category: string;
      target_audience: AnnouncementAudience;
      scheduled_for?: string;
      expires_at?: string;
      publish_now: boolean;
    },
    correlationId: string
  ) {
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);
    const initialStatus: AnnouncementState = payload.publish_now
      ? 'PUBLISHED'
      : payload.scheduled_for
        ? 'SCHEDULED'
        : 'DRAFT';

    const publishedAt = initialStatus === 'PUBLISHED' ? new Date().toISOString() : null;
    const publishedBy = initialStatus === 'PUBLISHED' ? auth.userId : null;

    return this.db.transaction(async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO announcements (
          school_id, session_id, title, content, category, target_audience, status,
          scheduled_for, published_at, expires_at, created_by, published_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *`,
        [
          auth.schoolId,
          sessionId,
          payload.title,
          payload.content,
          payload.category,
          payload.target_audience,
          initialStatus,
          payload.scheduled_for ?? null,
          publishedAt,
          payload.expires_at ?? null,
          auth.userId,
          publishedBy
        ]
      );
      const ann = res.rows[0]!;

      if (initialStatus === 'PUBLISHED') {
        await this.dispatchAnnouncementNotifications(tx, auth.schoolId, ann.id, payload, correlationId);
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `ANNOUNCEMENT_CREATED_${initialStatus}`,
          module: 'Announcements',
          recordType: 'announcement',
          recordId: ann.id,
          updatedSummary: { title: payload.title, audience: payload.target_audience, status: initialStatus },
          correlationId
        },
        tx
      );
      return ann;
    });
  }

  private async dispatchAnnouncementNotifications(
    tx: SqlExecutor,
    schoolId: string,
    announcementId: string,
    payload: { title: string; target_audience: AnnouncementAudience },
    correlationId: string
  ) {
    const deepLink =
      payload.target_audience === 'PARENTS'
        ? '/parent/home'
        : payload.target_audience === 'STUDENTS'
          ? '/student/home'
          : '/admin/announcements';

    const notifRes = await tx.query<{ id: string }>(
      `INSERT INTO notifications (
        school_id, category, source_record_type, source_record_id, title, safe_preview, deep_link, payload_ref
      ) VALUES ($1, 'ANNOUNCEMENT', 'announcement', $2, $3, $4, $5, $6)
      RETURNING id`,
      [
        schoolId,
        announcementId,
        payload.title,
        `New school notice published for ${payload.target_audience.toLowerCase()}.`,
        deepLink,
        JSON.stringify({
          correlation_id: correlationId,
          email_adapter: this.config.emailProviderMode,
          sms_adapter: this.config.smsProviderMode
        })
      ]
    );
    const notifId = notifRes.rows[0]!.id;
    const recipientIds = await this.resolveAudienceUserIds(tx, schoolId, payload.target_audience);

    for (const uid of recipientIds) {
      await tx.query(
        `INSERT INTO notification_recipients (notification_id, user_id, channel, delivery_state)
         VALUES
           ($1, $2, 'IN_APP', 'DELIVERED'),
           ($1, $2, 'EMAIL_SANDBOX', 'DELIVERED')
         ON CONFLICT DO NOTHING`,
        [notifId, uid]
      );
    }
  }

  async updateAnnouncement(
    auth: AuthenticatedContext,
    announcementId: string,
    payload: {
      title?: string;
      content?: string;
      category?: string;
      target_audience?: AnnouncementAudience;
    },
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE announcements
       SET title = COALESCE($3, title),
           content = COALESCE($4, content),
           category = COALESCE($5, category),
           target_audience = COALESCE($6, target_audience),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2 AND status <> 'ARCHIVED'
       RETURNING *`,
      [
        announcementId,
        auth.schoolId,
        payload.title ?? null,
        payload.content ?? null,
        payload.category ?? null,
        payload.target_audience ?? null
      ]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Announcement not found or archived.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'ANNOUNCEMENT_UPDATED',
      module: 'Announcements',
      recordType: 'announcement',
      recordId: announcementId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async transitionAnnouncement(
    auth: AuthenticatedContext,
    announcementId: string,
    targetState: AnnouncementState,
    correlationId: string
  ) {
    return this.db.transaction(async (tx) => {
      const existing = await tx.query<{
        id: string;
        title: string;
        target_audience: AnnouncementAudience;
        status: AnnouncementState;
      }>('SELECT id, title, target_audience, status FROM announcements WHERE id = $1 AND school_id = $2 FOR UPDATE', [
        announcementId,
        auth.schoolId
      ]);
      const row = existing.rows[0];
      if (!row) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Announcement not found.', HttpStatus.NOT_FOUND);
      }
      if (!canTransition(ANNOUNCEMENT_TRANSITIONS, row.status, targetState)) {
        throw new DomainException(
          ERROR_CODES.INVALID_STATE_TRANSITION,
          `Cannot transition announcement from ${row.status} to ${targetState}.`,
          HttpStatus.BAD_REQUEST
        );
      }

      const isPub = targetState === 'PUBLISHED';
      const isArch = targetState === 'ARCHIVED';
      const nowIso = new Date().toISOString();

      const updated = await tx.query(
        `UPDATE announcements
         SET status = $3,
             published_at = COALESCE($4::timestamptz, published_at),
             published_by = COALESCE($5::uuid, published_by),
             archived_at = COALESCE($6::timestamptz, archived_at),
             updated_at = NOW()
         WHERE id = $1 AND school_id = $2
         RETURNING *`,
        [
          announcementId,
          auth.schoolId,
          targetState,
          isPub ? nowIso : null,
          isPub ? auth.userId : null,
          isArch ? nowIso : null
        ]
      );

      if (targetState === 'PUBLISHED' && row.status !== 'PUBLISHED') {
        await this.dispatchAnnouncementNotifications(tx, auth.schoolId, announcementId, row, correlationId);
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `ANNOUNCEMENT_${targetState}`,
          module: 'Announcements',
          recordType: 'announcement',
          recordId: announcementId,
          previousSummary: { status: row.status },
          updatedSummary: { status: targetState },
          correlationId
        },
        tx
      );
      return updated.rows[0];
    });
  }

  async listMyNotifications(auth: AuthenticatedContext) {
    const res = await this.db.query<{ read_at: string | null }>(
      `SELECT nr.id AS recipient_id, nr.channel, nr.delivery_state, nr.delivered_at, nr.read_at,
              n.id, n.category, n.source_record_type, n.source_record_id,
              n.title, n.safe_preview, n.deep_link, n.created_at
       FROM notification_recipients nr
       JOIN notifications n ON n.id = nr.notification_id
       WHERE nr.user_id = $1 AND n.school_id = $2 AND nr.channel = 'IN_APP'
       ORDER BY n.created_at DESC
       LIMIT 50`,
      [auth.userId, auth.schoolId]
    );
    const unreadCount = res.rows.filter((r) => !r.read_at).length;
    return {
      unread_count: unreadCount,
      notifications: res.rows
    };
  }

  async setNotificationReadState(auth: AuthenticatedContext, notificationId: string, read: boolean) {
    const res = await this.db.query(
      `UPDATE notification_recipients
       SET read_at = CASE WHEN $3 THEN NOW() ELSE NULL END
       WHERE notification_id = $1 AND user_id = $2 AND channel = 'IN_APP'
       RETURNING *`,
      [notificationId, auth.userId, read]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Notification not found.', HttpStatus.NOT_FOUND);
    }
    return res.rows[0];
  }

  async listSandboxDispatchLog(schoolId: string) {
    const res = await this.db.query(
      `SELECT nr.id, nr.channel, nr.delivery_state, nr.delivered_at,
              u.email AS recipient_email, u.display_name AS recipient_name,
              n.category, n.title, n.safe_preview
       FROM notification_recipients nr
       JOIN notifications n ON n.id = nr.notification_id
       JOIN users u ON u.id = nr.user_id
       WHERE n.school_id = $1 AND nr.channel IN ('EMAIL_SANDBOX', 'SMS_SANDBOX', 'PUSH_SANDBOX')
       ORDER BY nr.delivered_at DESC
       LIMIT 50`,
      [schoolId]
    );
    return {
      sandbox_notice: 'Simulated Sandbox Adapter Log — No real external SMS, Email, or Push messages were sent.',
      adapters: {
        sms: this.config.smsProviderMode,
        email: this.config.emailProviderMode
      },
      dispatches: res.rows
    };
  }
}
