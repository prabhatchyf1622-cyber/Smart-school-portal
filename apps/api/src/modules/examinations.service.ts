import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  RESULT_TRANSITIONS,
  ResultState,
  canTransition
} from '@smart-school/contracts';
import { AccessScopeService } from '../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../common/http-envelope';
import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit/audit.service';

function computeGrade(percentage: number): string {
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B+';
  if (percentage >= 60) return 'B';
  if (percentage >= 50) return 'C';
  if (percentage >= 35) return 'D';
  return 'F';
}

@Injectable()
export class ExaminationsService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async listExaminations(auth: AuthenticatedContext, sessionId?: string) {
    const activeSessionId = sessionId ?? (await this.scope.getActiveSessionId(auth.schoolId));
    const isConsumer = auth.role === 'PARENT' || auth.role === 'STUDENT';

    const examsRes = await this.db.query(
      `SELECT * FROM examinations
       WHERE school_id = $1 AND session_id = $2
         ${isConsumer ? "AND state IN ('PUBLISHED', 'REVISED')" : "AND state <> 'ARCHIVED'"}
       ORDER BY created_at DESC`,
      [auth.schoolId, activeSessionId]
    );

    const schedClauses = ['es.school_id = $1', 'ex.session_id = $2'];
    const schedParams: unknown[] = [auth.schoolId, activeSessionId];
    let idx = 3;

    if (isConsumer) {
      schedClauses.push(`es.state IN ('PUBLISHED', 'REVISED')`);
      if (auth.role === 'STUDENT') {
        schedClauses.push(
          `es.section_id IN (SELECT section_id FROM enrollments WHERE student_id = $${idx++} AND state = 'ACTIVE')`
        );
        schedParams.push(auth.studentId ?? '00000000-0000-0000-0000-000000000000');
      } else {
        const linked = await this.scope.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId);
        if (linked.length === 0) return { examinations: examsRes.rows, schedules: [] };
        schedClauses.push(
          `es.section_id IN (SELECT section_id FROM enrollments WHERE student_id = ANY($${idx++}::uuid[]) AND state = 'ACTIVE')`
        );
        schedParams.push(linked);
      }
    } else if (auth.role === 'TEACHER') {
      const assigned = await this.scope.getTeacherAssignedSectionIds(auth.schoolId, auth.staffId);
      if (assigned.length === 0) return { examinations: examsRes.rows, schedules: [] };
      schedClauses.push(`es.section_id = ANY($${idx++}::uuid[])`);
      schedParams.push(assigned);
    }

    const schedRes = await this.db.query(
      `SELECT es.*, ex.name AS examination_name, sub.name AS subject_name,
              sec.name AS section_name, c.name AS class_name
       FROM examination_schedules es
       JOIN examinations ex ON ex.id = es.examination_id
       JOIN subjects sub ON sub.id = es.subject_id
       JOIN sections sec ON sec.id = es.section_id
       JOIN classes c ON c.id = sec.class_id
       WHERE ${schedClauses.join(' AND ')}
       ORDER BY es.starts_at ASC`,
      schedParams
    );

    return {
      examinations: examsRes.rows,
      schedules: schedRes.rows
    };
  }

  async createExamination(
    auth: AuthenticatedContext,
    payload: { session_id?: string; name: string; exam_type: string },
    correlationId: string
  ) {
    const sessionId = payload.session_id ?? (await this.scope.getActiveSessionId(auth.schoolId));
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO examinations (school_id, session_id, name, exam_type, state, created_by)
       VALUES ($1, $2, $3, $4, 'DRAFT', $5)
       RETURNING *`,
      [auth.schoolId, sessionId, payload.name, payload.exam_type, auth.userId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'EXAMINATION_CREATED',
      module: 'Examinations',
      recordType: 'examination',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async updateExamination(
    auth: AuthenticatedContext,
    examId: string,
    payload: { name?: string; exam_type?: string; state?: string },
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE examinations
       SET name = COALESCE($3, name),
           exam_type = COALESCE($4, exam_type),
           state = COALESCE($5, state),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [examId, auth.schoolId, payload.name ?? null, payload.exam_type ?? null, payload.state ?? null]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Examination not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'EXAMINATION_UPDATED',
      module: 'Examinations',
      recordType: 'examination',
      recordId: examId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async addSchedule(
    auth: AuthenticatedContext,
    payload: {
      examination_id: string;
      subject_id: string;
      section_id: string;
      starts_at: string;
      ends_at: string;
      room: string;
      max_marks: number;
    },
    correlationId: string
  ) {
    if (new Date(payload.ends_at).getTime() <= new Date(payload.starts_at).getTime()) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Examination end time must be after start time.',
        HttpStatus.BAD_REQUEST,
        'ends_at'
      );
    }

    const conflict = await this.db.query<{ id: string; room: string; section_id: string }>(
      `SELECT id, room, section_id FROM examination_schedules
       WHERE school_id = $1 AND state <> 'ARCHIVED'
         AND starts_at < $3::timestamptz AND ends_at > $2::timestamptz
         AND (section_id = $4 OR LOWER(room) = LOWER($5))
       LIMIT 1`,
      [auth.schoolId, payload.starts_at, payload.ends_at, payload.section_id, payload.room]
    );
    if (conflict.rows[0]) {
      throw new DomainException(
        ERROR_CODES.EXAM_CONFLICT,
        'Examination schedule conflicts with an existing slot for this section or room.',
        HttpStatus.CONFLICT
      );
    }

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO examination_schedules (
        school_id, examination_id, subject_id, section_id, starts_at, ends_at, room, max_marks, state, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'SCHEDULED', $9)
      RETURNING *`,
      [
        auth.schoolId,
        payload.examination_id,
        payload.subject_id,
        payload.section_id,
        payload.starts_at,
        payload.ends_at,
        payload.room,
        payload.max_marks,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'EXAM_SCHEDULE_ADDED',
      module: 'Examinations',
      recordType: 'examination_schedule',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async publishExaminationSchedule(
    auth: AuthenticatedContext,
    examinationId: string,
    correlationId: string
  ) {
    const existing = await this.db.query<{ id: string; state: string; version: number; name: string }>(
      'SELECT id, state, version, name FROM examinations WHERE id = $1 AND school_id = $2',
      [examinationId, auth.schoolId]
    );
    const exam = existing.rows[0];
    if (!exam) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Examination not found.', HttpStatus.NOT_FOUND);
    }

    const nextState = exam.state === 'PUBLISHED' || exam.state === 'REVISED' ? 'REVISED' : 'PUBLISHED';

    return this.db.transaction(async (tx) => {
      const updated = await tx.query(
        `UPDATE examinations
         SET state = $3, version = version + 1, published_at = NOW(), published_by = $4, updated_at = NOW()
         WHERE id = $1 AND school_id = $2
         RETURNING *`,
        [examinationId, auth.schoolId, nextState, auth.userId]
      );
      await tx.query(
        `UPDATE examination_schedules
         SET state = $3, version = version + 1, updated_at = NOW()
         WHERE examination_id = $1 AND school_id = $2 AND state <> 'ARCHIVED'`,
        [examinationId, auth.schoolId, nextState]
      );
      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `EXAM_SCHEDULE_${nextState}`,
          module: 'Examinations',
          recordType: 'examination',
          recordId: examinationId,
          previousSummary: { state: exam.state, version: exam.version },
          updatedSummary: { state: nextState, version: exam.version + 1 },
          correlationId
        },
        tx
      );
      return updated.rows[0];
    });
  }

  async listResults(
    auth: AuthenticatedContext,
    filters: { examination_id?: string; student_id?: string } = {}
  ) {
    const clauses = ['r.school_id = $1'];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    if (auth.role === 'STUDENT' || auth.role === 'PARENT') {
      // STRICT: Consumers NEVER see DRAFT, ENTERED, or VERIFIED unpublished results
      clauses.push(`r.state IN ('PUBLISHED', 'CORRECTED')`);
      if (auth.role === 'STUDENT') {
        clauses.push(`r.student_id = $${idx++}`);
        params.push(auth.studentId ?? '00000000-0000-0000-0000-000000000000');
      } else {
        const linked = await this.scope.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId);
        if (linked.length === 0) return [];
        if (filters.student_id) {
          await this.scope.assertStudentDataAccess(auth, filters.student_id);
          clauses.push(`r.student_id = $${idx++}`);
          params.push(filters.student_id);
        } else {
          clauses.push(`r.student_id = ANY($${idx++}::uuid[])`);
          params.push(linked);
        }
      }
    } else if (auth.role === 'TEACHER') {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM enrollments e
           JOIN teacher_assignments ta ON ta.section_id = e.section_id AND ta.session_id = e.session_id
           WHERE e.student_id = r.student_id AND e.state = 'ACTIVE'
             AND ta.staff_id = $${idx++} AND ta.is_active = TRUE
         )`
      );
      params.push(auth.staffId ?? '00000000-0000-0000-0000-000000000000');
    }

    if (filters.examination_id) {
      clauses.push(`r.examination_id = $${idx++}`);
      params.push(filters.examination_id);
    }
    if (filters.student_id && auth.role !== 'PARENT' && auth.role !== 'STUDENT') {
      clauses.push(`r.student_id = $${idx++}`);
      params.push(filters.student_id);
    }

    const res = await this.db.query<{ id: string }>(
      `SELECT r.*, ex.name AS examination_name, st.display_name AS student_name, st.student_number
       FROM results r
       JOIN examinations ex ON ex.id = r.examination_id
       JOIN students st ON st.id = r.student_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY r.updated_at DESC`,
      params
    );

    if (res.rows.length === 0) return [];
    const resultIds = res.rows.map((r) => r.id);
    const itemsRes = await this.db.query<{ result_id: string }>(
      `SELECT ri.*, sub.name AS subject_name, sub.code AS subject_code
       FROM result_items ri
       JOIN subjects sub ON sub.id = ri.subject_id
       WHERE ri.result_id = ANY($1::uuid[])
       ORDER BY sub.name ASC`,
      [resultIds]
    );
    const itemsByResult = new Map<string, unknown[]>();
    for (const item of itemsRes.rows) {
      const list = itemsByResult.get(item.result_id) ?? [];
      list.push(item);
      itemsByResult.set(item.result_id, list);
    }

    return res.rows.map((r) => ({
      ...r,
      items: itemsByResult.get(r.id) ?? []
    }));
  }

  async enterMarks(
    auth: AuthenticatedContext,
    payload: {
      examination_id: string;
      student_id: string;
      items: Array<{ subject_id: string; marks: number; max_marks: number; remarks?: string }>;
    },
    correlationId: string
  ) {
    await this.scope.assertStudentDataAccess(auth, payload.student_id);
    for (const item of payload.items) {
      if (item.marks > item.max_marks) {
        throw new DomainException(
          ERROR_CODES.VALIDATION_ERROR,
          `Marks (${item.marks}) cannot exceed max_marks (${item.max_marks}).`,
          HttpStatus.BAD_REQUEST
        );
      }
    }

    const totalMarks = payload.items.reduce((acc, i) => acc + i.marks, 0);
    const maxTotal = payload.items.reduce((acc, i) => acc + i.max_marks, 0);
    const pct = maxTotal > 0 ? Number(((totalMarks / maxTotal) * 100).toFixed(2)) : 0;
    const grade = computeGrade(pct);

    return this.db.transaction(async (tx) => {
      const existing = await tx.query<{ id: string; state: ResultState }>(
        'SELECT id, state FROM results WHERE examination_id = $1 AND student_id = $2',
        [payload.examination_id, payload.student_id]
      );
      if (existing.rows[0] && (existing.rows[0].state === 'PUBLISHED' || existing.rows[0].state === 'CORRECTED')) {
        throw new DomainException(
          ERROR_CODES.INVALID_STATE_TRANSITION,
          'Published results cannot be overwritten via marks entry; use the controlled result correction workflow.',
          HttpStatus.CONFLICT
        );
      }

      const res = await tx.query<{ id: string }>(
        `INSERT INTO results (
          school_id, examination_id, student_id, state, total_marks, max_total_marks, percentage, overall_grade, entered_by
        ) VALUES ($1, $2, $3, 'ENTERED', $4, $5, $6, $7, $8)
        ON CONFLICT (examination_id, student_id)
        DO UPDATE SET
          state = 'ENTERED',
          total_marks = $4,
          max_total_marks = $5,
          percentage = $6,
          overall_grade = $7,
          entered_by = $8,
          version = results.version + 1,
          updated_at = NOW()
        RETURNING *`,
        [
          auth.schoolId,
          payload.examination_id,
          payload.student_id,
          totalMarks,
          maxTotal,
          pct,
          grade,
          auth.userId
        ]
      );
      const resultId = res.rows[0]!.id;

      for (const item of payload.items) {
        const subPct = item.max_marks > 0 ? (item.marks / item.max_marks) * 100 : 0;
        await tx.query(
          `INSERT INTO result_items (result_id, subject_id, marks, max_marks, grade, remarks)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (result_id, subject_id)
           DO UPDATE SET marks = $3, max_marks = $4, grade = $5, remarks = $6`,
          [
            resultId,
            item.subject_id,
            item.marks,
            item.max_marks,
            computeGrade(subPct),
            item.remarks ?? null
          ]
        );
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'RESULT_MARKS_ENTERED',
          module: 'Results',
          recordType: 'result',
          recordId: resultId,
          updatedSummary: { total_marks: totalMarks, max_total_marks: maxTotal, grade },
          correlationId
        },
        tx
      );
      return res.rows[0];
    });
  }

  async verifyResult(auth: AuthenticatedContext, resultId: string, correlationId: string) {
    const existing = await this.db.query<{ id: string; state: ResultState }>(
      'SELECT id, state FROM results WHERE id = $1 AND school_id = $2',
      [resultId, auth.schoolId]
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Result record not found.', HttpStatus.NOT_FOUND);
    }
    if (!canTransition(RESULT_TRANSITIONS, current.state, 'VERIFIED')) {
      throw new DomainException(
        ERROR_CODES.INVALID_STATE_TRANSITION,
        `Cannot verify result in ${current.state} state.`,
        HttpStatus.BAD_REQUEST
      );
    }

    const res = await this.db.query(
      `UPDATE results
       SET state = 'VERIFIED', verified_by = $3, verified_at = NOW(), version = version + 1, updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [resultId, auth.schoolId, auth.userId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'RESULT_VERIFIED',
      module: 'Results',
      recordType: 'result',
      recordId: resultId,
      previousSummary: { state: current.state },
      updatedSummary: { state: 'VERIFIED' },
      correlationId
    });
    return res.rows[0];
  }

  async publishResult(auth: AuthenticatedContext, resultId: string, correlationId: string) {
    if (auth.role === 'TEACHER') {
      const pol = await this.scope.getPolicyValue<{ enabled?: boolean }>(
        auth.schoolId,
        'results_teacher_can_publish',
        { enabled: false }
      );
      if (!pol.enabled) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Teachers cannot publish results under school policy.',
          HttpStatus.FORBIDDEN
        );
      }
    }

    return this.db.transaction(async (tx) => {
      const existing = await tx.query<{
        id: string;
        state: ResultState;
        student_id: string;
        examination_id: string;
      }>(
        'SELECT id, state, student_id, examination_id FROM results WHERE id = $1 AND school_id = $2 FOR UPDATE',
        [resultId, auth.schoolId]
      );
      const current = existing.rows[0];
      if (!current) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Result record not found.', HttpStatus.NOT_FOUND);
      }
      if (!canTransition(RESULT_TRANSITIONS, current.state, 'PUBLISHED')) {
        throw new DomainException(
          ERROR_CODES.INVALID_STATE_TRANSITION,
          `Only VERIFIED results can be published (current: ${current.state}).`,
          HttpStatus.BAD_REQUEST
        );
      }

      const published = await tx.query(
        `UPDATE results
         SET state = 'PUBLISHED', published_by = $3, published_at = NOW(), version = version + 1, updated_at = NOW()
         WHERE id = $1 AND school_id = $2
         RETURNING *`,
        [resultId, auth.schoolId, auth.userId]
      );

      // Generate safe consumer notification ONLY after publication state is confirmed
      const notifRes = await tx.query<{ id: string }>(
        `INSERT INTO notifications (
          school_id, category, source_record_type, source_record_id, title, safe_preview, deep_link
        ) VALUES (
          $1, 'RESULT_PUBLISHED', 'result', $2, 'Result Published',
          'A verified examination result has been published.', '/parent/results'
        )
        RETURNING id`,
        [auth.schoolId, resultId]
      );
      const notifId = notifRes.rows[0]!.id;

      // Notify student user & active verified guardian users without leaking marks on lock screen
      const recipientUsers = await tx.query<{ user_id: string }>(
        `SELECT user_id FROM students WHERE id = $1 AND user_id IS NOT NULL
         UNION
         SELECT g.user_id FROM guardian_student_links gsl
         JOIN guardians g ON g.id = gsl.guardian_id
         WHERE gsl.student_id = $1 AND gsl.state = 'ACTIVE' AND g.user_id IS NOT NULL`,
        [current.student_id]
      );
      for (const r of recipientUsers.rows) {
        await tx.query(
          `INSERT INTO notification_recipients (notification_id, user_id, channel, delivery_state)
           VALUES ($1, $2, 'IN_APP', 'DELIVERED') ON CONFLICT DO NOTHING`,
          [notifId, r.user_id]
        );
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'RESULT_PUBLISHED',
          module: 'Results',
          recordType: 'result',
          recordId: resultId,
          previousSummary: { state: current.state },
          updatedSummary: { state: 'PUBLISHED' },
          correlationId
        },
        tx
      );
      return published.rows[0];
    });
  }

  async correctPublishedResult(
    auth: AuthenticatedContext,
    resultId: string,
    payload: {
      reason: string;
      items: Array<{ subject_id: string; marks: number; max_marks: number; remarks?: string }>;
    },
    correlationId: string
  ) {
    return this.db.transaction(async (tx) => {
      const existing = await tx.query<{
        id: string;
        state: ResultState;
        total_marks: string;
        version: number;
      }>('SELECT id, state, total_marks, version FROM results WHERE id = $1 AND school_id = $2 FOR UPDATE', [
        resultId,
        auth.schoolId
      ]);
      const current = existing.rows[0];
      if (!current) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Result record not found.', HttpStatus.NOT_FOUND);
      }
      if (!canTransition(RESULT_TRANSITIONS, current.state, 'CORRECTED')) {
        throw new DomainException(
          ERROR_CODES.INVALID_STATE_TRANSITION,
          `Controlled correction requires a published/corrected result (current: ${current.state}).`,
          HttpStatus.BAD_REQUEST
        );
      }

      const totalMarks = payload.items.reduce((acc, i) => acc + i.marks, 0);
      const maxTotal = payload.items.reduce((acc, i) => acc + i.max_marks, 0);
      const pct = maxTotal > 0 ? Number(((totalMarks / maxTotal) * 100).toFixed(2)) : 0;
      const grade = computeGrade(pct);

      const updated = await tx.query(
        `UPDATE results
         SET state = 'CORRECTED',
             total_marks = $3,
             max_total_marks = $4,
             percentage = $5,
             overall_grade = $6,
             correction_reason = $7,
             version = version + 1,
             updated_at = NOW()
         WHERE id = $1 AND school_id = $2
         RETURNING *`,
        [resultId, auth.schoolId, totalMarks, maxTotal, pct, grade, payload.reason]
      );

      for (const item of payload.items) {
        const subPct = item.max_marks > 0 ? (item.marks / item.max_marks) * 100 : 0;
        await tx.query(
          `INSERT INTO result_items (result_id, subject_id, marks, max_marks, grade, remarks)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (result_id, subject_id)
           DO UPDATE SET marks = $3, max_marks = $4, grade = $5, remarks = $6`,
          [
            resultId,
            item.subject_id,
            item.marks,
            item.max_marks,
            computeGrade(subPct),
            item.remarks ?? null
          ]
        );
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'RESULT_CORRECTED',
          module: 'Results',
          recordType: 'result',
          recordId: resultId,
          previousSummary: { total_marks: current.total_marks, version: current.version },
          updatedSummary: { total_marks: totalMarks, reason: payload.reason, version: current.version + 1 },
          correlationId
        },
        tx
      );
      return updated.rows[0];
    });
  }
}
