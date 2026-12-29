'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function TeacherExamsResultsPage() {
  const { me } = useAuth();
  const [exams, setExams] = useState<{
    examinations: Array<{ id: string; name: string; state: string }>;
    schedules: Array<{ id: string; examination_name: string; class_name: string; section_name: string; subject_name: string; starts_at: string; room: string }>;
  } | null>(null);
  const [students, setStudents] = useState<Array<{ id: string; display_name: string; student_number: string }>>([]);
  const [results, setResults] = useState<Array<{ id: string; examination_name: string; student_name: string; total_marks: string; max_total_marks: string; state: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [marksForm, setMarksForm] = useState({
    examination_id: '',
    student_id: '',
    subject_id: '',
    marks: 85,
    max_marks: 100
  });

  useEffect(() => {
    const first = me?.teacher_assignments.find((t) => t.subject_id);
    if (first && !marksForm.subject_id) {
      setMarksForm((p) => ({ ...p, subject_id: first.subject_id ?? '' }));
    }
  }, [me, marksForm.subject_id]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [exRes, stuRes, resRows] = await Promise.all([
        apiRequest<typeof exams>('/examinations'),
        apiRequest<typeof students>('/students'),
        apiRequest<typeof results>('/results')
      ]);
      setExams(exRes);
      setStudents(stuRes);
      setResults(resRows);
      if (exRes?.examinations[0] && !marksForm.examination_id) {
        setMarksForm((p) => ({ ...p, examination_id: exRes.examinations[0]!.id }));
      }
      if (stuRes[0] && !marksForm.student_id) {
        setMarksForm((p) => ({ ...p, student_id: stuRes[0]!.id }));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load exams/results.');
    } finally {
      setLoading(false);
    }
  }, [marksForm.examination_id, marksForm.student_id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleEnterMarks(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/results/marks', {
        method: 'POST',
        body: {
          examination_id: marksForm.examination_id,
          student_id: marksForm.student_id,
          items: [
            {
              subject_id: marksForm.subject_id,
              marks: Number(marksForm.marks),
              max_marks: Number(marksForm.max_marks)
            }
          ]
        }
      });
      setFeedback('Marks entered in ENTERED state. Verification & publication remain controlled by Administrator/Director.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save marks.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Examinations &amp; Marks Entry (TCH-EXM)</h1>
          <p>View schedules and enter subject marks for assigned students. Teachers cannot self-publish results.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading && <LoadingState />}

      {exams && (
        <div className="grid-2">
          <section className="card">
            <h3>Enter Student Marks</h3>
            <form onSubmit={handleEnterMarks} className="form-grid">
              <div className="field">
                <label>Examination</label>
                <select value={marksForm.examination_id} onChange={(e) => setMarksForm({ ...marksForm, examination_id: e.target.value })}>
                  {exams.examinations.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Assigned Student</label>
                <select value={marksForm.student_id} onChange={(e) => setMarksForm({ ...marksForm, student_id: e.target.value })}>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.display_name} ({s.student_number})</option>)}
                </select>
              </div>
              <div className="field">
                <label>Subject</label>
                <select value={marksForm.subject_id} onChange={(e) => setMarksForm({ ...marksForm, subject_id: e.target.value })}>
                  {(me?.teacher_assignments ?? [])
                    .filter((t) => t.subject_id)
                    .map((t) => <option key={t.id} value={t.subject_id ?? ''}>{t.subject_name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Marks Awarded</label>
                <input type="number" value={marksForm.marks} onChange={(e) => setMarksForm({ ...marksForm, marks: Number(e.target.value) })} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="btn btn-primary">Save Marks (ENTERED)</button>
              </div>
            </form>
          </section>

          <section className="card">
            <h3>Assigned Examination Schedules</h3>
            {exams.schedules.map((s) => (
              <div key={s.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                <strong>{s.examination_name}</strong> &bull; {s.class_name} {s.section_name} &bull; {s.subject_name}
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {new Date(s.starts_at).toLocaleString()} &bull; {s.room}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      <section className="card">
        <h3>Results Status for My Assigned Students</h3>
        {results.map((r) => (
          <div key={r.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
            <span><strong>{r.student_name}</strong> &bull; {r.examination_name} ({r.total_marks}/{r.max_total_marks})</span>
            <span className="badge">{r.state}</span>
          </div>
        ))}
      </section>
    </PortalShell>
  );
}
