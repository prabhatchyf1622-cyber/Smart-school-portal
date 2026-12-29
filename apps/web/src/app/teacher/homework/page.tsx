'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function TeacherHomeworkPage() {
  const { me } = useAuth();
  const [rows, setRows] = useState<Array<{ id: string; title: string; instructions: string; class_name: string; section_name: string; subject_name: string; due_at: string; publication_state: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    section_id: '',
    subject_id: '',
    title: '',
    instructions: '',
    due_date: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
    publish_now: true
  });
  const [editing, setEditing] = useState<{ id: string; title: string; instructions: string } | null>(null);

  useEffect(() => {
    const first = me?.teacher_assignments.find((t) => t.subject_id);
    if (first && !form.section_id) {
      setForm((p) => ({ ...p, section_id: first.section_id, subject_id: first.subject_id ?? '' }));
    }
  }, [me, form.section_id]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await apiRequest<typeof rows>('/homework'));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load homework.');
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
      await apiRequest('/homework', {
        method: 'POST',
        body: {
          section_id: form.section_id,
          subject_id: form.subject_id,
          session_id: me?.active_academic_session?.id,
          title: form.title,
          instructions: form.instructions,
          due_at: new Date(`${form.due_date}T17:00:00Z`).toISOString(),
          publish_now: form.publish_now
        }
      });
      setForm((p) => ({ ...p, title: '', instructions: '' }));
      setFeedback('Homework item created.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create homework.');
    }
  }

  async function handlePublish(id: string) {
    await apiRequest(`/homework/${id}/publish`, { method: 'POST' });
    await load();
  }

  async function handleArchive(id: string) {
    await apiRequest(`/homework/${id}`, { method: 'PATCH', body: { publication_state: 'ARCHIVED' } });
    setFeedback('Homework archived.');
    await load();
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    await apiRequest(`/homework/${editing.id}`, {
      method: 'PATCH',
      body: { title: editing.title, instructions: editing.instructions }
    });
    setEditing(null);
    setFeedback('Homework updated and audited.');
    await load();
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Homework Management (TCH-HW)</h1>
          <p>Issue and publish homework strictly for your assigned classes and subjects.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <section className="card">
        <h3>Issue New Homework</h3>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="field">
            <label>Assigned Class &amp; Subject</label>
            <select
              value={`${form.section_id}:${form.subject_id}`}
              onChange={(e) => {
                const [secId, subId] = e.target.value.split(':');
                setForm({ ...form, section_id: secId ?? '', subject_id: subId ?? '' });
              }}
            >
              {(me?.teacher_assignments ?? [])
                .filter((t) => t.subject_id)
                .map((t) => (
                  <option key={t.id} value={`${t.section_id}:${t.subject_id}`}>
                    {t.class_name} - {t.section_name} ({t.subject_name})
                  </option>
                ))}
            </select>
          </div>
          <div className="field">
            <label>Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field">
            <label>Due Date</label>
            <input type="date" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Instructions</label>
            <textarea required rows={2} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', gridColumn: '1 / -1' }}>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
              <input type="checkbox" checked={form.publish_now} onChange={(e) => setForm({ ...form, publish_now: e.target.checked })} />
              Publish immediately to Students &amp; Parents
            </label>
            <button type="submit" className="btn btn-primary">Save Homework</button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>My Issued Homework ({rows.length})</h3>
        {editing && (
          <form onSubmit={handleSaveEdit} style={{ marginBottom: 12, padding: 10, border: '1px solid var(--accent)', borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} style={{ padding: 6, borderRadius: 6, border: '1px solid var(--border)' }} />
            <textarea required rows={2} value={editing.instructions} onChange={(e) => setEditing({ ...editing, instructions: e.target.value })} style={{ padding: 6, borderRadius: 6, border: '1px solid var(--border)' }} />
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="submit" className="btn btn-accent">Save</button>
              <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </form>
        )}
        {loading ? (
          <LoadingState />
        ) : (
          rows.map((h) => (
            <div key={h.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <strong>{h.title}</strong> ({h.class_name} {h.section_name} &bull; {h.subject_name})
                <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>{h.instructions}</div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span className={`badge ${h.publication_state === 'PUBLISHED' ? 'badge-success' : 'badge-warning'}`}>{h.publication_state}</span>
                <button type="button" className="btn" onClick={() => setEditing({ id: h.id, title: h.title, instructions: h.instructions })}>Edit</button>
                {h.publication_state === 'DRAFT' && (
                  <button type="button" className="btn btn-accent" onClick={() => void handlePublish(h.id)}>Publish</button>
                )}
                <button type="button" className="btn btn-danger" onClick={() => void handleArchive(h.id)}>Archive</button>
              </div>
            </div>
          ))
        )}
      </section>
    </PortalShell>
  );
}
