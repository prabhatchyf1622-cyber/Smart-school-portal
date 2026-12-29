'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function TeacherRegisterPage() {
  const { me } = useAuth();
  const [rows, setRows] = useState<Array<{ id: string; entry_date: string; class_name: string; section_name: string; subject_name: string; topics_covered: string; classwork_summary: string; linked_homework_title: string | null }>>([]);
  const [homework, setHomework] = useState<Array<{ id: string; title: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    section_id: '',
    subject_id: '',
    entry_date: new Date().toISOString().slice(0, 10),
    topics_covered: '',
    classwork_summary: '',
    homework_id: ''
  });

  useEffect(() => {
    const first = me?.teacher_assignments.find((t) => t.subject_id);
    if (first && !form.section_id) {
      setForm((p) => ({ ...p, section_id: first.section_id, subject_id: first.subject_id ?? '' }));
    }
  }, [me, form.section_id]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [regRes, hwRes] = await Promise.all([
        apiRequest<typeof rows>('/class-register'),
        apiRequest<typeof homework>('/homework')
      ]);
      setRows(regRes);
      setHomework(hwRes);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load class register.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/class-register', {
        method: 'POST',
        body: {
          ...form,
          session_id: me?.active_academic_session?.id,
          homework_id: form.homework_id || undefined
        }
      });
      setForm((p) => ({ ...p, topics_covered: '', classwork_summary: '' }));
      setFeedback('Daily class register entry saved and visible to Director/Administrator.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to submit register.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Digital Class Register (TCH-REG)</h1>
          <p>Submit daily classwork and link authoritative Homework items without creating duplicates.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <section className="card">
        <h3>Submit Daily Classwork Entry</h3>
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field">
            <label>Assigned Subject &amp; Section</label>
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
            <label>Date</label>
            <input type="date" required value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} />
          </div>
          <div className="field">
            <label>Topics Covered</label>
            <input required value={form.topics_covered} onChange={(e) => setForm({ ...form, topics_covered: e.target.value })} />
          </div>
          <div className="field">
            <label>Link Homework (Optional)</label>
            <select value={form.homework_id} onChange={(e) => setForm({ ...form, homework_id: e.target.value })}>
              <option value="">None</option>
              {homework.map((h) => (
                <option key={h.id} value={h.id}>{h.title}</option>
              ))}
            </select>
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Classwork Summary</label>
            <textarea required rows={2} value={form.classwork_summary} onChange={(e) => setForm({ ...form, classwork_summary: e.target.value })} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn btn-primary">Submit Class Register</button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Register Entries ({rows.length})</h3>
        {loading ? (
          <LoadingState />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Class / Subject</th>
                  <th>Topics &amp; Classwork</th>
                  <th>Linked Homework</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{String(r.entry_date).slice(0, 10)}</td>
                    <td>{r.class_name} {r.section_name} &bull; {r.subject_name}</td>
                    <td><strong>{r.topics_covered}</strong><div style={{ fontSize: 12.5 }}>{r.classwork_summary}</div></td>
                    <td>{r.linked_homework_title ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PortalShell>
  );
}
