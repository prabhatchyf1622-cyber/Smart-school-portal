import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  APPROVAL_TRANSITIONS,
  ApprovalCategory,
  ApprovalState,
  ERROR_CODES,
  canTransition
} from '@smart-school/contracts';
import { AccessScopeService } from '../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../common/http-envelope';
import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit/audit.service';

@Injectable()
export class GovernanceService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async listApprovals(
    auth: AuthenticatedContext,
    filters: { state?: string; category?: string } = {}
  ) {
    const clauses = ['ar.school_id = $1'];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    if (filters.state) {
      clauses.push(`ar.state = $${idx++}`);
      params.push(filters.state);
    }
    if (filters.category) {
      clauses.push(`ar.category = $${idx++}`);
      params.push(filters.category);
    }

    const res = await this.db.query<{ id: string }>(
      `SELECT ar.*, req_u.display_name AS requester_name, dec_u.display_name AS decided_by_name
       FROM approval_requests ar
       JOIN users req_u ON req_u.id = ar.requested_by
       LEFT JOIN users dec_u ON dec_u.id = ar.decided_by
       WHERE ${clauses.join(' AND ')}
       ORDER BY CASE WHEN ar.state = 'PENDING' THEN 0 ELSE 1 END, ar.created_at DESC`,
      params
    );

    if (res.rows.length === 0) return [];
    const ids = res.rows.map((r) => r.id);
    const eventsRes = await this.db.query<{ approval_request_id: string }>(
      `SELECT ae.*, u.display_name AS actor_name
       FROM approval_events ae
       JOIN users u ON u.id = ae.actor_id
       WHERE ae.approval_request_id = ANY($1::uuid[])
       ORDER BY ae.occurred_at ASC`,
      [ids]
    );
    const evMap = new Map<string, unknown[]>();
    for (const ev of eventsRes.rows) {
      const list = evMap.get(ev.approval_request_id) ?? [];
      list.push(ev);
      evMap.set(ev.approval_request_id, list);
    }

    return res.rows.map((r) => ({
      ...r,
      history: evMap.get(r.id) ?? []
    }));
  }

  async createApprovalRequest(
    auth: AuthenticatedContext,
    payload: {
      category: ApprovalCategory;
      source_record_type: string;
      source_record_id: string;
      amount_involved?: number;
      summary: string;
    },
    correlationId: string
  ) {
    const threshold = await this.scope.getPolicyValue<{ admin_max_amount: number }>(
      auth.schoolId,
      'approval_financial_threshold',
      { admin_max_amount: 5000 }
    );
    const assignedRole =
      payload.amount_involved !== undefined && payload.amount_involved > threshold.admin_max_amount
        ? 'DIRECTOR'
        : payload.category === 'FEE_REFUND'
          ? 'DIRECTOR'
          : 'ADMINISTRATOR';

    return this.db.transaction(async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO approval_requests (
          school_id, category, source_record_type, source_record_id, requested_by,
          assigned_approver_role, amount_involved, summary, state
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING')
        RETURNING *`,
        [
          auth.schoolId,
          payload.category,
          payload.source_record_type,
          payload.source_record_id,
          auth.userId,
          assignedRole,
          payload.amount_involved ?? null,
          payload.summary
        ]
      );
      const created = res.rows[0]!;
      await tx.query(
        `INSERT INTO approval_events (approval_request_id, actor_id, action, remarks)
         VALUES ($1, $2, 'SUBMITTED', $3)`,
        [created.id, auth.userId, payload.summary]
      );
      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'APPROVAL_REQUEST_CREATED',
          module: 'Approvals',
          recordType: 'approval_request',
          recordId: created.id,
          updatedSummary: payload,
          correlationId
        },
        tx
      );
      return created;
    });
  }

  async decideApproval(
    auth: AuthenticatedContext,
    approvalId: string,
    payload: { decision: 'APPROVED' | 'REJECTED' | 'RETURNED'; remarks: string; expected_version?: number },
    correlationId: string
  ) {
    const threshold = await this.scope.getPolicyValue<{ admin_max_amount: number }>(
      auth.schoolId,
      'approval_financial_threshold',
      { admin_max_amount: 5000 }
    );

    return this.db.transaction(async (tx) => {
      const existingRes = await tx.query<{
        id: string;
        category: ApprovalCategory;
        source_record_type: string;
        source_record_id: string;
        requested_by: string;
        assigned_approver_role: string;
        amount_involved: string | null;
        state: ApprovalState;
        version: number;
      }>('SELECT * FROM approval_requests WHERE id = $1 AND school_id = $2 FOR UPDATE', [
        approvalId,
        auth.schoolId
      ]);
      const reqRow = existingRes.rows[0];
      if (!reqRow) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Approval request not found.', HttpStatus.NOT_FOUND);
      }

      if (payload.expected_version !== undefined && reqRow.version !== payload.expected_version) {
        throw new DomainException(
          ERROR_CODES.CONFLICT,
          'Approval request was modified elsewhere. Refresh and retry.',
          HttpStatus.CONFLICT
        );
      }

      if (!canTransition(APPROVAL_TRANSITIONS, reqRow.state, payload.decision)) {
        throw new DomainException(
          ERROR_CODES.DUPLICATE_OPERATION,
          `Approval request in ${reqRow.state} state cannot transition to ${payload.decision}.`,
          HttpStatus.CONFLICT
        );
      }

      const requiresDirector =
        reqRow.assigned_approver_role === 'DIRECTOR' ||
        (reqRow.amount_involved !== null && Number(reqRow.amount_involved) > threshold.admin_max_amount);
      if (requiresDirector && auth.role !== 'DIRECTOR') {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'This request exceeds Administrator approval authority and requires Director decision.',
          HttpStatus.FORBIDDEN
        );
      }

      const updated = await tx.query(
        `UPDATE approval_requests
         SET state = $3,
             decided_by = $4,
             decision_remarks = $5,
             decided_at = NOW(),
             version = version + 1,
             updated_at = NOW()
         WHERE id = $1 AND school_id = $2
         RETURNING *`,
        [approvalId, auth.schoolId, payload.decision, auth.userId, payload.remarks]
      );

      await tx.query(
        `INSERT INTO approval_events (approval_request_id, actor_id, action, remarks)
         VALUES ($1, $2, $3, $4)`,
        [approvalId, auth.userId, payload.decision, payload.remarks]
      );

      // Apply decision atomically to authoritative source record
      if (reqRow.source_record_type === 'staff_leave_request') {
        await tx.query(
          `UPDATE staff_leave_requests
           SET state = $2, decided_by = $3, decision_remarks = $4, decided_at = NOW(), updated_at = NOW()
           WHERE id = $1`,
          [reqRow.source_record_id, payload.decision, auth.userId, payload.remarks]
        );
      } else if (reqRow.source_record_type === 'expense') {
        await tx.query(
          `UPDATE expenses
           SET state = $2,
               approved_by = CASE WHEN $2 = 'APPROVED' THEN $3 ELSE approved_by END,
               approved_at = CASE WHEN $2 = 'APPROVED' THEN NOW() ELSE approved_at END,
               updated_at = NOW()
           WHERE id = $1`,
          [
            reqRow.source_record_id,
            payload.decision === 'APPROVED' ? 'APPROVED' : payload.decision === 'REJECTED' ? 'REJECTED' : 'PENDING',
            auth.userId
          ]
        );
      } else if (reqRow.source_record_type === 'concession_refund_request') {
        const crRes = await tx.query<{
          fee_item_id: string;
          payment_id: string | null;
          request_type: string;
          amount: string;
        }>(
          `UPDATE concession_refund_requests
           SET state = $2, decided_by = $3, decision_remarks = $4, decided_at = NOW(), updated_at = NOW()
           WHERE id = $1
           RETURNING fee_item_id, payment_id, request_type, amount`,
          [reqRow.source_record_id, payload.decision, auth.userId, payload.remarks]
        );
        const cr = crRes.rows[0];
        if (cr && payload.decision === 'APPROVED') {
          if (cr.request_type === 'CONCESSION') {
            await tx.query(
              `UPDATE fee_items
               SET concession_amount = concession_amount + $2,
                   state = CASE
                     WHEN paid_amount + concession_amount + $2 >= amount THEN 'WAIVED'
                     ELSE state
                   END,
                   version = version + 1,
                   updated_at = NOW()
               WHERE id = $1`,
              [cr.fee_item_id, Number(cr.amount)]
            );
          } else if (cr.request_type === 'REFUND' && cr.payment_id) {
            await tx.query(
              `UPDATE payments SET state = 'REFUNDED', updated_at = NOW() WHERE id = $1`,
              [cr.payment_id]
            );
          }
        }
      }

      // Notify requester of decision
      const notif = await tx.query<{ id: string }>(
        `INSERT INTO notifications (
          school_id, category, source_record_type, source_record_id, title, safe_preview, deep_link
        ) VALUES ($1, 'APPROVAL_DECIDED', 'approval_request', $2, $3, $4, '/admin/approvals')
        RETURNING id`,
        [
          auth.schoolId,
          approvalId,
          `Approval ${payload.decision}`,
          `Your ${reqRow.category} request has been ${payload.decision.toLowerCase()}.`
        ]
      );
      await tx.query(
        `INSERT INTO notification_recipients (notification_id, user_id, channel, delivery_state)
         VALUES ($1, $2, 'IN_APP', 'DELIVERED') ON CONFLICT DO NOTHING`,
        [notif.rows[0]!.id, reqRow.requested_by]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `APPROVAL_${payload.decision}`,
          module: 'Approvals',
          recordType: 'approval_request',
          recordId: approvalId,
          previousSummary: { state: reqRow.state },
          updatedSummary: { state: payload.decision, remarks: payload.remarks },
          correlationId
        },
        tx
      );

      return updated.rows[0];
    });
  }
}
