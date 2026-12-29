'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function TeacherProfilePage() {
  const { me } = useAuth();
  const [leaves, setLeaves] = useState<Array<{ id: string; starts_on: string; ends_on: string; leave_type: string; reason: string; state: string }>>([]);
  const [leaveForm, setLeaveForm] = useState({
    starts_on: new Date().toISOString().slice(0, 10),
    ends_on: new Date().toISOString().slice(0, 10),
    leave_type: 'CASUAL',
    reason: ''
  });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLeaves(await apiRequest<typeof leaves>('/staff/leave-requests'));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/staff/leave-requests', { method: 'POST', body: leaveForm });
      setLeaveForm((p) => ({ ...p, reason: '' }));
      setFeedback('Leave request submitted to Approvals workflow.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to submit leave.');
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/auth/change-password', { method: 'POST', body: pwForm });
      setPwForm({ current_password: '', new_password: '' });
      setFeedback('Password updated and other sessions revoked.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Password change failed.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>My Teacher Profile &amp; Leave Requests (TCH-PRO)</h1>
          <p>{me?.user.display_name} &bull; {me?.user.email}</p>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <div className="grid-2">
        <section className="card">
          <h3>Submit Staff Leave Request</h3>
          <form onSubmit={submitLeave} className="form-grid">
            <div className="field">
              <label>Start Date</label>
              <input type="date" required value={leaveForm.starts_on} onChange={(e) => setLeaveForm({ ...leaveForm, starts_on: e.target.value })} />
            </div>
            <div className="field">
              <label>End Date</label>
              <input type="date" required value={leaveForm.ends_on} onChange={(e) => setLeaveForm({ ...leaveForm, ends_on: e.target.value })} />
            </div>
            <div className="field">
              <label>Leave Type</label>
              <select value={leaveForm.leave_type} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}>
                <option value="CASUAL">Casual Leave</option>
                <option value="MEDICAL">Medical Leave</option>
                <option value="OFFICIAL">Official Duty</option>
              </select>
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Reason</label>
              <input required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-primary">Submit Leave Request</button>
            </div>
          </form>
        </section>

        <section className="card">
          <h3>Account Security Settings</h3>
          <form onSubmit={changePassword} className="form-grid">
            <div className="field">
              <label>Current Password</label>
              <input type="password" required value={pwForm.current_password} onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} />
            </div>
            <div className="field">
              <label>New Password (min 8 chars)</label>
              <input type="password" required minLength={8} value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn">Change Password</button>
            </div>
          </form>
        </section>
      </div>

      <section className="card">
        <h3>My Leave History</h3>
        {leaves.map((l) => (
          <div key={l.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
            <span>{String(l.starts_on).slice(0, 10)} to {String(l.ends_on).slice(0, 10)} ({l.leave_type}): {l.reason}</span>
            <span className="badge">{l.state}</span>
          </div>
        ))}
      </section>
    </PortalShell>
  );
}
