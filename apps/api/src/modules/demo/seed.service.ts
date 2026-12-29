import crypto from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES, ROLE_CODES, RoleCode } from '@smart-school/contracts';
import { DomainException } from '../../common/http-envelope';
import { loadConfig } from '../../config/env';
import { DatabaseService, SqlExecutor } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { hashPassword } from '../auth/password.util';

export interface DemoPasswordOverrides {
  director?: string;
  administrator?: string;
  teacher?: string;
  parent?: string;
  student?: string;
}

export interface SeedCredentialRecord {
  role: RoleCode;
  email: string;
  display_name: string;
  password: string;
}

export interface SeedResult {
  seeded: boolean;
  school_id: string;
  session_id: string;
  credentials: SeedCredentialRecord[];
}

function resolvePassword(override: string | undefined, envKey: string): string {
  if (override && override.trim().length >= 8) return override.trim();
  const fromEnv = process.env[envKey];
  if (fromEnv && fromEnv.trim().length >= 8) return fromEnv.trim();
  return `Exh-${crypto.randomBytes(6).toString('base64url')}9!`;
}

// Fixed deterministic UUIDs for seeded fictional entities so repeated resets yield predictable references
export const DEMO_IDS = {
  SCHOOL: '10000000-0000-4000-8000-000000000001',
  SESSION_PREV: '10000000-0000-4000-8000-000000000010',
  SESSION_ACTIVE: '10000000-0000-4000-8000-000000000011',
  USER_DIRECTOR: '20000000-0000-4000-8000-000000000001',
  USER_ADMIN: '20000000-0000-4000-8000-000000000002',
  USER_TEACHER_1: '20000000-0000-4000-8000-000000000003',
  USER_TEACHER_2: '20000000-0000-4000-8000-000000000004',
  USER_TEACHER_3: '20000000-0000-4000-8000-000000000005',
  USER_PARENT_1: '20000000-0000-4000-8000-000000000006',
  USER_PARENT_2: '20000000-0000-4000-8000-000000000007',
  USER_STUDENT_1: '20000000-0000-4000-8000-000000000008',
  USER_STUDENT_2: '20000000-0000-4000-8000-000000000009',
  USER_STUDENT_3: '20000000-0000-4000-8000-000000000010',
  STAFF_TEACHER_1: '30000000-0000-4000-8000-000000000001',
  STAFF_TEACHER_2: '30000000-0000-4000-8000-000000000002',
  STAFF_TEACHER_3: '30000000-0000-4000-8000-000000000003',
  STAFF_NON_TEACHING: '30000000-0000-4000-8000-000000000004',
  GUARDIAN_1: '31000000-0000-4000-8000-000000000001',
  GUARDIAN_2: '31000000-0000-4000-8000-000000000002',
  STUDENT_1: '32000000-0000-4000-8000-000000000001',
  STUDENT_2: '32000000-0000-4000-8000-000000000002',
  STUDENT_3: '32000000-0000-4000-8000-000000000003',
  STUDENT_4: '32000000-0000-4000-8000-000000000004',
  STUDENT_5: '32000000-0000-4000-8000-000000000005',
  CLASS_PN: '40000000-0000-4000-8000-000000000001',
  CLASS_1: '40000000-0000-4000-8000-000000000002',
  CLASS_6: '40000000-0000-4000-8000-000000000003',
  CLASS_7: '40000000-0000-4000-8000-000000000004',
  SECTION_PN_A: '41000000-0000-4000-8000-000000000001',
  SECTION_1_A: '41000000-0000-4000-8000-000000000002',
  SECTION_6_A: '41000000-0000-4000-8000-000000000003',
  SECTION_6_B: '41000000-0000-4000-8000-000000000004',
  SECTION_7_A: '41000000-0000-4000-8000-000000000005',
  SUBJECT_MATH: '42000000-0000-4000-8000-000000000001',
  SUBJECT_SCI: '42000000-0000-4000-8000-000000000002',
  SUBJECT_ENG: '42000000-0000-4000-8000-000000000003',
  SUBJECT_SOC: '42000000-0000-4000-8000-000000000004',
  ENROLL_1: '43000000-0000-4000-8000-000000000001',
  ENROLL_2: '43000000-0000-4000-8000-000000000002',
  ENROLL_3: '43000000-0000-4000-8000-000000000003',
  ENROLL_4: '43000000-0000-4000-8000-000000000004',
  ENROLL_5: '43000000-0000-4000-8000-000000000005',
  EXAM_MID: '50000000-0000-4000-8000-000000000001',
  EXAM_FINAL: '50000000-0000-4000-8000-000000000002',
  TIMETABLE_VER: '51000000-0000-4000-8000-000000000001',
  HOMEWORK_1: '52000000-0000-4000-8000-000000000001',
  ASSIGNMENT_1: '53000000-0000-4000-8000-000000000001',
  FEE_ITEM_1: '60000000-0000-4000-8000-000000000001',
  FEE_ITEM_2: '60000000-0000-4000-8000-000000000002',
  FEE_ITEM_3: '60000000-0000-4000-8000-000000000003',
  CONV_PARENT_TEACHER: '70000000-0000-4000-8000-000000000001',
  CONV_SUPPORT: '70000000-0000-4000-8000-000000000002'
} as const;

@Injectable()
export class SeedService {
  private readonly config = loadConfig();

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async seedIfEmpty(overrides?: DemoPasswordOverrides): Promise<SeedResult | null> {
    const existing = await this.db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM schools');
    if (Number(existing.rows[0]?.count ?? 0) > 0) {
      return null;
    }
    return this.seedDemoDataset(overrides);
  }

  async resetDemoData(
    actorId: string,
    actorRole: RoleCode,
    correlationId: string,
    overrides?: DemoPasswordOverrides
  ): Promise<SeedResult> {
    if (!this.config.allowDemoReset) {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Demo reset is disabled in this environment.',
        HttpStatus.FORBIDDEN
      );
    }

    await this.db.exec(`
      TRUNCATE TABLE
        idempotency_keys, backup_events, report_runs, report_definitions,
        security_events, audit_events, scan_results, file_links, files,
        moderation_reports, call_participants, call_sessions, message_receipts,
        messages, conversation_participants, conversations, notification_recipients,
        notifications, announcements, approval_events, approval_requests,
        expenses, concession_refund_requests, receipts, payments, fee_items,
        fee_structures, result_items, results, examination_schedules, examinations,
        study_materials, assignment_submissions, assignments, class_register_entries,
        homework, attendance_correction_requests, attendance_records,
        timetable_substitutions, timetable_entries, timetable_versions,
        timetable_periods, student_conversions, admission_applications,
        enrollments, teacher_assignments, subjects, sections, classes,
        staff_duties, staff_leave_requests, staff_attendance_records, staff,
        guardian_student_links, guardians, students, sessions, user_roles,
        users, roles, school_preferences, school_policies, school_calendar_events,
        academic_sessions, school_profiles, schools
      RESTART IDENTITY CASCADE;
    `);

    const result = await this.seedDemoDataset(overrides);
    await this.audit.recordAudit({
      schoolId: result.school_id,
      actorId,
      actorRole,
      action: 'DEMO_DATA_RESET',
      module: 'School Settings',
      recordType: 'school',
      recordId: result.school_id,
      updatedSummary: { reset_at: new Date().toISOString() },
      correlationId
    });

    return result;
  }

  async seedDemoDataset(overrides?: DemoPasswordOverrides): Promise<SeedResult> {
    const directorPw = resolvePassword(overrides?.director, 'DEMO_DIRECTOR_PASSWORD');
    const adminPw = resolvePassword(overrides?.administrator, 'DEMO_ADMIN_PASSWORD');
    const teacherPw = resolvePassword(overrides?.teacher, 'DEMO_TEACHER_PASSWORD');
    const parentPw = resolvePassword(overrides?.parent, 'DEMO_PARENT_PASSWORD');
    const studentPw = resolvePassword(overrides?.student, 'DEMO_STUDENT_PASSWORD');

    const [dirHash, admHash, tchHash, parHash, stuHash] = await Promise.all([
      hashPassword(directorPw),
      hashPassword(adminPw),
      hashPassword(teacherPw),
      hashPassword(parentPw),
      hashPassword(studentPw)
    ]);

    const today = new Date().toISOString().slice(0, 10);
    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString();
    const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const pastDue = new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10);

    await this.db.transaction(async (tx: SqlExecutor) => {
      // 1. Roles
      const roleIds: Record<RoleCode, string> = {
        DIRECTOR: '00000000-0000-4000-8000-000000000001',
        ADMINISTRATOR: '00000000-0000-4000-8000-000000000002',
        TEACHER: '00000000-0000-4000-8000-000000000003',
        PARENT: '00000000-0000-4000-8000-000000000004',
        STUDENT: '00000000-0000-4000-8000-000000000005'
      };
      for (const code of ROLE_CODES) {
        await tx.query(
          `INSERT INTO roles (id, code, name, description)
           VALUES ($1, $2, $3, $4) ON CONFLICT (code) DO NOTHING`,
          [roleIds[code], code, code.charAt(0) + code.slice(1).toLowerCase(), `${code} system role`]
        );
      }

      // 2. Neutral Demonstration School
      await tx.query(
        `INSERT INTO schools (id, code, name, is_demo, status)
         VALUES ($1, 'DEMO-SCHOOL-01', 'Horizon Academy (Exhibition Demo)', TRUE, 'ACTIVE')`,
        [DEMO_IDS.SCHOOL]
      );

      await tx.query(
        `INSERT INTO school_profiles (
          school_id, display_name, tagline, address, official_email, official_phone,
          board_affiliation, affiliation_code
        ) VALUES (
          $1, 'Horizon Academy — Exhibition Demo',
          'Fictional Demonstration Dataset Only — Not a Real Institution',
          '100 Demonstration Campus Road, Neutral City 000000',
          'office@horizon.demo.invalid', '+00-000-000-0100',
          'Demo Academic Board', 'DEMO-BRD-2026'
        )`,
        [DEMO_IDS.SCHOOL]
      );

      // 3. Academic Sessions
      await tx.query(
        `INSERT INTO academic_sessions (id, school_id, name, starts_on, ends_on, state)
         VALUES
           ($1, $3, '2025-26', '2025-04-01', '2026-03-31', 'CLOSED'),
           ($2, $3, '2026-27', '2026-04-01', '2027-03-31', 'ACTIVE')`,
        [DEMO_IDS.SESSION_PREV, DEMO_IDS.SESSION_ACTIVE, DEMO_IDS.SCHOOL]
      );

      // 4. School Calendar, Policies & Preferences (G3-G5)
      await tx.query(
        `INSERT INTO school_calendar_events (school_id, session_id, title, event_type, starts_on, ends_on, description)
         VALUES
           ($1, $2, 'Annual Science & Tech Exhibition', 'EVENT', $3, $3, 'Fictional demonstration showcase day'),
           ($1, $2, 'Winter Recess Holiday', 'HOLIDAY', '2026-12-25', '2026-12-31', 'Scheduled academic holiday'),
           ($1, $2, 'Final Term Examination Window', 'EXAM_WINDOW', '2027-02-15', '2027-02-28', 'Central exam window')`,
        [DEMO_IDS.SCHOOL, DEMO_IDS.SESSION_ACTIVE, today]
      );

      const policies: Array<[string, unknown]> = [
        ['attendance_teacher_edit_after_submit', { enabled: true, requires_reason: true }],
        ['results_teacher_can_publish', { enabled: false }],
        ['approval_financial_threshold', { admin_max_amount: 5000, director_required_above: 5000 }],
        ['consumer_parent_assignment_submit', { enabled: false }],
        ['consumer_student_attendance_request', { enabled: true }],
        ['consumer_student_teacher_chat', { enabled: true, moderated: true }],
        ['consumer_lock_screen_preview', { redact_sensitive: true }],
        ['communication_blocked_terms', { terms: ['personal_whatsapp', 'bank_otp', 'private_phone_request'] }]
      ];
      for (const [k, v] of policies) {
        await tx.query(
          `INSERT INTO school_policies (school_id, policy_key, policy_value) VALUES ($1, $2, $3)`,
          [DEMO_IDS.SCHOOL, k, JSON.stringify(v)]
        );
      }

      await tx.query(`INSERT INTO school_preferences (school_id) VALUES ($1)`, [DEMO_IDS.SCHOOL]);

      // 5. Users & Role Assignments (1 Director, 1 Administrator, 3 Teachers, 2 Parents, 3 Students)
      const usersToSeed: Array<{
        id: string;
        email: string;
        name: string;
        hash: string;
        role: RoleCode;
      }> = [
        { id: DEMO_IDS.USER_DIRECTOR, email: 'director@horizon.demo.invalid', name: 'Dr. Kavita Mehta', hash: dirHash, role: 'DIRECTOR' },
        { id: DEMO_IDS.USER_ADMIN, email: 'admin@horizon.demo.invalid', name: 'Rajesh Verma', hash: admHash, role: 'ADMINISTRATOR' },
        { id: DEMO_IDS.USER_TEACHER_1, email: 'ananya.sharma@horizon.demo.invalid', name: 'Ananya Sharma', hash: tchHash, role: 'TEACHER' },
        { id: DEMO_IDS.USER_TEACHER_2, email: 'vikram.nair@horizon.demo.invalid', name: 'Vikram Nair', hash: tchHash, role: 'TEACHER' },
        { id: DEMO_IDS.USER_TEACHER_3, email: 'meera.iyer@horizon.demo.invalid', name: 'Meera Iyer', hash: tchHash, role: 'TEACHER' },
        { id: DEMO_IDS.USER_PARENT_1, email: 'priya.kapoor@horizon.demo.invalid', name: 'Priya Kapoor', hash: parHash, role: 'PARENT' },
        { id: DEMO_IDS.USER_PARENT_2, email: 'rohan.das@horizon.demo.invalid', name: 'Rohan Das', hash: parHash, role: 'PARENT' },
        { id: DEMO_IDS.USER_STUDENT_1, email: 'aarav.kapoor@horizon.demo.invalid', name: 'Aarav Kapoor', hash: stuHash, role: 'STUDENT' },
        { id: DEMO_IDS.USER_STUDENT_2, email: 'diya.kapoor@horizon.demo.invalid', name: 'Diya Kapoor', hash: stuHash, role: 'STUDENT' },
        { id: DEMO_IDS.USER_STUDENT_3, email: 'kabir.das@horizon.demo.invalid', name: 'Kabir Das', hash: stuHash, role: 'STUDENT' }
      ];

      for (const u of usersToSeed) {
        await tx.query(
          `INSERT INTO users (id, school_id, email, display_name, password_hash, status)
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE')`,
          [u.id, DEMO_IDS.SCHOOL, u.email, u.name, u.hash]
        );
        await tx.query(
          `INSERT INTO user_roles (school_id, user_id, role_id, role_code, is_active)
           VALUES ($1, $2, $3, $4, TRUE)`,
          [DEMO_IDS.SCHOOL, u.id, roleIds[u.role], u.role]
        );
      }

      // 6. Staff & Teachers
      await tx.query(
        `INSERT INTO staff (id, school_id, user_id, employee_code, display_name, staff_category, designation, department, joining_date)
         VALUES
           ($1, $5, $6, 'EMP-T01', 'Ananya Sharma', 'TEACHER', 'Senior Mathematics Teacher', 'Mathematics', '2022-06-15'),
           ($2, $5, $7, 'EMP-T02', 'Vikram Nair', 'TEACHER', 'Science Teacher', 'Science', '2023-07-01'),
           ($3, $5, $8, 'EMP-T03', 'Meera Iyer', 'TEACHER', 'English Teacher', 'Languages', '2024-04-10'),
           ($4, $5, NULL, 'EMP-NT01', 'Suresh Patel', 'NON_TEACHING', 'Operations & Lab Coordinator', 'Operations', '2021-08-01')`,
        [
          DEMO_IDS.STAFF_TEACHER_1,
          DEMO_IDS.STAFF_TEACHER_2,
          DEMO_IDS.STAFF_TEACHER_3,
          DEMO_IDS.STAFF_NON_TEACHING,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.USER_TEACHER_1,
          DEMO_IDS.USER_TEACHER_2,
          DEMO_IDS.USER_TEACHER_3
        ]
      );

      // 7. Students & Guardians
      await tx.query(
        `INSERT INTO students (id, school_id, user_id, student_number, display_name, date_of_birth, gender)
         VALUES
           ($1, $6, $7, 'STU-2026-001', 'Aarav Kapoor', '2014-05-12', 'MALE'),
           ($2, $6, $8, 'STU-2026-002', 'Diya Kapoor', '2014-11-04', 'FEMALE'),
           ($3, $6, $9, 'STU-2026-003', 'Kabir Das', '2013-08-21', 'MALE'),
           ($4, $6, NULL, 'STU-2026-004', 'Ishaan Roy', '2021-03-10', 'MALE'),
           ($5, $6, NULL, 'STU-2026-005', 'Naina Joshi', '2019-09-17', 'FEMALE')`,
        [
          DEMO_IDS.STUDENT_1,
          DEMO_IDS.STUDENT_2,
          DEMO_IDS.STUDENT_3,
          DEMO_IDS.STUDENT_4,
          DEMO_IDS.STUDENT_5,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.USER_STUDENT_1,
          DEMO_IDS.USER_STUDENT_2,
          DEMO_IDS.USER_STUDENT_3
        ]
      );

      await tx.query(
        `INSERT INTO guardians (id, school_id, user_id, name, phone, email, verified_contact_state)
         VALUES
           ($1, $3, $4, 'Priya Kapoor', '+00-90000-00011', 'priya.kapoor@horizon.demo.invalid', 'VERIFIED'),
           ($2, $3, $5, 'Rohan Das', '+00-90000-00012', 'rohan.das@horizon.demo.invalid', 'VERIFIED')`,
        [
          DEMO_IDS.GUARDIAN_1,
          DEMO_IDS.GUARDIAN_2,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.USER_PARENT_1,
          DEMO_IDS.USER_PARENT_2
        ]
      );

      await tx.query(
        `INSERT INTO guardian_student_links (school_id, guardian_id, student_id, relationship, state, verified_at, verified_by)
         VALUES
           ($1, $2, $4, 'MOTHER', 'ACTIVE', NOW(), $6),
           ($1, $2, $5, 'MOTHER', 'ACTIVE', NOW(), $6),
           ($1, $3, $7, 'FATHER', 'ACTIVE', NOW(), $6)`,
        [
          DEMO_IDS.SCHOOL,
          DEMO_IDS.GUARDIAN_1,
          DEMO_IDS.GUARDIAN_2,
          DEMO_IDS.STUDENT_1,
          DEMO_IDS.STUDENT_2,
          DEMO_IDS.USER_ADMIN,
          DEMO_IDS.STUDENT_3
        ]
      );

      // 8. Classes, Sections, Subjects, Teacher Assignments, Enrollments
      await tx.query(
        `INSERT INTO classes (id, school_id, name, display_order)
         VALUES
           ($1, $5, 'Pre-Nursery', 1),
           ($2, $5, 'Class 1', 2),
           ($3, $5, 'Class 6', 6),
           ($4, $5, 'Class 7', 7)`,
        [DEMO_IDS.CLASS_PN, DEMO_IDS.CLASS_1, DEMO_IDS.CLASS_6, DEMO_IDS.CLASS_7, DEMO_IDS.SCHOOL]
      );

      await tx.query(
        `INSERT INTO sections (id, school_id, class_id, session_id, name, capacity)
         VALUES
           ($1, $6, $7, $11, 'A', 30),
           ($2, $6, $8, $11, 'A', 35),
           ($3, $6, $9, $11, 'A', 40),
           ($4, $6, $9, $11, 'B', 40),
           ($5, $6, $10, $11, 'A', 40)`,
        [
          DEMO_IDS.SECTION_PN_A,
          DEMO_IDS.SECTION_1_A,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SECTION_6_B,
          DEMO_IDS.SECTION_7_A,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.CLASS_PN,
          DEMO_IDS.CLASS_1,
          DEMO_IDS.CLASS_6,
          DEMO_IDS.CLASS_7,
          DEMO_IDS.SESSION_ACTIVE
        ]
      );

      await tx.query(
        `INSERT INTO subjects (id, school_id, code, name)
         VALUES
           ($1, $5, 'MATH', 'Mathematics'),
           ($2, $5, 'SCI', 'Science'),
           ($3, $5, 'ENG', 'English'),
           ($4, $5, 'SOC', 'Social Studies')`,
        [
          DEMO_IDS.SUBJECT_MATH,
          DEMO_IDS.SUBJECT_SCI,
          DEMO_IDS.SUBJECT_ENG,
          DEMO_IDS.SUBJECT_SOC,
          DEMO_IDS.SCHOOL
        ]
      );

      // Class teacher & subject teacher allocations
      await tx.query(
        `INSERT INTO teacher_assignments (school_id, session_id, staff_id, section_id, subject_id, assignment_type, assigned_by)
         VALUES
           ($1, $2, $3, $6, NULL, 'CLASS_TEACHER', $9),
           ($1, $2, $3, $6, $10, 'SUBJECT_TEACHER', $9),
           ($1, $2, $4, $7, NULL, 'CLASS_TEACHER', $9),
           ($1, $2, $4, $7, $11, 'SUBJECT_TEACHER', $9),
           ($1, $2, $5, $8, NULL, 'CLASS_TEACHER', $9),
           ($1, $2, $5, $8, $12, 'SUBJECT_TEACHER', $9),
           ($1, $2, $4, $6, $11, 'SUBJECT_TEACHER', $9)`,
        [
          DEMO_IDS.SCHOOL,
          DEMO_IDS.SESSION_ACTIVE,
          DEMO_IDS.STAFF_TEACHER_1,
          DEMO_IDS.STAFF_TEACHER_2,
          DEMO_IDS.STAFF_TEACHER_3,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SECTION_6_B,
          DEMO_IDS.SECTION_7_A,
          DEMO_IDS.USER_ADMIN,
          DEMO_IDS.SUBJECT_MATH,
          DEMO_IDS.SUBJECT_SCI,
          DEMO_IDS.SUBJECT_ENG
        ]
      );

      await tx.query(
        `INSERT INTO enrollments (id, school_id, student_id, section_id, session_id, roll_number, state)
         VALUES
           ($1, $6, $7, $12, $16, '6A-01', 'ACTIVE'),
           ($2, $6, $8, $13, $16, '6B-01', 'ACTIVE'),
           ($3, $6, $9, $14, $16, '7A-01', 'ACTIVE'),
           ($4, $6, $10, $15, $16, 'PN-01', 'ACTIVE'),
           ($5, $6, $11, $17, $16, '1A-01', 'ACTIVE')`,
        [
          DEMO_IDS.ENROLL_1,
          DEMO_IDS.ENROLL_2,
          DEMO_IDS.ENROLL_3,
          DEMO_IDS.ENROLL_4,
          DEMO_IDS.ENROLL_5,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.STUDENT_1,
          DEMO_IDS.STUDENT_2,
          DEMO_IDS.STUDENT_3,
          DEMO_IDS.STUDENT_4,
          DEMO_IDS.STUDENT_5,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SECTION_6_B,
          DEMO_IDS.SECTION_7_A,
          DEMO_IDS.SECTION_PN_A,
          DEMO_IDS.SESSION_ACTIVE,
          DEMO_IDS.SECTION_1_A
        ]
      );

      // 9. Admissions
      await tx.query(
        `INSERT INTO admission_applications (
          school_id, application_number, session_id, target_class_id,
          applicant_name, date_of_birth, gender, guardian_name, guardian_phone, guardian_email, state
        ) VALUES
          ($1, 'ADM-2026-101', $2, $3, 'Tara Menon', '2014-02-14', 'FEMALE', 'Sonia Menon', '+00-90000-00051', 'sonia.menon@horizon.demo.invalid', 'APPROVED'),
          ($1, 'ADM-2026-102', $2, $4, 'Vivaan Rao', '2013-07-08', 'MALE', 'Arjun Rao', '+00-90000-00052', 'arjun.rao@horizon.demo.invalid', 'UNDER_REVIEW')`,
        [DEMO_IDS.SCHOOL, DEMO_IDS.SESSION_ACTIVE, DEMO_IDS.CLASS_6, DEMO_IDS.CLASS_7]
      );

      // 10. Centralized Timetable
      const p1 = '51100000-0000-4000-8000-000000000001';
      const p2 = '51100000-0000-4000-8000-000000000002';
      const p3 = '51100000-0000-4000-8000-000000000003';
      await tx.query(
        `INSERT INTO timetable_periods (id, school_id, session_id, period_number, label, starts_at, ends_at, is_break)
         VALUES
           ($1, $4, $5, 1, 'Period 1', '08:30', '09:15', FALSE),
           ($2, $4, $5, 2, 'Period 2', '09:15', '10:00', FALSE),
           ($3, $4, $5, 3, 'Short Break', '10:00', '10:15', TRUE)`,
        [p1, p2, p3, DEMO_IDS.SCHOOL, DEMO_IDS.SESSION_ACTIVE]
      );

      await tx.query(
        `INSERT INTO timetable_versions (id, school_id, session_id, title, revision_number, state, published_at, published_by)
         VALUES ($1, $2, $3, 'Master Timetable 2026-27', 1, 'PUBLISHED', NOW(), $4)`,
        [DEMO_IDS.TIMETABLE_VER, DEMO_IDS.SCHOOL, DEMO_IDS.SESSION_ACTIVE, DEMO_IDS.USER_ADMIN]
      );

      await tx.query(
        `INSERT INTO timetable_entries (school_id, version_id, section_id, subject_id, teacher_id, period_id, day_of_week, room)
         VALUES
           ($1, $2, $3, $6, $9, $12, 1, 'Room 201'),
           ($1, $2, $3, $7, $10, $13, 1, 'Lab 1'),
           ($1, $2, $4, $7, $10, $12, 1, 'Room 202'),
           ($1, $2, $5, $8, $11, $12, 1, 'Room 301')`,
        [
          DEMO_IDS.SCHOOL,
          DEMO_IDS.TIMETABLE_VER,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SECTION_6_B,
          DEMO_IDS.SECTION_7_A,
          DEMO_IDS.SUBJECT_MATH,
          DEMO_IDS.SUBJECT_SCI,
          DEMO_IDS.SUBJECT_ENG,
          DEMO_IDS.STAFF_TEACHER_1,
          DEMO_IDS.STAFF_TEACHER_2,
          DEMO_IDS.STAFF_TEACHER_3,
          p1,
          p2
        ]
      );

      // 11. Attendance (Class 6-A, 6-B, Pre-Nursery, Class 1 submitted; Class 7-A intentionally NOT_SUBMITTED today)
      await tx.query(
        `INSERT INTO attendance_records (school_id, enrollment_id, section_id, session_id, date, status, submission_state, recorded_by)
         VALUES
           ($1, $2, $6, $10, $11, 'PRESENT', 'SUBMITTED', $12),
           ($1, $3, $7, $10, $11, 'PRESENT', 'SUBMITTED', $13),
           ($1, $4, $8, $10, $11, 'PRESENT', 'SUBMITTED', $12),
           ($1, $5, $9, $10, $11, 'ABSENT', 'SUBMITTED', $12)`,
        [
          DEMO_IDS.SCHOOL,
          DEMO_IDS.ENROLL_1,
          DEMO_IDS.ENROLL_2,
          DEMO_IDS.ENROLL_4,
          DEMO_IDS.ENROLL_5,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SECTION_6_B,
          DEMO_IDS.SECTION_PN_A,
          DEMO_IDS.SECTION_1_A,
          DEMO_IDS.SESSION_ACTIVE,
          today,
          DEMO_IDS.USER_TEACHER_1,
          DEMO_IDS.USER_TEACHER_2
        ]
      );

      // 12. Homework, Digital Class Register, Assignments & Study Materials
      await tx.query(
        `INSERT INTO homework (id, school_id, session_id, section_id, subject_id, teacher_id, title, instructions, due_at, publication_state, published_at, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, 'Fractions & Decimals Practice', 'Solve Exercise 3.2 Questions 1-8 in notebook.', $7, 'PUBLISHED', NOW(), $8)`,
        [
          DEMO_IDS.HOMEWORK_1,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.SESSION_ACTIVE,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SUBJECT_MATH,
          DEMO_IDS.STAFF_TEACHER_1,
          nextWeek,
          DEMO_IDS.USER_TEACHER_1
        ]
      );

      await tx.query(
        `INSERT INTO class_register_entries (school_id, session_id, section_id, subject_id, teacher_id, entry_date, topics_covered, classwork_summary, homework_id, status, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, 'Equivalent Fractions', 'Solved 5 board examples with students.', $7, 'SUBMITTED', $8)`,
        [
          DEMO_IDS.SCHOOL,
          DEMO_IDS.SESSION_ACTIVE,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SUBJECT_MATH,
          DEMO_IDS.STAFF_TEACHER_1,
          today,
          DEMO_IDS.HOMEWORK_1,
          DEMO_IDS.USER_TEACHER_1
        ]
      );

      await tx.query(
        `INSERT INTO assignments (id, school_id, session_id, section_id, subject_id, teacher_id, title, instructions, max_marks, due_at, state, published_at, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, 'Real-World Ratio Mini Project', 'Measure 3 household ratios and show simplified forms.', 25, $7, 'PUBLISHED', NOW(), $8)`,
        [
          DEMO_IDS.ASSIGNMENT_1,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.SESSION_ACTIVE,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SUBJECT_MATH,
          DEMO_IDS.STAFF_TEACHER_1,
          nextWeek,
          DEMO_IDS.USER_TEACHER_1
        ]
      );

      await tx.query(
        `INSERT INTO assignment_submissions (school_id, assignment_id, student_id, version, submission_text, state, submitted_by, submitted_at)
         VALUES ($1, $2, $3, 1, 'Water to flour ratio 2:3, notebook length to width 4:3, window panes 3:2.', 'SUBMITTED', $4, NOW())`,
        [DEMO_IDS.SCHOOL, DEMO_IDS.ASSIGNMENT_1, DEMO_IDS.STUDENT_1, DEMO_IDS.USER_STUDENT_1]
      );

      await tx.query(
        `INSERT INTO study_materials (school_id, session_id, section_id, subject_id, teacher_id, title, description, publication_state, published_at, created_by)
         VALUES ($1, $2, $3, $4, $5, 'Fractions Visual Reference Guide', 'Illustrated summary of numerator, denominator, and simplification rules.', 'PUBLISHED', NOW(), $6)`,
        [
          DEMO_IDS.SCHOOL,
          DEMO_IDS.SESSION_ACTIVE,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SUBJECT_MATH,
          DEMO_IDS.STAFF_TEACHER_1,
          DEMO_IDS.USER_TEACHER_1
        ]
      );

      // 13. Examinations & Results (1 Published result for Aarav, 1 Verified-but-UNPUBLISHED result for Diya)
      await tx.query(
        `INSERT INTO examinations (id, school_id, session_id, name, exam_type, state, published_at, published_by)
         VALUES
           ($1, $3, $4, 'Mid-Term Assessment 2026', 'TERM', 'PUBLISHED', NOW(), $5),
           ($2, $3, $4, 'Final Term Assessment 2027', 'TERM', 'SCHEDULED', NULL, NULL)`,
        [
          DEMO_IDS.EXAM_MID,
          DEMO_IDS.EXAM_FINAL,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.SESSION_ACTIVE,
          DEMO_IDS.USER_DIRECTOR
        ]
      );

      await tx.query(
        `INSERT INTO examination_schedules (school_id, examination_id, subject_id, section_id, starts_at, ends_at, room, max_marks, state)
         VALUES
           ($1, $2, $4, $6, NOW() + INTERVAL '14 days', NOW() + INTERVAL '14 days 2 hours', 'Hall A', 100, 'PUBLISHED'),
           ($1, $3, $5, $7, NOW() + INTERVAL '45 days', NOW() + INTERVAL '45 days 2 hours', 'Hall B', 100, 'PUBLISHED')`,
        [
          DEMO_IDS.SCHOOL,
          DEMO_IDS.EXAM_MID,
          DEMO_IDS.EXAM_FINAL,
          DEMO_IDS.SUBJECT_MATH,
          DEMO_IDS.SUBJECT_SCI,
          DEMO_IDS.SECTION_6_A,
          DEMO_IDS.SECTION_6_B
        ]
      );

      const res1 = '54000000-0000-4000-8000-000000000001';
      const res2 = '54000000-0000-4000-8000-000000000002';
      await tx.query(
        `INSERT INTO results (id, school_id, examination_id, student_id, state, total_marks, max_total_marks, percentage, overall_grade, entered_by, verified_by, verified_at, published_by, published_at)
         VALUES
           ($1, $3, $4, $5, 'PUBLISHED', 178, 200, 89.00, 'A', $7, $8, NOW(), $9, NOW()),
           ($2, $3, $4, $6, 'VERIFIED', 164, 200, 82.00, 'A', $7, $8, NOW(), NULL, NULL)`,
        [
          res1,
          res2,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.EXAM_MID,
          DEMO_IDS.STUDENT_1,
          DEMO_IDS.STUDENT_2,
          DEMO_IDS.USER_TEACHER_1,
          DEMO_IDS.USER_ADMIN,
          DEMO_IDS.USER_DIRECTOR
        ]
      );

      await tx.query(
        `INSERT INTO result_items (result_id, subject_id, marks, max_marks, grade, remarks)
         VALUES
           ($1, $3, 92, 100, 'A+', 'Strong conceptual clarity'),
           ($1, $4, 86, 100, 'A', 'Consistent lab participation'),
           ($2, $3, 81, 100, 'A', 'Good progress'),
           ($2, $4, 83, 100, 'A', 'Accurate observations')`,
        [res1, res2, DEMO_IDS.SUBJECT_MATH, DEMO_IDS.SUBJECT_SCI]
      );

      // 14. Fees, Payments, Receipts, Expenses & Approvals
      const feeStructId = '61000000-0000-4000-8000-000000000001';
      await tx.query(
        `INSERT INTO fee_structures (id, school_id, session_id, class_id, category, amount, frequency)
         VALUES ($1, $2, $3, $4, 'Tuition Fee', 12000, 'QUARTERLY')`,
        [feeStructId, DEMO_IDS.SCHOOL, DEMO_IDS.SESSION_ACTIVE, DEMO_IDS.CLASS_6]
      );

      await tx.query(
        `INSERT INTO fee_items (id, school_id, student_id, session_id, structure_id, category, amount, paid_amount, due_on, state)
         VALUES
           ($1, $4, $5, $8, $9, 'Quarter 1 Tuition Fee', 12000, 12000, $10, 'PAID'),
           ($2, $4, $6, $8, $9, 'Quarter 1 Tuition Fee', 12000, 0, $11, 'OVERDUE'),
           ($3, $4, $7, $8, NULL, 'Annual Lab & Activity Fee', 4500, 0, $12, 'PENDING')`,
        [
          DEMO_IDS.FEE_ITEM_1,
          DEMO_IDS.FEE_ITEM_2,
          DEMO_IDS.FEE_ITEM_3,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.STUDENT_1,
          DEMO_IDS.STUDENT_2,
          DEMO_IDS.STUDENT_3,
          DEMO_IDS.SESSION_ACTIVE,
          feeStructId,
          pastDue,
          pastDue,
          nextMonth
        ]
      );

      const payId = '62000000-0000-4000-8000-000000000001';
      await tx.query(
        `INSERT INTO payments (id, school_id, fee_item_id, student_id, provider, provider_reference, payment_method, amount, state, initiated_by, confirmed_at, is_sandbox)
         VALUES ($1, $2, $3, $4, 'sandbox_pay', 'SBX-PAY-DEMO-0001', 'UPI_SANDBOX', 12000, 'SUCCESSFUL', $5, NOW(), TRUE)`,
        [payId, DEMO_IDS.SCHOOL, DEMO_IDS.FEE_ITEM_1, DEMO_IDS.STUDENT_1, DEMO_IDS.USER_PARENT_1]
      );

      await tx.query(
        `INSERT INTO receipts (school_id, payment_id, receipt_number, amount, issued_by)
         VALUES ($1, $2, 'RCPT-2026-0001', 12000, $3)`,
        [DEMO_IDS.SCHOOL, payId, DEMO_IDS.USER_ADMIN]
      );

      const expenseId = '63000000-0000-4000-8000-000000000001';
      await tx.query(
        `INSERT INTO expenses (id, school_id, session_id, category, amount, expense_date, description, state, created_by)
         VALUES ($1, $2, $3, 'Science Lab Equipment', 7500, $4, 'Microscope maintenance and glassware (Demo)', 'PENDING', $5)`,
        [expenseId, DEMO_IDS.SCHOOL, DEMO_IDS.SESSION_ACTIVE, today, DEMO_IDS.USER_ADMIN]
      );

      const reqId = '64000000-0000-4000-8000-000000000001';
      await tx.query(
        `INSERT INTO approval_requests (id, school_id, category, source_record_type, source_record_id, requested_by, assigned_approver_role, amount_involved, summary, state)
         VALUES ($1, $2, 'EXPENSE_APPROVAL', 'expense', $3, $4, 'DIRECTOR', 7500, 'Approve Science Lab Equipment expense above admin threshold (₹7,500)', 'PENDING')`,
        [reqId, DEMO_IDS.SCHOOL, expenseId, DEMO_IDS.USER_ADMIN]
      );
      await tx.query(
        `INSERT INTO approval_events (approval_request_id, actor_id, action, remarks)
         VALUES ($1, $2, 'SUBMITTED', 'Submitted for Director approval per financial policy threshold')`,
        [reqId, DEMO_IDS.USER_ADMIN]
      );

      // 15. Announcements & Notifications
      const ann1 = '71000000-0000-4000-8000-000000000001';
      const ann2 = '71000000-0000-4000-8000-000000000002';
      await tx.query(
        `INSERT INTO announcements (id, school_id, session_id, title, content, category, target_audience, status, published_at, created_by, published_by)
         VALUES
           ($1, $3, $4, 'Welcome to Horizon Academy Exhibition Demo', 'This system runs fictional demonstration records with full real Producer & Consumer workflows.', 'GENERAL', 'ALL', 'PUBLISHED', NOW(), $5, $5),
           ($2, $3, $4, 'Parent-Teacher Conference Schedule', 'Optional parent-teacher review slots open next Friday between 10:00 AM and 1:00 PM.', 'ACADEMIC', 'PARENTS', 'PUBLISHED', NOW(), $6, $6)`,
        [ann1, ann2, DEMO_IDS.SCHOOL, DEMO_IDS.SESSION_ACTIVE, DEMO_IDS.USER_DIRECTOR, DEMO_IDS.USER_ADMIN]
      );

      const notifId = '72000000-0000-4000-8000-000000000001';
      await tx.query(
        `INSERT INTO notifications (id, school_id, category, source_record_type, source_record_id, title, safe_preview, deep_link)
         VALUES ($1, $2, 'RESULT_PUBLISHED', 'result', $3, 'Mid-Term Results Published', 'A new verified result is available for viewing.', '/parent/results')`,
        [notifId, DEMO_IDS.SCHOOL, res1]
      );
      await tx.query(
        `INSERT INTO notification_recipients (notification_id, user_id, channel, delivery_state)
         VALUES
           ($1, $2, 'IN_APP', 'DELIVERED'),
           ($1, $3, 'IN_APP', 'DELIVERED')`,
        [notifId, DEMO_IDS.USER_PARENT_1, DEMO_IDS.USER_STUDENT_1]
      );

      // 16. Unified Conversations & Messages
      await tx.query(
        `INSERT INTO conversations (id, school_id, type, subject, source_record_type, source_record_id, student_context_id, state, created_by)
         VALUES
           ($1, $3, 'parent_teacher', 'Aarav Math Homework Clarification', 'homework', $4, $5, 'ACTIVE', $6),
           ($2, $3, 'support_request', 'Sibling Fee Receipt Clarification', 'fee_item', $7, $8, 'OPEN', $6)`,
        [
          DEMO_IDS.CONV_PARENT_TEACHER,
          DEMO_IDS.CONV_SUPPORT,
          DEMO_IDS.SCHOOL,
          DEMO_IDS.HOMEWORK_1,
          DEMO_IDS.STUDENT_1,
          DEMO_IDS.USER_PARENT_1,
          DEMO_IDS.FEE_ITEM_1,
          DEMO_IDS.STUDENT_2
        ]
      );

      await tx.query(
        `INSERT INTO conversation_participants (conversation_id, user_id, participant_role, state)
         VALUES
           ($1, $3, 'PARENT', 'ACTIVE'),
           ($1, $4, 'TEACHER', 'ACTIVE'),
           ($2, $3, 'PARENT', 'ACTIVE'),
           ($2, $5, 'ADMINISTRATOR', 'ACTIVE')`,
        [
          DEMO_IDS.CONV_PARENT_TEACHER,
          DEMO_IDS.CONV_SUPPORT,
          DEMO_IDS.USER_PARENT_1,
          DEMO_IDS.USER_TEACHER_1,
          DEMO_IDS.USER_ADMIN
        ]
      );

      const msg1 = '73000000-0000-4000-8000-000000000001';
      const msg2 = '73000000-0000-4000-8000-000000000002';
      const msg3 = '73000000-0000-4000-8000-000000000003';
      await tx.query(
        `INSERT INTO messages (id, conversation_id, sender_id, client_message_id, body, state)
         VALUES
           ($1, $4, $6, 'seed-msg-1', 'Hello Ms. Ananya, should Aarav draw fraction diagrams for Q5-Q8?', 'read'),
           ($2, $4, $7, 'seed-msg-2', 'Yes please, simple bar diagrams alongside the numerical steps are helpful.', 'delivered'),
           ($3, $5, $6, 'seed-msg-3', 'Could you confirm whether Diya Quarter 1 tuition receipt is generated once overdue fee is paid?', 'sent')`,
        [
          msg1,
          msg2,
          msg3,
          DEMO_IDS.CONV_PARENT_TEACHER,
          DEMO_IDS.CONV_SUPPORT,
          DEMO_IDS.USER_PARENT_1,
          DEMO_IDS.USER_TEACHER_1
        ]
      );

      // 17. Backup Oversight Event & Seed Audit Event
      await tx.query(
        `INSERT INTO backup_events (school_id, event_type, backup_reference, status, checksum_sha256, notes)
         VALUES ($1, 'BACKUP_COMPLETED', 'demo-snapshot-initial', 'VERIFIED', 'demo-checksum-verified', 'Initial verified exhibition baseline snapshot')`,
        [DEMO_IDS.SCHOOL]
      );

      await this.audit.recordAudit(
        {
          schoolId: DEMO_IDS.SCHOOL,
          actorId: DEMO_IDS.USER_DIRECTOR,
          actorRole: 'DIRECTOR',
          action: 'DEMO_BASELINE_SEEDED',
          module: 'School Settings',
          recordType: 'school',
          recordId: DEMO_IDS.SCHOOL,
          updatedSummary: { fictional_demo: true },
          correlationId: 'seed-initial'
        },
        tx
      );
    });

    return {
      seeded: true,
      school_id: DEMO_IDS.SCHOOL,
      session_id: DEMO_IDS.SESSION_ACTIVE,
      credentials: [
        { role: 'DIRECTOR', email: 'director@horizon.demo.invalid', display_name: 'Dr. Kavita Mehta', password: directorPw },
        { role: 'ADMINISTRATOR', email: 'admin@horizon.demo.invalid', display_name: 'Rajesh Verma', password: adminPw },
        { role: 'TEACHER', email: 'ananya.sharma@horizon.demo.invalid', display_name: 'Ananya Sharma', password: teacherPw },
        { role: 'PARENT', email: 'priya.kapoor@horizon.demo.invalid', display_name: 'Priya Kapoor', password: parentPw },
        { role: 'STUDENT', email: 'aarav.kapoor@horizon.demo.invalid', display_name: 'Aarav Kapoor', password: studentPw }
      ]
    };
  }
}
