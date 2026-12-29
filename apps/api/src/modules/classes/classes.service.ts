import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES, RecordStatus } from '@smart-school/contracts';
import { AccessScopeService } from '../../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../../common/http-envelope';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class ClassesService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async getOverview(auth: AuthenticatedContext, sessionId?: string) {
    const activeSessionId = sessionId ?? (await this.scope.getActiveSessionId(auth.schoolId));
    const [classesRes, sectionsRes, subjectsRes, assignmentsRes] = await Promise.all([
      this.db.query(
        `SELECT * FROM classes WHERE school_id = $1 AND status <> 'ARCHIVED' ORDER BY display_order ASC, name ASC`,
        [auth.schoolId]
      ),
      this.db.query(
        `SELECT sec.*, c.name AS class_name,
                ct.staff_id AS class_teacher_id, st.display_name AS class_teacher_name,
                COUNT(e.id) FILTER (WHERE e.state = 'ACTIVE')::int AS student_count
         FROM sections sec
         JOIN classes c ON c.id = sec.class_id
         LEFT JOIN teacher_assignments ct ON ct.section_id = sec.id AND ct.session_id = sec.session_id
           AND ct.assignment_type = 'CLASS_TEACHER' AND ct.is_active = TRUE
         LEFT JOIN staff st ON st.id = ct.staff_id
         LEFT JOIN enrollments e ON e.section_id = sec.id AND e.session_id = sec.session_id AND e.state = 'ACTIVE'
         WHERE sec.school_id = $1 AND sec.session_id = $2 AND sec.status <> 'ARCHIVED'
         GROUP BY sec.id, c.name, c.display_order, ct.staff_id, st.display_name
         ORDER BY c.display_order ASC, sec.name ASC`,
        [auth.schoolId, activeSessionId]
      ),
      this.db.query(
        `SELECT * FROM subjects WHERE school_id = $1 AND status <> 'ARCHIVED' ORDER BY name ASC`,
        [auth.schoolId]
      ),
      this.db.query(
        `SELECT ta.*, st.display_name AS teacher_name, sec.name AS section_name,
                c.name AS class_name, sub.name AS subject_name
         FROM teacher_assignments ta
         JOIN staff st ON st.id = ta.staff_id
         JOIN sections sec ON sec.id = ta.section_id
         JOIN classes c ON c.id = sec.class_id
         LEFT JOIN subjects sub ON sub.id = ta.subject_id
         WHERE ta.school_id = $1 AND ta.session_id = $2
         ORDER BY ta.is_active DESC, ta.created_at DESC`,
        [auth.schoolId, activeSessionId]
      )
    ]);

    const filteredSections =
      auth.role === 'TEACHER'
        ? sectionsRes.rows.filter((sec) =>
            assignmentsRes.rows.some(
              (ta) => ta.is_active && ta.staff_id === auth.staffId && ta.section_id === sec.id
            )
          )
        : sectionsRes.rows;

    return {
      session_id: activeSessionId,
      // Explicitly keep class_count and section_count separate (Section 18.2 / 22.1)
      summary: {
        class_count: classesRes.rows.filter((c) => c.status === 'ACTIVE').length,
        section_count: sectionsRes.rows.filter((s) => s.status === 'ACTIVE').length,
        sections_without_class_teacher: sectionsRes.rows.filter(
          (s) => s.status === 'ACTIVE' && !s.class_teacher_id
        ).length
      },
      classes: classesRes.rows,
      sections: filteredSections,
      subjects: subjectsRes.rows,
      teacher_assignments: assignmentsRes.rows
    };
  }

  async createClass(
    auth: AuthenticatedContext,
    payload: { name: string; display_order: number },
    correlationId: string
  ) {
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO classes (school_id, name, display_order, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [auth.schoolId, payload.name, payload.display_order, auth.userId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'CLASS_CREATED',
      module: 'Classes & Sections',
      recordType: 'class',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async updateClass(
    auth: AuthenticatedContext,
    classId: string,
    payload: { name?: string; display_order?: number },
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE classes
       SET name = COALESCE($3, name),
           display_order = COALESCE($4, display_order),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [classId, auth.schoolId, payload.name ?? null, payload.display_order ?? null]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Class not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'CLASS_UPDATED',
      module: 'Classes & Sections',
      recordType: 'class',
      recordId: classId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async updateClassStatus(
    auth: AuthenticatedContext,
    classId: string,
    status: RecordStatus,
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE classes
       SET status = $3,
           archived_at = CASE WHEN $3 = 'ARCHIVED' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [classId, auth.schoolId, status]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Class not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `CLASS_STATUS_${status}`,
      module: 'Classes & Sections',
      recordType: 'class',
      recordId: classId,
      updatedSummary: { status },
      correlationId
    });
    return res.rows[0];
  }

  async createSection(
    auth: AuthenticatedContext,
    payload: { class_id: string; session_id: string; name: string; capacity: number },
    correlationId: string
  ) {
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO sections (school_id, class_id, session_id, name, capacity, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [auth.schoolId, payload.class_id, payload.session_id, payload.name, payload.capacity, auth.userId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'SECTION_CREATED',
      module: 'Classes & Sections',
      recordType: 'section',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async updateSection(
    auth: AuthenticatedContext,
    sectionId: string,
    payload: { name?: string; capacity?: number },
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE sections
       SET name = COALESCE($3, name),
           capacity = COALESCE($4, capacity),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [sectionId, auth.schoolId, payload.name ?? null, payload.capacity ?? null]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Section not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'SECTION_UPDATED',
      module: 'Classes & Sections',
      recordType: 'section',
      recordId: sectionId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async updateSectionStatus(
    auth: AuthenticatedContext,
    sectionId: string,
    status: RecordStatus,
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE sections
       SET status = $3,
           archived_at = CASE WHEN $3 = 'ARCHIVED' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [sectionId, auth.schoolId, status]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Section not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `SECTION_STATUS_${status}`,
      module: 'Classes & Sections',
      recordType: 'section',
      recordId: sectionId,
      updatedSummary: { status },
      correlationId
    });
    return res.rows[0];
  }

  async createSubject(
    auth: AuthenticatedContext,
    payload: { code: string; name: string },
    correlationId: string
  ) {
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO subjects (school_id, code, name, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [auth.schoolId, payload.code.toUpperCase(), payload.name, auth.userId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'SUBJECT_CREATED',
      module: 'Classes & Sections',
      recordType: 'subject',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async updateSubject(
    auth: AuthenticatedContext,
    subjectId: string,
    payload: { code?: string; name?: string },
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE subjects
       SET code = COALESCE($3, code),
           name = COALESCE($4, name),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [subjectId, auth.schoolId, payload.code ? payload.code.toUpperCase() : null, payload.name ?? null]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Subject not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'SUBJECT_UPDATED',
      module: 'Classes & Sections',
      recordType: 'subject',
      recordId: subjectId,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async updateSubjectStatus(
    auth: AuthenticatedContext,
    subjectId: string,
    status: RecordStatus,
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE subjects
       SET status = $3,
           archived_at = CASE WHEN $3 = 'ARCHIVED' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [subjectId, auth.schoolId, status]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Subject not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `SUBJECT_STATUS_${status}`,
      module: 'Classes & Sections',
      recordType: 'subject',
      recordId: subjectId,
      updatedSummary: { status },
      correlationId
    });
    return res.rows[0];
  }

  async assignTeacher(
    auth: AuthenticatedContext,
    payload: {
      session_id: string;
      staff_id: string;
      section_id: string;
      subject_id?: string;
      assignment_type: 'CLASS_TEACHER' | 'SUBJECT_TEACHER';
    },
    correlationId: string
  ) {
    if (payload.assignment_type === 'SUBJECT_TEACHER' && !payload.subject_id) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'subject_id is required for SUBJECT_TEACHER allocation.',
        HttpStatus.BAD_REQUEST,
        'subject_id'
      );
    }

    return this.db.transaction(async (tx) => {
      // Preserve history: close prior active Class Teacher if replacing
      if (payload.assignment_type === 'CLASS_TEACHER') {
        await tx.query(
          `UPDATE teacher_assignments
           SET is_active = FALSE, ends_on = CURRENT_DATE, updated_at = NOW()
           WHERE school_id = $1 AND section_id = $2 AND session_id = $3
             AND assignment_type = 'CLASS_TEACHER' AND is_active = TRUE`,
          [auth.schoolId, payload.section_id, payload.session_id]
        );
      }

      const res = await tx.query<{ id: string }>(
        `INSERT INTO teacher_assignments (
          school_id, session_id, staff_id, section_id, subject_id, assignment_type, is_active, assigned_by
        ) VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7)
        RETURNING *`,
        [
          auth.schoolId,
          payload.session_id,
          payload.staff_id,
          payload.section_id,
          payload.assignment_type === 'CLASS_TEACHER' ? null : payload.subject_id!,
          payload.assignment_type,
          auth.userId
        ]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: `TEACHER_ASSIGNED_${payload.assignment_type}`,
          module: 'Classes & Sections',
          recordType: 'teacher_assignment',
          recordId: res.rows[0]!.id,
          updatedSummary: payload,
          correlationId
        },
        tx
      );
      return res.rows[0];
    });
  }

  async enrollStudent(
    auth: AuthenticatedContext,
    payload: { student_id: string; section_id: string; session_id: string; roll_number?: string },
    correlationId: string
  ) {
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO enrollments (school_id, student_id, section_id, session_id, roll_number, state, created_by)
       VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6)
       RETURNING *`,
      [
        auth.schoolId,
        payload.student_id,
        payload.section_id,
        payload.session_id,
        payload.roll_number ?? null,
        auth.userId
      ]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'STUDENT_ENROLLED',
      module: 'Classes & Sections',
      recordType: 'enrollment',
      recordId: res.rows[0]!.id,
      updatedSummary: payload,
      correlationId
    });
    return res.rows[0];
  }

  async transferStudentSection(
    auth: AuthenticatedContext,
    payload: { student_id: string; session_id: string; target_section_id: string; roll_number?: string },
    correlationId: string
  ) {
    return this.db.transaction(async (tx) => {
      const prev = await tx.query<{ id: string; section_id: string }>(
        `SELECT id, section_id FROM enrollments
         WHERE school_id = $1 AND student_id = $2 AND session_id = $3 AND state = 'ACTIVE'`,
        [auth.schoolId, payload.student_id, payload.session_id]
      );
      if (prev.rows[0]) {
        await tx.query(
          `UPDATE enrollments SET state = 'TRANSFERRED', ends_on = CURRENT_DATE, updated_at = NOW()
           WHERE id = $1`,
          [prev.rows[0].id]
        );
      }

      const next = await tx.query<{ id: string }>(
        `INSERT INTO enrollments (school_id, student_id, section_id, session_id, roll_number, state, created_by)
         VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6)
         RETURNING *`,
        [
          auth.schoolId,
          payload.student_id,
          payload.target_section_id,
          payload.session_id,
          payload.roll_number ?? null,
          auth.userId
        ]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'STUDENT_SECTION_TRANSFERRED',
          module: 'Classes & Sections',
          recordType: 'enrollment',
          recordId: next.rows[0]!.id,
          previousSummary: prev.rows[0] ? { section_id: prev.rows[0].section_id } : null,
          updatedSummary: { section_id: payload.target_section_id },
          correlationId
        },
        tx
      );
      return next.rows[0];
    });
  }

  async promoteStudents(
    auth: AuthenticatedContext,
    payload: {
      from_session_id: string;
      to_session_id: string;
      target_section_id: string;
      student_ids: string[];
    },
    correlationId: string
  ) {
    return this.db.transaction(async (tx) => {
      const promoted: unknown[] = [];
      for (const studentId of payload.student_ids) {
        await tx.query(
          `UPDATE enrollments SET state = 'PROMOTED', ends_on = CURRENT_DATE, updated_at = NOW()
           WHERE school_id = $1 AND student_id = $2 AND session_id = $3 AND state = 'ACTIVE'`,
          [auth.schoolId, studentId, payload.from_session_id]
        );
        const res = await tx.query(
          `INSERT INTO enrollments (school_id, student_id, section_id, session_id, state, created_by)
           VALUES ($1, $2, $3, $4, 'ACTIVE', $5)
           RETURNING *`,
          [auth.schoolId, studentId, payload.target_section_id, payload.to_session_id, auth.userId]
        );
        promoted.push(res.rows[0]);
      }

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'STUDENTS_PROMOTED',
          module: 'Classes & Sections',
          recordType: 'enrollment',
          recordId: payload.target_section_id,
          updatedSummary: {
            count: payload.student_ids.length,
            to_session_id: payload.to_session_id
          },
          correlationId
        },
        tx
      );
      return { promoted_count: promoted.length, enrollments: promoted };
    });
  }
}
