import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES, RecordStatus } from '@smart-school/contracts';
import { AccessScopeService } from '../../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../../common/http-envelope';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class StaffService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async listStaff(
    auth: AuthenticatedContext,
    filters: { category?: string; status?: string; q?: string } = {}
  ) {
    const clauses = ['s.school_id = $1'];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    if (filters.category) {
      clauses.push(`s.staff_category = $${idx++}`);
      params.push(filters.category);
    }
    if (filters.status) {
      clauses.push(`s.status = $${idx++}`);
      params.push(filters.status);
    } else {
      clauses.push(`s.status <> 'ARCHIVED'`);
    }
    if (filters.q) {
      clauses.push(`(s.display_name ILIKE $${idx} OR s.employee_code ILIKE $${idx})`);
      params.push(`%${filters.q}%`);
      idx++;
    }

    const res = await this.db.query(
      `SELECT s.*,
              u.email AS account_email, u.status AS account_status,
              COUNT(DISTINCT ta.id) FILTER (WHERE ta.is_active = TRUE)::int AS active_assignments_count,
              COUNT(DISTINCT te.id)::int AS timetable_periods_count
       FROM staff s
       LEFT JOIN users u ON u.id = s.user_id
       LEFT JOIN teacher_assignments ta ON ta.staff_id = s.id AND ta.is_active = TRUE
       LEFT JOIN timetable_versions tv ON tv.school_id = s.school_id AND tv.state = 'PUBLISHED'
       LEFT JOIN timetable_entries te ON te.teacher_id = s.id AND te.version_id = tv.id
       WHERE ${clauses.join(' AND ')}
       GROUP BY s.id, u.email, u.status
       ORDER BY s.staff_category ASC, s.display_name ASC`,
      params
    );
    return res.rows;
  }

  async createStaff(
    auth: AuthenticatedContext,
    payload: {
      employee_code: string;
      display_name: string;
      staff_category: 'TEACHER' | 'NON_TEACHING';
      designation: string;
      department?: string;
      joining_date?: string;
      qualification?: string;
    },
    correlationId: string
  ) {
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO staff (
        school_id, employee_code, display_name, staff_category, designation,
        department, joining_date, qualification, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        auth.schoolId,
        payload.employee_code,
        payload.display_name,
        payload.staff_category,
        payload.designation,
        payload.department ?? null,
        payload.joining_date ?? null,
        payload.qualification ?? null,
        auth.userId
      ]
    );
    const created = res.rows[0]!;
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'STAFF_CREATED',
      module: 'Teachers & Staff',
      recordType: 'staff',
      recordId: created.id,
      updatedSummary: { employee_code: payload.employee_code, category: payload.staff_category },
      correlationId
    });
    return created;
  }

  async updateStaff(
    auth: AuthenticatedContext,
    staffId: string,
    payload: {
      display_name?: string;
      designation?: string;
      department?: string;
      qualification?: string;
    },
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE staff
       SET display_name = COALESCE($3, display_name),
           designation = COALESCE($4, designation),
           department = COALESCE($5, department),
           qualification = COALESCE($6, qualification),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [
        staffId,
        auth.schoolId,
        payload.display_name ?? null,
        payload.designation ?? null,
        payload.department ?? null,
        payload.qualification ?? null
      ]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Staff record not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'STAFF_UPDATED',
      module: 'Teachers & Staff',
      recordType: 'staff',
      recordId: staffId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async updateStaffStatus(
    auth: AuthenticatedContext,
    staffId: string,
    status: RecordStatus,
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE staff
       SET status = $3,
           archived_at = CASE WHEN $3 = 'ARCHIVED' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [staffId, auth.schoolId, status]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Staff record not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `STAFF_STATUS_${status}`,
      module: 'Teachers & Staff',
      recordType: 'staff',
      recordId: staffId,
      updatedSummary: { status },
      correlationId
    });
    return res.rows[0];
  }

  async listStaffAttendance(schoolId: string, date?: string) {
    const targetDate = date ?? new Date().toISOString().slice(0, 10);
    const res = await this.db.query(
      `SELECT sar.*, s.display_name, s.employee_code, s.staff_category
       FROM staff_attendance_records sar
       JOIN staff s ON s.id = sar.staff_id
       WHERE sar.school_id = $1 AND sar.date = $2
       ORDER BY s.display_name ASC`,
      [schoolId, targetDate]
    );
    return res.rows;
  }

  async recordStaffAttendance(
    auth: AuthenticatedContext,
    payload: {
      staff_id: string;
      date: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE';
      remarks?: string;
    },
    correlationId: string
  ) {
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO staff_attendance_records (school_id, staff_id, session_id, date, status, remarks, recorded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (staff_id, date)
       DO UPDATE SET status = $5, remarks = $6, recorded_by = $7, updated_at = NOW()
       RETURNING *`,
      [
        auth.schoolId,
        payload.staff_id,
        sessionId,
        payload.date,
        payload.status,
        payload.remarks ?? null,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'STAFF_ATTENDANCE_RECORDED',
      module: 'Teachers & Staff',
      recordType: 'staff_attendance',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async listLeaveRequests(auth: AuthenticatedContext) {
    const clauses = ['slr.school_id = $1'];
    const params: unknown[] = [auth.schoolId];
    if (auth.role === 'TEACHER') {
      clauses.push('slr.staff_id = $2');
      params.push(auth.staffId ?? '00000000-0000-0000-0000-000000000000');
    }
    const res = await this.db.query(
      `SELECT slr.*, s.display_name AS staff_name, s.employee_code
       FROM staff_leave_requests slr
       JOIN staff s ON s.id = slr.staff_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY slr.created_at DESC`,
      params
    );
    return res.rows;
  }

  async submitLeaveRequest(
    auth: AuthenticatedContext,
    payload: { staff_id?: string; starts_on: string; ends_on: string; leave_type: string; reason: string },
    correlationId: string
  ) {
    const staffId = auth.role === 'TEACHER' ? auth.staffId : payload.staff_id ?? auth.staffId;
    if (!staffId) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Staff profile ID is required to submit a leave request.',
        HttpStatus.BAD_REQUEST,
        'staff_id'
      );
    }
    if (payload.ends_on < payload.starts_on) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Leave end date cannot precede start date.',
        HttpStatus.BAD_REQUEST,
        'ends_on'
      );
    }
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);

    return this.db.transaction(async (tx) => {
      const leaveRes = await tx.query<{ id: string }>(
        `INSERT INTO staff_leave_requests (
          school_id, staff_id, session_id, starts_on, ends_on, leave_type, reason, state, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING', $8)
        RETURNING *`,
        [
          auth.schoolId,
          staffId,
          sessionId,
          payload.starts_on,
          payload.ends_on,
          payload.leave_type,
          payload.reason,
          auth.userId
        ]
      );
      const leave = leaveRes.rows[0]!;

      // Route to centralized Approvals module without duplicating leave details
      const approvalRes = await tx.query<{ id: string }>(
        `INSERT INTO approval_requests (
          school_id, category, source_record_type, source_record_id, requested_by,
          assigned_approver_role, summary, state
        ) VALUES ($1, 'STAFF_LEAVE', 'staff_leave_request', $2, $3, 'DIRECTOR', $4, 'PENDING')
        RETURNING id`,
        [
          auth.schoolId,
          leave.id,
          auth.userId,
          `Staff leave request (${payload.leave_type}: ${payload.starts_on} to ${payload.ends_on})`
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
          action: 'STAFF_LEAVE_REQUESTED',
          module: 'Teachers & Staff',
          recordType: 'staff_leave_request',
          recordId: leave.id,
          updatedSummary: payload,
          correlationId
        },
        tx
      );
      return { ...leave, approval_request_id: approvalRes.rows[0]!.id };
    });
  }

  async listDuties(schoolId: string) {
    const res = await this.db.query(
      `SELECT sd.*, s.display_name AS staff_name
       FROM staff_duties sd
       JOIN staff s ON s.id = sd.staff_id
       WHERE sd.school_id = $1
       ORDER BY sd.created_at DESC`,
      [schoolId]
    );
    return res.rows;
  }

  async createDuty(
    auth: AuthenticatedContext,
    payload: { staff_id: string; title: string; description?: string; duty_date?: string },
    correlationId: string
  ) {
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO staff_duties (school_id, staff_id, session_id, title, description, duty_date, assigned_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        auth.schoolId,
        payload.staff_id,
        sessionId,
        payload.title,
        payload.description ?? null,
        payload.duty_date ?? null,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'STAFF_DUTY_ASSIGNED',
      module: 'Teachers & Staff',
      recordType: 'staff_duty',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }
}
