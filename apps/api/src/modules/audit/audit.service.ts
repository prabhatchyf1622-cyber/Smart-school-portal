import { Inject, Injectable } from '@nestjs/common';
import { sanitizeLogPayload } from '../../common/logger';
import { DatabaseService, SqlExecutor } from '../../database/database.service';

export interface RecordAuditInput {
  schoolId: string;
  sessionId?: string | null;
  actorId?: string | null;
  actorRole?: string | null;
  action: string;
  module: string;
  recordType: string;
  recordId?: string | null;
  previousSummary?: unknown;
  updatedSummary?: unknown;
  resultStatus?: string;
  correlationId: string;
}

export interface RecordSecurityInput {
  schoolId?: string | null;
  actorId?: string | null;
  eventType: string;
  severity: 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  ipAddress?: string | null;
  details?: Record<string, unknown>;
  correlationId: string;
}

@Injectable()
export class AuditService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async recordAudit(input: RecordAuditInput, executor?: SqlExecutor): Promise<void> {
    const dbExec = executor ?? this.db;
    await dbExec.query(
      `INSERT INTO audit_events (
        school_id, session_id, actor_id, actor_role, action, module,
        record_type, record_id, previous_summary, updated_summary,
        result_status, correlation_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        input.schoolId,
        input.sessionId ?? null,
        input.actorId ?? null,
        input.actorRole ?? null,
        input.action,
        input.module,
        input.recordType,
        input.recordId ?? null,
        input.previousSummary !== undefined ? JSON.stringify(sanitizeLogPayload(input.previousSummary)) : null,
        input.updatedSummary !== undefined ? JSON.stringify(sanitizeLogPayload(input.updatedSummary)) : null,
        input.resultStatus ?? 'SUCCESS',
        input.correlationId
      ]
    );
  }

  async recordSecurity(input: RecordSecurityInput, executor?: SqlExecutor): Promise<void> {
    const dbExec = executor ?? this.db;
    await dbExec.query(
      `INSERT INTO security_events (
        school_id, actor_id, event_type, severity, ip_address, details, correlation_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.schoolId ?? null,
        input.actorId ?? null,
        input.eventType,
        input.severity,
        input.ipAddress ?? null,
        JSON.stringify(sanitizeLogPayload(input.details ?? {})),
        input.correlationId
      ]
    );
  }

  async listAuditEvents(
    schoolId: string,
    filters: {
      module?: string;
      actorId?: string;
      action?: string;
      limit?: number;
    } = {}
  ) {
    const clauses = ['ae.school_id = $1'];
    const params: unknown[] = [schoolId];
    let idx = 2;

    if (filters.module) {
      clauses.push(`ae.module = $${idx++}`);
      params.push(filters.module);
    }
    if (filters.actorId) {
      clauses.push(`ae.actor_id = $${idx++}`);
      params.push(filters.actorId);
    }
    if (filters.action) {
      clauses.push(`ae.action ILIKE $${idx++}`);
      params.push(`%${filters.action}%`);
    }

    const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
    params.push(limit);

    const res = await this.db.query(
      `SELECT ae.*, u.display_name AS actor_name, u.email AS actor_email
       FROM audit_events ae
       LEFT JOIN users u ON u.id = ae.actor_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY ae.occurred_at DESC
       LIMIT $${idx}`,
      params
    );
    return res.rows;
  }

  async listSecurityEvents(schoolId: string, limit = 50) {
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    const res = await this.db.query(
      `SELECT se.*, u.display_name AS actor_name
       FROM security_events se
       LEFT JOIN users u ON u.id = se.actor_id
       WHERE se.school_id = $1 OR se.school_id IS NULL
       ORDER BY se.occurred_at DESC
       LIMIT $2`,
      [schoolId, safeLimit]
    );
    return res.rows;
  }
}
