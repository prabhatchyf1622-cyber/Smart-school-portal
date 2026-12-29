import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  AttendanceStatus,
  ERROR_CODES,
  PublicationState
} from '@smart-school/contracts';
import { AccessScopeService } from '../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../common/http-envelope';
import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit/audit.service';

@Injectable()
export class AcademicService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  // =========================================================================
  // B1. STUDENT ATTENDANCE MANAGEMENT (NOT_SUBMITTED !== ABSENT)
  // =========================================================================

  async getAttendance(
    auth: AuthenticatedContext,
    filters: { date?: string; section_id?: string; student_id?: string } = {}
  ) {
    const date = filters.date ?? new Date().toISOString().slice(0, 10);
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);

    if (auth.role === 'STUDENT' || auth.role === 'PARENT') {
      const targetStudentId =
        auth.role === 'STUDENT'
          ? auth.studentId!
          : filters.student_id ??
            (await this.scope.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId))[0];
      if (!targetStudentId) {
        return { date, records: [], summary: null, correction_requests: [] };
      }
      await this.scope.assertStudentDataAccess(auth, targetStudentId);

      const recordsRes = await this.db.query<{ status: string }>(
        `SELECT ar.*, e.student_id, sec.name AS section_name, c.name AS class_name
         FROM attendance_records ar
         JOIN enrollments e ON e.id = ar.enrollment_id
         JOIN sections sec ON sec.id = ar.section_id
         JOIN classes c ON c.id = sec.class_id
         WHERE ar.school_id = $1 AND e.student_id = $2 AND ar.session_id = $3
         ORDER BY ar.date DESC
         LIMIT 60`,
        [auth.schoolId, targetStudentId, sessionId]
      );
      const reqRes = await this.db.query(
        `SELECT * FROM attendance_correction_requests
         WHERE school_id = $1 AND student_id = $2
         ORDER BY created_at DESC LIMIT 20`,
        [auth.schoolId, targetStudentId]
      );

      const counts = { PRESENT: 0, ABSENT: 0, LATE: 0, LEAVE: 0 };
      for (const r of recordsRes.rows) {
        if (r.status in counts) {
          counts[r.status as keyof typeof counts] += 1;
        }
      }
      return {
        date,
        student_id: targetStudentId,
        records: recordsRes.rows,
        summary: {
          total_recorded_days: recordsRes.rows.length,
          ...counts,
          attendance_percentage:
            recordsRes.rows.length > 0
              ? Number((((counts.PRESENT + counts.LATE) / recordsRes.rows.length) * 100).toFixed(1))
              : null
        },
        correction_requests: reqRes.rows
      };
    }

    if (filters.section_id) {
      await this.scope.assertTeacherSectionAccess(auth, filters.section_id);
    }

    const sectionClauses = ['sec.school_id = $1', 'sec.session_id = $2', "sec.status = 'ACTIVE'"];
    const params: unknown[] = [auth.schoolId, sessionId, date];
    let idx = 4;
    if (filters.section_id) {
      sectionClauses.push(`sec.id = $${idx++}`);
      params.push(filters.section_id);
    } else if (auth.role === 'TEACHER') {
      const assigned = await this.scope.getTeacherAssignedSectionIds(auth.schoolId, auth.staffId);
      if (assigned.length === 0) {
        return { date, sections: [], roster: [], correction_requests: [] };
      }
      sectionClauses.push(`sec.id = ANY($${idx++}::uuid[])`);
      params.push(assigned);
    }

    const sectionsSummaryRes = await this.db.query(
      `SELECT sec.id AS section_id, sec.name AS section_name, c.name AS class_name,
              COUNT(e.id)::int AS total_students,
              COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT')::int AS present_count,
              COUNT(ar.id) FILTER (WHERE ar.status = 'ABSENT')::int AS absent_count,
              COUNT(ar.id) FILTER (WHERE ar.status = 'LATE')::int AS late_count,
              COUNT(ar.id) FILTER (WHERE ar.status = 'LEAVE')::int AS leave_count,
              (COUNT(e.id) - COUNT(ar.id))::int AS not_submitted_count
       FROM sections sec
       JOIN classes c ON c.id = sec.class_id
       LEFT JOIN enrollments e ON e.section_id = sec.id AND e.session_id = sec.session_id AND e.state = 'ACTIVE'
       LEFT JOIN attendance_records ar ON ar.enrollment_id = e.id AND ar.date = $3
       WHERE ${sectionClauses.join(' AND ')}
       GROUP BY sec.id, sec.name, c.name, c.display_order
       ORDER BY c.display_order ASC, sec.name ASC`,
      params
    );

    const sectionsWithPct = sectionsSummaryRes.rows.map((row) => {
      const total = Number(row.total_students);
      const submitted = total - Number(row.not_submitted_count);
      const present = Number(row.present_count);
      return {
        ...row,
        submission_state: submitted === 0 && total > 0 ? 'NOT_SUBMITTED' : 'SUBMITTED',
        attendance_percentage:
          submitted > 0 ? Number(((present / submitted) * 100).toFixed(1)) : null
      };
    });

    let roster: unknown[] = [];
    if (filters.section_id) {
      const rosterRes = await this.db.query(
        `SELECT e.id AS enrollment_id, e.roll_number, st.id AS student_id, st.student_number,
                st.display_name, ar.id AS attendance_record_id, ar.status,
                COALESCE(ar.submission_state, 'NOT_SUBMITTED') AS submission_state,
                ar.remarks, ar.submitted_at
         FROM enrollments e
         JOIN students st ON st.id = e.student_id
         LEFT JOIN attendance_records ar ON ar.enrollment_id = e.id AND ar.date = $2
         WHERE e.school_id = $1 AND e.section_id = $3 AND e.session_id = $4 AND e.state = 'ACTIVE'
         ORDER BY e.roll_number ASC, st.display_name ASC`,
        [auth.schoolId, date, filters.section_id, sessionId]
      );
      roster = rosterRes.rows;
    }

    const corrRes = await this.db.query(
      `SELECT acr.*, st.display_name AS student_name
       FROM attendance_correction_requests acr
       JOIN students st ON st.id = acr.student_id
       WHERE acr.school_id = $1
       ORDER BY acr.created_at DESC LIMIT 30`,
      [auth.schoolId]
    );

    return {
      date,
      sections: sectionsWithPct,
      roster,
      correction_requests: corrRes.rows
    };
  }

  async submitAttendance(
    auth: AuthenticatedContext,
    payload: {
      section_id: string;
      session_id: string;
      date: string;
      entries: Array<{ enrollment_id: string; status: AttendanceStatus; remarks?: string }>;
    },
    correlationId: string
  ) {
    await this.scope.assertTeacherSectionAccess(auth, payload.section_id);

    const policy = await this.scope.getPolicyValue<{ enabled?: boolean }>(
      auth.schoolId,
      'attendance_teacher_edit_after_submit',
      { enabled: true }
    );

    return this.db.transaction(async (tx) => {
      const results: unknown[] = [];
      for (const entry of payload.entries) {
        const enr = await tx.query<{ id: string }>(
          `SELECT id FROM enrollments
           WHERE id = $1 AND school_id = $2 AND section_id = $3 AND session_id = $4 AND state = 'ACTIVE'`,
          [entry.enrollment_id, auth.schoolId, payload.section_id, payload.session_id]
        );
        if (!enr.rows[0]) {
          throw new DomainException(
            ERROR_CODES.VALIDATION_ERROR,
            `Enrollment ${entry.enrollment_id} does not belong to the specified active section/session.`,
            HttpStatus.BAD_REQUEST
          );
        }

        const existing = await tx.query<{ id: string }>(
          'SELECT id FROM attendance_records WHERE enrollment_id = $1 AND date = $2',
          [entry.enrollment_id, payload.date]
        );
        if (existing.rows[0] && auth.role === 'TEACHER' && !policy.enabled) {
          throw new DomainException(
            ERROR_CODES.FORBIDDEN,
            'School policy requires an attendance correction request after submission.',
            HttpStatus.FORBIDDEN
          );
        }

        const saved = await tx.query(
          `INSERT INTO attendance_records (
            school_id, enrollment_id, section_id, session_id, date, status, submission_state, remarks, recorded_by
          ) VALUES ($1, $2, $3, $4, $5, $6, 'SUBMITTED', $7, $8)
          ON CONFLICT (enrollment_id, date)
          DO UPDATE SET
            status = $6,
            submission_state = CASE WHEN attendance_records.id IS NOT NULL THEN 'CORRECTED' ELSE 'SUBMITTED' END,
            remarks = $7,
            corrected_by = $8,
            corrected_at = NOW(),
            updated_at = NOW()
          RETURNING *`,
          [
            auth.schoolId,
            entry.enrollment_id,
            payload.section_id,
            payload.session_id,
            payload.date,
            entry.status,
            entry.remarks ?? null,
            auth.userId
          ]
        );
        results.push(saved.rows[0]);
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'ATTENDANCE_SUBMITTED',
          module: 'Attendance',
          recordType: 'section_attendance',
          recordId: `${payload.section_id}:${payload.date}`,
          updatedSummary: { count: results.length, date: payload.date },
          correlationId
        },
        tx
      );
      return { submitted_count: results.length, records: results };
    });
  }

  async requestAttendanceCorrection(
    auth: AuthenticatedContext,
    payload: { attendance_record_id: string; requested_status: AttendanceStatus; reason: string },
    correlationId: string
  ) {
    if (auth.role === 'STUDENT') {
      const pol = await this.scope.getPolicyValue<{ enabled?: boolean }>(
        auth.schoolId,
        'consumer_student_attendance_request',
        { enabled: true }
      );
      if (!pol.enabled) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Student attendance correction requests are disabled by school policy.',
          HttpStatus.FORBIDDEN
        );
      }
    }

    const recRes = await this.db.query<{
      id: string;
      student_id: string;
      section_id: string;
      status: string;
    }>(
      `SELECT ar.id, e.student_id, ar.section_id, ar.status
       FROM attendance_records ar
       JOIN enrollments e ON e.id = ar.enrollment_id
       WHERE ar.id = $1 AND ar.school_id = $2`,
      [payload.attendance_record_id, auth.schoolId]
    );
    const rec = recRes.rows[0];
    if (!rec) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Attendance record not found.', HttpStatus.NOT_FOUND);
    }

    await this.scope.assertStudentDataAccess(auth, rec.student_id);

    const created = await this.db.transaction(async (tx) => {
      const reqRes = await tx.query<{ id: string }>(
        `INSERT INTO attendance_correction_requests (
          school_id, attendance_record_id, student_id, requested_by, requested_status, reason, state
        ) VALUES ($1, $2, $3, $4, $5, $6, 'PENDING')
        RETURNING *`,
        [
          auth.schoolId,
          rec.id,
          rec.student_id,
          auth.userId,
          payload.requested_status,
          payload.reason
        ]
      );
      await tx.query(
        `UPDATE attendance_records SET submission_state = 'CORRECTION_REQUESTED', updated_at = NOW() WHERE id = $1`,
        [rec.id]
      );
      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'ATTENDANCE_CORRECTION_REQUESTED',
          module: 'Attendance',
          recordType: 'attendance_correction_request',
          recordId: reqRes.rows[0]!.id,
          previousSummary: { status: rec.status },
          updatedSummary: { requested_status: payload.requested_status, reason: payload.reason },
          correlationId
        },
        tx
      );
      return reqRes.rows[0];
    });
    return created;
  }

  async decideAttendanceCorrection(
    auth: AuthenticatedContext,
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
    remarks: string,
    correlationId: string
  ) {
    return this.db.transaction(async (tx) => {
      const reqRes = await tx.query<{
        id: string;
        attendance_record_id: string;
        requested_status: AttendanceStatus;
        state: string;
      }>(
        'SELECT * FROM attendance_correction_requests WHERE id = $1 AND school_id = $2 FOR UPDATE',
        [requestId, auth.schoolId]
      );
      const reqRow = reqRes.rows[0];
      if (!reqRow) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Correction request not found.', HttpStatus.NOT_FOUND);
      }
      if (reqRow.state !== 'PENDING') {
        throw new DomainException(
          ERROR_CODES.INVALID_STATE_TRANSITION,
          'Correction request has already been decided.',
          HttpStatus.CONFLICT
        );
      }

      const updatedReq = await tx.query(
        `UPDATE attendance_correction_requests
         SET state = $3, decided_by = $4, decision_remarks = $5, decided_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND school_id = $2
         RETURNING *`,
        [requestId, auth.schoolId, decision, auth.userId, remarks]
      );

      if (decision === 'APPROVED') {
        await tx.query(
          `UPDATE attendance_records
           SET status = $2, submission_state = 'CORRECTED', corrected_by = $3, corrected_at = NOW(), updated_at = NOW()
           WHERE id = $1`,
          [reqRow.attendance_record_id, reqRow.requested_status, auth.userId]
        );
      } else {
        await tx.query(
          `UPDATE attendance_records SET submission_state = 'SUBMITTED', updated_at = NOW() WHERE id = $1`,
          [reqRow.attendance_record_id]
        );
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `ATTENDANCE_CORRECTION_${decision}`,
          module: 'Attendance',
          recordType: 'attendance_correction_request',
          recordId: requestId,
          updatedSummary: { decision, remarks },
          correlationId
        },
        tx
      );
      return updatedReq.rows[0];
    });
  }

  // =========================================================================
  // B2. DIGITAL CLASS REGISTER (LINKS HOMEWORK WITHOUT DUPLICATING)
  // =========================================================================

  async listClassRegister(auth: AuthenticatedContext, sectionId?: string) {
    const clauses = ['cre.school_id = $1'];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    if (sectionId) {
      await this.scope.assertTeacherSectionAccess(auth, sectionId);
      clauses.push(`cre.section_id = $${idx++}`);
      params.push(sectionId);
    } else if (auth.role === 'TEACHER') {
      const assigned = await this.scope.getTeacherAssignedSectionIds(auth.schoolId, auth.staffId);
      if (assigned.length === 0) return [];
      clauses.push(`cre.section_id = ANY($${idx++}::uuid[])`);
      params.push(assigned);
    }

    const res = await this.db.query(
      `SELECT cre.*, sec.name AS section_name, c.name AS class_name,
              sub.name AS subject_name, st.display_name AS teacher_name,
              hw.title AS linked_homework_title, hw.publication_state AS linked_homework_state
       FROM class_register_entries cre
       JOIN sections sec ON sec.id = cre.section_id
       JOIN classes c ON c.id = sec.class_id
       JOIN subjects sub ON sub.id = cre.subject_id
       JOIN staff st ON st.id = cre.teacher_id
       LEFT JOIN homework hw ON hw.id = cre.homework_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY cre.entry_date DESC, cre.created_at DESC`,
      params
    );
    return res.rows;
  }

  async submitClassRegister(
    auth: AuthenticatedContext,
    payload: {
      section_id: string;
      subject_id: string;
      session_id?: string;
      entry_date: string;
      topics_covered: string;
      classwork_summary: string;
      homework_id?: string;
    },
    correlationId: string
  ) {
    await this.scope.assertTeacherSectionAccess(auth, payload.section_id, payload.subject_id);
    const sessionId = payload.session_id ?? (await this.scope.getActiveSessionId(auth.schoolId));
    const teacherId = auth.staffId;
    if (!teacherId) {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Only staff teachers may submit digital class register entries.',
        HttpStatus.FORBIDDEN
      );
    }

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO class_register_entries (
        school_id, session_id, section_id, subject_id, teacher_id, entry_date,
        topics_covered, classwork_summary, homework_id, status, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'SUBMITTED', $10)
      ON CONFLICT (section_id, subject_id, entry_date)
      DO UPDATE SET topics_covered = $7, classwork_summary = $8, homework_id = $9, updated_at = NOW()
      RETURNING *`,
      [
        auth.schoolId,
        sessionId,
        payload.section_id,
        payload.subject_id,
        teacherId,
        payload.entry_date,
        payload.topics_covered,
        payload.classwork_summary,
        payload.homework_id ?? null,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'CLASS_REGISTER_SUBMITTED',
      module: 'Digital Class Register',
      recordType: 'class_register_entry',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  // =========================================================================
  // B3. HOMEWORK & 32.9 STUDY MATERIALS
  // =========================================================================

  async listHomework(auth: AuthenticatedContext, sectionId?: string, studentId?: string) {
    const clauses = ['hw.school_id = $1', "hw.publication_state <> 'ARCHIVED'"];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    if (auth.role === 'STUDENT' || auth.role === 'PARENT') {
      clauses.push(`hw.publication_state = 'PUBLISHED'`);
      const targetStudentId =
        auth.role === 'STUDENT'
          ? auth.studentId!
          : studentId ?? (await this.scope.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId))[0];
      if (!targetStudentId) return [];
      await this.scope.assertStudentDataAccess(auth, targetStudentId);
      clauses.push(
        `hw.section_id IN (SELECT section_id FROM enrollments WHERE student_id = $${idx++} AND state = 'ACTIVE')`
      );
      params.push(targetStudentId);
    } else if (auth.role === 'TEACHER') {
      const assigned = await this.scope.getTeacherAssignedSectionIds(auth.schoolId, auth.staffId);
      if (assigned.length === 0) return [];
      clauses.push(`hw.section_id = ANY($${idx++}::uuid[])`);
      params.push(assigned);
    }

    if (sectionId) {
      clauses.push(`hw.section_id = $${idx++}`);
      params.push(sectionId);
    }

    const res = await this.db.query(
      `SELECT hw.*, sec.name AS section_name, c.name AS class_name,
              sub.name AS subject_name, st.display_name AS teacher_name
       FROM homework hw
       JOIN sections sec ON sec.id = hw.section_id
       JOIN classes c ON c.id = sec.class_id
       JOIN subjects sub ON sub.id = hw.subject_id
       JOIN staff st ON st.id = hw.teacher_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY hw.due_at DESC`,
      params
    );
    return res.rows;
  }

  async createHomework(
    auth: AuthenticatedContext,
    payload: {
      section_id: string;
      subject_id: string;
      session_id: string;
      title: string;
      instructions: string;
      due_at: string;
      publish_now: boolean;
    },
    correlationId: string
  ) {
    await this.scope.assertTeacherSectionAccess(auth, payload.section_id, payload.subject_id);
    const teacherId = auth.staffId;
    if (!teacherId && auth.role === 'TEACHER') {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Missing teacher staff record.', HttpStatus.FORBIDDEN);
    }

    // For Director/Admin creating on behalf, look up assigned subject teacher or active staff
    let effectiveTeacherId = teacherId;
    if (!effectiveTeacherId) {
      const ta = await this.db.query<{ staff_id: string }>(
        `SELECT staff_id FROM teacher_assignments
         WHERE school_id = $1 AND section_id = $2 AND is_active = TRUE LIMIT 1`,
        [auth.schoolId, payload.section_id]
      );
      effectiveTeacherId = ta.rows[0]?.staff_id ?? undefined;
      if (!effectiveTeacherId) {
        const anyStaff = await this.db.query<{ id: string }>(
          `SELECT id FROM staff WHERE school_id = $1 AND staff_category = 'TEACHER' LIMIT 1`,
          [auth.schoolId]
        );
        effectiveTeacherId = anyStaff.rows[0]?.id;
      }
    }
    if (!effectiveTeacherId) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'No teacher assigned.', HttpStatus.BAD_REQUEST);
    }

    const pubState: PublicationState = payload.publish_now ? 'PUBLISHED' : 'DRAFT';
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO homework (
        school_id, session_id, section_id, subject_id, teacher_id, title, instructions,
        due_at, publication_state, published_at, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $9 = 'PUBLISHED' THEN NOW() ELSE NULL END, $10)
      RETURNING *`,
      [
        auth.schoolId,
        payload.session_id,
        payload.section_id,
        payload.subject_id,
        effectiveTeacherId,
        payload.title,
        payload.instructions,
        payload.due_at,
        pubState,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `HOMEWORK_CREATED_${pubState}`,
      module: 'Homework',
      recordType: 'homework',
      recordId: res.rows[0]!.id,
      updatedSummary: { title: payload.title, state: pubState },
      correlationId
    });
    return res.rows[0];
  }

  async updateHomework(
    auth: AuthenticatedContext,
    homeworkId: string,
    payload: {
      title?: string;
      instructions?: string;
      due_at?: string;
      publication_state?: PublicationState;
    },
    correlationId: string
  ) {
    const hw = await this.db.query<{ section_id: string; subject_id: string }>(
      'SELECT section_id, subject_id FROM homework WHERE id = $1 AND school_id = $2',
      [homeworkId, auth.schoolId]
    );
    if (!hw.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Homework item not found.', HttpStatus.NOT_FOUND);
    }
    await this.scope.assertTeacherSectionAccess(auth, hw.rows[0].section_id, hw.rows[0].subject_id);

    const publishedAt = payload.publication_state === 'PUBLISHED' ? new Date().toISOString() : null;
    const res = await this.db.query(
      `UPDATE homework
       SET title = COALESCE($3, title),
           instructions = COALESCE($4, instructions),
           due_at = COALESCE($5::timestamptz, due_at),
           publication_state = COALESCE($6, publication_state),
           published_at = COALESCE($7::timestamptz, published_at),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [
        homeworkId,
        auth.schoolId,
        payload.title ?? null,
        payload.instructions ?? null,
        payload.due_at ?? null,
        payload.publication_state ?? null,
        publishedAt
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: payload.publication_state === 'ARCHIVED' ? 'HOMEWORK_ARCHIVED' : 'HOMEWORK_UPDATED',
      module: 'Homework',
      recordType: 'homework',
      recordId: homeworkId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async publishHomework(auth: AuthenticatedContext, homeworkId: string, correlationId: string) {
    const hw = await this.db.query<{ section_id: string; subject_id: string }>(
      'SELECT section_id, subject_id FROM homework WHERE id = $1 AND school_id = $2',
      [homeworkId, auth.schoolId]
    );
    if (!hw.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Homework item not found.', HttpStatus.NOT_FOUND);
    }
    await this.scope.assertTeacherSectionAccess(auth, hw.rows[0].section_id, hw.rows[0].subject_id);

    const res = await this.db.query(
      `UPDATE homework
       SET publication_state = 'PUBLISHED', published_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [homeworkId, auth.schoolId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'HOMEWORK_PUBLISHED',
      module: 'Homework',
      recordType: 'homework',
      recordId: homeworkId,
      correlationId
    });
    return res.rows[0];
  }

  // =========================================================================
  // TEACHER ASSIGNMENTS WORKFLOW (B4 EXCLUDED FROM ADMINISTRATOR!)
  // =========================================================================

  async listAssignments(auth: AuthenticatedContext, studentId?: string) {
    const clauses = ['a.school_id = $1', "a.state <> 'ARCHIVED'"];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    let targetStudentIdForSub: string | null = null;
    if (auth.role === 'STUDENT' || auth.role === 'PARENT') {
      clauses.push(`a.state = 'PUBLISHED'`);
      const targetStudentId =
        auth.role === 'STUDENT'
          ? auth.studentId!
          : studentId ?? (await this.scope.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId))[0];
      if (!targetStudentId) return [];
      await this.scope.assertStudentDataAccess(auth, targetStudentId);
      targetStudentIdForSub = targetStudentId;
      clauses.push(
        `a.section_id IN (SELECT section_id FROM enrollments WHERE student_id = $${idx++} AND state = 'ACTIVE')`
      );
      params.push(targetStudentId);
    } else if (auth.role === 'TEACHER') {
      const assigned = await this.scope.getTeacherAssignedSectionIds(auth.schoolId, auth.staffId);
      if (assigned.length === 0) return [];
      clauses.push(`a.section_id = ANY($${idx++}::uuid[])`);
      params.push(assigned);
    }

    const res = await this.db.query(
      `SELECT a.*, sec.name AS section_name, c.name AS class_name,
              sub.name AS subject_name, st.display_name AS teacher_name
       FROM assignments a
       JOIN sections sec ON sec.id = a.section_id
       JOIN classes c ON c.id = sec.class_id
       JOIN subjects sub ON sub.id = a.subject_id
       JOIN staff st ON st.id = a.teacher_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY a.due_at DESC`,
      params
    );

    if (targetStudentIdForSub && res.rows.length > 0) {
      const ids = res.rows.map((r) => String(r.id));
      const subs = await this.db.query<{
        assignment_id: string;
        state: string;
        marks_awarded: string | null;
        teacher_feedback: string | null;
        feedback_released: boolean;
        submitted_at: string | null;
      }>(
        `SELECT DISTINCT ON (assignment_id)
                assignment_id, state, marks_awarded, teacher_feedback, feedback_released, submitted_at
         FROM assignment_submissions
         WHERE student_id = $1 AND assignment_id = ANY($2::uuid[])
         ORDER BY assignment_id, version DESC`,
        [targetStudentIdForSub, ids]
      );
      const subMap = new Map(subs.rows.map((s) => [s.assignment_id, s]));
      return res.rows.map((row) => {
        const s = subMap.get(String(row.id));
        return {
          ...row,
          submission_state: s?.state ?? 'NOT_SUBMITTED',
          marks_awarded: s?.feedback_released ? s.marks_awarded : null,
          teacher_feedback: s?.feedback_released ? s.teacher_feedback : null,
          submitted_at: s?.submitted_at ?? null
        };
      });
    }

    return res.rows;
  }

  async createAssignment(
    auth: AuthenticatedContext,
    payload: {
      section_id: string;
      subject_id: string;
      session_id: string;
      title: string;
      instructions: string;
      max_marks: number;
      due_at: string;
      allow_late_submission: boolean;
      publish_now: boolean;
    },
    correlationId: string
  ) {
    await this.scope.assertTeacherSectionAccess(auth, payload.section_id, payload.subject_id);
    if (!auth.staffId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Teacher staff link required.', HttpStatus.FORBIDDEN);
    }

    const state: PublicationState = payload.publish_now ? 'PUBLISHED' : 'DRAFT';
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO assignments (
        school_id, session_id, section_id, subject_id, teacher_id, title, instructions,
        max_marks, due_at, allow_late_submission, state, published_at, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CASE WHEN $11 = 'PUBLISHED' THEN NOW() ELSE NULL END, $12)
      RETURNING *`,
      [
        auth.schoolId,
        payload.session_id,
        payload.section_id,
        payload.subject_id,
        auth.staffId,
        payload.title,
        payload.instructions,
        payload.max_marks,
        payload.due_at,
        payload.allow_late_submission,
        state,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `ASSIGNMENT_CREATED_${state}`,
      module: 'Assignments',
      recordType: 'assignment',
      recordId: res.rows[0]!.id,
      updatedSummary: { title: payload.title, state },
      correlationId
    });
    return res.rows[0];
  }

  async updateAssignment(
    auth: AuthenticatedContext,
    assignmentId: string,
    payload: {
      title?: string;
      instructions?: string;
      max_marks?: number;
      due_at?: string;
      allow_late_submission?: boolean;
      state?: PublicationState;
    },
    correlationId: string
  ) {
    const existing = await this.db.query<{ section_id: string; subject_id: string }>(
      'SELECT section_id, subject_id FROM assignments WHERE id = $1 AND school_id = $2',
      [assignmentId, auth.schoolId]
    );
    if (!existing.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Assignment not found.', HttpStatus.NOT_FOUND);
    }
    await this.scope.assertTeacherSectionAccess(
      auth,
      existing.rows[0].section_id,
      existing.rows[0].subject_id
    );

    const publishedAt = payload.state === 'PUBLISHED' ? new Date().toISOString() : null;
    const res = await this.db.query(
      `UPDATE assignments
       SET title = COALESCE($3, title),
           instructions = COALESCE($4, instructions),
           max_marks = COALESCE($5, max_marks),
           due_at = COALESCE($6::timestamptz, due_at),
           allow_late_submission = COALESCE($7, allow_late_submission),
           state = COALESCE($8, state),
           published_at = COALESCE($9::timestamptz, published_at),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [
        assignmentId,
        auth.schoolId,
        payload.title ?? null,
        payload.instructions ?? null,
        payload.max_marks ?? null,
        payload.due_at ?? null,
        payload.allow_late_submission ?? null,
        payload.state ?? null,
        publishedAt
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: payload.state === 'ARCHIVED' ? 'ASSIGNMENT_ARCHIVED' : 'ASSIGNMENT_UPDATED',
      module: 'Assignments',
      recordType: 'assignment',
      recordId: assignmentId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async submitAssignmentWork(
    auth: AuthenticatedContext,
    assignmentId: string,
    payload: { submission_text: string; file_id?: string; is_draft: boolean; student_id?: string },
    correlationId: string
  ) {
    if (auth.role === 'PARENT') {
      const pol = await this.scope.getPolicyValue<{ enabled?: boolean }>(
        auth.schoolId,
        'consumer_parent_assignment_submit',
        { enabled: false }
      );
      if (!pol.enabled) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Parents cannot submit assignments on behalf of students under current school policy.',
          HttpStatus.FORBIDDEN
        );
      }
    }

    const studentId = auth.role === 'STUDENT' ? auth.studentId : payload.student_id;
    if (!studentId) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'Student context required.', HttpStatus.BAD_REQUEST);
    }
    await this.scope.assertStudentDataAccess(auth, studentId);

    const assignRes = await this.db.query<{
      id: string;
      section_id: string;
      state: string;
      due_at: string;
      allow_late_submission: boolean;
    }>(
      'SELECT * FROM assignments WHERE id = $1 AND school_id = $2',
      [assignmentId, auth.schoolId]
    );
    const assign = assignRes.rows[0];
    if (!assign || assign.state !== 'PUBLISHED') {
      throw new DomainException(
        ERROR_CODES.NOT_FOUND,
        'Published assignment not found.',
        HttpStatus.NOT_FOUND
      );
    }

    const enr = await this.db.query<{ id: string }>(
      `SELECT id FROM enrollments
       WHERE school_id = $1 AND student_id = $2 AND section_id = $3 AND state = 'ACTIVE'`,
      [auth.schoolId, studentId, assign.section_id]
    );
    if (!enr.rows[0]) {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Student is not enrolled in this assignment section.',
        HttpStatus.FORBIDDEN
      );
    }

    const isLate = Date.now() > new Date(assign.due_at).getTime();
    if (isLate && !assign.allow_late_submission && !payload.is_draft) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Assignment submission deadline has passed and late submissions are disabled.',
        HttpStatus.BAD_REQUEST
      );
    }

    const prevRes = await this.db.query<{ max_ver: number; has_final: boolean }>(
      `SELECT COALESCE(MAX(version), 0)::int AS max_ver,
              BOOL_OR(state IN ('SUBMITTED', 'LATE', 'GRADED')) AS has_final
       FROM assignment_submissions
       WHERE assignment_id = $1 AND student_id = $2`,
      [assignmentId, studentId]
    );
    if (prevRes.rows[0]?.has_final && !payload.is_draft) {
      throw new DomainException(
        ERROR_CODES.DUPLICATE_OPERATION,
        'A final assignment submission already exists for this student.',
        HttpStatus.CONFLICT
      );
    }

    const nextVersion = Number(prevRes.rows[0]?.max_ver ?? 0) + 1;
    const subState = payload.is_draft ? 'DRAFT' : isLate ? 'LATE' : 'SUBMITTED';

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO assignment_submissions (
        school_id, assignment_id, student_id, version, submission_text, file_id,
        state, submitted_by, submitted_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CASE WHEN $7 = 'DRAFT' THEN NULL ELSE NOW() END)
      RETURNING *`,
      [
        auth.schoolId,
        assignmentId,
        studentId,
        nextVersion,
        payload.submission_text,
        payload.file_id ?? null,
        subState,
        auth.userId
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `ASSIGNMENT_SUBMISSION_${subState}`,
      module: 'Assignments',
      recordType: 'assignment_submission',
      recordId: res.rows[0]!.id,
      updatedSummary: { assignment_id: assignmentId, student_id: studentId, version: nextVersion },
      correlationId
    });
    return res.rows[0];
  }

  async listAssignmentSubmissions(auth: AuthenticatedContext, assignmentId: string) {
    const assign = await this.db.query<{ section_id: string; subject_id: string }>(
      'SELECT section_id, subject_id FROM assignments WHERE id = $1 AND school_id = $2',
      [assignmentId, auth.schoolId]
    );
    if (!assign.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Assignment not found.', HttpStatus.NOT_FOUND);
    }

    if (auth.role === 'TEACHER') {
      await this.scope.assertTeacherSectionAccess(
        auth,
        assign.rows[0].section_id,
        assign.rows[0].subject_id
      );
    }

    const clauses = ['asub.assignment_id = $1', 'asub.school_id = $2'];
    const params: unknown[] = [assignmentId, auth.schoolId];
    if (auth.role === 'STUDENT') {
      clauses.push('asub.student_id = $3');
      params.push(auth.studentId ?? '00000000-0000-0000-0000-000000000000');
    }

    const res = await this.db.query(
      `SELECT asub.*, st.display_name AS student_name, st.student_number
       FROM assignment_submissions asub
       JOIN students st ON st.id = asub.student_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY asub.created_at DESC`,
      params
    );
    return res.rows;
  }

  async gradeSubmission(
    auth: AuthenticatedContext,
    submissionId: string,
    payload: {
      marks_awarded: number;
      teacher_feedback: string;
      state: 'GRADED' | 'RETURNED' | 'CORRECTION_REQUIRED';
      release_feedback: boolean;
    },
    correlationId: string
  ) {
    const sub = await this.db.query<{
      id: string;
      section_id: string;
      subject_id: string;
      max_marks: number;
    }>(
      `SELECT asub.id, a.section_id, a.subject_id, a.max_marks
       FROM assignment_submissions asub
       JOIN assignments a ON a.id = asub.assignment_id
       WHERE asub.id = $1 AND asub.school_id = $2`,
      [submissionId, auth.schoolId]
    );
    if (!sub.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Submission not found.', HttpStatus.NOT_FOUND);
    }
    await this.scope.assertTeacherSectionAccess(auth, sub.rows[0].section_id, sub.rows[0].subject_id);
    if (payload.marks_awarded > Number(sub.rows[0].max_marks)) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        `Marks awarded cannot exceed assignment max marks (${sub.rows[0].max_marks}).`,
        HttpStatus.BAD_REQUEST,
        'marks_awarded'
      );
    }

    const updated = await this.db.query(
      `UPDATE assignment_submissions
       SET state = $3,
           marks_awarded = $4,
           teacher_feedback = $5,
           feedback_released = $6,
           graded_by = $7,
           graded_at = NOW(),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [
        submissionId,
        auth.schoolId,
        payload.state,
        payload.marks_awarded,
        payload.teacher_feedback,
        payload.release_feedback,
        auth.userId
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'ASSIGNMENT_SUBMISSION_GRADED',
      module: 'Assignments',
      recordType: 'assignment_submission',
      recordId: submissionId,
      updatedSummary: payload,
      correlationId
    });
    return updated.rows[0];
  }

  async listStudyMaterials(auth: AuthenticatedContext, studentId?: string) {
    const clauses = ['sm.school_id = $1', "sm.publication_state <> 'ARCHIVED'"];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    if (auth.role === 'STUDENT' || auth.role === 'PARENT') {
      clauses.push(`sm.publication_state = 'PUBLISHED'`);
      const targetStudentId =
        auth.role === 'STUDENT'
          ? auth.studentId!
          : studentId ?? (await this.scope.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId))[0];
      if (!targetStudentId) return [];
      await this.scope.assertStudentDataAccess(auth, targetStudentId);
      clauses.push(
        `sm.section_id IN (SELECT section_id FROM enrollments WHERE student_id = $${idx++} AND state = 'ACTIVE')`
      );
      params.push(targetStudentId);
    } else if (auth.role === 'TEACHER') {
      const assigned = await this.scope.getTeacherAssignedSectionIds(auth.schoolId, auth.staffId);
      if (assigned.length === 0) return [];
      clauses.push(`sm.section_id = ANY($${idx++}::uuid[])`);
      params.push(assigned);
    }

    const res = await this.db.query(
      `SELECT sm.*, sec.name AS section_name, c.name AS class_name,
              sub.name AS subject_name, st.display_name AS teacher_name
       FROM study_materials sm
       JOIN sections sec ON sec.id = sm.section_id
       JOIN classes c ON c.id = sec.class_id
       JOIN subjects sub ON sub.id = sm.subject_id
       JOIN staff st ON st.id = sm.teacher_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY sm.created_at DESC`,
      params
    );
    return res.rows;
  }

  async createStudyMaterial(
    auth: AuthenticatedContext,
    payload: {
      section_id: string;
      subject_id: string;
      session_id: string;
      title: string;
      description?: string;
      file_id?: string;
      publish_now: boolean;
    },
    correlationId: string
  ) {
    await this.scope.assertTeacherSectionAccess(auth, payload.section_id, payload.subject_id);
    const teacherId = auth.staffId;
    if (!teacherId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Staff teacher link required.', HttpStatus.FORBIDDEN);
    }
    const pubState: PublicationState = payload.publish_now ? 'PUBLISHED' : 'DRAFT';
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO study_materials (
        school_id, session_id, section_id, subject_id, teacher_id, title, description,
        file_id, publication_state, published_at, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $9 = 'PUBLISHED' THEN NOW() ELSE NULL END, $10)
      RETURNING *`,
      [
        auth.schoolId,
        payload.session_id,
        payload.section_id,
        payload.subject_id,
        teacherId,
        payload.title,
        payload.description ?? null,
        payload.file_id ?? null,
        pubState,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `STUDY_MATERIAL_CREATED_${pubState}`,
      module: 'Study Materials',
      recordType: 'study_material',
      recordId: res.rows[0]!.id,
      updatedSummary: { title: payload.title, state: pubState },
      correlationId
    });
    return res.rows[0];
  }

  async updateStudyMaterial(
    auth: AuthenticatedContext,
    materialId: string,
    payload: {
      title?: string;
      description?: string;
      file_id?: string;
      publication_state?: PublicationState;
    },
    correlationId: string
  ) {
    const existing = await this.db.query<{ section_id: string; subject_id: string }>(
      'SELECT section_id, subject_id FROM study_materials WHERE id = $1 AND school_id = $2',
      [materialId, auth.schoolId]
    );
    if (!existing.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Study material not found.', HttpStatus.NOT_FOUND);
    }
    await this.scope.assertTeacherSectionAccess(
      auth,
      existing.rows[0].section_id,
      existing.rows[0].subject_id
    );

    const publishedAt = payload.publication_state === 'PUBLISHED' ? new Date().toISOString() : null;
    const res = await this.db.query(
      `UPDATE study_materials
       SET title = COALESCE($3, title),
           description = COALESCE($4, description),
           file_id = COALESCE($5::uuid, file_id),
           publication_state = COALESCE($6, publication_state),
           published_at = COALESCE($7::timestamptz, published_at),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [
        materialId,
        auth.schoolId,
        payload.title ?? null,
        payload.description ?? null,
        payload.file_id ?? null,
        payload.publication_state ?? null,
        publishedAt
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action:
        payload.publication_state === 'ARCHIVED'
          ? 'STUDY_MATERIAL_ARCHIVED'
          : 'STUDY_MATERIAL_UPDATED',
      module: 'Study Materials',
      recordType: 'study_material',
      recordId: materialId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }
}
