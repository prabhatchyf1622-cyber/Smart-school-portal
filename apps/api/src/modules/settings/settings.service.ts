import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@smart-school/contracts';
import { AuthenticatedContext, DomainException } from '../../common/http-envelope';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class SettingsService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async getOverview(schoolId: string) {
    const [profile, sessions, calendar, policies, preferences, backups] = await Promise.all([
      this.db.query('SELECT * FROM school_profiles WHERE school_id = $1 LIMIT 1', [schoolId]),
      this.db.query(
        'SELECT * FROM academic_sessions WHERE school_id = $1 ORDER BY starts_on DESC',
        [schoolId]
      ),
      this.db.query(
        `SELECT * FROM school_calendar_events
         WHERE school_id = $1 AND status = 'ACTIVE'
         ORDER BY starts_on ASC`,
        [schoolId]
      ),
      this.db.query(
        'SELECT id, policy_key, policy_value, version, updated_at FROM school_policies WHERE school_id = $1 ORDER BY policy_key ASC',
        [schoolId]
      ),
      this.db.query('SELECT * FROM school_preferences WHERE school_id = $1 LIMIT 1', [schoolId]),
      this.db.query(
        'SELECT * FROM backup_events WHERE school_id = $1 ORDER BY occurred_at DESC LIMIT 20',
        [schoolId]
      )
    ]);

    return {
      profile: profile.rows[0] ?? null,
      sessions: sessions.rows,
      calendar_events: calendar.rows,
      policies: policies.rows,
      preferences: preferences.rows[0] ?? null,
      backup_events: backups.rows
    };
  }

  async updateProfile(
    auth: AuthenticatedContext,
    payload: {
      display_name?: string;
      tagline?: string;
      address?: string;
      official_email?: string;
      official_phone?: string;
      board_affiliation?: string;
      affiliation_code?: string;
    },
    correlationId: string
  ) {
    const current = await this.db.query('SELECT * FROM school_profiles WHERE school_id = $1', [
      auth.schoolId
    ]);
    if (!current.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'School profile not found.', HttpStatus.NOT_FOUND);
    }

    const prev = current.rows[0];
    const updated = await this.db.query(
      `UPDATE school_profiles
       SET display_name = COALESCE($2, display_name),
           tagline = COALESCE($3, tagline),
           address = COALESCE($4, address),
           official_email = COALESCE($5, official_email),
           official_phone = COALESCE($6, official_phone),
           board_affiliation = COALESCE($7, board_affiliation),
           affiliation_code = COALESCE($8, affiliation_code),
           updated_by = $9,
           updated_at = NOW()
       WHERE school_id = $1
       RETURNING *`,
      [
        auth.schoolId,
        payload.display_name ?? null,
        payload.tagline ?? null,
        payload.address ?? null,
        payload.official_email ?? null,
        payload.official_phone ?? null,
        payload.board_affiliation ?? null,
        payload.affiliation_code ?? null,
        auth.userId
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'SCHOOL_PROFILE_UPDATED',
      module: 'School Settings',
      recordType: 'school_profile',
      recordId: String(prev.id),
      previousSummary: { display_name: prev.display_name },
      updatedSummary: { display_name: updated.rows[0]?.display_name },
      correlationId
    });
    return updated.rows[0];
  }

  async createSession(
    auth: AuthenticatedContext,
    payload: { name: string; starts_on: string; ends_on: string; activate?: boolean },
    correlationId: string
  ) {
    if (payload.ends_on <= payload.starts_on) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Session end date must be after start date.',
        HttpStatus.BAD_REQUEST,
        'ends_on'
      );
    }

    return this.db.transaction(async (tx) => {
      if (payload.activate) {
        await tx.query(
          `UPDATE academic_sessions SET state = 'CLOSED', updated_at = NOW()
           WHERE school_id = $1 AND state = 'ACTIVE'`,
          [auth.schoolId]
        );
      }

      const res = await tx.query<{ id: string }>(
        `INSERT INTO academic_sessions (school_id, name, starts_on, ends_on, state, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          auth.schoolId,
          payload.name,
          payload.starts_on,
          payload.ends_on,
          payload.activate ? 'ACTIVE' : 'PLANNED',
          auth.userId
        ]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'ACADEMIC_SESSION_CREATED',
          module: 'School Settings',
          recordType: 'academic_session',
          recordId: res.rows[0]!.id,
          updatedSummary: { name: payload.name, state: payload.activate ? 'ACTIVE' : 'PLANNED' },
          correlationId
        },
        tx
      );
      return res.rows[0];
    });
  }

  async transitionSessionState(
    auth: AuthenticatedContext,
    sessionId: string,
    targetState: 'ACTIVE' | 'CLOSED' | 'ARCHIVED',
    correlationId: string
  ) {
    return this.db.transaction(async (tx) => {
      const existing = await tx.query<{ id: string; state: string; name: string }>(
        'SELECT id, state, name FROM academic_sessions WHERE id = $1 AND school_id = $2',
        [sessionId, auth.schoolId]
      );
      const row = existing.rows[0];
      if (!row) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Academic session not found.', HttpStatus.NOT_FOUND);
      }

      if (targetState === 'ACTIVE') {
        await tx.query(
          `UPDATE academic_sessions SET state = 'CLOSED', updated_at = NOW()
           WHERE school_id = $1 AND state = 'ACTIVE' AND id <> $2`,
          [auth.schoolId, sessionId]
        );
      }

      const updated = await tx.query(
        `UPDATE academic_sessions
         SET state = $3,
             archived_at = CASE WHEN $3 = 'ARCHIVED' THEN NOW() ELSE NULL END,
             updated_at = NOW()
         WHERE id = $1 AND school_id = $2
         RETURNING *`,
        [sessionId, auth.schoolId, targetState]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `ACADEMIC_SESSION_${targetState}`,
          module: 'School Settings',
          recordType: 'academic_session',
          recordId: sessionId,
          previousSummary: { state: row.state },
          updatedSummary: { state: targetState },
          correlationId
        },
        tx
      );
      return updated.rows[0];
    });
  }

  async createCalendarEvent(
    auth: AuthenticatedContext,
    payload: {
      session_id: string;
      title: string;
      event_type: 'HOLIDAY' | 'WORKING_DAY' | 'EXAM_WINDOW' | 'EVENT' | 'IMPORTANT_DATE';
      starts_on: string;
      ends_on: string;
      description?: string;
    },
    correlationId: string
  ) {
    if (payload.ends_on < payload.starts_on) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Event end date cannot be earlier than start date.',
        HttpStatus.BAD_REQUEST,
        'ends_on'
      );
    }

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO school_calendar_events (
        school_id, session_id, title, event_type, starts_on, ends_on, description, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        auth.schoolId,
        payload.session_id,
        payload.title,
        payload.event_type,
        payload.starts_on,
        payload.ends_on,
        payload.description ?? null,
        auth.userId
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'CALENDAR_EVENT_CREATED',
      module: 'School Settings',
      recordType: 'school_calendar_event',
      recordId: res.rows[0]!.id,
      updatedSummary: { title: payload.title, event_type: payload.event_type },
      correlationId
    });
    return res.rows[0];
  }

  async archiveCalendarEvent(auth: AuthenticatedContext, eventId: string, correlationId: string) {
    const res = await this.db.query(
      `UPDATE school_calendar_events
       SET status = 'ARCHIVED', updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [eventId, auth.schoolId]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Calendar event not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'CALENDAR_EVENT_ARCHIVED',
      module: 'School Settings',
      recordType: 'school_calendar_event',
      recordId: eventId,
      correlationId
    });
    return res.rows[0];
  }

  async upsertPolicy(
    auth: AuthenticatedContext,
    policyKey: string,
    policyValue: Record<string, unknown>,
    expectedVersion: number | undefined,
    correlationId: string
  ) {
    const existing = await this.db.query<{ id: string; policy_value: unknown; version: number }>(
      'SELECT id, policy_value, version FROM school_policies WHERE school_id = $1 AND policy_key = $2',
      [auth.schoolId, policyKey]
    );

    const row = existing.rows[0];
    if (row && expectedVersion !== undefined && row.version !== expectedVersion) {
      throw new DomainException(
        ERROR_CODES.CONFLICT,
        'Policy was modified by another user. Refresh and try again.',
        HttpStatus.CONFLICT
      );
    }

    const res = await this.db.query<{ id: string; version: number }>(
      `INSERT INTO school_policies (school_id, policy_key, policy_value, version, updated_by)
       VALUES ($1, $2, $3, 1, $4)
       ON CONFLICT (school_id, policy_key)
       DO UPDATE SET policy_value = $3, version = school_policies.version + 1, updated_by = $4, updated_at = NOW()
       RETURNING *`,
      [auth.schoolId, policyKey, JSON.stringify(policyValue), auth.userId]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'SCHOOL_POLICY_UPDATED',
      module: 'School Settings',
      recordType: 'school_policy',
      recordId: res.rows[0]!.id,
      previousSummary: row ? { key: policyKey, value: row.policy_value, version: row.version } : null,
      updatedSummary: { key: policyKey, value: policyValue, version: res.rows[0]!.version },
      correlationId
    });
    return res.rows[0];
  }

  async updatePreferences(
    auth: AuthenticatedContext,
    payload: {
      date_format?: string;
      time_format?: string;
      timezone?: string;
      default_language?: string;
      notification_defaults?: Record<string, unknown>;
    },
    correlationId: string
  ) {
    const res = await this.db.query<{ id: string }>(
      `UPDATE school_preferences
       SET date_format = COALESCE($2, date_format),
           time_format = COALESCE($3, time_format),
           timezone = COALESCE($4, timezone),
           default_language = COALESCE($5, default_language),
           notification_defaults = COALESCE($6, notification_defaults),
           updated_by = $7,
           updated_at = NOW()
       WHERE school_id = $1
       RETURNING *`,
      [
        auth.schoolId,
        payload.date_format ?? null,
        payload.time_format ?? null,
        payload.timezone ?? null,
        payload.default_language ?? null,
        payload.notification_defaults ? JSON.stringify(payload.notification_defaults) : null,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'SYSTEM_PREFERENCES_UPDATED',
      module: 'School Settings',
      recordType: 'school_preferences',
      recordId: res.rows[0]?.id ?? auth.schoolId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }
}
