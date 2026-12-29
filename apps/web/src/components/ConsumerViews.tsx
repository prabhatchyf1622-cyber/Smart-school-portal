'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AttendanceStatus } from '@smart-school/contracts';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { EmptyState, ErrorState, LoadingState } from './DataState';
import { PortalShell } from './PortalShell';

export function ConsumerHomeView() {
  const { me, selectedChildId } = useAuth();
  const [data, setData] = useState<{
    has_linked_student: boolean;
    last_refreshed_at: string;
    source_notice: string;
    student: {
      id: string;
      display_name: string;
      student_number: string;
      class_name: string | null;
      section_name: string | null;
      session_name: string | null;
      class_teacher_name: string | null;
    } | null;
    attendance_summary?: { total_days: number; PRESENT: number; ABSENT: number; LATE: number; LEAVE: number };
    due_homework?: Array<{ id: string; title: string; subject_name: string; due_at: string }>;
    assignments?: Array<{ id: string; title: string; subject_name: string; submission_state: string }>;
    timetable_preview?: Array<{ day_of_week: number; period_label: string; subject_name: string; room: string }>;
    upcoming_examinations?: Array<{ id: string; examination_name: string; subject_name: string; starts_at: string; room: string }>;
    published_results?: Array<{ id: string; examination_name: string; percentage: string; overall_grade: string }>;
    fee_summary?: { paid_total: string; due_total: string } | null;
    unread_notifications_count?: number;
    announcements?: Array<{ id: string; title: string; category: string }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs =
        me?.user.role === 'PARENT' && selectedChildId
          ? `?student_id=${encodeURIComponent(selectedChildId)}`
          : '';
      const res = await apiRequest<typeof data>(`/consumer/home${qs}`);
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load consumer home.');
    } finally {
      setLoading(false);
    }
  }, [me?.user.role, selectedChildId]);

  useEffect(() => {
    void load();
  }, [load]);

  const isParent = me?.user.role === 'PARENT';

  return (
    <PortalShell>
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={load} />}
      {data && !data.has_linked_student && (
        <EmptyState
          title="No active linked student profile"
          detail="Submit a family link verification request under My Children or contact your school administrator."
        />
      )}
      {data && data.has_linked_student && data.student && (
        <>
          <section className="card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1 style={{ margin: 0, fontSize: 22, color: 'var(--navy)' }}>
                {isParent ? `Child Context: ${data.student.display_name}` : `Welcome, ${data.student.display_name}!`}
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-muted)' }}>
                {data.student.student_number} &bull; {data.student.class_name ?? 'Unallocated'} - Section{' '}
                {data.student.section_name ?? '—'} &bull; Session {data.student.session_name ?? '—'}
                {data.student.class_teacher_name ? ` • Class Teacher: ${data.student.class_teacher_name}` : ''}
              </p>
            </div>
            <div style={{ textAlign: 'right', fontSize: 12, color: 'var(--ink-muted)' }}>
              <span className="badge badge-info">Published Records Only</span>
              <div style={{ marginTop: 4 }}>Updated: {new Date(data.last_refreshed_at).toLocaleTimeString()}</div>
            </div>
          </section>

          <div className="grid-4">
            <Link href={isParent ? '/parent/attendance' : '/student/attendance'} className="card">
              <div className="stat-label">Attendance Recorded</div>
              <div className="stat-value">
                {data.attendance_summary?.PRESENT ?? 0}/{data.attendance_summary?.total_days ?? 0}
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Absent: {data.attendance_summary?.ABSENT ?? 0} | Late: {data.attendance_summary?.LATE ?? 0}
              </div>
            </Link>
            <Link href={isParent ? '/parent/homework' : '/student/homework'} className="card">
              <div className="stat-label">Published Homework</div>
              <div className="stat-value">{data.due_homework?.length ?? 0}</div>
            </Link>
            <Link href={isParent ? '/parent/results' : '/student/results'} className="card">
              <div className="stat-label">Published Results</div>
              <div className="stat-value">{data.published_results?.length ?? 0}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                {data.published_results?.[0]
                  ? `Latest: ${data.published_results[0].percentage}% (${data.published_results[0].overall_grade})`
                  : 'No published results yet'}
              </div>
            </Link>
            {isParent ? (
              <Link href="/parent/fees" className="card">
                <div className="stat-label">Fee Balance Due</div>
                <div className="stat-value">₹{data.fee_summary?.due_total ?? '0.00'}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Paid: ₹{data.fee_summary?.paid_total ?? '0.00'}</div>
              </Link>
            ) : (
              <Link href="/student/assignments" className="card">
                <div className="stat-label">Assignments</div>
                <div className="stat-value">{data.assignments?.length ?? 0}</div>
              </Link>
            )}
          </div>

          <div className="grid-2">
            <section className="card">
              <h3>Published Timetable Preview</h3>
              {data.timetable_preview?.slice(0, 6).map((t, i) => (
                <div key={i} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  Day {t.day_of_week} &bull; <strong>{t.period_label}</strong>: {t.subject_name} ({t.room})
                </div>
              ))}
            </section>
            <section className="card">
              <h3>School Announcements</h3>
              {data.announcements?.map((a) => (
                <div key={a.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <strong>{a.title}</strong> <span className="badge">{a.category}</span>
                </div>
              ))}
            </section>
          </div>
        </>
      )}
    </PortalShell>
  );
}

export function ConsumerAttendanceView() {
  const { me, selectedChildId } = useAuth();
  const [data, setData] = useState<{
    records: Array<{ id: string; date: string; status: AttendanceStatus; submission_state: string; remarks: string | null }>;
    summary: { total_recorded_days: number; PRESENT: number; ABSENT: number; LATE: number; LEAVE: number; attendance_percentage: number | null } | null;
    correction_requests: Array<{ id: string; requested_status: string; reason: string; state: string }>;
  } | null>(null);
  const [reqForm, setReqForm] = useState({ attendance_record_id: '', requested_status: 'LATE' as AttendanceStatus, reason: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = me?.user.role === 'PARENT' && selectedChildId ? `?student_id=${encodeURIComponent(selectedChildId)}` : '';
      const res = await apiRequest<typeof data>(`/attendance${qs}`);
      setData(res);
      if (res?.records[0] && !reqForm.attendance_record_id) {
        setReqForm((p) => ({ ...p, attendance_record_id: res.records[0]!.id }));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [me?.user.role, selectedChildId, reqForm.attendance_record_id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitCorrection(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/attendance/corrections', { method: 'POST', body: reqForm });
      setReqForm((p) => ({ ...p, reason: '' }));
      setFeedback('Attendance correction request submitted to Attendance workflow.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to submit request.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Attendance Record &amp; Correction Requests</h1>
          <p>Read-only authoritative attendance records. Correction requests require Teacher/Admin approval.</p>
        </div>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading && <LoadingState />}
      {data && (
        <>
          <section className="card">
            <h3>Attendance Summary</h3>
            <p style={{ fontSize: 14 }}>
              Recorded Days: <strong>{data.summary?.total_recorded_days ?? 0}</strong> &bull; Present:{' '}
              <strong>{data.summary?.PRESENT ?? 0}</strong> &bull; Absent:{' '}
              <strong>{data.summary?.ABSENT ?? 0}</strong> &bull; Late:{' '}
              <strong>{data.summary?.LATE ?? 0}</strong> &bull; Attendance %:{' '}
              <strong>{data.summary?.attendance_percentage ?? 'N/A'}%</strong>
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Date</th><th>Status</th><th>Submission State</th><th>Remarks</th></tr>
                </thead>
                <tbody>
                  {data.records.map((r) => (
                    <tr key={r.id}>
                      <td>{String(r.date).slice(0, 10)}</td>
                      <td><strong>{r.status}</strong></td>
                      <td><span className="badge">{r.submission_state}</span></td>
                      <td>{r.remarks ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {data.records.length > 0 && (
            <section className="card">
              <h3>Request Attendance Correction</h3>
              <form onSubmit={submitCorrection} className="form-grid">
                <div className="field">
                  <label>Attendance Date Record</label>
                  <select value={reqForm.attendance_record_id} onChange={(e) => setReqForm({ ...reqForm, attendance_record_id: e.target.value })}>
                    {data.records.map((r) => (
                      <option key={r.id} value={r.id}>{String(r.date).slice(0, 10)} ({r.status})</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Requested Status</label>
                  <select value={reqForm.requested_status} onChange={(e) => setReqForm({ ...reqForm, requested_status: e.target.value as AttendanceStatus })}>
                    <option value="PRESENT">Present</option>
                    <option value="LATE">Late</option>
                    <option value="LEAVE">Leave</option>
                  </select>
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Explanation</label>
                  <input required value={reqForm.reason} onChange={(e) => setReqForm({ ...reqForm, reason: e.target.value })} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="submit" className="btn btn-primary">Submit Request</button>
                </div>
              </form>
            </section>
          )}
        </>
      )}
    </PortalShell>
  );
}

export function ConsumerHomeworkView() {
  const { me, selectedChildId } = useAuth();
  const [rows, setRows] = useState<Array<{ id: string; title: string; instructions: string; subject_name: string; teacher_name: string; due_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const qs = me?.user.role === 'PARENT' && selectedChildId ? `?student_id=${encodeURIComponent(selectedChildId)}` : '';
    apiRequest<typeof rows>(`/homework${qs}`).then(setRows).finally(() => setLoading(false));
  }, [me?.user.role, selectedChildId]);

  return (
    <PortalShell>
      <div className="page-header"><h1>Published Homework</h1></div>
      {loading ? <LoadingState /> : rows.length === 0 ? <EmptyState title="No published homework" /> : rows.map((h) => (
        <section key={h.id} className="card">
          <h3>{h.title} ({h.subject_name})</h3>
          <p style={{ fontSize: 13.5 }}>{h.instructions}</p>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            Teacher: {h.teacher_name} &bull; Due: {new Date(h.due_at).toLocaleString()}
          </div>
        </section>
      ))}
    </PortalShell>
  );
}

export function ConsumerAssignmentsView() {
  const { me, selectedChildId } = useAuth();
  const [rows, setRows] = useState<Array<{ id: string; title: string; instructions: string; subject_name: string; max_marks: string; due_at: string; submission_state: string; marks_awarded: string | null; teacher_feedback: string | null }>>([]);
  const [textMap, setTextMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = me?.user.role === 'PARENT' && selectedChildId ? `?student_id=${encodeURIComponent(selectedChildId)}` : '';
      setRows(await apiRequest<typeof rows>(`/assignments${qs}`));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load assignments.');
    } finally {
      setLoading(false);
    }
  }, [me?.user.role, selectedChildId]);

  useEffect(() => { void load(); }, [load]);

  async function submitWork(assignmentId: string) {
    setError(null);
    try {
      await apiRequest(`/assignments/${assignmentId}/submissions`, {
        method: 'POST',
        body: { submission_text: textMap[assignmentId] ?? '' }
      });
      setFeedback('Assignment submitted cleanly to Teacher workflow.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Submission blocked.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Assignments</h1>
          <p>{me?.user.role === 'STUDENT' ? 'Submit published assignments and track released teacher feedback.' : 'Track linked student assignment submission status and released feedback.'}</p>
        </div>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading ? <LoadingState /> : rows.map((a) => (
        <section key={a.id} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>{a.title} ({a.subject_name})</h3>
            <span className="badge badge-info">{a.submission_state}</span>
          </div>
          <p style={{ fontSize: 13.5, marginTop: 6 }}>{a.instructions}</p>
          {a.teacher_feedback && (
            <div className="alert alert-info" style={{ marginBottom: 8 }}>
              Feedback ({a.marks_awarded}/{a.max_marks}): {a.teacher_feedback}
            </div>
          )}
          {me?.user.role === 'STUDENT' && a.submission_state === 'NOT_SUBMITTED' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid var(--border)' }}
                placeholder="Write your assignment submission..."
                value={textMap[a.id] ?? ''}
                onChange={(e) => setTextMap({ ...textMap, [a.id]: e.target.value })}
              />
              <button type="button" className="btn btn-primary" onClick={() => void submitWork(a.id)}>Submit</button>
            </div>
          )}
        </section>
      ))}
    </PortalShell>
  );
}

export function ConsumerResultsView() {
  const { me, selectedChildId } = useAuth();
  const [exams, setExams] = useState<{ schedules: Array<{ id: string; examination_name: string; subject_name: string; starts_at: string; room: string }> } | null>(null);
  const [results, setResults] = useState<Array<{ id: string; examination_name: string; total_marks: string; max_total_marks: string; percentage: string; overall_grade: string; state: string; items: Array<{ id: string; subject_name: string; marks: string; max_marks: string; grade: string }> }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const qs = me?.user.role === 'PARENT' && selectedChildId ? `?student_id=${encodeURIComponent(selectedChildId)}` : '';
    Promise.all([apiRequest<typeof exams>('/examinations'), apiRequest<typeof results>(`/results${qs}`)])
      .then(([ex, res]) => {
        setExams(ex);
        setResults(res);
      })
      .finally(() => setLoading(false));
  }, [me?.user.role, selectedChildId]);

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Published Examinations &amp; Results</h1>
          <p>Draft or unverified results are strictly excluded until verified and published.</p>
        </div>
      </div>
      {loading ? <LoadingState /> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="card">
            <h3>Published Examination Schedules</h3>
            {exams?.schedules.map((s) => (
              <div key={s.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                <strong>{s.examination_name}</strong> &bull; {s.subject_name} &bull; {new Date(s.starts_at).toLocaleString()} ({s.room})
              </div>
            ))}
          </section>
          {results.length === 0 ? (
            <EmptyState title="No published results yet" detail="Results appear only after official verification and publication." />
          ) : (
            results.map((r) => (
              <section key={r.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <h3 style={{ margin: 0 }}>{r.examination_name}</h3>
                  <span className="badge badge-success">{r.state} &bull; {r.percentage}% ({r.overall_grade})</span>
                </div>
                <div className="table-wrap" style={{ marginTop: 10 }}>
                  <table className="data-table">
                    <thead><tr><th>Subject</th><th>Marks</th><th>Grade</th></tr></thead>
                    <tbody>
                      {r.items.map((it) => (
                        <tr key={it.id}>
                          <td>{it.subject_name}</td>
                          <td>{it.marks} / {it.max_marks}</td>
                          <td><strong>{it.grade}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))
          )}
        </div>
      )}
    </PortalShell>
  );
}

export function ConsumerAnnouncementsView() {
  const [rows, setRows] = useState<Array<{ id: string; title: string; content: string; category: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<typeof rows>('/announcements').then(setRows).finally(() => setLoading(false));
  }, []);

  return (
    <PortalShell>
      <div className="page-header"><h1>Published School Announcements</h1></div>
      {loading ? <LoadingState /> : rows.map((a) => (
        <section key={a.id} className="card">
          <h3>{a.title} <span className="badge">{a.category}</span></h3>
          <p style={{ fontSize: 13.5, margin: 0 }}>{a.content}</p>
        </section>
      ))}
    </PortalShell>
  );
}
