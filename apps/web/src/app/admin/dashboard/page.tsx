'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Briefcase, GraduationCap, Layers, RefreshCw, Users } from 'lucide-react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { AttendanceDonutChart } from '@/components/DonutChart';
import { EmptyState, ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface DashboardPayload {
  role: string;
  date: string;
  school_overview: {
    total_students: number;
    total_teachers: number;
    total_staff: number;
    total_classes: number;
    total_sections: number;
  };
  todays_attendance: {
    student_sections: Array<{
      section_id: string;
      section_name: string;
      class_name: string;
      total_students: number;
      present_count: number;
      absent_count: number;
      late_count: number;
      leave_count: number;
      not_submitted_count: number;
      submission_state: string;
      attendance_percentage: number;
    }>;
    staff_summary: { total_staff: number; present_staff: number; absent_leave_staff: number };
  };
  admissions_overview: {
    total_applications: number;
    pending_review: number;
    approved_awaiting_conversion: number;
    converted_count: number;
  };
  academic_overview: {
    classwork_homework_records: Array<{
      id: string;
      entry_date: string;
      topics_covered: string;
      class_name: string;
      section_name: string;
      teacher_name: string;
      homework_title: string | null;
    }>;
    upcoming_examinations: Array<{
      id: string;
      name: string;
      exam_type: string;
      state: string;
      scheduled_papers: number;
    }>;
    recently_published_results: Array<{
      examination_name: string;
      state: string;
      student_count: number;
      published_at: string | null;
    }>;
  };
  fees_finance_overview: {
    total_collected: string;
    pending_fees: string;
    overdue_fees: string;
    recent_transactions: Array<{
      id: string;
      provider_reference: string;
      amount: string;
      state: string;
      student_name: string;
      payment_method: string;
    }>;
  };
  pending_approvals: Array<{
    id: string;
    category: string;
    summary: string;
    amount_involved: string | null;
    assigned_approver_role: string;
    requested_by_name: string;
  }>;
  recent_activities: Array<{
    id: string;
    action: string;
    module: string;
    actor_role: string;
    actor_name: string | null;
    occurred_at: string;
  }>;
  announcements_notifications: {
    announcements: Array<{ id: string; title: string; target_audience: string; status: string }>;
    notifications: Array<{ id: string; title: string; safe_preview: string; read_at: string | null }>;
  };
}

const QUICK_ACTIONS = [
  { label: 'Add New Student', href: '/admin/students' },
  { label: 'Add New Teacher / Staff', href: '/admin/teachers-staff' },
  { label: 'View Attendance', href: '/admin/academic' },
  { label: 'Manage Examination Schedule', href: '/admin/academic' },
  { label: 'Publish Examination Results', href: '/admin/academic' },
  { label: 'View Fee Reports', href: '/admin/fees-finance' },
  { label: 'Review Pending Approvals', href: '/admin/approvals' },
  { label: 'Create Announcement', href: '/admin/announcements' },
  { label: 'View Recent Activities', href: '/admin/activity-logs' },
  { label: 'Open Student Records', href: '/admin/students' }
];

export default function AdminDashboardPage() {
  const { me } = useAuth();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<DashboardPayload>('/dashboard');
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const isDirector = me?.user.role === 'DIRECTOR';
  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <PortalShell>
      {/* Section A: Welcome Section */}
      <section className="hero-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          {isDirector && (
            <div className="director-avatar-wrap">
              <img
                src="/director-photo.jpg"
                alt="Director, The Alupi Vidyapeeth Academy"
              />
              <span className="director-ribbon">Director</span>
            </div>
          )}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h1>
                {isDirector ? 'Welcome, Director!' : 'Welcome, Administrator!'}
              </h1>
              <span className="hero-meta-pill">Administrative Dashboard</span>
            </div>
            <p>
              The Alupi Vidyapeeth Academy &bull; New Area, Rafiganj &bull; Session:{' '}
              <strong>{me?.active_academic_session?.name}</strong> &bull; {todayFormatted}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span className="hero-badge">
            {isDirector ? 'Director Sections A–I' : 'Administrator Sections A–J'}
          </span>
          <button type="button" className="hero-refresh-btn" onClick={() => void load()}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={load} />}

      {data && (
        <>
          {/* Section B: School Overview (Classes and Sections strictly separated) */}
          <section>
            <h3 style={{ marginBottom: 10 }}>School Overview</h3>
            <div className="grid-4">
              <Link href="/admin/students" className="card kpi-blue">
                <div className="kpi-top">
                  <div className="stat-label">Total Students</div>
                  <span className="kpi-icon kpi-icon-blue">
                    <Users size={18} />
                  </span>
                </div>
                <div className="stat-value">{data.school_overview.total_students}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Active official student records</div>
              </Link>
              <Link href="/admin/teachers-staff" className="card kpi-emerald">
                <div className="kpi-top">
                  <div className="stat-label">Total Teachers</div>
                  <span className="kpi-icon kpi-icon-emerald">
                    <GraduationCap size={18} />
                  </span>
                </div>
                <div className="stat-value">{data.school_overview.total_teachers}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Active teaching personnel</div>
              </Link>
              <Link href="/admin/teachers-staff" className="card kpi-amber">
                <div className="kpi-top">
                  <div className="stat-label">Total Staff</div>
                  <span className="kpi-icon kpi-icon-amber">
                    <Briefcase size={18} />
                  </span>
                </div>
                <div className="stat-value">{data.school_overview.total_staff}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Active non-teaching staff</div>
              </Link>
              <Link href="/admin/classes-sections" className="card kpi-violet">
                <div className="kpi-top">
                  <div className="stat-label">Classes &amp; Sections (Separate)</div>
                  <span className="kpi-icon kpi-icon-violet">
                    <Layers size={18} />
                  </span>
                </div>
                <div className="stat-value">
                  {data.school_overview.total_classes} / {data.school_overview.total_sections}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {data.school_overview.total_classes} Classes &bull; {data.school_overview.total_sections}{' '}
                  Sections
                </div>
              </Link>
            </div>
          </section>

          {/* Section C: Today's Attendance (Separate Donut Chart per Class/Section) */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>Today&apos;s Attendance ({data.date})</h3>
              {!isDirector && (
                <span className="badge">
                  Staff Present: {data.todays_attendance.staff_summary.present_staff}/
                  {data.todays_attendance.staff_summary.total_staff}
                </span>
              )}
            </div>
            {data.todays_attendance.student_sections.length === 0 ? (
              <EmptyState
                title="No active sections"
                detail="Configure sections under Classes & Sections to start tracking daily attendance."
                action={
                  <Link href="/admin/classes-sections" className="btn btn-soft btn-sm">
                    Configure Sections →
                  </Link>
                }
              />
            ) : (
              <div className="grid-2">
                {data.todays_attendance.student_sections.map((sec) => (
                  <AttendanceDonutChart
                    key={sec.section_id}
                    classNameLabel={sec.class_name}
                    sectionName={sec.section_name}
                    totalStudents={sec.total_students}
                    present={sec.present_count}
                    absent={sec.absent_count}
                    late={sec.late_count}
                    leave={sec.leave_count}
                    notSubmitted={sec.not_submitted_count}
                    submissionState={sec.submission_state}
                    percentage={sec.attendance_percentage}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Administrator Section D: Admissions Overview & Conversion Summary */}
          {!isDirector && (
            <section className="card">
              <h3>Admissions Overview &amp; Conversion Summary</h3>
              <div className="grid-4">
                <div>
                  <div className="stat-label">Total Applications</div>
                  <div className="stat-value">{data.admissions_overview.total_applications}</div>
                </div>
                <div>
                  <div className="stat-label">Pending Review</div>
                  <div className="stat-value">{data.admissions_overview.pending_review}</div>
                </div>
                <div>
                  <div className="stat-label">Approved (Ready to Convert)</div>
                  <div className="stat-value">{data.admissions_overview.approved_awaiting_conversion}</div>
                </div>
                <div>
                  <div className="stat-label">Converted to Students</div>
                  <div className="stat-value">{data.admissions_overview.converted_count}</div>
                </div>
              </div>
            </section>
          )}

          {/* Section D (Director) / E (Admin): Academic Overview (3 cards — NO Active Assignments card) */}
          <section>
            <h3 style={{ marginBottom: 10 }}>Academic Overview</h3>
            <div className="grid-3">
              <div className="card">
                <h3>Classwork &amp; Homework Records</h3>
                {data.academic_overview.classwork_homework_records.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No classwork register entries yet.</p>
                ) : (
                  data.academic_overview.classwork_homework_records.map((cw) => (
                    <div key={cw.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                      <strong>
                        {cw.class_name} {cw.section_name}
                      </strong>
                      : {cw.topics_covered}
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        By {cw.teacher_name} {cw.homework_title ? `• HW: ${cw.homework_title}` : ''}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="card">
                <h3>Upcoming Examinations</h3>
                {data.academic_overview.upcoming_examinations.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--ink-muted)', margin: 0 }}>No upcoming examinations scheduled.</p>
                ) : (
                  data.academic_overview.upcoming_examinations.map((ex) => (
                    <div key={ex.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{ex.name}</strong>
                        <span className="badge badge-info">{ex.state}</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        {ex.exam_type} &bull; {ex.scheduled_papers} scheduled paper(s)
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="card">
                <h3>Recently Published Results</h3>
                {data.academic_overview.recently_published_results.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--ink-muted)', margin: 0 }}>No published results yet.</p>
                ) : (
                  data.academic_overview.recently_published_results.map((r, idx) => (
                    <div key={`${r.examination_name}-${r.state}-${idx}`} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{r.examination_name}</strong>
                        <span className={`badge ${r.state === 'PUBLISHED' || r.state === 'CORRECTED' ? 'badge-success' : 'badge-warning'}`}>
                          {r.state}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        Students: {r.student_count}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* Fees & Finance Overview */}
          <section className="card">
            <div className="card-header-row">
              <h3 style={{ margin: 0 }}>Fees &amp; Finance Overview</h3>
              <Link href="/admin/fees-finance" className="btn btn-sm btn-soft">
                Open Fees &amp; Finance
              </Link>
            </div>
            <div className="grid-3" style={{ marginBottom: 12 }}>
              <div className="card kpi-emerald">
                <div className="stat-label">Total Fees Collected</div>
                <div className="stat-value">₹{data.fees_finance_overview.total_collected}</div>
              </div>
              <div className="card kpi-amber">
                <div className="stat-label">Pending Fees</div>
                <div className="stat-value">₹{data.fees_finance_overview.pending_fees}</div>
              </div>
              <div className="card kpi-coral">
                <div className="stat-label">Overdue Fees</div>
                <div className="stat-value" style={{ color: 'var(--danger)' }}>
                  ₹{data.fees_finance_overview.overdue_fees}
                </div>
              </div>
            </div>
            <div style={{ fontSize: 13 }}>
              <strong>Recent Fee Transactions:</strong>{' '}
              {data.fees_finance_overview.recent_transactions
                .map((t) => `${t.student_name} (₹${t.amount} - ${t.state})`)
                .join(' | ') || 'None'}
            </div>
          </section>

          {/* Pending Approvals & Recent Activities */}
          <div className="grid-2">
            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>Pending Approvals ({data.pending_approvals.length})</h3>
                <Link href="/admin/approvals" className="badge badge-info">
                  Review All
                </Link>
              </div>
              {data.pending_approvals.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No pending approval requests.</p>
              ) : (
                data.pending_approvals.map((a) => (
                  <div key={a.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong>{a.category}</strong>
                      <span className="badge badge-warning">{a.assigned_approver_role}</span>
                    </div>
                    <div>{a.summary}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      Requested by {a.requested_by_name}
                    </div>
                  </div>
                ))
              )}
            </section>

            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>Recent Activities (Audit Feed)</h3>
                <Link href="/admin/activity-logs" className="badge badge-info">
                  Activity Logs
                </Link>
              </div>
              {data.recent_activities.map((act) => (
                <div key={act.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
                  <strong>{act.action}</strong> &bull; {act.module}
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                    {act.actor_name ?? act.actor_role} &bull; {new Date(act.occurred_at).toLocaleString()}
                  </div>
                </div>
              ))}
            </section>
          </div>

          {/* Announcements & Quick Actions */}
          <div className="grid-2">
            <section className="card">
              <h3>Announcements &amp; Notifications</h3>
              {data.announcements_notifications.announcements.map((ann) => (
                <div key={ann.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <strong>{ann.title}</strong>{' '}
                  <span className="badge">{ann.target_audience}</span>{' '}
                  <span className="badge badge-success">{ann.status}</span>
                </div>
              ))}
            </section>

            <section className="card">
              <h3>Quick Actions</h3>
              <div className="quick-actions-grid">
                {QUICK_ACTIONS.map((qa) => (
                  <Link key={qa.label} href={qa.href} className="btn btn-sm btn-soft" style={{ justifyContent: 'flex-start' }}>
                    {qa.label}
                  </Link>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </PortalShell>
  );
}
