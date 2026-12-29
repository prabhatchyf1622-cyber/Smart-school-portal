'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

type TabId = 'attendance' | 'register' | 'homework' | 'exams' | 'results' | 'timetable';

export default function AcademicManagementPage() {
  const { me } = useAuth();
  const [tab, setTab] = useState<TabId>('attendance');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [attData, setAttData] = useState<{
    sections: Array<{
      section_id: string;
      class_name: string;
      section_name: string;
      total_students: number;
      present_count: number;
      absent_count: number;
      not_submitted_count: number;
      submission_state: string;
    }>;
    correction_requests: Array<{
      id: string;
      student_name: string;
      requested_status: string;
      reason: string;
      state: string;
    }>;
  } | null>(null);

  const [registerRows, setRegisterRows] = useState<
    Array<{ id: string; entry_date: string; class_name: string; section_name: string; subject_name: string; teacher_name: string; topics_covered: string; linked_homework_title: string | null }>
  >([]);
  const [homeworkRows, setHomeworkRows] = useState<
    Array<{ id: string; title: string; class_name: string; section_name: string; subject_name: string; publication_state: string; due_at: string }>
  >([]);
  const [examData, setExamData] = useState<{
    examinations: Array<{ id: string; name: string; exam_type: string; state: string }>;
    schedules: Array<{ id: string; examination_name: string; class_name: string; section_name: string; subject_name: string; starts_at: string; room: string; state: string }>;
  } | null>(null);
  const [resultsRows, setResultsRows] = useState<
    Array<{ id: string; examination_name: string; student_name: string; student_number: string; total_marks: string; max_total_marks: string; percentage: string; overall_grade: string; state: string; items?: Array<{ subject_id: string; subject_name: string; marks: string; max_marks: string }> }>
  >([]);
  const [ttData, setTtData] = useState<{
    version: { id: string; title: string; state: string } | null;
    versions?: Array<{ id: string; title: string; state: string; revision_number?: number }>;
    periods: Array<{ id: string; period_number: number; label: string; starts_at: string; ends_at: string; is_break: boolean }>;
    entries: Array<{ id: string; day_of_week: number; period_label: string; class_name: string; section_name: string; subject_name: string; teacher_name: string; room: string }>;
    substitutions: Array<{ id: string; substitution_date: string; substitute_teacher_name: string; reason: string }>;
  } | null>(null);

  const [classMeta, setClassMeta] = useState<{
    sections: Array<{ id: string; class_name: string; name: string }>;
    subjects: Array<{ id: string; name: string }>;
  }>({ sections: [], subjects: [] });
  const [teachers, setTeachers] = useState<Array<{ id: string; display_name: string }>>([]);

  const [newExamName, setNewExamName] = useState('');
  const [newExamType, setNewExamType] = useState('TERM');
  const [editingExam, setEditingExam] = useState<{ id: string; name: string; exam_type: string } | null>(null);
  const [schedForm, setSchedForm] = useState({ examination_id: '', subject_id: '', section_id: '', starts_at: '2027-02-15T09:00', ends_at: '2027-02-15T11:00', room: 'Room 101', max_marks: 100 });
  const [corrTarget, setCorrTarget] = useState<{ id: string; student_name: string; subject_id: string; marks: number; max_marks: number; reason: string } | null>(null);
  const [newPeriod, setNewPeriod] = useState({ period_number: 4, label: 'Period 4', starts_at: '10:15', ends_at: '11:00', is_break: false });
  const [newTtVer, setNewTtVer] = useState({ title: '', clone_from_version_id: '' });
  const [selectedTtVersionId, setSelectedTtVersionId] = useState('');
  const [entryForm, setEntryForm] = useState({ section_id: '', subject_id: '', teacher_id: '', period_id: '', day_of_week: 1, room: 'Room 101' });
  const [subForm, setSubForm] = useState({ timetable_entry_id: '', substitution_date: new Date().toISOString().slice(0, 10), substitute_teacher_id: '', reason: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const ttUrl = selectedTtVersionId ? `/timetable?version_id=${encodeURIComponent(selectedTtVersionId)}` : '/timetable';
      const [att, reg, hw, ex, res, tt, cls, stf] = await Promise.all([
        apiRequest<typeof attData>('/attendance'),
        apiRequest<typeof registerRows>('/class-register'),
        apiRequest<typeof homeworkRows>('/homework'),
        apiRequest<typeof examData>('/examinations'),
        apiRequest<typeof resultsRows>('/results'),
        apiRequest<typeof ttData>(ttUrl),
        apiRequest<typeof classMeta>('/classes/overview'),
        apiRequest<typeof teachers>('/staff?category=TEACHER')
      ]);
      setAttData(att);
      setRegisterRows(reg);
      setHomeworkRows(hw);
      setExamData(ex);
      setResultsRows(res);
      setTtData(tt);
      setClassMeta({ sections: cls.sections, subjects: cls.subjects });
      setTeachers(stf);
      if (ex?.examinations[0] && !schedForm.examination_id) {
        setSchedForm((p) => ({
          ...p,
          examination_id: ex.examinations[0]!.id,
          section_id: cls.sections[0]?.id ?? '',
          subject_id: cls.subjects[0]?.id ?? ''
        }));
      }
      if (cls.sections[0] && !entryForm.section_id) {
        setEntryForm((p) => ({
          ...p,
          section_id: cls.sections[0]!.id,
          subject_id: cls.subjects[0]?.id ?? '',
          teacher_id: stf[0]?.id ?? '',
          period_id: tt?.periods.find((pr) => !pr.is_break)?.id ?? ''
        }));
      }
      if (stf[0] && !subForm.substitute_teacher_id) {
        setSubForm((p) => ({ ...p, substitute_teacher_id: stf[0]!.id, timetable_entry_id: tt?.entries[0]?.id ?? '' }));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load academic modules.');
    } finally {
      setLoading(false);
    }
  }, [selectedTtVersionId, schedForm.examination_id, entryForm.section_id, subForm.substitute_teacher_id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function decideCorrection(id: string, decision: 'APPROVED' | 'REJECTED') {
    await apiRequest(`/attendance/corrections/${id}/decide`, {
      method: 'POST',
      body: { decision, remarks: `${decision} from Academic Management` }
    });
    setFeedback(`Attendance correction ${decision.toLowerCase()}.`);
    await load();
  }

  async function createExam(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/examinations', {
      method: 'POST',
      body: { session_id: me?.active_academic_session?.id, name: newExamName, exam_type: newExamType }
    });
    setNewExamName('');
    setFeedback('Examination created in B5.');
    await load();
  }

  async function publishExam(id: string) {
    await apiRequest(`/examinations/${id}/publish`, { method: 'POST' });
    setFeedback('Examination schedule published.');
    await load();
  }

  async function verifyResult(id: string) {
    await apiRequest(`/results/${id}/verify`, { method: 'POST' });
    setFeedback('Result verified.');
    await load();
  }

  async function publishResult(id: string) {
    await apiRequest(`/results/${id}/publish`, { method: 'POST' });
    setFeedback('Result published to Consumer portal and notification sent.');
    await load();
  }

  async function addPeriod(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/timetable/periods', {
        method: 'POST',
        body: { ...newPeriod, session_id: me?.active_academic_session?.id }
      });
      setFeedback('Timetable period added to Centralized Timetable.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Timetable period error.');
    }
  }

  async function saveExamEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingExam) return;
    await apiRequest(`/examinations/${editingExam.id}`, { method: 'PATCH', body: { name: editingExam.name, exam_type: editingExam.exam_type } });
    setEditingExam(null);
    setFeedback('Examination updated.');
    await load();
  }

  async function addExamSchedule(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/examinations/schedules', {
        method: 'POST',
        body: {
          ...schedForm,
          starts_at: new Date(schedForm.starts_at).toISOString(),
          ends_at: new Date(schedForm.ends_at).toISOString(),
          max_marks: Number(schedForm.max_marks)
        }
      });
      setFeedback('Exam paper scheduled with conflict check passed.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Schedule conflict or error.');
    }
  }

  async function submitResultCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!corrTarget) return;
    setError(null);
    try {
      await apiRequest(`/results/${corrTarget.id}/correct`, {
        method: 'POST',
        body: {
          reason: corrTarget.reason,
          items: [{ subject_id: corrTarget.subject_id, marks: Number(corrTarget.marks), max_marks: Number(corrTarget.max_marks) }]
        }
      });
      setCorrTarget(null);
      setFeedback('Published result corrected and audited.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Result correction failed.');
    }
  }

  async function createTtVersion(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const created = await apiRequest<{ id: string }>('/timetable/versions', {
      method: 'POST',
      body: {
        session_id: me?.active_academic_session?.id,
        title: newTtVer.title,
        clone_from_version_id: newTtVer.clone_from_version_id || undefined
      }
    });
    setNewTtVer({ title: '', clone_from_version_id: '' });
    setSelectedTtVersionId(created.id);
    setFeedback('Draft timetable version created.');
    await load();
  }

  async function addTtEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!ttData?.version) return;
    setError(null);
    try {
      await apiRequest('/timetable/entries', {
        method: 'POST',
        body: { ...entryForm, version_id: ttData.version.id, day_of_week: Number(entryForm.day_of_week) }
      });
      setFeedback('Timetable entry added after conflict check.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Timetable conflict detected.');
    }
  }

  async function deleteTtEntry(id: string) {
    setError(null);
    try {
      await apiRequest(`/timetable/entries/${id}`, { method: 'DELETE' });
      setFeedback('Draft timetable entry removed.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to delete entry.');
    }
  }

  async function publishTtVersion(id: string) {
    setError(null);
    await apiRequest(`/timetable/versions/${id}/publish`, { method: 'POST' });
    setFeedback('Timetable version published to Teacher & Consumer portals.');
    await load();
  }

  async function createSubstitution(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/timetable/substitutions', { method: 'POST', body: subForm });
      setSubForm((p) => ({ ...p, reason: '' }));
      setFeedback('Non-destructive substitution recorded.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Substitution conflict.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Academic Management (ADM-ACA)</h1>
          <p>
            Navigation Option 6 routes directly to B1 Attendance, B2 Register, B3 Homework, B5
            Examinations, B6/B7 Results, and Centralized Timetable (B4 Assignments remain Teacher-owned).
          </p>
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'attendance' ? 'active' : ''}`} onClick={() => setTab('attendance')}>B1 Attendance</button>
        <button type="button" className={`tab-btn ${tab === 'register' ? 'active' : ''}`} onClick={() => setTab('register')}>B2 Class Register</button>
        <button type="button" className={`tab-btn ${tab === 'homework' ? 'active' : ''}`} onClick={() => setTab('homework')}>B3 Homework</button>
        <button type="button" className={`tab-btn ${tab === 'exams' ? 'active' : ''}`} onClick={() => setTab('exams')}>B5 Examinations</button>
        <button type="button" className={`tab-btn ${tab === 'results' ? 'active' : ''}`} onClick={() => setTab('results')}>B6/B7 Results</button>
        <button type="button" className={`tab-btn ${tab === 'timetable' ? 'active' : ''}`} onClick={() => setTab('timetable')}>Centralized Timetable</button>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading && <LoadingState />}

      {!loading && tab === 'attendance' && attData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="card">
            <h3>Today&apos;s Section Attendance Status</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Class / Section</th>
                    <th>Total</th>
                    <th>Present</th>
                    <th>Absent</th>
                    <th>Not Submitted</th>
                    <th>Submission State</th>
                  </tr>
                </thead>
                <tbody>
                  {attData.sections.map((s) => (
                    <tr key={s.section_id}>
                      <td><strong>{s.class_name} — {s.section_name}</strong></td>
                      <td>{s.total_students}</td>
                      <td>{s.present_count}</td>
                      <td>{s.absent_count}</td>
                      <td>{s.not_submitted_count}</td>
                      <td>
                        <span className={`badge ${s.submission_state === 'NOT_SUBMITTED' ? 'badge-warning' : 'badge-success'}`}>
                          {s.submission_state}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h3>Attendance Correction Requests</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Requested Status</th>
                    <th>Reason</th>
                    <th>State</th>
                    <th>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {attData.correction_requests.map((cr) => (
                    <tr key={cr.id}>
                      <td>{cr.student_name}</td>
                      <td>{cr.requested_status}</td>
                      <td>{cr.reason}</td>
                      <td><span className="badge">{cr.state}</span></td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        {cr.state === 'PENDING' && (
                          <>
                            <button type="button" className="btn btn-accent" onClick={() => void decideCorrection(cr.id, 'APPROVED')}>Approve</button>
                            <button type="button" className="btn btn-danger" onClick={() => void decideCorrection(cr.id, 'REJECTED')}>Reject</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {!loading && tab === 'register' && (
        <section className="card">
          <h3>Digital Class Register (B2)</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Class / Section</th>
                  <th>Subject</th>
                  <th>Teacher</th>
                  <th>Topics Covered</th>
                  <th>Linked Homework (B3)</th>
                </tr>
              </thead>
              <tbody>
                {registerRows.map((r) => (
                  <tr key={r.id}>
                    <td>{String(r.entry_date).slice(0, 10)}</td>
                    <td>{r.class_name} - {r.section_name}</td>
                    <td>{r.subject_name}</td>
                    <td>{r.teacher_name}</td>
                    <td>{r.topics_covered}</td>
                    <td>{r.linked_homework_title ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!loading && tab === 'homework' && (
        <section className="card">
          <h3>Homework Monitoring (B3)</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Class / Section</th>
                  <th>Subject</th>
                  <th>Due At</th>
                  <th>Publication State</th>
                </tr>
              </thead>
              <tbody>
                {homeworkRows.map((hw) => (
                  <tr key={hw.id}>
                    <td><strong>{hw.title}</strong></td>
                    <td>{hw.class_name} - {hw.section_name}</td>
                    <td>{hw.subject_name}</td>
                    <td>{new Date(hw.due_at).toLocaleDateString()}</td>
                    <td><span className="badge badge-success">{hw.publication_state}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!loading && tab === 'exams' && examData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="card">
            <h3>Create Examination (Equal Director &amp; Administrator Rights)</h3>
            <form onSubmit={createExam} className="form-grid">
              <div className="field">
                <label>Examination Name</label>
                <input required value={newExamName} onChange={(e) => setNewExamName(e.target.value)} placeholder="e.g. Unit Test II 2027" />
              </div>
              <div className="field">
                <label>Exam Type</label>
                <input required value={newExamType} onChange={(e) => setNewExamType(e.target.value)} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="btn btn-primary">Create Examination</button>
              </div>
            </form>
          </section>

          {editingExam && (
            <section className="card" style={{ borderColor: 'var(--accent)' }}>
              <h3>Edit Examination</h3>
              <form onSubmit={saveExamEdit} className="form-grid">
                <div className="field"><label>Name</label><input required value={editingExam.name} onChange={(e) => setEditingExam({ ...editingExam, name: e.target.value })} /></div>
                <div className="field"><label>Type</label><input required value={editingExam.exam_type} onChange={(e) => setEditingExam({ ...editingExam, exam_type: e.target.value })} /></div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}><button type="submit" className="btn btn-accent">Save</button><button type="button" className="btn" onClick={() => setEditingExam(null)}>Cancel</button></div>
              </form>
            </section>
          )}

          <section className="card">
            <h3>Add Examination Schedule Paper (Conflict Checked)</h3>
            <form onSubmit={addExamSchedule} className="form-grid">
              <div className="field"><label>Examination</label><select value={schedForm.examination_id} onChange={(e) => setSchedForm({ ...schedForm, examination_id: e.target.value })}>{examData.examinations.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}</select></div>
              <div className="field"><label>Section</label><select value={schedForm.section_id} onChange={(e) => setSchedForm({ ...schedForm, section_id: e.target.value })}>{classMeta.sections.map((s) => <option key={s.id} value={s.id}>{s.class_name} - {s.name}</option>)}</select></div>
              <div className="field"><label>Subject</label><select value={schedForm.subject_id} onChange={(e) => setSchedForm({ ...schedForm, subject_id: e.target.value })}>{classMeta.subjects.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}</select></div>
              <div className="field"><label>Room</label><input required value={schedForm.room} onChange={(e) => setSchedForm({ ...schedForm, room: e.target.value })} /></div>
              <div className="field"><label>Starts At</label><input type="datetime-local" required value={schedForm.starts_at} onChange={(e) => setSchedForm({ ...schedForm, starts_at: e.target.value })} /></div>
              <div className="field"><label>Ends At</label><input type="datetime-local" required value={schedForm.ends_at} onChange={(e) => setSchedForm({ ...schedForm, ends_at: e.target.value })} /></div>
              <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn btn-primary">Add Exam Schedule</button></div>
            </form>
          </section>

          <section className="card">
            <h3>Examinations &amp; Published Schedules</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Examination</th>
                    <th>Type</th>
                    <th>State</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {examData.examinations.map((ex) => (
                    <tr key={ex.id}>
                      <td><strong>{ex.name}</strong></td>
                      <td>{ex.exam_type}</td>
                      <td><span className="badge badge-info">{ex.state}</span></td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn" onClick={() => setEditingExam({ id: ex.id, name: ex.name, exam_type: ex.exam_type })}>Edit</button>
                        <button type="button" className="btn btn-accent" onClick={() => void publishExam(ex.id)}>
                          {ex.state === 'PUBLISHED' ? 'Publish Revision' : 'Publish Schedule'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {!loading && tab === 'results' && (
        <section className="card">
          <h3>Results Verification &amp; Publication (B6 / B7)</h3>
          {corrTarget && (
            <form onSubmit={submitResultCorrection} style={{ marginBottom: 14, padding: 10, border: '1px solid var(--accent)', borderRadius: 8 }}>
              <strong>Controlled Result Correction: {corrTarget.student_name}</strong>
              <div className="form-grid" style={{ marginTop: 8 }}>
                <div className="field"><label>Subject</label><select value={corrTarget.subject_id} onChange={(e) => setCorrTarget({ ...corrTarget, subject_id: e.target.value })}>{classMeta.subjects.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}</select></div>
                <div className="field"><label>New Marks</label><input type="number" required value={corrTarget.marks} onChange={(e) => setCorrTarget({ ...corrTarget, marks: Number(e.target.value) })} /></div>
                <div className="field"><label>Max Marks</label><input type="number" required value={corrTarget.max_marks} onChange={(e) => setCorrTarget({ ...corrTarget, max_marks: Number(e.target.value) })} /></div>
                <div className="field"><label>Audit Reason</label><input required value={corrTarget.reason} onChange={(e) => setCorrTarget({ ...corrTarget, reason: e.target.value })} /></div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 6 }}><button type="submit" className="btn btn-accent">Save Correction</button><button type="button" className="btn" onClick={() => setCorrTarget(null)}>Cancel</button></div>
              </div>
            </form>
          )}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Examination</th>
                  <th>Student</th>
                  <th>Marks</th>
                  <th>Percentage / Grade</th>
                  <th>State</th>
                  <th>Workflow Actions</th>
                </tr>
              </thead>
              <tbody>
                {resultsRows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.examination_name}</td>
                    <td><strong>{r.student_name}</strong> ({r.student_number})</td>
                    <td>{r.total_marks} / {r.max_total_marks}</td>
                    <td>{r.percentage}% ({r.overall_grade})</td>
                    <td>
                      <span className={`badge ${r.state === 'PUBLISHED' || r.state === 'CORRECTED' ? 'badge-success' : 'badge-warning'}`}>
                        {r.state}
                      </span>
                    </td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      {r.state === 'ENTERED' && (
                        <button type="button" className="btn" onClick={() => void verifyResult(r.id)}>Verify</button>
                      )}
                      {r.state === 'VERIFIED' && (
                        <button type="button" className="btn btn-accent" onClick={() => void publishResult(r.id)}>Publish Result</button>
                      )}
                      {(r.state === 'PUBLISHED' || r.state === 'CORRECTED') && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() =>
                            setCorrTarget({
                              id: r.id,
                              student_name: r.student_name,
                              subject_id: r.items?.[0]?.subject_id ?? classMeta.subjects[0]?.id ?? '',
                              marks: Number(r.items?.[0]?.marks ?? 0),
                              max_marks: Number(r.items?.[0]?.max_marks ?? 100),
                              reason: ''
                            })
                          }
                        >
                          Correct
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!loading && tab === 'timetable' && ttData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="grid-2">
            <section className="card">
              <h3>Timetable Versions &amp; Publishing</h3>
              <form onSubmit={createTtVersion} className="form-grid" style={{ marginBottom: 10 }}>
                <div className="field"><label>New Draft Title</label><input required value={newTtVer.title} onChange={(e) => setNewTtVer({ ...newTtVer, title: e.target.value })} placeholder="e.g. Term 2 Revision" /></div>
                <div className="field">
                  <label>Clone From</label>
                  <select value={newTtVer.clone_from_version_id} onChange={(e) => setNewTtVer({ ...newTtVer, clone_from_version_id: e.target.value })}>
                    <option value="">Blank draft</option>
                    {(ttData.versions ?? []).map((v) => <option key={v.id} value={v.id}>{v.title} ({v.state})</option>)}
                  </select>
                </div>
                <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn btn-primary">Create Draft Version</button></div>
              </form>
              {(ttData.versions ?? []).map((v) => (
                <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
                  <span><strong>{v.title}</strong> <span className="badge">{v.state}</span></span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => setSelectedTtVersionId(v.id)}>View</button>
                    {v.state === 'DRAFT' && (
                      <button type="button" className="btn btn-accent" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => void publishTtVersion(v.id)}>Publish</button>
                    )}
                  </div>
                </div>
              ))}
            </section>

            <section className="card">
              <h3>Add Substitution (Non-Destructive)</h3>
              <form onSubmit={createSubstitution} className="form-grid">
                <div className="field"><label>Existing Entry</label><select value={subForm.timetable_entry_id} onChange={(e) => setSubForm({ ...subForm, timetable_entry_id: e.target.value })}>{ttData.entries.map((en) => <option key={en.id} value={en.id}>Day {en.day_of_week} {en.period_label} — {en.class_name} {en.section_name}</option>)}</select></div>
                <div className="field"><label>Substitute Teacher</label><select value={subForm.substitute_teacher_id} onChange={(e) => setSubForm({ ...subForm, substitute_teacher_id: e.target.value })}>{teachers.map((t) => <option key={t.id} value={t.id}>{t.display_name}</option>)}</select></div>
                <div className="field"><label>Date</label><input type="date" required value={subForm.substitution_date} onChange={(e) => setSubForm({ ...subForm, substitution_date: e.target.value })} /></div>
                <div className="field"><label>Reason</label><input required value={subForm.reason} onChange={(e) => setSubForm({ ...subForm, reason: e.target.value })} /></div>
                <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn btn-primary">Record Substitution</button></div>
              </form>
            </section>
          </div>

          <section className="card">
            <h3>Centralized Timetable ({ttData.version?.title ?? 'No published version'} &bull; {ttData.version?.state ?? '—'})</h3>
            <form onSubmit={addPeriod} className="form-grid" style={{ marginBottom: 16 }}>
              <div className="field">
                <label>Period #</label>
                <input type="number" value={newPeriod.period_number} onChange={(e) => setNewPeriod({ ...newPeriod, period_number: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Label</label>
                <input value={newPeriod.label} onChange={(e) => setNewPeriod({ ...newPeriod, label: e.target.value })} />
              </div>
              <div className="field">
                <label>Start Time</label>
                <input value={newPeriod.starts_at} onChange={(e) => setNewPeriod({ ...newPeriod, starts_at: e.target.value })} />
              </div>
              <div className="field">
                <label>End Time</label>
                <input value={newPeriod.ends_at} onChange={(e) => setNewPeriod({ ...newPeriod, ends_at: e.target.value })} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="btn btn-primary">Add Period Definition</button>
              </div>
            </form>

            {ttData.version?.state === 'DRAFT' && (
              <form onSubmit={addTtEntry} className="form-grid" style={{ marginBottom: 16, padding: 10, border: '1px solid var(--accent)', borderRadius: 8 }}>
                <div className="field"><label>Day (1–7)</label><input type="number" min={1} max={7} value={entryForm.day_of_week} onChange={(e) => setEntryForm({ ...entryForm, day_of_week: Number(e.target.value) })} /></div>
                <div className="field"><label>Period</label><select value={entryForm.period_id} onChange={(e) => setEntryForm({ ...entryForm, period_id: e.target.value })}>{ttData.periods.filter((p) => !p.is_break).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
                <div className="field"><label>Section</label><select value={entryForm.section_id} onChange={(e) => setEntryForm({ ...entryForm, section_id: e.target.value })}>{classMeta.sections.map((s) => <option key={s.id} value={s.id}>{s.class_name} - {s.name}</option>)}</select></div>
                <div className="field"><label>Subject</label><select value={entryForm.subject_id} onChange={(e) => setEntryForm({ ...entryForm, subject_id: e.target.value })}>{classMeta.subjects.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}</select></div>
                <div className="field"><label>Teacher</label><select value={entryForm.teacher_id} onChange={(e) => setEntryForm({ ...entryForm, teacher_id: e.target.value })}>{teachers.map((t) => <option key={t.id} value={t.id}>{t.display_name}</option>)}</select></div>
                <div className="field"><label>Room</label><input required value={entryForm.room} onChange={(e) => setEntryForm({ ...entryForm, room: e.target.value })} /></div>
                <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn btn-accent">Add Draft Entry</button></div>
              </form>
            )}

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Period</th>
                    <th>Class / Section</th>
                    <th>Subject</th>
                    <th>Teacher</th>
                    <th>Room</th>
                    {ttData.version?.state === 'DRAFT' && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {ttData.entries.map((e) => (
                    <tr key={e.id}>
                      <td>Day {e.day_of_week}</td>
                      <td>{e.period_label}</td>
                      <td>{e.class_name} - {e.section_name}</td>
                      <td>{e.subject_name}</td>
                      <td>{e.teacher_name}</td>
                      <td>{e.room}</td>
                      {ttData.version?.state === 'DRAFT' && (
                        <td><button type="button" className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => void deleteTtEntry(e.id)}>Delete</button></td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </PortalShell>
  );
}
