'use client';

import React, { useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function ConsumerSettingsPage() {
  const { me, refreshMe } = useAuth();
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiRequest('/auth/change-password', { method: 'POST', body: pwForm });
      setPwForm({ current_password: '', new_password: '' });
      setFeedback('Password updated securely and other active sessions revoked.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to change password.');
    }
  }

  async function handleRevokeAll() {
    setError(null);
    try {
      await apiRequest('/auth/revoke-all', { method: 'POST' });
      setFeedback('All active sessions revoked. You will be asked to sign in again.');
      await refreshMe();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to revoke sessions.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Profile &amp; Account Settings (CON-SET)</h1>
          <p>Manage account security and active sessions. Official school records cannot be edited directly here.</p>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <div className="grid-2">
        <section className="card">
          <h3>Account Identity</h3>
          <p><strong>Name:</strong> {me?.user.display_name}</p>
          <p><strong>Email:</strong> {me?.user.email}</p>
          <p><strong>Role:</strong> <span className="badge badge-info">{me?.user.role}</span></p>
          <p><strong>School:</strong> {me?.school?.display_name}</p>
          {me?.user.role === 'PARENT' && (
            <div style={{ marginTop: 10 }}>
              <strong>Active Linked Children:</strong>{' '}
              {me.linked_children.map((c) => c.display_name).join(', ') || 'None'}
            </div>
          )}
        </section>

        <section className="card">
          <h3>Change Password</h3>
          <form onSubmit={handleChangePassword} className="form-grid">
            <div className="field">
              <label>Current Password</label>
              <input
                type="password"
                required
                value={pwForm.current_password}
                onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
              />
            </div>
            <div className="field">
              <label>New Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={pwForm.new_password}
                onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
              />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary">Update Password</button>
              <button type="button" className="btn btn-danger" onClick={() => void handleRevokeAll()}>
                Revoke All Devices/Sessions
              </button>
            </div>
          </form>
        </section>
      </div>
    </PortalShell>
  );
}
