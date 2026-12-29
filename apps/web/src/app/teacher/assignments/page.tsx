'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface AssignmentRow {
  id: string;
  title: string;
  instructions: string;
  max_marks: string;
  due_at: string;
  class_name: string;
  section_name: string;
  subject_name: string;
  state: string;
}

interface SubmissionRow {
  id: string;
  student_name: string;
  student_number: string;
  submission_text: string;
  state: string;
  marks_awarded: string | null;
  teacher_feedback: string | null;
}

export default function TeacherAssignmentsPage() {
  const { me } = useAuth();
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [gradeMap, setGradeMap] = useState<Record<string, { marks: number; feedback: string }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    section_id: '',
    subject_id: '',
    title: '',
    instructions: '',
    max_marks: 25,
    due_date: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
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
      const list = await apiRequest<AssignmentRow[]>('/assignments');
      setRows(list);
      if (!selectedId && list[0]) setSelectedId(list[0].id);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load assignments.');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selectedId) return;
    apiRequest<SubmissionRow[]>(`/assignments/${selectedId}/submissions`)
      .then(setSubmissions)
      .catch(() => setSubmissions([]));
  }, [selectedId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    await apiRequest('/assignments', {
      method: 'POST',
      body: {
        section_id: form.section_id,
        subject_id: form.subject_id,
        session_id: me?.active_academic_session?.id,
        title: form.title,
        instructions: form.instructions,
        max_marks: Number(form.max_marks),
        due_at: new Date(`${form.due_date}T17:00:00Z`).toISOString(),
        allow_late_submission: false,
        publish_now: true
      }
    });
    setForm((p) => ({ ...p, title: '', instructions: '' }));
    setFeedback('Assignment published under Teacher Assignment Workflow.');
    await load();
  }

  async function handleGrade(subId: string) {
    const cfg = gradeMap[subId] ?? { marks: 20, feedback: 'Well done.' };
    await apiRequest(`/assignments/submissions/${subId}/grade`, {
      method: 'POST',
      body: {
        marks_awarded: Number(cfg.marks),
        teacher_feedback: cfg.feedback,
        state: 'GRADED',
        release_feedback: true
      }
    });
    setFeedback('Submission graded and feedback released.');
    if (selectedId) {
      setSubmissions(await apiRequest<SubmissionRow[]>(`/assignments/${selectedId}/submissions`));
    }
  }

  async function handleArchiveAssignment(id: string) {
    await apiRequest(`/assignments/${id}`, { method: 'PATCH', body: { state: 'ARCHIVED' } });
    if (selectedId === id) setSelectedId(null);
    setFeedback('Assignment archived.');
    await load();
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Teacher Assignment Workflow (TCH-ASN)</h1>
          <p>Teachers retain exclusive Assignment creation, submission review, and grading capabilities.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <section className="card">
        <h3>Create &amp; Publish Assignment</h3>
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
            <label>Max Marks</label>
            <input type="number" required value={form.max_marks} onChange={(e) => setForm({ ...form, max_marks: Number(e.target.value) })} />
          </div>
          <div className="field">
            <label>Due Date</label>
            <input type="date" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Instructions</label>
            <textarea required rows={2} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn btn-primary">Publish Assignment</button>
          </div>
        </form>
      </section>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid-2">
          <section className="card">
            <h3>My Assignments ({rows.length})</h3>
            {rows.map((a) => (
              <div key={a.id} style={{ display: 'flex', gap: 6, marginBottom: 8, alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn"
                  style={{
                    flex: 1,
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    background: a.id === selectedId ? 'var(--accent-soft)' : 'var(--surface)'
                  }}
                  onClick={() => setSelectedId(a.id)}
                >
                  <span><strong>{a.title}</strong> ({a.class_name} {a.section_name})</span>
                  <span className="badge">{a.max_marks} pts</span>
                </button>
                <button type="button" className="btn btn-danger" onClick={() => void handleArchiveAssignment(a.id)}>Archive</button>
              </div>
            ))}
          </section>

          <section className="card">
            <h3>Student Submissions ({submissions.length})</h3>
            {submissions.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No student submissions yet for selected assignment.</p>
            ) : (
              submissions.map((sub) => (
                <div key={sub.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{sub.student_name} ({sub.student_number})</strong>
                    <span className="badge badge-info">{sub.state}</span>
                  </div>
                  <p style={{ fontSize: 13, margin: '4px 0 8px' }}>{sub.submission_text}</p>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <input
                      type="number"
                      style={{ width: 80, padding: 6, borderRadius: 6, border: '1px solid var(--border)' }}
                      placeholder="Marks"
                      value={gradeMap[sub.id]?.marks ?? (sub.marks_awarded ? Number(sub.marks_awarded) : 20)}
                      onChange={(e) =>
                        setGradeMap({
                          ...gradeMap,
                          [sub.id]: { marks: Number(e.target.value), feedback: gradeMap[sub.id]?.feedback ?? 'Good work' }
                        })
                      }
                    />
                    <input
                      style={{ flex: 1, padding: 6, borderRadius: 6, border: '1px solid var(--border)' }}
                      placeholder="Teacher feedback..."
                      value={gradeMap[sub.id]?.feedback ?? sub.teacher_feedback ?? ''}
                      onChange={(e) =>
                        setGradeMap({
                          ...gradeMap,
                          [sub.id]: { marks: gradeMap[sub.id]?.marks ?? 20, feedback: e.target.value }
                        })
                      }
                    />
                    <button type="button" className="btn btn-accent" onClick={() => void handleGrade(sub.id)}>
                      Grade &amp; Release
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </PortalShell>
  );
}
