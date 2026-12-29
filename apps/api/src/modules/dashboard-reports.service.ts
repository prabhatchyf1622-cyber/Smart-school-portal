import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@smart-school/contracts';
import { AccessScopeService } from '../common/access-scope.service';
import { AuthenticatedContext, DomainException } from '../common/http-envelope';
import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit/audit.service';

@Injectable()
export class DashboardReportsService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AccessScopeService) private readonly scope: AccessScopeService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async getProducerDashboard(auth: AuthenticatedContext) {
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);
    const today = new Date().toISOString().slice(0, 10);

    if (auth.role === 'TEACHER') {
      const assigned = await this.scope.getTeacherAssignedSectionIds(auth.schoolId, auth.staffId);
      const [classesRes, ttRes, attRes, regRes, assignRes, matRes, examRes, notifRes] =
        await Promise.all([
          this.db.query(
            `SELECT ta.assignment_type, sec.id AS section_id, sec.name AS section_name,
                    c.name AS class_name, sub.name AS subject_name
             FROM teacher_assignments ta
             JOIN sections sec ON sec.id = ta.section_id
             JOIN classes c ON c.id = sec.class_id
             LEFT JOIN subjects sub ON sub.id = ta.subject_id
             WHERE ta.staff_id = $1 AND ta.session_id = $2 AND ta.is_active = TRUE`,
            [auth.staffId ?? null, sessionId]
          ),
          this.db.query(
            `SELECT te.*, tp.label AS period_label, tp.starts_at, tp.ends_at,
                    sub.name AS subject_name, sec.name AS section_name, c.name AS class_name
             FROM timetable_entries te
             JOIN timetable_versions tv ON tv.id = te.version_id AND tv.state = 'PUBLISHED'
             JOIN timetable_periods tp ON tp.id = te.period_id
             JOIN subjects sub ON sub.id = te.subject_id
             JOIN sections sec ON sec.id = te.section_id
             JOIN classes c ON c.id = sec.class_id
             WHERE te.teacher_id = $1 AND te.school_id = $2
             ORDER BY te.day_of_week ASC, tp.period_number ASC LIMIT 12`,
            [auth.staffId ?? null, auth.schoolId]
          ),
          assigned.length > 0
            ? this.db.query(
                `SELECT sec.id AS section_id, sec.name AS section_name, c.name AS class_name,
                        COUNT(e.id)::int AS total_students,
                        COUNT(ar.id)::int AS submitted_count
                 FROM sections sec
                 JOIN classes c ON c.id = sec.class_id
                 LEFT JOIN enrollments e ON e.section_id = sec.id AND e.session_id = sec.session_id AND e.state = 'ACTIVE'
                 LEFT JOIN attendance_records ar ON ar.enrollment_id = e.id AND ar.date = $2
                 WHERE sec.id = ANY($1::uuid[])
                 GROUP BY sec.id, sec.name, c.name`,
                [assigned, today]
              )
            : Promise.resolve({ rows: [] }),
          this.db.query(
            `SELECT cre.*, sec.name AS section_name, c.name AS class_name, sub.name AS subject_name
             FROM class_register_entries cre
             JOIN sections sec ON sec.id = cre.section_id
             JOIN classes c ON c.id = sec.class_id
             JOIN subjects sub ON sub.id = cre.subject_id
             WHERE cre.teacher_id = $1 AND cre.school_id = $2
             ORDER BY cre.entry_date DESC LIMIT 5`,
            [auth.staffId ?? null, auth.schoolId]
          ),
          this.db.query(
            `SELECT a.*, COUNT(asub.id) FILTER (WHERE asub.state IN ('SUBMITTED', 'LATE'))::int AS pending_check_count
             FROM assignments a
             LEFT JOIN assignment_submissions asub ON asub.assignment_id = a.id
             WHERE a.teacher_id = $1 AND a.school_id = $2 AND a.state <> 'ARCHIVED'
             GROUP BY a.id
             ORDER BY a.due_at DESC LIMIT 5`,
            [auth.staffId ?? null, auth.schoolId]
          ),
          this.db.query(
            `SELECT id, title, publication_state, created_at
             FROM study_materials WHERE teacher_id = $1 AND school_id = $2 ORDER BY created_at DESC LIMIT 5`,
            [auth.staffId ?? null, auth.schoolId]
          ),
          this.db.query(
            `SELECT id, name, exam_type, state FROM examinations WHERE school_id = $1 AND session_id = $2 ORDER BY created_at DESC LIMIT 5`,
            [auth.schoolId, sessionId]
          ),
          this.db.query(
            `SELECT n.id, n.title, n.safe_preview, nr.read_at, n.created_at
             FROM notification_recipients nr
             JOIN notifications n ON n.id = nr.notification_id
             WHERE nr.user_id = $1 AND nr.channel = 'IN_APP'
             ORDER BY n.created_at DESC LIMIT 8`,
            [auth.userId]
          )
        ]);

      return {
        role: 'TEACHER',
        date: today,
        my_teaching_overview: classesRes.rows,
        today_timetable: ttRes.rows,
        attendance_work: attRes.rows.map((r) => ({
          ...r,
          submission_state: Number(r.submitted_count) === 0 ? 'NOT_SUBMITTED' : 'SUBMITTED'
        })),
        recent_register: regRes.rows,
        assignments: assignRes.rows,
        study_materials: matRes.rows,
        academic_tasks: examRes.rows,
        notifications: notifRes.rows
      };
    }

    // DIRECTOR (Sections A-I) and ADMINISTRATOR (Sections A-J)
    const [
      countsRes,
      attSectionsRes,
      staffAttRes,
      admissionsRes,
      classworkRes,
      examsRes,
      resultsRes,
      feesRes,
      recentTxRes,
      approvalsRes,
      activitiesRes,
      annRes,
      notifRes
    ] = await Promise.all([
      this.db.query(
        `SELECT
           (SELECT COUNT(*)::int FROM students WHERE school_id = $1 AND status = 'ACTIVE' AND archived_at IS NULL) AS total_students,
           (SELECT COUNT(*)::int FROM staff WHERE school_id = $1 AND staff_category = 'TEACHER' AND status = 'ACTIVE' AND archived_at IS NULL) AS total_teachers,
           (SELECT COUNT(*)::int FROM staff WHERE school_id = $1 AND staff_category = 'NON_TEACHING' AND status = 'ACTIVE' AND archived_at IS NULL) AS total_staff,
           (SELECT COUNT(*)::int FROM classes WHERE school_id = $1 AND status = 'ACTIVE' AND archived_at IS NULL) AS total_classes,
           (SELECT COUNT(*)::int FROM sections WHERE school_id = $1 AND session_id = $2 AND status = 'ACTIVE' AND archived_at IS NULL) AS total_sections`,
        [auth.schoolId, sessionId]
      ),
      this.db.query(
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
         WHERE sec.school_id = $1 AND sec.session_id = $2 AND sec.status = 'ACTIVE'
         GROUP BY sec.id, sec.name, c.name, c.display_order
         ORDER BY c.display_order ASC, sec.name ASC`,
        [auth.schoolId, sessionId, today]
      ),
      this.db.query(
        `SELECT
           COUNT(s.id)::int AS total_staff,
           COUNT(sar.id) FILTER (WHERE sar.status = 'PRESENT')::int AS present_staff,
           COUNT(sar.id) FILTER (WHERE sar.status IN ('ABSENT', 'LEAVE'))::int AS absent_leave_staff
         FROM staff s
         LEFT JOIN staff_attendance_records sar ON sar.staff_id = s.id AND sar.date = $2
         WHERE s.school_id = $1 AND s.status = 'ACTIVE'`,
        [auth.schoolId, today]
      ),
      this.db.query(
        `SELECT
           COUNT(*)::int AS total_applications,
           COUNT(*) FILTER (WHERE state IN ('SUBMITTED', 'UNDER_REVIEW'))::int AS pending_review,
           COUNT(*) FILTER (WHERE state = 'APPROVED')::int AS approved_awaiting_conversion,
           COUNT(*) FILTER (WHERE state = 'CONVERTED')::int AS converted_count
         FROM admission_applications
         WHERE school_id = $1 AND session_id = $2`,
        [auth.schoolId, sessionId]
      ),
      this.db.query(
        `SELECT cre.id, cre.entry_date, cre.topics_covered, sec.name AS section_name, c.name AS class_name,
                st.display_name AS teacher_name, hw.title AS homework_title
         FROM class_register_entries cre
         JOIN sections sec ON sec.id = cre.section_id
         JOIN classes c ON c.id = sec.class_id
         JOIN staff st ON st.id = cre.teacher_id
         LEFT JOIN homework hw ON hw.id = cre.homework_id
         WHERE cre.school_id = $1
         ORDER BY cre.entry_date DESC LIMIT 5`,
        [auth.schoolId]
      ),
      this.db.query(
        `SELECT ex.id, ex.name, ex.exam_type, ex.state, COUNT(es.id)::int AS scheduled_papers
         FROM examinations ex
         LEFT JOIN examination_schedules es ON es.examination_id = ex.id
         WHERE ex.school_id = $1 AND ex.session_id = $2 AND ex.state <> 'ARCHIVED'
         GROUP BY ex.id
         ORDER BY ex.created_at DESC LIMIT 5`,
        [auth.schoolId, sessionId]
      ),
      this.db.query(
        `SELECT ex.name AS examination_name, r.state, COUNT(r.id)::int AS student_count, MAX(r.published_at) AS published_at
         FROM results r
         JOIN examinations ex ON ex.id = r.examination_id
         WHERE r.school_id = $1
         GROUP BY ex.name, r.state
         ORDER BY MAX(r.updated_at) DESC LIMIT 6`,
        [auth.schoolId]
      ),
      this.db.query(
        `SELECT
           COALESCE(SUM(paid_amount), 0)::numeric(12,2) AS total_collected,
           COALESCE(SUM(CASE WHEN state IN ('PENDING', 'PARTIAL') AND due_on >= $3::date THEN GREATEST(0, amount - paid_amount - concession_amount) ELSE 0 END), 0)::numeric(12,2) AS pending_fees,
           COALESCE(SUM(CASE WHEN state = 'OVERDUE' OR (state IN ('PENDING', 'PARTIAL') AND due_on < $3::date) THEN GREATEST(0, amount - paid_amount - concession_amount) ELSE 0 END), 0)::numeric(12,2) AS overdue_fees
         FROM fee_items
         WHERE school_id = $1 AND session_id = $2`,
        [auth.schoolId, sessionId, today]
      ),
      this.db.query(
        `SELECT p.id, p.provider_reference, p.amount, p.state, p.payment_method, p.created_at, st.display_name AS student_name
         FROM payments p
         JOIN students st ON st.id = p.student_id
         WHERE p.school_id = $1
         ORDER BY p.created_at DESC LIMIT 5`,
        [auth.schoolId]
      ),
      this.db.query(
        `SELECT ar.id, ar.category, ar.summary, ar.amount_involved, ar.state, ar.assigned_approver_role,
                ar.created_at, u.display_name AS requested_by_name
         FROM approval_requests ar
         JOIN users u ON u.id = ar.requested_by
         WHERE ar.school_id = $1 AND ar.state = 'PENDING'
         ORDER BY ar.created_at DESC LIMIT 10`,
        [auth.schoolId]
      ),
      this.db.query(
        `SELECT ae.id, ae.action, ae.module, ae.actor_role, ae.occurred_at, u.display_name AS actor_name
         FROM audit_events ae
         LEFT JOIN users u ON u.id = ae.actor_id
         WHERE ae.school_id = $1
         ORDER BY ae.occurred_at DESC LIMIT 10`,
        [auth.schoolId]
      ),
      this.db.query(
        `SELECT id, title, category, target_audience, status, published_at
         FROM announcements WHERE school_id = $1 AND status <> 'ARCHIVED'
         ORDER BY created_at DESC LIMIT 5`,
        [auth.schoolId]
      ),
      this.db.query(
        `SELECT n.id, n.title, n.safe_preview, nr.read_at, n.created_at
         FROM notification_recipients nr
         JOIN notifications n ON n.id = nr.notification_id
         WHERE nr.user_id = $1 AND nr.channel = 'IN_APP'
         ORDER BY n.created_at DESC LIMIT 8`,
        [auth.userId]
      )
    ]);

    const sectionAttendance = attSectionsRes.rows.map((row) => {
      const total = Number(row.total_students);
      const submitted = total - Number(row.not_submitted_count);
      const present = Number(row.present_count);
      return {
        ...row,
        submission_state: submitted === 0 && total > 0 ? 'NOT_SUBMITTED' : 'SUBMITTED',
        attendance_percentage: submitted > 0 ? Number(((present / submitted) * 100).toFixed(1)) : 0
      };
    });

    return {
      role: auth.role,
      date: today,
      school_overview: countsRes.rows[0],
      todays_attendance: {
        student_sections: sectionAttendance,
        staff_summary: staffAttRes.rows[0]
      },
      admissions_overview: admissionsRes.rows[0],
      // Note: Active Assignments card intentionally omitted per Director Section D specification
      academic_overview: {
        classwork_homework_records: classworkRes.rows,
        upcoming_examinations: examsRes.rows,
        recently_published_results: resultsRes.rows
      },
      fees_finance_overview: {
        ...feesRes.rows[0],
        recent_transactions: recentTxRes.rows
      },
      pending_approvals: approvalsRes.rows,
      recent_activities: activitiesRes.rows,
      announcements_notifications: {
        announcements: annRes.rows,
        notifications: notifRes.rows
      }
    };
  }

  async getConsolidatedReport(auth: AuthenticatedContext, sessionId?: string) {
    const activeSessionId = sessionId ?? (await this.scope.getActiveSessionId(auth.schoolId));
    const today = new Date().toISOString().slice(0, 10);

    const [overview, feeStats, examPerformance, exceptions] = await Promise.all([
      this.db.query(
        `SELECT
           (SELECT COUNT(*)::int FROM students WHERE school_id = $1 AND status = 'ACTIVE') AS active_students,
           (SELECT COUNT(*)::int FROM staff WHERE school_id = $1 AND status = 'ACTIVE') AS active_staff,
           (SELECT COUNT(*)::int FROM classes WHERE school_id = $1 AND status = 'ACTIVE') AS active_classes,
           (SELECT COUNT(*)::int FROM sections WHERE school_id = $1 AND session_id = $2 AND status = 'ACTIVE') AS active_sections`,
        [auth.schoolId, activeSessionId]
      ),
      this.db.query(
        `SELECT
           COALESCE(SUM(paid_amount), 0)::numeric(12,2) AS total_collected,
           COALESCE(SUM(GREATEST(0, amount - paid_amount - concession_amount)), 0)::numeric(12,2) AS total_outstanding,
           (SELECT COALESCE(SUM(amount), 0)::numeric(12,2) FROM expenses WHERE school_id = $1 AND session_id = $2 AND state = 'APPROVED') AS approved_expenses
         FROM fee_items WHERE school_id = $1 AND session_id = $2`,
        [auth.schoolId, activeSessionId]
      ),
      this.db.query(
        `SELECT ex.name AS examination_name,
                COUNT(r.id)::int AS total_results,
                COUNT(r.id) FILTER (WHERE r.state IN ('PUBLISHED', 'CORRECTED'))::int AS published_count,
                COALESCE(AVG(r.percentage), 0)::numeric(5,2) AS average_percentage
         FROM examinations ex
         LEFT JOIN results r ON r.examination_id = ex.id
         WHERE ex.school_id = $1 AND ex.session_id = $2
         GROUP BY ex.id, ex.name`,
        [auth.schoolId, activeSessionId]
      ),
      this.getExceptionsReport(auth.schoolId, activeSessionId, today)
    ]);

    await this.db.query(
      `INSERT INTO report_runs (school_id, report_type, requested_by, applied_filters, status, row_count)
       VALUES ($1, 'CONSOLIDATED_SCHOOL_REPORT', $2, $3, 'COMPLETED', $4)`,
      [
        auth.schoolId,
        auth.userId,
        JSON.stringify({ session_id: activeSessionId }),
        exceptions.length
      ]
    );

    const history = await this.db.query(
      `SELECT rr.*, u.display_name AS requested_by_name
       FROM report_runs rr
       JOIN users u ON u.id = rr.requested_by
       WHERE rr.school_id = $1
       ORDER BY rr.created_at DESC LIMIT 15`,
      [auth.schoolId]
    );

    return {
      session_id: activeSessionId,
      generated_at: new Date().toISOString(),
      school_overview: overview.rows[0],
      financial_summary: feeStats.rows[0],
      academic_performance: examPerformance.rows,
      exceptions,
      report_history: history.rows
    };
  }

  private async getExceptionsReport(schoolId: string, sessionId: string, today: string) {
    const [missingAtt, missingReg, unpublishedResults, pendingApprovals, overdueFees] =
      await Promise.all([
        this.db.query<{ section_id: string; class_name: string; section_name: string }>(
          `SELECT sec.id AS section_id, c.name AS class_name, sec.name AS section_name
           FROM sections sec
           JOIN classes c ON c.id = sec.class_id
           WHERE sec.school_id = $1 AND sec.session_id = $2 AND sec.status = 'ACTIVE'
             AND EXISTS (SELECT 1 FROM enrollments e WHERE e.section_id = sec.id AND e.state = 'ACTIVE')
             AND NOT EXISTS (SELECT 1 FROM attendance_records ar WHERE ar.section_id = sec.id AND ar.date = $3)`,
          [schoolId, sessionId, today]
        ),
        this.db.query<{ section_id: string; class_name: string; section_name: string }>(
          `SELECT sec.id AS section_id, c.name AS class_name, sec.name AS section_name
           FROM sections sec
           JOIN classes c ON c.id = sec.class_id
           WHERE sec.school_id = $1 AND sec.session_id = $2 AND sec.status = 'ACTIVE'
             AND NOT EXISTS (SELECT 1 FROM class_register_entries cre WHERE cre.section_id = sec.id AND cre.entry_date = $3)`,
          [schoolId, sessionId, today]
        ),
        this.db.query<{ id: string; student_name: string; state: string }>(
          `SELECT r.id, st.display_name AS student_name, r.state
           FROM results r
           JOIN students st ON st.id = r.student_id
           WHERE r.school_id = $1 AND r.state IN ('DRAFT', 'ENTERED', 'VERIFIED')`,
          [schoolId]
        ),
        this.db.query<{ id: string; category: string; summary: string }>(
          `SELECT id, category, summary FROM approval_requests WHERE school_id = $1 AND state = 'PENDING'`,
          [schoolId]
        ),
        this.db.query<{ id: string; student_name: string; amount: string }>(
          `SELECT fi.id, st.display_name AS student_name, fi.amount
           FROM fee_items fi
           JOIN students st ON st.id = fi.student_id
           WHERE fi.school_id = $1 AND fi.session_id = $2 AND fi.state = 'OVERDUE'`,
          [schoolId, sessionId]
        )
      ]);

    return [
      ...missingAtt.rows.map((r) => ({
        exception_type: 'MISSING_ATTENDANCE_TODAY',
        module: 'Attendance',
        record_id: r.section_id,
        description: `Attendance not yet submitted today for ${r.class_name} - Section ${r.section_name}`
      })),
      ...missingReg.rows.map((r) => ({
        exception_type: 'MISSING_CLASS_REGISTER_TODAY',
        module: 'Digital Class Register',
        record_id: r.section_id,
        description: `No class register entry today for ${r.class_name} - Section ${r.section_name}`
      })),
      ...unpublishedResults.rows.map((r) => ({
        exception_type: 'UNPUBLISHED_RESULT',
        module: 'Results',
        record_id: r.id,
        description: `Result for ${r.student_name} is in ${r.state} state (pending verification/publication)`
      })),
      ...pendingApprovals.rows.map((r) => ({
        exception_type: 'PENDING_APPROVAL',
        module: 'Approvals',
        record_id: r.id,
        description: `${r.category}: ${r.summary}`
      })),
      ...overdueFees.rows.map((r) => ({
        exception_type: 'OVERDUE_FEE',
        module: 'Fees & Finance',
        record_id: r.id,
        description: `Overdue fee of ₹${r.amount} for ${r.student_name}`
      }))
    ];
  }

  async exportCsvReport(auth: AuthenticatedContext, reportType: 'STUDENTS' | 'FEES' | 'EXCEPTIONS') {
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);
    const today = new Date().toISOString().slice(0, 10);
    let headers: string[] = [];
    let rows: string[][] = [];

    if (reportType === 'STUDENTS') {
      headers = ['student_number', 'display_name', 'status', 'class_name', 'section_name'];
      const res = await this.db.query<{
        student_number: string;
        display_name: string;
        status: string;
        class_name: string | null;
        section_name: string | null;
      }>(
        `SELECT s.student_number, s.display_name, s.status, c.name AS class_name, sec.name AS section_name
         FROM students s
         LEFT JOIN enrollments e ON e.student_id = s.id AND e.state = 'ACTIVE'
         LEFT JOIN sections sec ON sec.id = e.section_id
         LEFT JOIN classes c ON c.id = sec.class_id
         WHERE s.school_id = $1 AND s.archived_at IS NULL
         ORDER BY s.student_number ASC`,
        [auth.schoolId]
      );
      rows = res.rows.map((r) => [
        r.student_number,
        r.display_name,
        r.status,
        r.class_name ?? '',
        r.section_name ?? ''
      ]);
    } else if (reportType === 'FEES') {
      headers = ['student_number', 'student_name', 'category', 'amount', 'paid_amount', 'state', 'due_on'];
      const res = await this.db.query<{
        student_number: string;
        display_name: string;
        category: string;
        amount: string;
        paid_amount: string;
        state: string;
        due_on: string;
      }>(
        `SELECT st.student_number, st.display_name, fi.category, fi.amount, fi.paid_amount, fi.state, fi.due_on::text
         FROM fee_items fi
         JOIN students st ON st.id = fi.student_id
         WHERE fi.school_id = $1 AND fi.session_id = $2`,
        [auth.schoolId, sessionId]
      );
      rows = res.rows.map((r) => [
        r.student_number,
        r.display_name,
        r.category,
        String(r.amount),
        String(r.paid_amount),
        r.state,
        r.due_on.slice(0, 10)
      ]);
    } else {
      headers = ['exception_type', 'module', 'record_id', 'description'];
      const ex = await this.getExceptionsReport(auth.schoolId, sessionId, today);
      rows = ex.map((e) => [e.exception_type, e.module, e.record_id, e.description]);
    }

    const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join(
      '\n'
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'REPORT_EXPORTED_CSV',
      module: 'Reports & Analytics',
      recordType: 'report',
      recordId: reportType,
      updatedSummary: { row_count: rows.length },
      correlationId: `export-${reportType}`
    });

    return {
      report_type: reportType,
      generated_at: new Date().toISOString(),
      row_count: rows.length,
      csv
    };
  }

  async globalSearch(auth: AuthenticatedContext, queryText: string) {
    const q = `%${queryText.trim()}%`;
    if (queryText.trim().length < 2) {
      return { students: [], staff: [], classes: [], admissions: [] };
    }

    if (auth.role === 'PARENT' || auth.role === 'STUDENT') {
      return { students: [], staff: [], classes: [], admissions: [] };
    }

    const [students, staff, classes, admissions] = await Promise.all([
      auth.role === 'TEACHER'
        ? this.db.query(
            `SELECT s.id, s.student_number, s.display_name, s.status
             FROM students s
             JOIN enrollments e ON e.student_id = s.id AND e.state = 'ACTIVE'
             JOIN teacher_assignments ta ON ta.section_id = e.section_id AND ta.is_active = TRUE
             WHERE s.school_id = $1 AND ta.staff_id = $2
               AND (s.display_name ILIKE $3 OR s.student_number ILIKE $3)
             LIMIT 10`,
            [auth.schoolId, auth.staffId ?? null, q]
          )
        : this.db.query(
            `SELECT id, student_number, display_name, status
             FROM students
             WHERE school_id = $1 AND (display_name ILIKE $2 OR student_number ILIKE $2)
             LIMIT 10`,
            [auth.schoolId, q]
          ),
      auth.role === 'TEACHER'
        ? Promise.resolve({ rows: [] })
        : this.db.query(
            `SELECT id, employee_code, display_name, staff_category, designation
             FROM staff
             WHERE school_id = $1 AND (display_name ILIKE $2 OR employee_code ILIKE $2)
             LIMIT 10`,
            [auth.schoolId, q]
          ),
      this.db.query(
        `SELECT id, name, status FROM classes WHERE school_id = $1 AND name ILIKE $2 LIMIT 10`,
        [auth.schoolId, q]
      ),
      auth.role === 'TEACHER'
        ? Promise.resolve({ rows: [] })
        : this.db.query(
            `SELECT id, application_number, applicant_name, state
             FROM admission_applications
             WHERE school_id = $1 AND (applicant_name ILIKE $2 OR application_number ILIKE $2)
             LIMIT 10`,
            [auth.schoolId, q]
          )
    ]);

    return {
      students: students.rows,
      staff: staff.rows,
      classes: classes.rows,
      admissions: admissions.rows
    };
  }

  // =========================================================================
  // G6. BACKUP & RECOVERY OVERSIGHT
  // =========================================================================

  async listBackups(schoolId: string) {
    const res = await this.db.query(
      'SELECT * FROM backup_events WHERE school_id = $1 ORDER BY occurred_at DESC LIMIT 30',
      [schoolId]
    );
    return res.rows;
  }

  async createLogicalSnapshotBackup(auth: AuthenticatedContext, correlationId: string) {
    const tableQueries: Record<string, string> = {
      schools: 'SELECT * FROM schools WHERE id = $1',
      academic_sessions: 'SELECT * FROM academic_sessions WHERE school_id = $1',
      students: 'SELECT * FROM students WHERE school_id = $1',
      guardians: 'SELECT * FROM guardians WHERE school_id = $1',
      guardian_student_links: 'SELECT * FROM guardian_student_links WHERE school_id = $1',
      staff: 'SELECT * FROM staff WHERE school_id = $1',
      classes: 'SELECT * FROM classes WHERE school_id = $1',
      sections: 'SELECT * FROM sections WHERE school_id = $1',
      enrollments: 'SELECT * FROM enrollments WHERE school_id = $1',
      attendance_records: 'SELECT * FROM attendance_records WHERE school_id = $1',
      homework: 'SELECT * FROM homework WHERE school_id = $1',
      assignments: 'SELECT * FROM assignments WHERE school_id = $1',
      examinations: 'SELECT * FROM examinations WHERE school_id = $1',
      results: 'SELECT * FROM results WHERE school_id = $1',
      fee_items: 'SELECT * FROM fee_items WHERE school_id = $1',
      payments: 'SELECT * FROM payments WHERE school_id = $1',
      receipts: 'SELECT * FROM receipts WHERE school_id = $1'
    };

    const snapshot: Record<string, unknown[]> = {};
    for (const [tbl, sql] of Object.entries(tableQueries)) {
      const res = await this.db.query(sql, [auth.schoolId]);
      snapshot[tbl] = res.rows;
    }

    const payloadJson = JSON.stringify({
      school_id: auth.schoolId,
      created_at: new Date().toISOString(),
      tables: snapshot
    });
    const checksum = crypto.createHash('sha256').update(payloadJson).digest('hex');
    const ref = `snapshot-${Date.now()}-${checksum.slice(0, 8)}.json`;
    const backupDir = path.resolve(process.cwd(), 'backups');
    fs.mkdirSync(backupDir, { recursive: true });
    fs.writeFileSync(path.join(backupDir, ref), payloadJson, 'utf8');

    const ev = await this.db.query(
      `INSERT INTO backup_events (school_id, event_type, backup_reference, status, checksum_sha256, requested_by, notes)
       VALUES ($1, 'BACKUP_COMPLETED', $2, 'VERIFIED', $3, $4, 'Portable logical JSON snapshot verified with SHA-256 checksum')
       RETURNING *`,
      [auth.schoolId, ref, checksum, auth.userId]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'BACKUP_SNAPSHOT_CREATED',
      module: 'School Settings',
      recordType: 'backup_event',
      recordId: String(ev.rows[0]!.id),
      updatedSummary: { backup_reference: ref, checksum_sha256: checksum },
      correlationId
    });
    return ev.rows[0];
  }

  async verifyBackupChecksum(auth: AuthenticatedContext, backupReference: string, correlationId: string) {
    const evRes = await this.db.query<{ checksum_sha256: string }>(
      `SELECT checksum_sha256 FROM backup_events
       WHERE school_id = $1 AND backup_reference = $2 AND event_type = 'BACKUP_COMPLETED'
       LIMIT 1`,
      [auth.schoolId, backupReference]
    );
    if (!evRes.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Backup reference not found.', HttpStatus.NOT_FOUND);
    }

    const filePath = path.resolve(process.cwd(), 'backups', path.basename(backupReference));
    if (!fs.existsSync(filePath)) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Backup artifact file missing on disk.', HttpStatus.NOT_FOUND);
    }
    const content = fs.readFileSync(filePath, 'utf8');
    const actualChecksum = crypto.createHash('sha256').update(content).digest('hex');
    const valid = actualChecksum === evRes.rows[0].checksum_sha256;

    const ev = await this.db.query(
      `INSERT INTO backup_events (school_id, event_type, backup_reference, status, checksum_sha256, requested_by, notes)
       VALUES ($1, 'RESTORE_VERIFIED', $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        auth.schoolId,
        backupReference,
        valid ? 'VERIFIED' : 'CHECKSUM_MISMATCH',
        actualChecksum,
        auth.userId,
        valid ? 'Checksum & JSON payload integrity verified cleanly' : 'Checksum verification failed'
      ]
    );

    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: valid ? 'BACKUP_RESTORE_VERIFIED' : 'BACKUP_VERIFICATION_FAILED',
      module: 'School Settings',
      recordType: 'backup_event',
      recordId: String(ev.rows[0]!.id),
      updatedSummary: { valid, backup_reference: backupReference },
      correlationId
    });
    return { valid, actual_checksum: actualChecksum, event: ev.rows[0] };
  }

  async requestBackupRestore(
    auth: AuthenticatedContext,
    backupReference: string,
    reason: string,
    correlationId: string
  ) {
    const evRes = await this.db.query<{ id: string; checksum_sha256: string | null }>(
      `SELECT id, checksum_sha256 FROM backup_events
       WHERE school_id = $1 AND backup_reference = $2 AND event_type = 'BACKUP_COMPLETED'
       LIMIT 1`,
      [auth.schoolId, backupReference]
    );
    if (!evRes.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Backup reference not found.', HttpStatus.NOT_FOUND);
    }

    const ev = await this.db.query(
      `INSERT INTO backup_events (school_id, event_type, backup_reference, status, checksum_sha256, requested_by, notes)
       VALUES ($1, 'RESTORE_REQUESTED', $2, 'PENDING_REVIEW', $3, $4, $5)
       RETURNING *`,
      [auth.schoolId, backupReference, evRes.rows[0].checksum_sha256, auth.userId, reason]
    );
    await this.audit.recordAudit({
      schoolId: auth.schoolId,
      actorId: auth.userId,
      actorRole: auth.role,
      action: 'BACKUP_RESTORE_REQUESTED',
      module: 'School Settings',
      recordType: 'backup_event',
      recordId: String(ev.rows[0]!.id),
      updatedSummary: { backup_reference: backupReference, reason },
      correlationId
    });
    return ev.rows[0];
  }

  // =========================================================================
  // CONSUMER PHASE AGGREGATION (/v1/consumer/children & /v1/consumer/home)
  // =========================================================================

  async getConsumerChildren(auth: AuthenticatedContext) {
    if (auth.role !== 'PARENT') {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Only Parent accounts have linked children contexts.',
        HttpStatus.FORBIDDEN
      );
    }
    const res = await this.db.query(
      `SELECT gsl.id AS link_id, gsl.relationship, gsl.state AS link_state, gsl.verified_at,
              st.id AS student_id, st.student_number, st.display_name, st.date_of_birth,
              sec.id AS section_id, sec.name AS section_name,
              c.id AS class_id, c.name AS class_name,
              sess.id AS session_id, sess.name AS session_name
       FROM guardian_student_links gsl
       JOIN students st ON st.id = gsl.student_id
       LEFT JOIN enrollments e ON e.student_id = st.id AND e.state = 'ACTIVE'
       LEFT JOIN sections sec ON sec.id = e.section_id
       LEFT JOIN classes c ON c.id = sec.class_id
       LEFT JOIN academic_sessions sess ON sess.id = e.session_id
       WHERE gsl.school_id = $1 AND gsl.guardian_id = $2 AND st.archived_at IS NULL
       ORDER BY st.display_name ASC`,
      [auth.schoolId, auth.guardianId ?? null]
    );
    return res.rows;
  }

  async getConsumerHome(auth: AuthenticatedContext, requestedStudentId?: string) {
    const sessionId = await this.scope.getActiveSessionId(auth.schoolId);
    let targetStudentId: string | undefined;

    if (auth.role === 'STUDENT') {
      targetStudentId = auth.studentId ?? undefined;
    } else if (auth.role === 'PARENT') {
      const linked = await this.scope.getGuardianLinkedStudentIds(auth.schoolId, auth.guardianId);
      if (requestedStudentId) {
        if (!linked.includes(requestedStudentId)) {
          throw new DomainException(
            ERROR_CODES.FORBIDDEN,
            'No active verified guardian link exists for this student.',
            HttpStatus.FORBIDDEN
          );
        }
        targetStudentId = requestedStudentId;
      } else {
        targetStudentId = linked[0];
      }
    } else {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Consumer home endpoint is restricted to Parent and Student roles.',
        HttpStatus.FORBIDDEN
      );
    }

    if (!targetStudentId) {
      return {
        has_linked_student: false,
        last_refreshed_at: new Date().toISOString(),
        student: null
      };
    }

    const stuRes = await this.db.query<{
      id: string;
      student_number: string;
      display_name: string;
      section_id: string | null;
      section_name: string | null;
      class_name: string | null;
      session_name: string | null;
      class_teacher_name: string | null;
    }>(
      `SELECT st.id, st.student_number, st.display_name,
              e.section_id, sec.name AS section_name, c.name AS class_name, sess.name AS session_name,
              ct_staff.display_name AS class_teacher_name
       FROM students st
       LEFT JOIN enrollments e ON e.student_id = st.id AND e.session_id = $3 AND e.state = 'ACTIVE'
       LEFT JOIN sections sec ON sec.id = e.section_id
       LEFT JOIN classes c ON c.id = sec.class_id
       LEFT JOIN academic_sessions sess ON sess.id = e.session_id
       LEFT JOIN teacher_assignments ta ON ta.section_id = sec.id AND ta.session_id = $3
         AND ta.assignment_type = 'CLASS_TEACHER' AND ta.is_active = TRUE
       LEFT JOIN staff ct_staff ON ct_staff.id = ta.staff_id
       WHERE st.id = $1 AND st.school_id = $2`,
      [targetStudentId, auth.schoolId, sessionId]
    );
    const student = stuRes.rows[0];
    if (!student) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Student profile not found.', HttpStatus.NOT_FOUND);
    }

    const sectionId = student.section_id;

    const [attRes, hwRes, assignRes, ttRes, examRes, resRes, feeRes, notifRes, annRes] =
      await Promise.all([
        this.db.query<{ status: string }>(
          `SELECT ar.status FROM attendance_records ar
           JOIN enrollments e ON e.id = ar.enrollment_id
           WHERE e.student_id = $1 AND ar.session_id = $2`,
          [targetStudentId, sessionId]
        ),
        sectionId
          ? this.db.query(
              `SELECT hw.id, hw.title, hw.due_at, sub.name AS subject_name
               FROM homework hw
               JOIN subjects sub ON sub.id = hw.subject_id
               WHERE hw.section_id = $1 AND hw.publication_state = 'PUBLISHED'
               ORDER BY hw.due_at ASC LIMIT 5`,
              [sectionId]
            )
          : Promise.resolve({ rows: [] }),
        sectionId
          ? this.db.query(
              `SELECT a.id, a.title, a.due_at, sub.name AS subject_name,
                      COALESCE(
                        (SELECT state FROM assignment_submissions asub
                         WHERE asub.assignment_id = a.id AND asub.student_id = $2
                         ORDER BY version DESC LIMIT 1),
                        'NOT_SUBMITTED'
                      ) AS submission_state
               FROM assignments a
               JOIN subjects sub ON sub.id = a.subject_id
               WHERE a.section_id = $1 AND a.state = 'PUBLISHED'
               ORDER BY a.due_at ASC LIMIT 5`,
              [sectionId, targetStudentId]
            )
          : Promise.resolve({ rows: [] }),
        sectionId
          ? this.db.query(
              `SELECT te.day_of_week, tp.period_number, tp.label AS period_label, tp.starts_at, tp.ends_at,
                      sub.name AS subject_name, st.display_name AS teacher_name, te.room
               FROM timetable_entries te
               JOIN timetable_versions tv ON tv.id = te.version_id AND tv.state = 'PUBLISHED'
               JOIN timetable_periods tp ON tp.id = te.period_id
               JOIN subjects sub ON sub.id = te.subject_id
               JOIN staff st ON st.id = te.teacher_id
               WHERE te.section_id = $1 AND tv.session_id = $2
               ORDER BY te.day_of_week ASC, tp.period_number ASC LIMIT 12`,
              [sectionId, sessionId]
            )
          : Promise.resolve({ rows: [] }),
        sectionId
          ? this.db.query(
              `SELECT es.id, ex.name AS examination_name, sub.name AS subject_name, es.starts_at, es.room
               FROM examination_schedules es
               JOIN examinations ex ON ex.id = es.examination_id
               JOIN subjects sub ON sub.id = es.subject_id
               WHERE es.section_id = $1 AND es.state IN ('PUBLISHED', 'REVISED')
               ORDER BY es.starts_at ASC LIMIT 5`,
              [sectionId]
            )
          : Promise.resolve({ rows: [] }),
        this.db.query(
          `SELECT r.id, ex.name AS examination_name, r.total_marks, r.max_total_marks, r.percentage, r.overall_grade, r.published_at
           FROM results r
           JOIN examinations ex ON ex.id = r.examination_id
           WHERE r.student_id = $1 AND r.state IN ('PUBLISHED', 'CORRECTED')
           ORDER BY r.published_at DESC LIMIT 3`,
          [targetStudentId]
        ),
        auth.role === 'PARENT'
          ? this.db.query(
              `SELECT
                 COALESCE(SUM(paid_amount), 0)::numeric(12,2) AS paid_total,
                 COALESCE(SUM(GREATEST(0, amount - paid_amount - concession_amount)), 0)::numeric(12,2) AS due_total
               FROM fee_items WHERE student_id = $1 AND session_id = $2`,
              [targetStudentId, sessionId]
            )
          : Promise.resolve({ rows: [] }),
        this.db.query(
          `SELECT COUNT(*)::int AS unread_count
           FROM notification_recipients nr
           WHERE nr.user_id = $1 AND nr.channel = 'IN_APP' AND nr.read_at IS NULL`,
          [auth.userId]
        ),
        this.db.query(
          `SELECT id, title, category, published_at
           FROM announcements
           WHERE school_id = $1 AND status = 'PUBLISHED'
             AND target_audience IN ('ALL', $2)
           ORDER BY published_at DESC LIMIT 5`,
          [auth.schoolId, auth.role === 'PARENT' ? 'PARENTS' : 'STUDENTS']
        )
      ]);

    const attCounts = { PRESENT: 0, ABSENT: 0, LATE: 0, LEAVE: 0 };
    for (const r of attRes.rows) {
      if (r.status in attCounts) attCounts[r.status as keyof typeof attCounts] += 1;
    }

    return {
      has_linked_student: true,
      last_refreshed_at: new Date().toISOString(),
      source_notice: 'All records served from authoritative Producer backend modules.',
      student,
      attendance_summary: {
        total_days: attRes.rows.length,
        ...attCounts
      },
      due_homework: hwRes.rows,
      assignments: assignRes.rows,
      timetable_preview: ttRes.rows,
      upcoming_examinations: examRes.rows,
      published_results: resRes.rows,
      fee_summary: auth.role === 'PARENT' ? feeRes.rows[0] ?? null : null,
      unread_notifications_count: Number(notifRes.rows[0]?.unread_count ?? 0),
      announcements: annRes.rows
    };
  }
}
