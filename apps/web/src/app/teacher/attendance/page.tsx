'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AttendanceStatus } from '@smart-school/contracts';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface RosterStudent {
  enrollment_id: string;
  roll_number: string | null;
  student_number: string;
  display_name: string;
  status: AttendanceStatus | null;
  submission_state: string;
}

export default function TeacherAttendancePage() {
  const { me } = useAuth();
  const [sectionId, setSectionId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [corrections, setCorrections] = useState<Array<{ id: string; student_name: string; requested_status: string; reason: string; state: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (me?.teacher_assignments[0] && !sectionId) {
      setSectionId(me.teacher_assignments[0].section_id);
    }
  }, [me, sectionId]);

  const load = useCallback(async () => {
    if (!sectionId) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ roster: RosterStudent[]; correction_requests: typeof corrections }>(
        `/attendance?section_id=${encodeURIComponent(sectionId)}&date=${encodeURIComponent(date)}`
      );
      setRoster(res.roster);
      setCorrections(res.correction_requests);
      const initMarks: Record<string, AttendanceStatus> = {};
      for (const r of res.roster) {
        initMarks[r.enrollment_id] = r.status ?? 'PRESENT';
      }
      setMarks(initMarks);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load attendance roster.');
    } finally {
      setLoading(false);
    }
  }, [sectionId, date]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/attendance/submit', {
        method: 'POST',
        body: {
          section_id: sectionId,
          session_id: me?.active_academic_session?.id,
          date,
          entries: roster.map((r) => ({
            enrollment_id: r.enrollment_id,
            status: marks[r.enrollment_id] ?? 'PRESENT'
          }))
        }
      });
      setFeedback('Attendance submitted and timestamped.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to submit attendance.');
    }
  }

  async function decideCorrection(id: string, decision: 'APPROVED' | 'REJECTED') {
    await apiRequest(`/attendance/corrections/${id}/decide`, {
      method: 'POST',
      body: { decision, remarks: `${decision} by assigned Teacher` }
    });
    await load();
  }

  const uniqueSections = Array.from(
    new Map((me?.teacher_assignments ?? []).map((ta) => [ta.section_id, ta])).values()
  );

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Record Student Attendance (TCH-ATT)</h1>
          <p>Not Submitted remains distinct from Absent. Corrections are audited.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <section className="card">
        <div className="form-grid" style={{ marginBottom: 14 }}>
          <div className="field">
            <label>Assigned Section</label>
            <select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {uniqueSections.map((s) => (
                <option key={s.section_id} value={s.section_id}>
                  {s.class_name} - Section {s.section_name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Roll #</th>
                    <th>Student</th>
                    <th>Current State</th>
                    <th>Mark Status</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map((r) => (
                    <tr key={r.enrollment_id}>
                      <td>{r.roll_number ?? '—'}</td>
                      <td><strong>{r.display_name}</strong> ({r.student_number})</td>
                      <td>
                        <span className={`badge ${r.submission_state === 'NOT_SUBMITTED' ? 'badge-warning' : 'badge-success'}`}>
                          {r.submission_state}
                        </span>
                      </td>
                      <td>
                        <select
                          value={marks[r.enrollment_id] ?? 'PRESENT'}
                          onChange={(e) => setMarks({ ...marks, [r.enrollment_id]: e.target.value as AttendanceStatus })}
                        >
                          <option value="PRESENT">Present</option>
                          <option value="ABSENT">Absent</option>
                          <option value="LATE">Late</option>
                          <option value="LEAVE">Leave</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 14 }}>
              <button type="submit" className="btn btn-primary" disabled={roster.length === 0}>
                Submit Section Attendance
              </button>
            </div>
          </form>
        )}
      </section>

      {corrections.length > 0 && (
        <section className="card">
          <h3>Correction Requests</h3>
          {corrections.map((c) => (
            <div key={c.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <strong>{c.student_name}</strong> &rarr; {c.requested_status} ({c.reason}) <span className="badge">{c.state}</span>
              </div>
              {c.state === 'PENDING' && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-accent" onClick={() => void decideCorrection(c.id, 'APPROVED')}>Approve</button>
                  <button type="button" className="btn btn-danger" onClick={() => void decideCorrection(c.id, 'REJECTED')}>Reject</button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}
    </PortalShell>
  );
}
