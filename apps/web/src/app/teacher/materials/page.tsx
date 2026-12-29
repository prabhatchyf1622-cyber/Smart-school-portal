'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function TeacherMaterialsPage() {
  const { me } = useAuth();
  const [rows, setRows] = useState<Array<{ id: string; title: string; description: string | null; class_name: string; section_name: string; subject_name: string; file_id?: string | null; publication_state: string }>>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    section_id: '',
    subject_id: '',
    title: '',
    description: ''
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
      setRows(await apiRequest<typeof rows>('/study-materials'));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load study materials.');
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
      const created = await apiRequest<{ id: string }>('/study-materials', {
        method: 'POST',
        body: { ...form, session_id: me?.active_academic_session?.id, publish_now: true }
      });
      if (selectedFile) {
        const buffer = await selectedFile.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]!);
        const uploaded = await apiRequest<{ id: string }>('/files/upload', {
          method: 'POST',
          body: {
            original_name: selectedFile.name,
            mime_type: selectedFile.type || 'application/octet-stream',
            content_base64: btoa(binary),
            record_type: 'study_material',
            record_id: created.id,
            classification: 'INTERNAL'
          }
        });
        await apiRequest(`/study-materials/${created.id}`, {
          method: 'PATCH',
          body: { file_id: uploaded.id }
        });
      }
      setForm((p) => ({ ...p, title: '', description: '' }));
      setSelectedFile(null);
      setFeedback('Study material published to assigned students.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to publish study material.');
    }
  }

  async function handleArchive(id: string) {
    await apiRequest(`/study-materials/${id}`, { method: 'PATCH', body: { publication_state: 'ARCHIVED' } });
    setFeedback('Study material archived.');
    await load();
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Study Materials (TCH-MAT)</h1>
          <p>Publish class notes and authorized learning material for your assigned classes.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <section className="card">
        <h3>Publish Study Material</h3>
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
            <label>Material Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Description / Notes</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Attach File (optional — PDF, TXT, PNG, JPEG scanned privately)</label>
            <input type="file" onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn btn-primary">Publish Material</button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Published Materials ({rows.length})</h3>
        {loading ? (
          <LoadingState />
        ) : (
          rows.map((m) => (
            <div key={m.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <strong>{m.title}</strong> ({m.class_name} {m.section_name} &bull; {m.subject_name}){' '}
                <span className="badge badge-success">{m.publication_state}</span>
                {m.file_id && <span className="badge badge-info" style={{ marginLeft: 4 }}>Attachment Linked</span>}
                {m.description && <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>{m.description}</div>}
              </div>
              <button type="button" className="btn btn-danger" onClick={() => void handleArchive(m.id)}>Archive</button>
            </div>
          ))
        )}
      </section>
    </PortalShell>
  );
}
