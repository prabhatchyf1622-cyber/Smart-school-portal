'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnnouncementAudience } from '@smart-school/contracts';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  category: string;
  target_audience: AnnouncementAudience;
  status: string;
  published_at: string | null;
}

interface SandboxDispatchPayload {
  sandbox_notice: string;
  dispatches: Array<{
    id: string;
    channel: string;
    recipient_email: string;
    recipient_name: string;
    title: string;
    delivered_at: string;
  }>;
}

export default function AnnouncementsPage() {
  const [rows, setRows] = useState<AnnouncementRow[]>([]);
  const [sandbox, setSandbox] = useState<SandboxDispatchPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'GENERAL',
    target_audience: 'ALL' as AnnouncementAudience,
    publish_now: true
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    content: '',
    category: 'GENERAL',
    target_audience: 'ALL' as AnnouncementAudience
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [annRes, sbxRes] = await Promise.all([
        apiRequest<AnnouncementRow[]>('/announcements'),
        apiRequest<SandboxDispatchPayload>('/notifications/sandbox-log')
      ]);
      setRows(annRes);
      setSandbox(sbxRes);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/announcements', { method: 'POST', body: form });
    setForm({ title: '', content: '', category: 'GENERAL', target_audience: 'ALL', publish_now: true });
    setFeedback('Announcement saved and audience notifications processed.');
    await load();
  }

  async function handleTransition(id: string, status: 'PUBLISHED' | 'ARCHIVED') {
    await apiRequest(`/announcements/${id}/transition`, { method: 'POST', body: { status } });
    await load();
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setError(null);
    await apiRequest(`/announcements/${editingId}`, { method: 'PATCH', body: editForm });
    setEditingId(null);
    setFeedback('Announcement updated and audited.');
    await load();
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Announcements &amp; Notification Dispatches (ADM-ANN)</h1>
          <p>Authored school notices separated from system-generated notifications. External Email/SMS use Sandbox Adapters.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <section className="card">
        <h3>Author New Announcement</h3>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="field">
            <label>Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field">
            <label>Target Audience</label>
            <select
              value={form.target_audience}
              onChange={(e) => setForm({ ...form, target_audience: e.target.value as AnnouncementAudience })}
            >
              <option value="ALL">All School</option>
              <option value="PARENTS">Parents Only</option>
              <option value="STUDENTS">Students Only</option>
              <option value="TEACHERS">Teachers Only</option>
              <option value="STAFF">All Staff</option>
            </select>
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Content</label>
            <textarea required rows={3} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', gridColumn: '1 / -1' }}>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
              <input
                type="checkbox"
                checked={form.publish_now}
                onChange={(e) => setForm({ ...form, publish_now: e.target.checked })}
              />
              Publish Immediately (otherwise save as Draft)
            </label>
            <button type="submit" className="btn btn-primary">Save Announcement</button>
          </div>
        </form>
      </section>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid-2">
          <section className="card">
            <h3>School Announcements ({rows.length})</h3>
            {rows.map((a) => (
              <div key={a.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                {editingId === a.id ? (
                  <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input
                      required
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      style={{ padding: 6, borderRadius: 6, border: '1px solid var(--border)' }}
                    />
                    <textarea
                      required
                      rows={2}
                      value={editForm.content}
                      onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
                      style={{ padding: 6, borderRadius: 6, border: '1px solid var(--border)' }}
                    />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <select
                        value={editForm.target_audience}
                        onChange={(e) => setEditForm({ ...editForm, target_audience: e.target.value as AnnouncementAudience })}
                      >
                        <option value="ALL">All School</option>
                        <option value="PARENTS">Parents Only</option>
                        <option value="STUDENTS">Students Only</option>
                        <option value="TEACHERS">Teachers Only</option>
                        <option value="STAFF">All Staff</option>
                      </select>
                      <button type="submit" className="btn btn-accent">Save</button>
                      <button type="button" className="btn" onClick={() => setEditingId(null)}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong>{a.title}</strong>
                      <span className={`badge ${a.status === 'PUBLISHED' ? 'badge-success' : 'badge-warning'}`}>{a.status}</span>
                    </div>
                    <p style={{ fontSize: 13, margin: '4px 0 8px' }}>{a.content}</p>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className="badge">Audience: {a.target_audience}</span>
                      {a.status !== 'ARCHIVED' && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setEditingId(a.id);
                            setEditForm({ title: a.title, content: a.content, category: a.category, target_audience: a.target_audience });
                          }}
                        >
                          Edit
                        </button>
                      )}
                      {a.status === 'DRAFT' && (
                        <button type="button" className="btn btn-accent" onClick={() => void handleTransition(a.id, 'PUBLISHED')}>Publish</button>
                      )}
                      {a.status !== 'ARCHIVED' && (
                        <button type="button" className="btn" onClick={() => void handleTransition(a.id, 'ARCHIVED')}>Archive</button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </section>

          <section className="card">
            <h3>Sandbox Email / SMS Adapter Dispatch Log</h3>
            <p className="alert alert-warning" style={{ fontSize: 12 }}>
              {sandbox?.sandbox_notice}
            </p>
            {sandbox?.dispatches.slice(0, 12).map((d) => (
              <div key={d.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
                <span className="badge badge-info">{d.channel}</span> <strong>{d.recipient_name}</strong> ({d.recipient_email})
                <div style={{ color: 'var(--ink-muted)' }}>{d.title}</div>
              </div>
            ))}
          </section>
        </div>
      )}
    </PortalShell>
  );
}
