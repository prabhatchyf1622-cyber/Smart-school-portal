'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface TeacherDashboardPayload {
  role: string;
  date: string;
  my_teaching_overview: Array<{
    assignment_type: string;
    section_id: string;
    section_name: string;
    class_name: string;
    subject_name: string | null;
  }>;
  today_timetable: Array<{
    id: string;
    day_of_week: number;
    period_label: string;
    starts_at: string;
    ends_at: string;
    subject_name: string;
    class_name: string;
    section_name: string;
    room: string;
  }>;
  attendance_work: Array<{
    section_id: string;
    class_name: string;
    section_name: string;
    total_students: number;
    submitted_count: number;
    submission_state: string;
  }>;
  recent_register: Array<{ id: string; entry_date: string; class_name: string; section_name: string; subject_name: string; topics_covered: string }>;
  assignments: Array<{ id: string; title: string; due_at: string; state: string; pending_check_count: number }>;
  study_materials: Array<{ id: string; title: string; publication_state: string }>;
  academic_tasks: Array<{ id: string; name: string; exam_type: string; state: string }>;
  notifications: Array<{ id: string; title: string; safe_preview: string; read_at: string | null }>;
}

export default function TeacherDashboardPage() {
  const { me } = useAuth();
  const [data, setData] = useState<TeacherDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<TeacherDashboardPayload>('/dashboard');
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load teacher dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <PortalShell>
      {/* A. Welcome */}
      <section className="card">
        <h1 style={{ margin: 0, fontSize: 22, color: 'var(--navy)' }}>
          Welcome, {me?.user.display_name}!
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-muted)' }}>
          {me?.school?.display_name} &bull; Active Session:{' '}
          <strong>{me?.active_academic_session?.name}</strong> &bull; {new Date().toDateString()}
        </p>
      </section>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={load} />}

      {data && (
        <>
          {/* B & C: Teaching Overview + Today's Timetable */}
          <div className="grid-2">
            <section className="card">
              <h3>My Teaching Overview (Assigned Scope)</h3>
              {data.my_teaching_overview.map((item, i) => (
                <div key={i} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <strong>{item.class_name} — Section {item.section_name}</strong>{' '}
                  <span className="badge badge-info">{item.assignment_type}</span>
                  {item.subject_name && <span> &bull; {item.subject_name}</span>}
                </div>
              ))}
            </section>

            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>Centralized Timetable Entries</h3>
                <Link href="/teacher/timetable" className="badge badge-info">Full View</Link>
              </div>
              {data.today_timetable.map((tt) => (
                <div key={tt.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  Day {tt.day_of_week} &bull; <strong>{tt.period_label}</strong> ({tt.starts_at}–{tt.ends_at}) &bull;{' '}
                  {tt.class_name} {tt.section_name} ({tt.subject_name}, {tt.room})
                </div>
              ))}
            </section>
          </div>

          {/* D, E, F: Attendance Work, Digital Class Register, Assignments */}
          <div className="grid-3">
            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>Attendance Work</h3>
                <Link href="/teacher/attendance" className="badge badge-info">Open</Link>
              </div>
              {data.attendance_work.map((aw) => (
                <div key={aw.section_id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <strong>{aw.class_name} {aw.section_name}</strong>: {aw.submitted_count}/{aw.total_students}{' '}
                  <span className={`badge ${aw.submission_state === 'NOT_SUBMITTED' ? 'badge-warning' : 'badge-success'}`}>
                    {aw.submission_state}
                  </span>
                </div>
              ))}
            </section>

            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>Digital Class Register</h3>
                <Link href="/teacher/register" className="badge badge-info">Record</Link>
              </div>
              {data.recent_register.map((reg) => (
                <div key={reg.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <strong>{reg.subject_name}</strong> ({reg.class_name} {reg.section_name}): {reg.topics_covered}
                </div>
              ))}
            </section>

            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>Teacher Assignments</h3>
                <Link href="/teacher/assignments" className="badge badge-info">Manage</Link>
              </div>
              {data.assignments.map((a) => (
                <div key={a.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <strong>{a.title}</strong> &bull; Pending checks: {a.pending_check_count}
                </div>
              ))}
            </section>
          </div>

          {/* G, H, I: Study Materials, Academic Tasks, Notifications */}
          <div className="grid-3">
            <section className="card">
              <h3>Study Materials</h3>
              {data.study_materials.map((m) => (
                <div key={m.id} style={{ padding: '5px 0', fontSize: 13 }}>
                  {m.title} <span className="badge badge-success">{m.publication_state}</span>
                </div>
              ))}
            </section>
            <section className="card">
              <h3>Academic Examination Tasks</h3>
              {data.academic_tasks.map((ex) => (
                <div key={ex.id} style={{ padding: '5px 0', fontSize: 13 }}>
                  {ex.name} <span className="badge">{ex.state}</span>
                </div>
              ))}
            </section>
            <section className="card">
              <h3>Notifications</h3>
              {data.notifications.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No notifications.</p>
              ) : (
                data.notifications.map((n) => (
                  <div key={n.id} style={{ padding: '5px 0', fontSize: 12.5 }}>
                    <strong>{n.title}</strong>: {n.safe_preview}
                  </div>
                ))
              )}
            </section>
          </div>
        </>
      )}
    </PortalShell>
  );
}
