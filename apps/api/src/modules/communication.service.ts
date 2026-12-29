import crypto from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  CallType,
  ConversationType,
  ERROR_CODES,
  WS_EVENT_NAMES
} from '@smart-school/contracts';
import { RateLimiterService } from '../cache/rate-limiter.service';
import { AccessScopeService } from '../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../common/http-envelope';
import { loadConfig } from '../config/env';
import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit/audit.service';
import { signHmacHex } from './auth/password.util';
import { CommunicationGateway } from './communication.gateway';

@Injectable()
export class CommunicationService {
  private readonly config = loadConfig();

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(RateLimiterService) private readonly rateLimiter: RateLimiterService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CommunicationGateway) private readonly gateway: CommunicationGateway
  ) {}

  async listConversations(auth: AuthenticatedContext) {
    // Staff/Parents/Students see ONLY conversations where they are participants;
    // personal phone/email are NEVER leaked in conversation participant payloads.
    const res = await this.db.query<{ id: string }>(
      `SELECT c.id, c.school_id, c.type, c.subject, c.source_record_type, c.source_record_id,
              c.student_context_id, c.state, c.created_at, c.updated_at,
              st.display_name AS student_name,
              (SELECT m.body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.sent_at DESC LIMIT 1) AS last_message_preview,
              (SELECT m.sent_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.sent_at DESC LIMIT 1) AS last_message_at
       FROM conversations c
       JOIN conversation_participants cp ON cp.conversation_id = c.id
       LEFT JOIN students st ON st.id = c.student_context_id
       WHERE c.school_id = $1 AND cp.user_id = $2 AND cp.state <> 'LEFT'
       ORDER BY COALESCE(
         (SELECT m.sent_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.sent_at DESC LIMIT 1),
         c.updated_at
       ) DESC`,
      [auth.schoolId, auth.userId]
    );

    if (res.rows.length === 0) return [];
    const ids = res.rows.map((r) => r.id);
    const partsRes = await this.db.query<{ conversation_id: string }>(
      `SELECT cp.conversation_id, cp.user_id, cp.participant_role, cp.state, u.display_name
       FROM conversation_participants cp
       JOIN users u ON u.id = cp.user_id
       WHERE cp.conversation_id = ANY($1::uuid[])`,
      [ids]
    );
    const partMap = new Map<string, unknown[]>();
    for (const p of partsRes.rows) {
      const list = partMap.get(p.conversation_id) ?? [];
      list.push(p);
      partMap.set(p.conversation_id, list);
    }
    return res.rows.map((c) => ({
      ...c,
      participants: partMap.get(c.id) ?? []
    }));
  }

  private async assertParticipant(conversationId: string, userId: string, schoolId: string) {
    const res = await this.db.query<{
      state: string;
      participant_role: string;
      conv_state: string;
    }>(
      `SELECT cp.state, cp.participant_role, c.state AS conv_state
       FROM conversation_participants cp
       JOIN conversations c ON c.id = cp.conversation_id
       WHERE cp.conversation_id = $1 AND cp.user_id = $2 AND c.school_id = $3`,
      [conversationId, userId, schoolId]
    );
    const row = res.rows[0];
    if (!row || row.state === 'LEFT') {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'You are not an authorized participant in this conversation.',
        HttpStatus.FORBIDDEN
      );
    }
    return row;
  }

  private async getParticipantUserIds(conversationId: string): Promise<string[]> {
    const res = await this.db.query<{ user_id: string }>(
      `SELECT user_id FROM conversation_participants WHERE conversation_id = $1 AND state = 'ACTIVE'`,
      [conversationId]
    );
    return res.rows.map((r) => r.user_id);
  }

  async createConversation(
    auth: AuthenticatedContext,
    payload: {
      type: ConversationType;
      student_id?: string;
      target_user_id?: string;
      subject: string;
      initial_message?: string;
    },
    correlationId: string
  ) {
    // Safety rules (7.2):
    // 1. Parent cannot message unrelated students or other parents
    // 2. Student cannot open unrestricted private channels with arbitrary adults or other students
    if (auth.role === 'PARENT') {
      if (payload.type === 'student_teacher') {
        throw new DomainException(ERROR_CODES.FORBIDDEN, 'Invalid channel type for Parent.', HttpStatus.FORBIDDEN);
      }
      if (payload.student_id) {
        await this.scope.assertStudentDataAccess(auth, payload.student_id);
      }
    }

    if (auth.role === 'STUDENT') {
      if (payload.type !== 'student_teacher' && payload.type !== 'support_request') {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Students may only open moderated student-teacher or support channels.',
          HttpStatus.FORBIDDEN
        );
      }
      if (payload.type === 'student_teacher') {
        const pol = await this.scope.getPolicyValue<{ enabled?: boolean }>(
          auth.schoolId,
          'consumer_student_teacher_chat',
          { enabled: true }
        );
        if (!pol.enabled) {
          throw new DomainException(
            ERROR_CODES.FORBIDDEN,
            'Student-teacher chat is disabled by school policy.',
            HttpStatus.FORBIDDEN
          );
        }
      }
    }

    // Resolve authoritative target participant
    let targetUserId = payload.target_user_id;
    let targetRole = 'ADMINISTRATOR';

    if (payload.type === 'support_request' || payload.type === 'parent_admin') {
      const adm = await this.db.query<{ id: string }>(
        `SELECT u.id FROM users u
         JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
         WHERE u.school_id = $1 AND ur.role_code = 'ADMINISTRATOR' AND u.status = 'ACTIVE'
         LIMIT 1`,
        [auth.schoolId]
      );
      targetUserId = adm.rows[0]?.id;
      targetRole = 'ADMINISTRATOR';
    } else if (payload.type === 'parent_director') {
      const dir = await this.db.query<{ id: string }>(
        `SELECT u.id FROM users u
         JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
         WHERE u.school_id = $1 AND ur.role_code = 'DIRECTOR' AND u.status = 'ACTIVE'
         LIMIT 1`,
        [auth.schoolId]
      );
      targetUserId = dir.rows[0]?.id;
      targetRole = 'DIRECTOR';
    } else if (payload.type === 'parent_teacher' || payload.type === 'student_teacher') {
      const studentCtx = auth.role === 'STUDENT' ? auth.studentId : payload.student_id;
      if (!studentCtx) {
        throw new DomainException(
          ERROR_CODES.VALIDATION_ERROR,
          'Student context is required for teacher communication.',
          HttpStatus.BAD_REQUEST,
          'student_id'
        );
      }

      // Verify target is an active Teacher assigned to the student's active section
      const validTeachers = await this.db.query<{ user_id: string }>(
        `SELECT DISTINCT u.id AS user_id
         FROM enrollments e
         JOIN teacher_assignments ta ON ta.section_id = e.section_id AND ta.session_id = e.session_id AND ta.is_active = TRUE
         JOIN staff st ON st.id = ta.staff_id
         JOIN users u ON u.id = st.user_id AND u.status = 'ACTIVE'
         WHERE e.school_id = $1 AND e.student_id = $2 AND e.state = 'ACTIVE'`,
        [auth.schoolId, studentCtx]
      );
      const validSet = new Set(validTeachers.rows.map((r) => r.user_id));
      if (targetUserId && !validSet.has(targetUserId)) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Target user is not an assigned teacher for this student.',
          HttpStatus.FORBIDDEN
        );
      }
      targetUserId = targetUserId ?? validTeachers.rows[0]?.user_id;
      targetRole = 'TEACHER';
    } else if (targetUserId) {
      const targetCheck = await this.db.query<{ role_code: string }>(
        `SELECT ur.role_code FROM users u
         JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
         WHERE u.id = $1 AND u.school_id = $2 AND u.status = 'ACTIVE'`,
        [targetUserId, auth.schoolId]
      );
      if (!targetCheck.rows[0]) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Target recipient not found.', HttpStatus.NOT_FOUND);
      }
      targetRole = targetCheck.rows[0].role_code;
      // Block Parent->Parent, Parent->Unrelated Student, Student->Student private direct chats
      if (
        (auth.role === 'PARENT' || auth.role === 'STUDENT') &&
        (targetRole === 'PARENT' || targetRole === 'STUDENT')
      ) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Direct consumer-to-consumer messaging is prohibited.',
          HttpStatus.FORBIDDEN
        );
      }
    }

    if (!targetUserId) {
      throw new DomainException(
        ERROR_CODES.NOT_FOUND,
        'No eligible school recipient is currently available for this channel.',
        HttpStatus.NOT_FOUND
      );
    }

    const studentContext =
      auth.role === 'STUDENT' ? auth.studentId : payload.student_id ?? null;

    const created = await this.db.transaction(async (tx) => {
      const convRes = await tx.query<{ id: string }>(
        `INSERT INTO conversations (
          school_id, type, subject, student_context_id, state, created_by
        ) VALUES ($1, $2, $3, $4, 'OPEN', $5)
        RETURNING *`,
        [auth.schoolId, payload.type, payload.subject, studentContext, auth.userId]
      );
      const conv = convRes.rows[0]!;

      await tx.query(
        `INSERT INTO conversation_participants (conversation_id, user_id, participant_role, state)
         VALUES ($1, $2, $3, 'ACTIVE'), ($1, $4, $5, 'ACTIVE')
         ON CONFLICT (conversation_id, user_id) DO NOTHING`,
        [conv.id, auth.userId, auth.role, targetUserId, targetRole]
      );

      if (payload.initial_message) {
        await tx.query(
          `INSERT INTO messages (conversation_id, sender_id, client_message_id, body, state)
           VALUES ($1, $2, $3, $4, 'sent')`,
          [conv.id, auth.userId, `init-${crypto.randomUUID()}`, payload.initial_message]
        );
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'CONVERSATION_CREATED',
          module: 'Communication',
          recordType: 'conversation',
          recordId: conv.id,
          updatedSummary: { type: payload.type, subject: payload.subject },
          correlationId
        },
        tx
      );
      return conv;
    });

    const participantIds = await this.getParticipantUserIds(created.id);
    this.gateway.emitToUsers(
      participantIds,
      WS_EVENT_NAMES.CONVERSATION_CREATED,
      {
        conversation_id: created.id,
        type: payload.type,
        participants: participantIds.map((uid) => ({ user_id: uid }))
      },
      correlationId
    );
    return created;
  }

  async getMessages(auth: AuthenticatedContext, conversationId: string) {
    await this.assertParticipant(conversationId, auth.userId, auth.schoolId);

    const msgsRes = await this.db.query(
      `SELECT m.*, u.display_name AS sender_name, ur.role_code AS sender_role
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = TRUE
       WHERE m.conversation_id = $1
       ORDER BY m.sent_at ASC`,
      [conversationId]
    );
    const callsRes = await this.db.query(
      `SELECT * FROM call_sessions WHERE conversation_id = $1 ORDER BY started_at DESC LIMIT 10`,
      [conversationId]
    );

    return {
      conversation_id: conversationId,
      messages: msgsRes.rows,
      calls: callsRes.rows
    };
  }

  async sendMessage(
    auth: AuthenticatedContext,
    conversationId: string,
    payload: { client_message_id: string; body: string; attachment_file_id?: string },
    correlationId: string
  ) {
    const rate = this.rateLimiter.consume(`chat:${auth.userId}`, 30, 60);
    if (!rate.allowed) {
      throw new DomainException(
        ERROR_CODES.RATE_LIMITED,
        'Message rate limit exceeded. Please wait before sending more messages.',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const part = await this.assertParticipant(conversationId, auth.userId, auth.schoolId);
    if (part.state === 'MUTED' || part.state === 'BLOCKED') {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Your messaging privileges in this conversation are restricted.',
        HttpStatus.FORBIDDEN
      );
    }
    if (part.conv_state === 'CLOSED' || part.conv_state === 'ARCHIVED') {
      throw new DomainException(
        ERROR_CODES.INVALID_STATE_TRANSITION,
        'This conversation is closed and no longer accepts new messages.',
        HttpStatus.BAD_REQUEST
      );
    }

    const blockedPol = await this.scope.getPolicyValue<{ terms: string[] }>(
      auth.schoolId,
      'communication_blocked_terms',
      { terms: ['personal_whatsapp', 'bank_otp', 'private_phone_request'] }
    );
    const lowerBody = payload.body.toLowerCase();
    const matchedTerm = (blockedPol.terms ?? []).find((t) => lowerBody.includes(t.toLowerCase()));
    const messageState = matchedTerm ? 'quarantined' : 'sent';

    const existing = await this.db.query(
      'SELECT * FROM messages WHERE conversation_id = $1 AND client_message_id = $2',
      [conversationId, payload.client_message_id]
    );
    if (existing.rows[0]) {
      return existing.rows[0];
    }

    const msg = await this.db.transaction(async (tx) => {
      const inserted = await tx.query<{ id: string; sent_at: string }>(
        `INSERT INTO messages (
          conversation_id, sender_id, client_message_id, body, attachment_file_id, state
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [
          conversationId,
          auth.userId,
          payload.client_message_id,
          payload.body,
          payload.attachment_file_id ?? null,
          messageState
        ]
      );
      const row = inserted.rows[0]!;
      await tx.query(`UPDATE conversations SET state = 'ACTIVE', updated_at = NOW() WHERE id = $1`, [
        conversationId
      ]);

      if (matchedTerm) {
        await tx.query(
          `INSERT INTO moderation_reports (school_id, conversation_id, message_id, reporter_id, reason, state)
           VALUES ($1, $2, $3, $4, $5, 'OPEN')`,
          [
            auth.schoolId,
            conversationId,
            row.id,
            auth.userId,
            `Automated moderation quarantine: matched policy term "${matchedTerm}"`
          ]
        );
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: matchedTerm ? 'MESSAGE_QUARANTINED' : 'MESSAGE_SENT',
          module: 'Communication',
          recordType: 'message',
          recordId: row.id,
          updatedSummary: { conversation_id: conversationId, state: messageState },
          correlationId
        },
        tx
      );
      return row;
    });

    if (matchedTerm) {
      throw new DomainException(
        ERROR_CODES.MODERATION_BLOCKED,
        'Message violates school communication safety rules and was quarantined for moderator review.',
        HttpStatus.UNPROCESSABLE_ENTITY
      );
    }

    const participantIds = await this.getParticipantUserIds(conversationId);
    this.gateway.emitToUsers(
      participantIds,
      WS_EVENT_NAMES.MESSAGE_CREATED,
      {
        message_id: msg.id,
        conversation_id: conversationId,
        sender: { user_id: auth.userId, display_name: auth.displayName, role: auth.role },
        body_ref: msg.id,
        body: payload.body,
        client_message_id: payload.client_message_id,
        sent_at: msg.sent_at,
        state: 'sent'
      },
      correlationId
    );
    return msg;
  }

  async markReceipt(
    auth: AuthenticatedContext,
    conversationId: string,
    messageId: string,
    type: 'delivered' | 'read',
    correlationId: string
  ) {
    await this.assertParticipant(conversationId, auth.userId, auth.schoolId);
    const nowIso = new Date().toISOString();
    await this.db.query(
      `INSERT INTO message_receipts (message_id, user_id, delivered_at, read_at)
       VALUES ($1, $2, $3, CASE WHEN $4 = 'read' THEN $3::timestamptz ELSE NULL END)
       ON CONFLICT (message_id, user_id)
       DO UPDATE SET
         delivered_at = COALESCE(message_receipts.delivered_at, $3::timestamptz),
         read_at = CASE WHEN $4 = 'read' THEN COALESCE(message_receipts.read_at, $3::timestamptz) ELSE message_receipts.read_at END`,
      [messageId, auth.userId, nowIso, type]
    );

    if (type === 'read') {
      await this.db.query(
        `UPDATE messages SET state = 'read' WHERE id = $1 AND state IN ('sent', 'delivered')`,
        [messageId]
      );
    }

    const participantIds = await this.getParticipantUserIds(conversationId);
    this.gateway.emitToUsers(
      participantIds,
      type === 'read' ? WS_EVENT_NAMES.MESSAGE_READ : WS_EVENT_NAMES.MESSAGE_DELIVERED,
      type === 'read'
        ? { message_id: messageId, conversation_id: conversationId, reader: auth.userId, read_at: nowIso }
        : { message_id: messageId, conversation_id: conversationId, recipient: auth.userId, delivered_at: nowIso },
      correlationId
    );
    return { updated: true, type };
  }

  async updateMessage(
    auth: AuthenticatedContext,
    conversationId: string,
    messageId: string,
    payload: { body?: string; retract?: boolean; expected_version?: number },
    correlationId: string
  ) {
    await this.assertParticipant(conversationId, auth.userId, auth.schoolId);
    const existing = await this.db.query<{
      id: string;
      sender_id: string;
      version: number;
      state: string;
    }>('SELECT id, sender_id, version, state FROM messages WHERE id = $1 AND conversation_id = $2', [
      messageId,
      conversationId
    ]);
    const msg = existing.rows[0];
    if (!msg) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Message not found.', HttpStatus.NOT_FOUND);
    }
    if (msg.sender_id !== auth.userId && auth.role !== 'DIRECTOR' && auth.role !== 'ADMINISTRATOR') {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Cannot modify another user message.', HttpStatus.FORBIDDEN);
    }
    if (payload.expected_version !== undefined && msg.version !== payload.expected_version) {
      throw new DomainException(ERROR_CODES.CONFLICT, 'Message version mismatch.', HttpStatus.CONFLICT);
    }

    const nextState = payload.retract ? 'retracted' : 'edited';
    const nextBody = payload.retract ? '[Message retracted]' : payload.body ?? '[Edited]';
    const updated = await this.db.query<{ version: number }>(
      `UPDATE messages
       SET body = $2,
           state = $3,
           version = version + 1,
           edited_at = CASE WHEN $3 = 'edited' THEN NOW() ELSE edited_at END,
           retracted_at = CASE WHEN $3 = 'retracted' THEN NOW() ELSE retracted_at END
       WHERE id = $1
       RETURNING *`,
      [messageId, nextBody, nextState]
    );

    const participantIds = await this.getParticipantUserIds(conversationId);
    this.gateway.emitToUsers(
      participantIds,
      WS_EVENT_NAMES.MESSAGE_UPDATED,
      {
        message_id: messageId,
        conversation_id: conversationId,
        state: nextState,
        version: updated.rows[0]!.version,
        body: nextBody
      },
      correlationId
    );
    return updated.rows[0];
  }

  async createCallSession(
    auth: AuthenticatedContext,
    conversationId: string,
    callType: CallType,
    correlationId: string
  ) {
    await this.assertParticipant(conversationId, auth.userId, auth.schoolId);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const call = await this.db.transaction(async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO call_sessions (
          school_id, conversation_id, type, state, initiated_by, recording_enabled, expires_at
        ) VALUES ($1, $2, $3, 'RINGING', $4, FALSE, $5)
        RETURNING *`,
        [auth.schoolId, conversationId, callType, auth.userId, expiresAt]
      );
      const created = res.rows[0]!;
      await tx.query(
        `INSERT INTO call_participants (call_id, user_id, joined_at) VALUES ($1, $2, NOW())`,
        [created.id, auth.userId]
      );
      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'CALL_SESSION_INVITED',
          module: 'Communication',
          recordType: 'call_session',
          recordId: created.id,
          updatedSummary: { conversation_id: conversationId, call_type: callType, recording_enabled: false },
          correlationId
        },
        tx
      );
      return created;
    });

    const participantIds = await this.getParticipantUserIds(conversationId);
    const callToken = signHmacHex(`${call.id}:${auth.userId}:${expiresAt}`, this.config.fileSigningSecret);

    this.gateway.emitToUsers(
      participantIds,
      WS_EVENT_NAMES.CALL_INVITED,
      {
        call_id: call.id,
        conversation_id: conversationId,
        call_type: callType,
        initiated_by: auth.userId,
        expires_at: expiresAt
      },
      correlationId
    );

    return {
      call,
      call_token: callToken,
      adapter_mode: this.config.videoProviderMode,
      recording_enabled: false,
      sandbox_notice: 'WebRTC signaling foundation active (recording disabled by default).'
    };
  }

  async joinCall(auth: AuthenticatedContext, callId: string, correlationId: string) {
    const callRes = await this.db.query<{ id: string; conversation_id: string; state: string }>(
      'SELECT id, conversation_id, state FROM call_sessions WHERE id = $1 AND school_id = $2',
      [callId, auth.schoolId]
    );
    const call = callRes.rows[0];
    if (!call) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Call session not found.', HttpStatus.NOT_FOUND);
    }
    await this.assertParticipant(call.conversation_id, auth.userId, auth.schoolId);

    const joinedAt = new Date().toISOString();
    await this.db.query(
      `UPDATE call_sessions SET state = 'ACTIVE' WHERE id = $1 AND state IN ('INITIATED', 'RINGING')`,
      [callId]
    );
    await this.db.query(
      `INSERT INTO call_participants (call_id, user_id, joined_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (call_id, user_id) DO UPDATE SET joined_at = $3, left_at = NULL`,
      [callId, auth.userId, joinedAt]
    );

    const participantIds = await this.getParticipantUserIds(call.conversation_id);
    this.gateway.emitToUsers(
      participantIds,
      WS_EVENT_NAMES.CALL_JOINED,
      { call_id: callId, conversation_id: call.conversation_id, participant: auth.userId, joined_at: joinedAt },
      correlationId
    );
    return { call_id: callId, joined_at: joinedAt };
  }

  async relayCallSignal(
    auth: AuthenticatedContext,
    callId: string,
    payload: { signal_type: 'offer' | 'answer' | 'ice_candidate'; data: Record<string, unknown> },
    correlationId: string
  ) {
    const callRes = await this.db.query<{ id: string; conversation_id: string }>(
      'SELECT id, conversation_id FROM call_sessions WHERE id = $1 AND school_id = $2',
      [callId, auth.schoolId]
    );
    const call = callRes.rows[0];
    if (!call) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Call session not found.', HttpStatus.NOT_FOUND);
    }
    await this.assertParticipant(call.conversation_id, auth.userId, auth.schoolId);

    const participantIds = (await this.getParticipantUserIds(call.conversation_id)).filter(
      (id) => id !== auth.userId
    );
    const eventName =
      payload.signal_type === 'offer'
        ? WS_EVENT_NAMES.CALL_OFFER
        : payload.signal_type === 'answer'
          ? WS_EVENT_NAMES.CALL_ANSWER
          : WS_EVENT_NAMES.CALL_ICE_CANDIDATE;

    this.gateway.emitToUsers(
      participantIds,
      eventName,
      { call_id: callId, from_user_id: auth.userId, data: payload.data },
      correlationId
    );
    return { relayed: true };
  }

  async endCall(auth: AuthenticatedContext, callId: string, reason: string, correlationId: string) {
    const callRes = await this.db.query<{ id: string; conversation_id: string }>(
      'SELECT id, conversation_id FROM call_sessions WHERE id = $1 AND school_id = $2',
      [callId, auth.schoolId]
    );
    const call = callRes.rows[0];
    if (!call) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Call session not found.', HttpStatus.NOT_FOUND);
    }
    await this.assertParticipant(call.conversation_id, auth.userId, auth.schoolId);

    const endedAt = new Date().toISOString();
    await this.db.query(
      `UPDATE call_sessions SET state = 'ENDED', ended_at = $2, end_reason = $3 WHERE id = $1`,
      [callId, endedAt, reason]
    );

    const participantIds = await this.getParticipantUserIds(call.conversation_id);
    this.gateway.emitToUsers(
      participantIds,
      WS_EVENT_NAMES.CALL_ENDED,
      { call_id: callId, conversation_id: call.conversation_id, ended_by: auth.userId, ended_at: endedAt, reason },
      correlationId
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'CALL_SESSION_ENDED',
      module: 'Communication',
      recordType: 'call_session',
      recordId: callId,
      updatedSummary: { reason },
      correlationId
    });
    return { ended: true, ended_at: endedAt };
  }

  async reportConversation(
    auth: AuthenticatedContext,
    conversationId: string,
    payload: { message_id?: string; reason: string },
    correlationId: string
  ) {
    await this.assertParticipant(conversationId, auth.userId, auth.schoolId);
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO moderation_reports (school_id, conversation_id, message_id, reporter_id, reason, state)
       VALUES ($1, $2, $3, $4, $5, 'OPEN')
       RETURNING *`,
      [auth.schoolId, conversationId, payload.message_id ?? null, auth.userId, payload.reason]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'MODERATION_REPORT_CREATED',
      module: 'Communication',
      recordType: 'moderation_report',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async listModerationReports(schoolId: string) {
    const res = await this.db.query(
      `SELECT mr.*, c.subject AS conversation_subject, c.type AS conversation_type,
              u.display_name AS reporter_name, m.body AS message_body
       FROM moderation_reports mr
       JOIN conversations c ON c.id = mr.conversation_id
       JOIN users u ON u.id = mr.reporter_id
       LEFT JOIN messages m ON m.id = mr.message_id
       WHERE mr.school_id = $1
       ORDER BY CASE WHEN mr.state = 'OPEN' THEN 0 ELSE 1 END, mr.created_at DESC`,
      [schoolId]
    );
    return res.rows;
  }

  async moderateAction(
    auth: AuthenticatedContext,
    conversationId: string,
    payload: {
      action: 'MUTE_PARTICIPANT' | 'BLOCK_PARTICIPANT' | 'CLOSE_CONVERSATION' | 'RESOLVE_REPORT';
      target_user_id?: string;
      report_id?: string;
      resolution_note: string;
    },
    correlationId: string
  ) {
    if (payload.action === 'MUTE_PARTICIPANT' && payload.target_user_id) {
      await this.db.query(
        `UPDATE conversation_participants SET state = 'MUTED' WHERE conversation_id = $1 AND user_id = $2`,
        [conversationId, payload.target_user_id]
      );
    } else if (payload.action === 'BLOCK_PARTICIPANT' && payload.target_user_id) {
      await this.db.query(
        `UPDATE conversation_participants SET state = 'BLOCKED' WHERE conversation_id = $1 AND user_id = $2`,
        [conversationId, payload.target_user_id]
      );
    } else if (payload.action === 'CLOSE_CONVERSATION') {
      await this.db.query(
        `UPDATE conversations SET state = 'CLOSED', updated_at = NOW() WHERE id = $1 AND school_id = $2`,
        [conversationId, auth.schoolId]
      );
    }

    if (payload.report_id) {
      await this.db.query(
        `UPDATE moderation_reports
         SET state = 'RESOLVED', resolution = $2, reviewed_by = $3, reviewed_at = NOW()
         WHERE id = $1 AND school_id = $4`,
        [payload.report_id, payload.resolution_note, auth.userId, auth.schoolId]
      );
    }

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `MODERATION_${payload.action}`,
      module: 'Communication',
      recordType: 'conversation',
      recordId: conversationId,
      updatedSummary: payload,
      correlationId
    });
    return { moderated: true, action: payload.action };
  }
}
