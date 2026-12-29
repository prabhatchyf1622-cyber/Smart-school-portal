import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  FamilyLinkState,
  RecordStatus
} from '@smart-school/contracts';
import { AccessScopeService } from '../../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../../common/http-envelope';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class StudentsService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async listStudents(
    auth: AuthenticatedContext,
    filters: { status?: string; section_id?: string; class_id?: string; q?: string } = {}
  ) {
    const clauses = ['s.school_id = $1'];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    if (auth.role === 'STUDENT') {
      clauses.push(`s.id = $${idx++}`);
      params.push(auth.studentId ?? '00000000-0000-0000-0000-000000000000');
    } else if (auth.role === 'PARENT') {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM guardian_student_links gsl
           WHERE gsl.student_id = s.id AND gsl.guardian_id = $${idx++} AND gsl.state = 'ACTIVE'
         )`
      );
      params.push(auth.guardianId ?? '00000000-0000-0000-0000-000000000000');
    } else if (auth.role === 'TEACHER') {
      clauses.push(
        `EXISTS (
           SELECT 1 FROM enrollments e2
           JOIN teacher_assignments ta ON ta.section_id = e2.section_id AND ta.session_id = e2.session_id
           WHERE e2.student_id = s.id AND e2.state = 'ACTIVE'
             AND ta.staff_id = $${idx++} AND ta.is_active = TRUE
         )`
      );
      params.push(auth.staffId ?? '00000000-0000-0000-0000-000000000000');
    }

    if (filters.status) {
      clauses.push(`s.status = $${idx++}`);
      params.push(filters.status);
    } else {
      clauses.push(`s.status <> 'ARCHIVED'`);
    }

    if (filters.section_id) {
      clauses.push(`e.section_id = $${idx++}`);
      params.push(filters.section_id);
    }
    if (filters.class_id) {
      clauses.push(`c.id = $${idx++}`);
      params.push(filters.class_id);
    }
    if (filters.q) {
      clauses.push(`(s.display_name ILIKE $${idx} OR s.student_number ILIKE $${idx})`);
      params.push(`%${filters.q}%`);
      idx++;
    }

    const res = await this.db.query(
      `SELECT s.*,
              e.id AS enrollment_id, e.section_id, e.roll_number,
              sec.name AS section_name, c.id AS class_id, c.name AS class_name,
              sess.name AS session_name
       FROM students s
       LEFT JOIN enrollments e ON e.student_id = s.id AND e.state = 'ACTIVE'
       LEFT JOIN sections sec ON sec.id = e.section_id
       LEFT JOIN classes c ON c.id = sec.class_id
       LEFT JOIN academic_sessions sess ON sess.id = e.session_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY s.student_number ASC`,
      params
    );
    return res.rows;
  }

  async getStudentDetail(auth: AuthenticatedContext, studentId: string) {
    await this.scope.assertStudentDataAccess(auth, studentId);

    const [studentRes, enrollmentsRes, linksRes] = await Promise.all([
      this.db.query('SELECT * FROM students WHERE id = $1 AND school_id = $2', [
        studentId,
        auth.schoolId
      ]),
      this.db.query(
        `SELECT e.*, sec.name AS section_name, c.name AS class_name, sess.name AS session_name
         FROM enrollments e
         JOIN sections sec ON sec.id = e.section_id
         JOIN classes c ON c.id = sec.class_id
         JOIN academic_sessions sess ON sess.id = e.session_id
         WHERE e.student_id = $1 AND e.school_id = $2
         ORDER BY e.created_at DESC`,
        [studentId, auth.schoolId]
      ),
      auth.role === 'STUDENT'
        ? Promise.resolve({ rows: [] })
        : this.db.query(
            `SELECT gsl.*, g.name AS guardian_name, g.phone, g.email, g.verified_contact_state
             FROM guardian_student_links gsl
             JOIN guardians g ON g.id = gsl.guardian_id
             WHERE gsl.student_id = $1 AND gsl.school_id = $2
             ORDER BY gsl.created_at DESC`,
            [studentId, auth.schoolId]
          )
    ]);

    if (!studentRes.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Student not found.', HttpStatus.NOT_FOUND);
    }

    return {
      student: studentRes.rows[0],
      enrollments: enrollmentsRes.rows,
      guardians: linksRes.rows
    };
  }

  async createStudent(
    auth: AuthenticatedContext,
    payload: {
      student_number: string;
      display_name: string;
      date_of_birth: string;
      gender?: string;
      contact_phone?: string;
      address_summary?: string;
      blood_group?: string;
    },
    correlationId: string
  ) {
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO students (
        school_id, student_number, display_name, date_of_birth, gender,
        contact_phone, address_summary, blood_group, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        auth.schoolId,
        payload.student_number,
        payload.display_name,
        payload.date_of_birth,
        payload.gender ?? 'UNSPECIFIED',
        payload.contact_phone ?? null,
        payload.address_summary ?? null,
        payload.blood_group ?? null,
        auth.userId
      ]
    );
    const created = res.rows[0]!;
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'STUDENT_CREATED',
      module: 'Students',
      recordType: 'student',
      recordId: created.id,
      updatedSummary: { student_number: payload.student_number, display_name: payload.display_name },
      correlationId
    });
    return created;
  }

  async updateStudent(
    auth: AuthenticatedContext,
    studentId: string,
    payload: {
      display_name?: string;
      date_of_birth?: string;
      gender?: string;
      contact_phone?: string;
      address_summary?: string;
      blood_group?: string;
      expected_version?: number;
    },
    correlationId: string
  ) {
    const existing = await this.db.query<{ id: string; display_name: string; version: number }>(
      'SELECT id, display_name, version FROM students WHERE id = $1 AND school_id = $2',
      [studentId, auth.schoolId]
    );
    const prev = existing.rows[0];
    if (!prev) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Student not found.', HttpStatus.NOT_FOUND);
    }
    if (payload.expected_version !== undefined && prev.version !== payload.expected_version) {
      throw new DomainException(
        ERROR_CODES.CONFLICT,
        'Student profile was modified elsewhere. Refresh and retry.',
        HttpStatus.CONFLICT
      );
    }

    const res = await this.db.query(
      `UPDATE students
       SET display_name = COALESCE($3, display_name),
           date_of_birth = COALESCE($4, date_of_birth),
           gender = COALESCE($5, gender),
           contact_phone = COALESCE($6, contact_phone),
           address_summary = COALESCE($7, address_summary),
           blood_group = COALESCE($8, blood_group),
           version = version + 1,
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [
        studentId,
        auth.schoolId,
        payload.display_name ?? null,
        payload.date_of_birth ?? null,
        payload.gender ?? null,
        payload.contact_phone ?? null,
        payload.address_summary ?? null,
        payload.blood_group ?? null
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'STUDENT_UPDATED',
      module: 'Students',
      recordType: 'student',
      recordId: studentId,
      previousSummary: { display_name: prev.display_name, version: prev.version },
      updatedSummary: { display_name: res.rows[0]?.display_name, version: res.rows[0]?.version },
      correlationId
    });
    return res.rows[0];
  }

  async updateStudentStatus(
    auth: AuthenticatedContext,
    studentId: string,
    status: RecordStatus,
    correlationId: string
  ) {
    const existing = await this.db.query<{ status: string }>(
      'SELECT status FROM students WHERE id = $1 AND school_id = $2',
      [studentId, auth.schoolId]
    );
    if (!existing.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Student not found.', HttpStatus.NOT_FOUND);
    }
    const res = await this.db.query(
      `UPDATE students
       SET status = $3,
           archived_at = CASE WHEN $3 = 'ARCHIVED' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [studentId, auth.schoolId, status]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `STUDENT_STATUS_${status}`,
      module: 'Students',
      recordType: 'student',
      recordId: studentId,
      previousSummary: { status: existing.rows[0].status },
      updatedSummary: { status },
      correlationId
    });
    return res.rows[0];
  }

  async listGuardians(auth: AuthenticatedContext) {
    const res = await this.db.query(
      `SELECT g.*,
              COUNT(gsl.id) FILTER (WHERE gsl.state = 'ACTIVE')::int AS active_children_count
       FROM guardians g
       LEFT JOIN guardian_student_links gsl ON gsl.guardian_id = g.id
       WHERE g.school_id = $1 AND g.archived_at IS NULL
       GROUP BY g.id
       ORDER BY g.name ASC`,
      [auth.schoolId]
    );
    return res.rows;
  }

  async createGuardian(
    auth: AuthenticatedContext,
    payload: { name: string; phone?: string; email?: string },
    correlationId: string
  ) {
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO guardians (school_id, name, phone, email, verified_contact_state, created_by)
       VALUES ($1, $2, $3, $4, 'VERIFIED', $5)
       RETURNING *`,
      [auth.schoolId, payload.name, payload.phone ?? null, payload.email ?? null, auth.userId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'GUARDIAN_CREATED',
      module: 'Students',
      recordType: 'guardian',
      recordId: res.rows[0]!.id,
      updatedSummary: { name: payload.name },
      correlationId
    });
    return res.rows[0];
  }

  async updateGuardian(
    auth: AuthenticatedContext,
    guardianId: string,
    payload: { name?: string; phone?: string; email?: string },
    correlationId: string
  ) {
    const res = await this.db.query(
      `UPDATE guardians
       SET name = COALESCE($3, name),
           phone = COALESCE($4, phone),
           email = COALESCE($5, email),
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [guardianId, auth.schoolId, payload.name ?? null, payload.phone ?? null, payload.email ?? null]
    );
    if (!res.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Guardian not found.', HttpStatus.NOT_FOUND);
    }
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'GUARDIAN_UPDATED',
      module: 'Students',
      recordType: 'guardian',
      recordId: guardianId,
      updatedSummary: { name: res.rows[0].name },
      correlationId
    });
    return res.rows[0];
  }

  async listFamilyLinks(auth: AuthenticatedContext, state?: string) {
    const clauses = ['gsl.school_id = $1'];
    const params: unknown[] = [auth.schoolId];
    let idx = 2;

    if (auth.role === 'PARENT') {
      clauses.push(`gsl.guardian_id = $${idx++}`);
      params.push(auth.guardianId ?? '00000000-0000-0000-0000-000000000000');
    }
    if (state) {
      clauses.push(`gsl.state = $${idx++}`);
      params.push(state);
    }

    const res = await this.db.query(
      `SELECT gsl.*, g.name AS guardian_name, s.display_name AS student_name, s.student_number
       FROM guardian_student_links gsl
       JOIN guardians g ON g.id = gsl.guardian_id
       JOIN students s ON s.id = gsl.student_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY gsl.created_at DESC`,
      params
    );
    return res.rows;
  }

  async requestFamilyLink(
    auth: AuthenticatedContext,
    payload: {
      guardian_id?: string;
      student_id?: string;
      student_number?: string;
      relationship: string;
      verification_note?: string;
    },
    correlationId: string
  ) {
    const guardianId = auth.role === 'PARENT' ? auth.guardianId : payload.guardian_id;
    if (!guardianId) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Guardian reference is required to request a family link.',
        HttpStatus.BAD_REQUEST,
        'guardian_id'
      );
    }

    let studentId = payload.student_id;
    if (!studentId && payload.student_number) {
      const stu = await this.db.query<{ id: string }>(
        'SELECT id FROM students WHERE school_id = $1 AND student_number = $2 AND archived_at IS NULL',
        [auth.schoolId, payload.student_number]
      );
      studentId = stu.rows[0]?.id;
    }
    if (!studentId) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Target student not found.', HttpStatus.NOT_FOUND);
    }

    const initialState: FamilyLinkState =
      auth.role === 'DIRECTOR' || auth.role === 'ADMINISTRATOR' ? 'ACTIVE' : 'PENDING';

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO guardian_student_links (
        school_id, guardian_id, student_id, relationship, state, verification_note,
        verified_at, verified_by, created_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        CASE WHEN $5 = 'ACTIVE' THEN NOW() ELSE NULL END,
        CASE WHEN $5 = 'ACTIVE' THEN $7 ELSE NULL END,
        $7
      )
      RETURNING *`,
      [
        auth.schoolId,
        guardianId,
        studentId,
        payload.relationship,
        initialState,
        payload.verification_note ?? null,
        auth.userId
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `FAMILY_LINK_${initialState === 'ACTIVE' ? 'CREATED_ACTIVE' : 'REQUESTED'}`,
      module: 'Students',
      recordType: 'guardian_student_link',
      recordId: res.rows[0]!.id,
      updatedSummary: { guardian_id: guardianId, student_id: studentId, state: initialState },
      correlationId
    });
    return res.rows[0];
  }

  async updateFamilyLinkState(
    auth: AuthenticatedContext,
    linkId: string,
    nextState: FamilyLinkState,
    note: string | undefined,
    correlationId: string
  ) {
    const existing = await this.db.query<{ id: string; state: FamilyLinkState }>(
      'SELECT id, state FROM guardian_student_links WHERE id = $1 AND school_id = $2',
      [linkId, auth.schoolId]
    );
    if (!existing.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Family link not found.', HttpStatus.NOT_FOUND);
    }

    const res = await this.db.query(
      `UPDATE guardian_student_links
       SET state = $3,
           verification_note = COALESCE($4, verification_note),
           verified_at = CASE WHEN $3 = 'ACTIVE' THEN NOW() ELSE verified_at END,
           verified_by = CASE WHEN $3 = 'ACTIVE' THEN $5 ELSE verified_by END,
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [linkId, auth.schoolId, nextState, note ?? null, auth.userId]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `FAMILY_LINK_${nextState}`,
      module: 'Students',
      recordType: 'guardian_student_link',
      recordId: linkId,
      previousSummary: { state: existing.rows[0].state },
      updatedSummary: { state: nextState },
      correlationId
    });
    return res.rows[0];
  }
}
