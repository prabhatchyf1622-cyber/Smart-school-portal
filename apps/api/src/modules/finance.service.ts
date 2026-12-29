import crypto from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES, PaymentState } from '@smart-school/contracts';
import { AccessScopeService } from '../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../common/http-envelope';
import { loadConfig } from '../config/env';
import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit/audit.service';
import { signHmacHex, verifyHmacHex } from './auth/password.util';

@Injectable()
export class FinanceService {
  private readonly config = loadConfig();

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async getFeeOverview(auth: AuthenticatedContext, studentId?: string) {
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);
    const clauses = ['fi.school_id = $1', 'fi.session_id = $2'];
    const params: unknown[] = [auth.schoolId, sessionId];
    let idx = 3;

    if (auth.role === 'PARENT') {
      const linked = await this.scope.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId);
      if (linked.length === 0) {
        return { summary: null, fee_items: [], payments: [], receipts: [], sandbox_notice: true };
      }
      if (studentId) {
        await this.scope.assertStudentDataAccess(auth, studentId);
        clauses.push(`fi.student_id = $${idx++}`);
        params.push(studentId);
      } else {
        clauses.push(`fi.student_id = ANY($${idx++}::uuid[])`);
        params.push(linked);
      }
    } else if (studentId) {
      clauses.push(`fi.student_id = $${idx++}`);
      params.push(studentId);
    }

    const itemsRes = await this.db.query<{
      id: string;
      amount: string;
      paid_amount: string;
      concession_amount: string;
      due_on: string;
      state: string;
    }>(
      `SELECT fi.*, st.display_name AS student_name, st.student_number
       FROM fee_items fi
       JOIN students st ON st.id = fi.student_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY fi.due_on ASC`,
      params
    );

    const today = new Date().toISOString().slice(0, 10);
    let totalCollected = 0;
    let totalPending = 0;
    let totalOverdue = 0;

    for (const item of itemsRes.rows) {
      const total = Number(item.amount);
      const paid = Number(item.paid_amount);
      const conc = Number(item.concession_amount);
      const remaining = Math.max(0, total - paid - conc);
      totalCollected += paid;
      if (item.state !== 'WAIVED' && item.state !== 'CANCELLED' && remaining > 0) {
        if (item.state === 'OVERDUE' || String(item.due_on).slice(0, 10) < today) {
          totalOverdue += remaining;
        } else {
          totalPending += remaining;
        }
      }
    }

    const itemIds = itemsRes.rows.map((i) => i.id);
    const [paymentsRes, receiptsRes, structuresRes] = await Promise.all([
      itemIds.length > 0
        ? this.db.query(
            `SELECT p.*, st.display_name AS student_name
             FROM payments p
             JOIN students st ON st.id = p.student_id
             WHERE p.fee_item_id = ANY($1::uuid[])
             ORDER BY p.created_at DESC LIMIT 50`,
            [itemIds]
          )
        : Promise.resolve({ rows: [] }),
      itemIds.length > 0
        ? this.db.query(
            `SELECT r.*, p.fee_item_id, p.provider_reference, p.payment_method, st.display_name AS student_name
             FROM receipts r
             JOIN payments p ON p.id = r.payment_id
             JOIN students st ON st.id = p.student_id
             WHERE p.fee_item_id = ANY($1::uuid[])
             ORDER BY r.issued_at DESC LIMIT 50`,
            [itemIds]
          )
        : Promise.resolve({ rows: [] }),
      auth.role === 'DIRECTOR' || auth.role === 'ADMINISTRATOR'
        ? this.db.query(
            `SELECT fs.*, c.name AS class_name
             FROM fee_structures fs
             LEFT JOIN classes c ON c.id = fs.class_id
             WHERE fs.school_id = $1 AND fs.session_id = $2 AND fs.status <> 'ARCHIVED'`,
            [auth.schoolId, sessionId]
          )
        : Promise.resolve({ rows: [] })
    ]);

    return {
      provider_mode: this.config.paymentProviderMode,
      sandbox_notice: 'Simulated Sandbox Payment Adapter — No real funds are transferred.',
      summary: {
        total_collected: Number(totalCollected.toFixed(2)),
        total_pending: Number(totalPending.toFixed(2)),
        total_overdue: Number(totalOverdue.toFixed(2))
      },
      fee_items: itemsRes.rows,
      payments: paymentsRes.rows,
      receipts: receiptsRes.rows,
      fee_structures: structuresRes.rows
    };
  }

  async createFeeStructure(
    auth: AuthenticatedContext,
    payload: { session_id?: string; class_id?: string; category: string; amount: number; frequency: string },
    correlationId: string
  ) {
    const sessionId = payload.session_id ?? (await this.scope.getActiveSessionId(auth.schoolId));
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO fee_structures (school_id, session_id, class_id, category, amount, frequency, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        auth.schoolId,
        sessionId,
        payload.class_id ?? null,
        payload.category,
        payload.amount,
        payload.frequency,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'FEE_STRUCTURE_CREATED',
      module: 'Fees & Finance',
      recordType: 'fee_structure',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async createFeeItem(
    auth: AuthenticatedContext,
    payload: { student_id: string; session_id: string; category: string; amount: number; due_on: string },
    correlationId: string
  ) {
    const today = new Date().toISOString().slice(0, 10);
    const state = payload.due_on < today ? 'OVERDUE' : 'PENDING';
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO fee_items (school_id, student_id, session_id, category, amount, due_on, state, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        auth.schoolId,
        payload.student_id,
        payload.session_id,
        payload.category,
        payload.amount,
        payload.due_on,
        state,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'FEE_ITEM_CREATED',
      module: 'Fees & Finance',
      recordType: 'fee_item',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async collectFeePayment(
    auth: AuthenticatedContext,
    payload: {
      fee_item_id: string;
      amount: number;
      payment_method: string;
      provider_reference?: string;
      simulate_outcome: PaymentState;
    },
    idempotencyKey: string | undefined,
    correlationId: string
  ) {
    if (idempotencyKey) {
      const cached = await this.db.query<{ response_body: unknown }>(
        'SELECT response_body FROM idempotency_keys WHERE key = $1 AND school_id = $2',
        [idempotencyKey, auth.schoolId]
      );
      if (cached.rows[0]) {
        return cached.rows[0].response_body;
      }
    }

    const providerRef =
      payload.provider_reference ?? `SBX-COL-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

    const result = await this.db.transaction(async (tx) => {
      const feeRes = await tx.query<{
        id: string;
        student_id: string;
        amount: string;
        paid_amount: string;
        concession_amount: string;
        state: string;
      }>('SELECT * FROM fee_items WHERE id = $1 AND school_id = $2 FOR UPDATE', [
        payload.fee_item_id,
        auth.schoolId
      ]);
      const fee = feeRes.rows[0];
      if (!fee) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Fee item not found.', HttpStatus.NOT_FOUND);
      }

      const remaining = Number(fee.amount) - Number(fee.paid_amount) - Number(fee.concession_amount);
      if (payload.amount <= 0 || payload.amount > remaining) {
        throw new DomainException(
          ERROR_CODES.VALIDATION_ERROR,
          `Payment amount must be between 0.01 and remaining payable balance (${remaining.toFixed(2)}).`,
          HttpStatus.BAD_REQUEST,
          'amount'
        );
      }

      const isSandbox = payload.payment_method.includes('SANDBOX');
      const payRes = await tx.query<{ id: string }>(
        `INSERT INTO payments (
          school_id, fee_item_id, student_id, provider, provider_reference,
          payment_method, amount, state, initiated_by, confirmed_at, is_sandbox
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9,
          CASE WHEN $8 = 'SUCCESSFUL' THEN NOW() ELSE NULL END,
          $10
        )
        RETURNING *`,
        [
          auth.schoolId,
          fee.id,
          fee.student_id,
          isSandbox ? 'sandbox_pay' : 'school_counter',
          providerRef,
          payload.payment_method,
          payload.amount,
          payload.simulate_outcome,
          auth.userId,
          isSandbox
        ]
      );
      const payment = payRes.rows[0]!;

      let receipt: unknown = null;
      if (payload.simulate_outcome === 'SUCCESSFUL') {
        const nextPaid = Number(fee.paid_amount) + payload.amount;
        const nextState =
          nextPaid + Number(fee.concession_amount) >= Number(fee.amount) ? 'PAID' : 'PARTIAL';
        await tx.query(
          `UPDATE fee_items
           SET paid_amount = $2, state = $3, version = version + 1, updated_at = NOW()
           WHERE id = $1`,
          [fee.id, nextPaid, nextState]
        );
        const receiptNumber = `RCPT-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const rcptRes = await tx.query(
          `INSERT INTO receipts (school_id, payment_id, receipt_number, amount, issued_by)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING *`,
          [auth.schoolId, payment.id, receiptNumber, payload.amount, auth.userId]
        );
        receipt = rcptRes.rows[0];
      }

      const responseObj = {
        payment,
        receipt,
        sandbox_mode: isSandbox,
        counted_as_collected: payload.simulate_outcome === 'SUCCESSFUL'
      };

      if (idempotencyKey) {
        await tx.query(
          `INSERT INTO idempotency_keys (key, school_id, actor_id, method, path, response_status, response_body)
           VALUES ($1, $2, $3, 'POST', '/v1/fees/collect', 201, $4)
           ON CONFLICT DO NOTHING`,
          [idempotencyKey, auth.schoolId, auth.userId, JSON.stringify(responseObj)]
        );
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `FEE_PAYMENT_${payload.simulate_outcome}`,
          module: 'Fees & Finance',
          recordType: 'payment',
          recordId: payment.id,
          updatedSummary: { amount: payload.amount, state: payload.simulate_outcome, provider_reference: providerRef },
          correlationId
        },
        tx
      );
      return responseObj;
    });

    return result;
  }

  async createPaymentIntent(
    auth: AuthenticatedContext,
    payload: { fee_item_id: string; provider: string },
    correlationId: string
  ) {
    const feeRes = await this.db.query<{
      id: string;
      student_id: string;
      amount: string;
      paid_amount: string;
      concession_amount: string;
      state: string;
    }>('SELECT * FROM fee_items WHERE id = $1 AND school_id = $2', [
      payload.fee_item_id,
      auth.schoolId
    ]);
    const fee = feeRes.rows[0];
    if (!fee) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Fee item not found.', HttpStatus.NOT_FOUND);
    }
    await this.scope.assertStudentDataAccess(auth, fee.student_id);

    const remaining = Number(fee.amount) - Number(fee.paid_amount) - Number(fee.concession_amount);
    if (remaining <= 0 || fee.state === 'PAID' || fee.state === 'WAIVED') {
      throw new DomainException(
        ERROR_CODES.CONFLICT,
        'This fee item has no remaining payable balance.',
        HttpStatus.CONFLICT
      );
    }

    const providerRef = `SBX-INT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const paymentRes = await this.db.query<{ id: string }>(
      `INSERT INTO payments (
        school_id, fee_item_id, student_id, provider, provider_reference,
        payment_method, amount, state, initiated_by, is_sandbox
      ) VALUES ($1, $2, $3, $4, $5, 'SANDBOX_CHECKOUT', $6, 'PENDING', $7, TRUE)
      RETURNING *`,
      [
        auth.schoolId,
        fee.id,
        fee.student_id,
        payload.provider,
        providerRef,
        remaining,
        auth.userId
      ]
    );

    const sampleWebhookBody = JSON.stringify({
      provider_reference: providerRef,
      outcome: 'SUCCESSFUL'
    });
    const demoSignature = signHmacHex(sampleWebhookBody, this.config.paymentWebhookSecret);

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'SANDBOX_PAYMENT_INTENT_CREATED',
      module: 'Fees & Finance',
      recordType: 'payment',
      recordId: paymentRes.rows[0]!.id,
      updatedSummary: { provider_reference: providerRef, amount: remaining },
      correlationId
    });

    return {
      payment: paymentRes.rows[0],
      provider_reference: providerRef,
      amount: remaining,
      is_sandbox: true,
      sandbox_notice: 'Demonstration payment intent created. Awaiting signed provider webhook confirmation.',
      // Useful for sandbox exhibition testing; real provider sends HMAC externally
      sandbox_test_webhook_signature: demoSignature
    };
  }

  async handleProviderWebhook(
    provider: string,
    signatureHeader: string | undefined,
    payload: { provider_reference: string; outcome: 'SUCCESSFUL' | 'FAILED' | 'CANCELLED'; failure_reason?: string },
    correlationId: string
  ) {
    if (!signatureHeader) {
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Missing provider webhook signature header.',
        HttpStatus.UNAUTHORIZED
      );
    }
    const rawCanonical = JSON.stringify({
      provider_reference: payload.provider_reference,
      outcome: payload.outcome
    });
    if (!verifyHmacHex(rawCanonical, signatureHeader, this.config.paymentWebhookSecret)) {
      await this.audit.recordSecurity({
        eventType: 'PAYMENT_WEBHOOK_INVALID_SIGNATURE',
        severity: 'CRITICAL',
        details: { provider, provider_reference: payload.provider_reference },
        correlationId
      });
      throw new DomainException(
        ERROR_CODES.UNAUTHORIZED,
        'Invalid payment provider webhook signature.',
        HttpStatus.UNAUTHORIZED
      );
    }

    return this.db.transaction(async (tx) => {
      const payRes = await tx.query<{
        id: string;
        school_id: string;
        fee_item_id: string;
        student_id: string;
        amount: string;
        state: PaymentState;
        initiated_by: string;
      }>('SELECT * FROM payments WHERE provider_reference = $1 FOR UPDATE', [
        payload.provider_reference
      ]);
      const pay = payRes.rows[0];
      if (!pay) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Payment reference not found.', HttpStatus.NOT_FOUND);
      }

      // Idempotent webhook replay check
      if (pay.state !== 'PENDING') {
        const existingRcpt = await tx.query('SELECT * FROM receipts WHERE payment_id = $1', [pay.id]);
        return {
          idempotent_replay: true,
          payment: pay,
          receipt: existingRcpt.rows[0] ?? null
        };
      }

      const updatedPay = await tx.query(
        `UPDATE payments
         SET state = $2,
             confirmed_at = CASE WHEN $2 = 'SUCCESSFUL' THEN NOW() ELSE NULL END,
             failure_reason = $3,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [pay.id, payload.outcome, payload.failure_reason ?? null]
      );

      let receipt: unknown = null;
      if (payload.outcome === 'SUCCESSFUL') {
        const feeRes = await tx.query<{ amount: string; paid_amount: string; concession_amount: string }>(
          'SELECT amount, paid_amount, concession_amount FROM fee_items WHERE id = $1 FOR UPDATE',
          [pay.fee_item_id]
        );
        const fee = feeRes.rows[0]!;
        const nextPaid = Number(fee.paid_amount) + Number(pay.amount);
        const nextState =
          nextPaid + Number(fee.concession_amount) >= Number(fee.amount) ? 'PAID' : 'PARTIAL';

        await tx.query(
          'UPDATE fee_items SET paid_amount = $2, state = $3, version = version + 1, updated_at = NOW() WHERE id = $1',
          [pay.fee_item_id, nextPaid, nextState]
        );

        const rcptNum = `RCPT-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const rcptRes = await tx.query(
          `INSERT INTO receipts (school_id, payment_id, receipt_number, amount, issued_by)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING *`,
          [pay.school_id, pay.id, rcptNum, Number(pay.amount), pay.initiated_by]
        );
        receipt = rcptRes.rows[0];
      }

      await this.audit.recordAudit(
        {
          schoolId: pay.school_id,
          actorId: pay.initiated_by,
          actorRole: 'SYSTEM_WEBHOOK',
          action: `PAYMENT_WEBHOOK_${payload.outcome}`,
          module: 'Fees & Finance',
          recordType: 'payment',
          recordId: pay.id,
          updatedSummary: { provider, provider_reference: payload.provider_reference, outcome: payload.outcome },
          correlationId
        },
        tx
      );

      return {
        idempotent_replay: false,
        payment: updatedPay.rows[0],
        receipt
      };
    });
  }

  async requestConcessionOrRefund(
    auth: AuthenticatedContext,
    payload: {
      fee_item_id: string;
      payment_id?: string;
      request_type: 'CONCESSION' | 'REFUND';
      amount: number;
      reason: string;
    },
    correlationId: string
  ) {
    const threshold = await this.scope.getPolicyValue<{ admin_max_amount: number }>(
      auth.schoolId,
      'approval_financial_threshold',
      { admin_max_amount: 5000 }
    );
    const assignedRole = payload.amount > threshold.admin_max_amount ? 'DIRECTOR' : 'ADMINISTRATOR';

    return this.db.transaction(async (tx) => {
      const reqRes = await tx.query<{ id: string }>(
        `INSERT INTO concession_refund_requests (
          school_id, fee_item_id, payment_id, request_type, amount, reason, state, requested_by
        ) VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', $7)
        RETURNING *`,
        [
          auth.schoolId,
          payload.fee_item_id,
          payload.payment_id ?? null,
          payload.request_type,
          payload.amount,
          payload.reason,
          auth.userId
        ]
      );
      const reqRow = reqRes.rows[0]!;

      const approvalRes = await tx.query<{ id: string }>(
        `INSERT INTO approval_requests (
          school_id, category, source_record_type, source_record_id, requested_by,
          assigned_approver_role, amount_involved, summary, state
        ) VALUES ($1, $2, 'concession_refund_request', $3, $4, $5, $6, $7, 'PENDING')
        RETURNING id`,
        [
          auth.schoolId,
          payload.request_type === 'CONCESSION' ? 'FEE_CONCESSION' : 'FEE_REFUND',
          reqRow.id,
          auth.userId,
          assignedRole,
          payload.amount,
          `${payload.request_type} request (₹${payload.amount}): ${payload.reason}`
        ]
      );
      await tx.query(
        `INSERT INTO approval_events (approval_request_id, actor_id, action, remarks)
         VALUES ($1, $2, 'SUBMITTED', $3)`,
        [approvalRes.rows[0]!.id, auth.userId, payload.reason]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `${payload.request_type}_REQUESTED`,
          module: 'Fees & Finance',
          recordType: 'concession_refund_request',
          recordId: reqRow.id,
          updatedSummary: payload,
          correlationId
        },
        tx
      );
      return { ...reqRow, approval_request_id: approvalRes.rows[0]!.id };
    });
  }

  async listConcessionsAndRefunds(schoolId: string) {
    const res = await this.db.query(
      `SELECT cr.*, fi.category AS fee_category, fi.amount AS fee_amount,
              st.display_name AS student_name, st.student_number,
              u.display_name AS requested_by_name
       FROM concession_refund_requests cr
       JOIN fee_items fi ON fi.id = cr.fee_item_id
       JOIN students st ON st.id = fi.student_id
       JOIN users u ON u.id = cr.requested_by
       WHERE cr.school_id = $1
       ORDER BY cr.created_at DESC`,
      [schoolId]
    );
    return res.rows;
  }

  async listExpenses(schoolId: string) {
    const res = await this.db.query(
      `SELECT e.*, u.display_name AS created_by_name
       FROM expenses e
       JOIN users u ON u.id = e.created_by
       WHERE e.school_id = $1
       ORDER BY e.expense_date DESC, e.created_at DESC`,
      [schoolId]
    );
    return res.rows;
  }

  async createExpense(
    auth: AuthenticatedContext,
    payload: { category: string; amount: number; expense_date: string; description: string },
    correlationId: string
  ) {
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);
    const threshold = await this.scope.getPolicyValue<{ admin_max_amount: number }>(
      auth.schoolId,
      'approval_financial_threshold',
      { admin_max_amount: 5000 }
    );
    const assignedRole = payload.amount > threshold.admin_max_amount ? 'DIRECTOR' : 'ADMINISTRATOR';

    return this.db.transaction(async (tx) => {
      const expRes = await tx.query<{ id: string }>(
        `INSERT INTO expenses (school_id, session_id, category, amount, expense_date, description, state, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', $7)
         RETURNING *`,
        [
          auth.schoolId,
          sessionId,
          payload.category,
          payload.amount,
          payload.expense_date,
          payload.description,
          auth.userId
        ]
      );
      const expense = expRes.rows[0]!;

      const appRes = await tx.query<{ id: string }>(
        `INSERT INTO approval_requests (
          school_id, category, source_record_type, source_record_id, requested_by,
          assigned_approver_role, amount_involved, summary, state
        ) VALUES ($1, 'EXPENSE_APPROVAL', 'expense', $2, $3, $4, $5, $6, 'PENDING')
        RETURNING id`,
        [
          auth.schoolId,
          expense.id,
          auth.userId,
          assignedRole,
          payload.amount,
          `Expense: ${payload.category} (₹${payload.amount}) - ${payload.description}`
        ]
      );
      await tx.query(
        `INSERT INTO approval_events (approval_request_id, actor_id, action, remarks)
         VALUES ($1, $2, 'SUBMITTED', $3)`,
        [appRes.rows[0]!.id, auth.userId, payload.description]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'EXPENSE_CREATED',
          module: 'Fees & Finance',
          recordType: 'expense',
          recordId: expense.id,
          updatedSummary: payload,
          correlationId
        },
        tx
      );
      return { ...expense, approval_request_id: appRes.rows[0]!.id };
    });
  }
}
