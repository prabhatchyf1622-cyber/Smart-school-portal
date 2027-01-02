'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RoleCode } from '@smart-school/contracts';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  role: RoleCode;
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'ARCHIVED';
  last_login_at: string | null;
}

interface RoleMatrixRow {
  role_code: RoleCode;
  singleton_per_school: boolean;
  permissions: string[];
}

export default function UserManagementPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleMatrixRow[]>([]);
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    email: '',
    display_name: '',
    role_code: 'TEACHER' as RoleCode,
    password: ''
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, rRes] = await Promise.all([
        apiRequest<UserRow[]>('/users'),
        apiRequest<RoleMatrixRow[]>('/users/roles')
      ]);
      setUsers(res);
      setRoles(rRes);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/users', { method: 'POST', body: form });
      setForm({ email: '', display_name: '', role_code: 'TEACHER', password: '' });
      setFeedback('Individual user account provisioned.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create user.');
    }
  }

  async function handleStatus(id: string, status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED') {
    setError(null);
    try {
      await apiRequest(`/users/${id}/status`, { method: 'PATCH', body: { status } });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Status update rejected.');
    }
  }

  async function handleRevokeSessions(id: string) {
    await apiRequest(`/users/${id}/sessions/revoke`, { method: 'POST' });
    setFeedback('All active sessions revoked for user.');
  }

  async function handleAdminResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setError(null);
    try {
      await apiRequest(`/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: { new_password: resetPassword }
      });
      setFeedback(`Password reset and sessions revoked for ${resetTarget.email}.`);
      setResetTarget(null);
      setResetPassword('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Password reset failed.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>User Management</h1>
          <p>Manage portal accounts, roles, access status, and password resets across the school.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <section className="card">
        <h3>Provision Individual Account</h3>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="field">
            <label>Email</label>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="teacher@horizon.demo.invalid" />
          </div>
          <div className="field">
            <label>Display Name</label>
            <input required value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
          </div>
          <div className="field">
            <label>Role</label>
            <select value={form.role_code} onChange={(e) => setForm({ ...form, role_code: e.target.value as RoleCode })}>
              <option value="TEACHER">Teacher</option>
              <option value="PARENT">Parent</option>
              <option value="STUDENT">Student</option>
            </select>
          </div>
          <div className="field">
            <label>Initial Password (min 8 chars)</label>
            <input required type="password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn btn-primary">Create Account</button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>User Accounts ({users.length})</h3>
        {loading ? (
          <LoadingState />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Lifecycle &amp; Session Controls</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="cell-nowrap">
                      <span className="user-cell">
                        <span className="avatar-circle" aria-hidden="true">
                          {u.display_name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()}
                        </span>
                        <strong>{u.display_name}</strong>
                      </span>
                    </td>
                    <td style={{ fontSize: 12.5 }}>{u.email}</td>
                    <td className="cell-nowrap"><span className="badge badge-info">{u.role}</span></td>
                    <td className="cell-nowrap"><span className={`badge ${u.status === 'ACTIVE' ? 'badge-success' : 'badge-warning'}`}>{u.status}</span></td>
                    <td className="cell-nowrap">
                      <div className="table-actions">
                        {u.status !== 'ACTIVE' && (
                          <button type="button" className="btn btn-sm btn-soft" onClick={() => void handleStatus(u.id, 'ACTIVE')}>Activate</button>
                        )}
                        {u.status === 'ACTIVE' && u.role !== 'DIRECTOR' && (
                          <button type="button" className="btn btn-sm" onClick={() => void handleStatus(u.id, 'INACTIVE')}>Deactivate</button>
                        )}
                        {u.status !== 'ARCHIVED' && u.role !== 'DIRECTOR' && (
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => void handleStatus(u.id, 'ARCHIVED')}>Archive</button>
                        )}
                        <button type="button" className="btn btn-sm" onClick={() => setResetTarget(u)}>Reset Password</button>
                        <button type="button" className="btn btn-sm" onClick={() => void handleRevokeSessions(u.id)}>Revoke Sessions</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {resetTarget && (
        <section className="card" style={{ borderColor: 'var(--accent)' }}>
          <h3>Reset Password for {resetTarget.display_name} ({resetTarget.email})</h3>
          <form onSubmit={handleAdminResetPassword} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              required
              type="password"
              minLength={8}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              placeholder="New temporary password (min 8 chars)"
              style={{ flex: 1, minWidth: 220, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}
            />
            <button type="submit" className="btn btn-accent">Confirm Reset</button>
            <button type="button" className="btn" onClick={() => { setResetTarget(null); setResetPassword(''); }}>Cancel</button>
          </form>
        </section>
      )}

      {roles.length > 0 && (
        <section className="card">
          <h3>Authoritative Role &amp; Permission Matrix (Read-Only)</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Singleton Rule</th>
                  <th>Backend-Enforced Permissions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r.role_code}>
                    <td><strong>{r.role_code}</strong></td>
                    <td>{r.singleton_per_school ? 'Max 1 active/school' : 'Multiple individual accounts'}</td>
                    <td style={{ fontSize: 11.5 }}>{r.permissions.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </PortalShell>
  );
}
