import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ADMISSION_TRANSITIONS,
  AdmissionState,
  ERROR_CODES,
  canTransition
} from '@smart-school/contracts';
import { AuthenticatedContext, DomainException } from '../../common/http-envelope';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class AdmissionsService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async listApplications(
    schoolId: string,
    filters: { state?: string; session_id?: string; q?: string } = {}
  ) {
    const clauses = ['aa.school_id = $1'];
    const params: unknown[] = [schoolId];
    let idx = 2;

    if (filters.state) {
      clauses.push(`aa.state = $${idx++}`);
      params.push(filters.state);
    }
    if (filters.session_id) {
      clauses.push(`aa.session_id = $${idx++}`);
      params.push(filters.session_id);
    }
    if (filters.q) {
      clauses.push(`(aa.applicant_name ILIKE $${idx} OR aa.application_number ILIKE $${idx})`);
      params.push(`%${filters.q}%`);
      idx++;
    }

    const res = await this.db.query(
      `SELECT aa.*, c.name AS target_class_name, sess.name AS session_name,
              sc.student_id AS converted_student_id, sc.converted_at
       FROM admission_applications aa
       JOIN classes c ON c.id = aa.target_class_id
       JOIN academic_sessions sess ON sess.id = aa.session_id
       LEFT JOIN student_conversions sc ON sc.application_id = aa.id
       WHERE ${clauses.join(' AND ')}
       ORDER BY aa.created_at DESC`,
      params
    );
    return res.rows;
  }

  async createApplication(
    auth: AuthenticatedContext,
    payload: {
      applicant_name: string;
      date_of_birth: string;
      gender: string;
      target_class_id: string;
      session_id: string;
      guardian_name: string;
      guardian_phone: string;
      guardian_email?: string;
      notes?: string;
      submit_now?: boolean;
    },
    correlationId: string
  ) {
    const appNumber = `ADM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const initialState: AdmissionState = payload.submit_now ? 'SUBMITTED' : 'DRAFT';

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO admission_applications (
        school_id, application_number, session_id, target_class_id,
        applicant_name, date_of_birth, gender, guardian_name, guardian_phone,
        guardian_email, notes, state, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        auth.schoolId,
        appNumber,
        payload.session_id,
        payload.target_class_id,
        payload.applicant_name,
        payload.date_of_birth,
        payload.gender,
        payload.guardian_name,
        payload.guardian_phone,
        payload.guardian_email ?? null,
        payload.notes ?? null,
        initialState,
        auth.userId
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'ADMISSION_APPLICATION_CREATED',
      module: 'Admissions',
      recordType: 'admission_application',
      recordId: res.rows[0]!.id,
      updatedSummary: { application_number: appNumber, state: initialState },
      correlationId
    });
    return res.rows[0];
  }

  async transitionApplication(
    auth: AuthenticatedContext,
    applicationId: string,
    targetState: AdmissionState,
    remarks: string | undefined,
    correlationId: string
  ) {
    if (targetState === 'CONVERTED') {
      throw new DomainException(
        ERROR_CODES.INVALID_STATE_TRANSITION,
        'Use the explicit conversion endpoint to convert an approved admission into an official student profile.',
        HttpStatus.BAD_REQUEST
      );
    }

    const existing = await this.db.query<{ id: string; state: AdmissionState }>(
      'SELECT id, state FROM admission_applications WHERE id = $1 AND school_id = $2',
      [applicationId, auth.schoolId]
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Admission application not found.', HttpStatus.NOT_FOUND);
    }

    if (!canTransition(ADMISSION_TRANSITIONS, current.state, targetState)) {
      throw new DomainException(
        ERROR_CODES.INVALID_STATE_TRANSITION,
        `Cannot transition admission from ${current.state} to ${targetState}.`,
        HttpStatus.BAD_REQUEST
      );
    }

    if (targetState === 'REJECTED' && (!remarks || remarks.trim().length < 3)) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'A rejection reason is required when rejecting an admission application.',
        HttpStatus.BAD_REQUEST,
        'remarks'
      );
    }

    const updated = await this.db.query(
      `UPDATE admission_applications
       SET state = $3,
           decision_remarks = COALESCE($4, decision_remarks),
           decided_by = CASE WHEN $3 IN ('APPROVED', 'REJECTED') THEN $5 ELSE decided_by END,
           decided_at = CASE WHEN $3 IN ('APPROVED', 'REJECTED') THEN NOW() ELSE decided_at END,
           version = version + 1,
           updated_at = NOW()
       WHERE id = $1 AND school_id = $2
       RETURNING *`,
      [applicationId, auth.schoolId, targetState, remarks ?? null, auth.userId]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: `ADMISSION_${targetState}`,
      module: 'Admissions',
      recordType: 'admission_application',
      recordId: applicationId,
      previousSummary: { state: current.state },
      updatedSummary: { state: targetState, remarks },
      correlationId
    });
    return updated.rows[0];
  }

  async convertToStudent(
    auth: AuthenticatedContext,
    applicationId: string,
    payload: { student_number: string; section_id?: string; roll_number?: string },
    correlationId: string
  ) {
    return this.db.transaction(async (tx) => {
      const appRes = await tx.query<{
        id: string;
        state: AdmissionState;
        applicant_name: string;
        date_of_birth: string;
        gender: string;
        guardian_name: string;
        guardian_phone: string;
        guardian_email: string | null;
        session_id: string;
      }>(
        'SELECT * FROM admission_applications WHERE id = $1 AND school_id = $2 FOR UPDATE',
        [applicationId, auth.schoolId]
      );
      const appRow = appRes.rows[0];
      if (!appRow) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Admission application not found.', HttpStatus.NOT_FOUND);
      }
      if (appRow.state === 'CONVERTED') {
        throw new DomainException(
          ERROR_CODES.DUPLICATE_OPERATION,
          'This admission application has already been converted to an official student profile.',
          HttpStatus.CONFLICT
        );
      }
      if (appRow.state !== 'APPROVED') {
        throw new DomainException(
          ERROR_CODES.INVALID_STATE_TRANSITION,
          `Only APPROVED applications can be converted (current state: ${appRow.state}).`,
          HttpStatus.BAD_REQUEST
        );
      }

      // Duplicate student profile check (same name + DOB in school)
      const dupStudent = await tx.query<{ id: string }>(
        `SELECT id FROM students
         WHERE school_id = $1 AND LOWER(display_name) = LOWER($2) AND date_of_birth = $3 AND archived_at IS NULL
         LIMIT 1`,
        [auth.schoolId, appRow.applicant_name, appRow.date_of_birth]
      );
      if (dupStudent.rows[0]) {
        throw new DomainException(
          ERROR_CODES.CONFLICT,
          'An active student profile with matching name and date of birth already exists.',
          HttpStatus.CONFLICT
        );
      }

      // Create official Student profile
      const stuRes = await tx.query<{ id: string }>(
        `INSERT INTO students (
          school_id, student_number, display_name, date_of_birth, gender, contact_phone, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [
          auth.schoolId,
          payload.student_number,
          appRow.applicant_name,
          appRow.date_of_birth,
          appRow.gender,
          appRow.guardian_phone,
          auth.userId
        ]
      );
      const student = stuRes.rows[0]!;

      // Create official Guardian + verified active link
      const guardRes = await tx.query<{ id: string }>(
        `INSERT INTO guardians (school_id, name, phone, email, verified_contact_state, created_by)
         VALUES ($1, $2, $3, $4, 'VERIFIED', $5)
         RETURNING id`,
        [
          auth.schoolId,
          appRow.guardian_name,
          appRow.guardian_phone,
          appRow.guardian_email,
          auth.userId
        ]
      );
      await tx.query(
        `INSERT INTO guardian_student_links (
          school_id, guardian_id, student_id, relationship, state, verified_at, verified_by, created_by
        ) VALUES ($1, $2, $3, 'GUARDIAN', 'ACTIVE', NOW(), $4, $4)`,
        [auth.schoolId, guardRes.rows[0]!.id, student.id, auth.userId]
      );

      // Optional initial class/section allocation
      let enrollment: unknown = null;
      if (payload.section_id) {
        const enrRes = await tx.query(
          `INSERT INTO enrollments (school_id, student_id, section_id, session_id, roll_number, state, created_by)
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6)
           RETURNING *`,
          [
            auth.schoolId,
            student.id,
            payload.section_id,
            appRow.session_id,
            payload.roll_number ?? null,
            auth.userId
          ]
        );
        enrollment = enrRes.rows[0];
      }

      await tx.query(
        `INSERT INTO student_conversions (school_id, application_id, student_id, converted_by)
         VALUES ($1, $2, $3, $4)`,
        [auth.schoolId, applicationId, student.id, auth.userId]
      );

      await tx.query(
        `UPDATE admission_applications
         SET state = 'CONVERTED', version = version + 1, updated_at = NOW()
         WHERE id = $1`,
        [applicationId]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: 'ADMISSION_CONVERTED_TO_STUDENT',
          module: 'Admissions',
          recordType: 'student_conversion',
          recordId: student.id,
          previousSummary: { application_id: applicationId, state: 'APPROVED' },
          updatedSummary: { student_id: student.id, student_number: payload.student_number },
          correlationId
        },
        tx
      );

      return {
        application_id: applicationId,
        student,
        guardian_id: guardRes.rows[0]!.id,
        enrollment
      };
    });
  }
}
