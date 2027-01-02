'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface SettingsOverview {
  profile: {
    display_name: string;
    tagline: string | null;
    address: string;
    official_email: string;
    official_phone: string;
    board_affiliation?: string | null;
  } | null;
  sessions: Array<{ id: string; name: string; starts_on: string; ends_on: string; state: string }>;
  calendar_events: Array<{ id: string; title: string; event_type: string; starts_on: string; ends_on: string }>;
  policies: Array<{ id: string; policy_key: string; policy_value: Record<string, unknown>; version: number }>;
  preferences: { date_format: string; time_format: string; timezone: string; default_language: string } | null;
  backup_events: Array<{ id: string; event_type: string; backup_reference: string; status: string; checksum_sha256: string | null; occurred_at: string }>;
}

export default function SchoolSettingsPage() {
  const { me, refreshMe } = useAuth();
  const [data, setData] = useState<SettingsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [profileForm, setProfileForm] = useState({ display_name: '', tagline: '', address: '', official_email: '', official_phone: '' });
  const [sessionForm, setSessionForm] = useState({ name: '', starts_on: '2027-04-01', ends_on: '2028-03-31', activate: false });
  const [calForm, setCalForm] = useState({ title: '', event_type: 'HOLIDAY', starts_on: new Date().toISOString().slice(0, 10), ends_on: new Date().toISOString().slice(0, 10) });
  const [editingPolicy, setEditingPolicy] = useState<{ key: string; json: string; version: number } | null>(null);
  const [prefsForm, setPrefsForm] = useState({ date_format: 'YYYY-MM-DD', time_format: '24H', timezone: 'Asia/Kolkata', default_language: 'en' });
  const [resetConfirm, setResetConfirm] = useState('');
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [pwSaving, setPwSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<SettingsOverview>('/settings');
      setData(res);
      if (res.profile) {
        setProfileForm({
          display_name: res.profile.display_name,
          tagline: res.profile.tagline ?? '',
          address: res.profile.address,
          official_email: res.profile.official_email,
          official_phone: res.profile.official_phone
        });
      }
      if (res.preferences) {
        setPrefsForm({
          date_format: res.preferences.date_format,
          time_format: res.preferences.time_format,
          timezone: res.preferences.timezone,
          default_language: res.preferences.default_language
        });
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load school settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/settings/sessions', { method: 'POST', body: sessionForm });
    setSessionForm({ name: '', starts_on: '2027-04-01', ends_on: '2028-03-31', activate: false });
    setFeedback('Academic session created in G2.');
    await load();
  }

  async function handleSessionAction(id: string, action: 'activate' | 'close' | 'archive') {
    await apiRequest(`/settings/sessions/${id}/${action}`, { method: 'POST' });
    await refreshMe();
    await load();
  }

  async function handleCreateBackup() {
    setError(null);
    await apiRequest('/backups/create', { method: 'POST' });
    setFeedback('Logical SHA-256 verified backup snapshot created (G6).');
    await load();
  }

  async function handleVerifyBackup(ref: string) {
    const res = await apiRequest<{ valid: boolean }>('/backups/verify', {
      method: 'POST',
      body: { backup_reference: ref }
    });
    setFeedback(res.valid ? `Backup ${ref} checksum verified.` : `Backup ${ref} verification failed!`);
    await load();
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    await apiRequest('/settings/profile', { method: 'PATCH', body: profileForm });
    await refreshMe();
    setFeedback('Institutional profile updated in G1.');
    await load();
  }

  async function handleCreateCalendar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    await apiRequest('/settings/calendar', {
      method: 'POST',
      body: { ...calForm, session_id: me?.active_academic_session?.id }
    });
    setCalForm((p) => ({ ...p, title: '' }));
    setFeedback('School calendar event added in G3.');
    await load();
  }

  async function handleArchiveCalendar(id: string) {
    await apiRequest(`/settings/calendar/${id}`, { method: 'DELETE' });
    setFeedback('Calendar event archived.');
    await load();
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPolicy) return;
    setError(null);
    try {
      const parsedVal = JSON.parse(editingPolicy.json) as Record<string, unknown>;
      await apiRequest(`/settings/policies/${encodeURIComponent(editingPolicy.key)}`, {
        method: 'PUT',
        body: { policy_value: parsedVal, expected_version: editingPolicy.version }
      });
      setEditingPolicy(null);
      setFeedback('School policy updated with optimistic version check.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Invalid policy JSON or version conflict.');
    }
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    await apiRequest('/settings/preferences', { method: 'PATCH', body: prefsForm });
    setFeedback('System preferences updated in G5.');
    await load();
  }

  async function handleRequestRestore(ref: string) {
    setError(null);
    await apiRequest('/backups/restore-request', {
      method: 'POST',
      body: { backup_reference: ref, reason: 'Operator requested governed restore verification review' }
    });
    setFeedback(`Governed restore request logged for ${ref}.`);
    await load();
  }

  async function handleResetDemo(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/admin/demo/reset', {
        method: 'POST',
        body: { confirm: resetConfirm }
      });
      setResetConfirm('');
      setFeedback('Exhibition demo data cleanly reset to baseline seeded state.');
      await refreshMe();
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Demo reset failed.');
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setPwSaving(true);
    try {
      await apiRequest('/auth/change-password', { method: 'POST', body: pwForm });
      setPwForm({ current_password: '', new_password: '' });
      setFeedback('Your password has been updated securely and other active sessions were revoked.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to change password.');
    } finally {
      setPwSaving(false);
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>School Settings, Policies, Backup Oversight &amp; Demo Reset (ADM-SET)</h1>
          <p>Authoritative institutional configuration (G1–G6) and protected Exhibition Reset control.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading && <LoadingState />}

      {data && (
        <>
          <section className="card">
            <div className="card-header-row">
              <div>
                <h3 style={{ margin: 0 }}>My Account &amp; Change Password</h3>
                <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  Signed in as <strong>{me?.user.display_name}</strong> ({me?.user.email}) &bull;{' '}
                  <span className="badge badge-info">{me?.user.role}</span>
                </p>
              </div>
            </div>
            <form onSubmit={handleChangePassword} className="form-grid" style={{ alignItems: 'end' }}>
              <div className="field">
                <label>Current Password</label>
                <input
                  type="password"
                  required
                  value={pwForm.current_password}
                  onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                  placeholder="Enter current password"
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
                  placeholder="Enter new password"
                />
              </div>
              <div>
                <button type="submit" className="btn btn-primary" disabled={pwSaving}>
                  {pwSaving ? 'Updating...' : 'Update My Password'}
                </button>
              </div>
            </form>
          </section>

          <div className="grid-2">
            <section className="card">
              <h3>G1 Institutional Profile</h3>
              <form onSubmit={handleSaveProfile} className="form-grid">
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>School Display Name</label>
                  <input required value={profileForm.display_name} onChange={(e) => setProfileForm({ ...profileForm, display_name: e.target.value })} />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Tagline</label>
                  <input value={profileForm.tagline} onChange={(e) => setProfileForm({ ...profileForm, tagline: e.target.value })} />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Address</label>
                  <input required value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} />
                </div>
                <div className="field">
                  <label>Official Email</label>
                  <input type="email" required value={profileForm.official_email} onChange={(e) => setProfileForm({ ...profileForm, official_email: e.target.value })} />
                </div>
                <div className="field">
                  <label>Official Phone</label>
                  <input required value={profileForm.official_phone} onChange={(e) => setProfileForm({ ...profileForm, official_phone: e.target.value })} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="submit" className="btn btn-primary">Update School Profile</button>
                </div>
              </form>
            </section>

            <section className="card">
              <h3>G2 Academic Session Configuration</h3>
              <form onSubmit={handleCreateSession} className="form-grid" style={{ marginBottom: 12 }}>
                <div className="field">
                  <label>Session Name</label>
                  <input required value={sessionForm.name} onChange={(e) => setSessionForm({ ...sessionForm, name: e.target.value })} placeholder="e.g. 2027-28" />
                </div>
                <div className="field">
                  <label>Starts On</label>
                  <input type="date" required value={sessionForm.starts_on} onChange={(e) => setSessionForm({ ...sessionForm, starts_on: e.target.value })} />
                </div>
                <div className="field">
                  <label>Ends On</label>
                  <input type="date" required value={sessionForm.ends_on} onChange={(e) => setSessionForm({ ...sessionForm, ends_on: e.target.value })} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="submit" className="btn btn-primary">Create Session</button>
                </div>
              </form>
              {data.sessions.map((s) => (
                <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <span><strong>{s.name}</strong> <span className="badge">{s.state}</span></span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {s.state !== 'ACTIVE' && (
                      <button type="button" className="btn" onClick={() => void handleSessionAction(s.id, 'activate')}>Activate</button>
                    )}
                    {s.state === 'ACTIVE' && (
                      <button type="button" className="btn" onClick={() => void handleSessionAction(s.id, 'close')}>Close</button>
                    )}
                  </div>
                </div>
              ))}
            </section>
          </div>

          <div className="grid-2">
            <section className="card">
              <h3>G3 School Calendar &amp; Events</h3>
              <form onSubmit={handleCreateCalendar} className="form-grid" style={{ marginBottom: 12 }}>
                <div className="field">
                  <label>Title</label>
                  <input required value={calForm.title} onChange={(e) => setCalForm({ ...calForm, title: e.target.value })} placeholder="e.g. Science Fair" />
                </div>
                <div className="field">
                  <label>Type</label>
                  <select value={calForm.event_type} onChange={(e) => setCalForm({ ...calForm, event_type: e.target.value })}>
                    <option value="HOLIDAY">Holiday</option>
                    <option value="WORKING_DAY">Working Day</option>
                    <option value="EXAM_WINDOW">Exam Window</option>
                    <option value="EVENT">Event</option>
                    <option value="IMPORTANT_DATE">Important Date</option>
                  </select>
                </div>
                <div className="field"><label>Start</label><input type="date" value={calForm.starts_on} onChange={(e) => setCalForm({ ...calForm, starts_on: e.target.value })} /></div>
                <div className="field"><label>End</label><input type="date" value={calForm.ends_on} onChange={(e) => setCalForm({ ...calForm, ends_on: e.target.value })} /></div>
                <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn btn-primary">Add Calendar Event</button></div>
              </form>
              {data.calendar_events.map((ev) => (
                <div key={ev.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
                  <span><strong>{ev.title}</strong> ({ev.event_type}) &bull; {String(ev.starts_on).slice(0, 10)}</span>
                  <button type="button" className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => void handleArchiveCalendar(ev.id)}>Archive</button>
                </div>
              ))}
            </section>

            <section className="card">
              <h3>G5 System &amp; Localization Preferences</h3>
              <form onSubmit={handleSavePreferences} className="form-grid">
                <div className="field"><label>Date Format</label><input value={prefsForm.date_format} onChange={(e) => setPrefsForm({ ...prefsForm, date_format: e.target.value })} /></div>
                <div className="field"><label>Time Format</label><select value={prefsForm.time_format} onChange={(e) => setPrefsForm({ ...prefsForm, time_format: e.target.value })}><option value="24H">24H</option><option value="12H">12H</option></select></div>
                <div className="field"><label>Timezone</label><input value={prefsForm.timezone} onChange={(e) => setPrefsForm({ ...prefsForm, timezone: e.target.value })} /></div>
                <div className="field"><label>Language</label><input value={prefsForm.default_language} onChange={(e) => setPrefsForm({ ...prefsForm, default_language: e.target.value })} /></div>
                <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn btn-primary">Save Preferences</button></div>
              </form>
            </section>
          </div>

          <section className="card">
            <h3>G4 Authoritative School Rules &amp; Policies</h3>
            {editingPolicy && (
              <form onSubmit={handleSavePolicy} style={{ marginBottom: 14, padding: 10, border: '1px solid var(--accent)', borderRadius: 8 }}>
                <strong>Editing: <code>{editingPolicy.key}</code> (v{editingPolicy.version})</strong>
                <textarea
                  rows={3}
                  value={editingPolicy.json}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, json: e.target.value })}
                  style={{ width: '100%', marginTop: 6, fontFamily: 'monospace', fontSize: 12 }}
                />
                <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                  <button type="submit" className="btn btn-accent">Save Policy</button>
                  <button type="button" className="btn" onClick={() => setEditingPolicy(null)}>Cancel</button>
                </div>
              </form>
            )}
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Policy Key</th>
                    <th>Configured Value</th>
                    <th>Version</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.policies.map((p) => (
                    <tr key={p.id}>
                      <td><code>{p.policy_key}</code></td>
                      <td><code>{JSON.stringify(p.policy_value)}</code></td>
                      <td>v{p.version}</td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setEditingPolicy({ key: p.policy_key, json: JSON.stringify(p.policy_value, null, 2), version: p.version })}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <section className="card">
              <div className="card-header-row">
                <div>
                  <h3 style={{ margin: 0 }}>Backups &amp; Snapshots</h3>
                  <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    Manual verified database snapshot history and checksum checks.
                  </p>
                </div>
                <button type="button" className="btn btn-accent btn-sm" onClick={() => void handleCreateBackup()}>
                  Run Verified Snapshot Backup
                </button>
              </div>
              {data.backup_events.map((b) => (
                <div
                  key={b.id}
                  style={{
                    padding: '10px 0',
                    borderBottom: '1px solid var(--border)',
                    fontSize: 12.5,
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10
                  }}
                >
                  <div>
                    <strong>{b.event_type}</strong> &bull; <span className="code-pill">{b.backup_reference}</span>
                    <div style={{ color: 'var(--ink-muted)', marginTop: 4 }}>
                      <span className={`badge ${b.status === 'VERIFIED' ? 'badge-success' : 'badge-info'}`}>{b.status}</span>{' '}
                      &bull; {new Date(b.occurred_at).toLocaleString()}
                    </div>
                  </div>
                  {b.event_type === 'BACKUP_COMPLETED' && b.backup_reference.endsWith('.json') && (
                    <div className="table-actions">
                      <button type="button" className="btn btn-sm" onClick={() => void handleVerifyBackup(b.backup_reference)}>
                        Verify Checksum
                      </button>
                      <button type="button" className="btn btn-sm btn-soft" onClick={() => void handleRequestRestore(b.backup_reference)}>
                        Request Restore
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </section>

            <section className="card" style={{ borderColor: '#ef4444' }}>
              <h3 style={{ color: 'var(--danger)' }}>Protected Reset Demo Data (Exhibition Profile)</h3>
              <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                Restores the original fictional demonstration dataset without altering schema,
                permissions, or workflows. Type <code>RESET_DEMO_DATA</code> to confirm.
              </p>
              <form onSubmit={handleResetDemo} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  required
                  value={resetConfirm}
                  onChange={(e) => setResetConfirm(e.target.value)}
                  placeholder="Type RESET_DEMO_DATA"
                  style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}
                />
                <button type="submit" className="btn btn-danger">Reset Demo Data</button>
              </form>
            </section>
          </div>
        </>
      )}
    </PortalShell>
  );
}
