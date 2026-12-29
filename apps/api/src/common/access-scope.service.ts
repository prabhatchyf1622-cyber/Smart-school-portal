import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@smart-school/contracts';
import { AuthenticatedContext, DomainException } from './http-envelope';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class AccessScopeService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async getActiveSessionId(schoolId: string): Promise<string> {
    const res = await this.db.query<{ id: string }>(
      `SELECT id FROM academic_sessions
       WHERE school_id = $1 AND state = 'ACTIVE' AND archived_at IS NULL
       LIMIT 1`,
      [schoolId]
    );
    const id = res.rows[0]?.id;
    if (!id) {
      throw new DomainException(
        ERROR_CODES.NOT_FOUND,
        'No active academic session configured for this school.',
        HttpStatus.NOT_FOUND
      );
    }
    return id;
  }

  async getPolicyValue<T>(schoolId: string, policyKey: string, fallback: T): Promise<T> {
    const res = await this.db.query<{ policy_value: T }>(
      'SELECT policy_value FROM school_policies WHERE school_id = $1 AND policy_key = $2 LIMIT 1',
      [schoolId, policyKey]
    );
    return res.rows[0]?.policy_value ?? fallback;
  }

  async getTeacherAssignedSectionIds(schoolId: string, staffId: string | null | undefined): Promise<string[]> {
    if (!staffId) return [];
    const res = await this.db.query<{ section_id: string }>(
      `SELECT DISTINCT section_id
       FROM teacher_assignments
       WHERE school_id = $1 AND staff_id = $2 AND is_active = TRUE`,
      [schoolId, staffId]
    );
    return res.rows.map((r) => r.section_id);
  }

  async assertTeacherSectionAccess(
    auth: AuthenticatedContext,
    sectionId: string,
    subjectId?: string
  ): Promise<void> {
    if (auth.role === 'DIRECTOR' || auth.role === 'ADMINISTRATOR') return;
    if (auth.role !== 'TEACHER' || !auth.staffId) {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Access denied for this section.',
        HttpStatus.FORBIDDEN
      );
    }

    const res = await this.db.query<{ id: string }>(
      `SELECT id FROM teacher_assignments
       WHERE school_id = $1 AND staff_id = $2 AND section_id = $3 AND is_active = TRUE
         AND ($4::uuid IS NULL OR assignment_type = 'CLASS_TEACHER' OR subject_id = $4::uuid)
       LIMIT 1`,
      [auth.schoolId, auth.staffId, sectionId, subjectId ?? null]
    );

    if (!res.rows[0]) {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'You are not assigned to this class, section, or subject.',
        HttpStatus.FORBIDDEN
      );
    }
  }

  async getGuardianLinkedStudentIds(schoolId: string, guardianId: string | null | undefined): Promise<string[]> {
    if (!guardianId) return [];
    const res = await this.db.query<{ student_id: string }>(
      `SELECT gsl.student_id
       FROM guardian_student_links gsl
       JOIN students s ON s.id = gsl.student_id
       WHERE gsl.school_id = $1 AND gsl.guardian_id = $2
         AND gsl.state = 'ACTIVE' AND s.archived_at IS NULL`,
      [schoolId, guardianId]
    );
    return res.rows.map((r) => r.student_id);
  }

  async assertStudentDataAccess(auth: AuthenticatedContext, studentId: string): Promise<void> {
    if (auth.role === 'DIRECTOR' || auth.role === 'ADMINISTRATOR') {
      const exists = await this.db.query<{ id: string }>(
        'SELECT id FROM students WHERE id = $1 AND school_id = $2',
        [studentId, auth.schoolId]
      );
      if (!exists.rows[0]) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Student record not found.', HttpStatus.NOT_FOUND);
      }
      return;
    }

    if (auth.role === 'STUDENT') {
      if (auth.studentId !== studentId) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'You may only access your own student record.',
          HttpStatus.FORBIDDEN
        );
      }
      return;
    }

    if (auth.role === 'PARENT') {
      const linked = await this.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId);
      if (!linked.includes(studentId)) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'No active verified guardian link exists for this student.',
          HttpStatus.FORBIDDEN
        );
      }
      return;
    }

    if (auth.role === 'TEACHER') {
      const assigned = await this.db.query<{ id: string }>(
        `SELECT e.id
         FROM enrollments e
         JOIN teacher_assignments ta ON ta.section_id = e.section_id AND ta.session_id = e.session_id
         WHERE e.school_id = $1 AND e.student_id = $2 AND e.state = 'ACTIVE'
           AND ta.staff_id = $3 AND ta.is_active = TRUE
         LIMIT 1`,
        [auth.schoolId, studentId, auth.staffId ?? null]
      );
      if (!assigned.rows[0]) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Student is not enrolled in your assigned classes/sections.',
          HttpStatus.FORBIDDEN
        );
      }
      return;
    }

    throw new DomainException(ERROR_CODES.FORBIDDEN, 'Access denied.', HttpStatus.FORBIDDEN);
  }
}
