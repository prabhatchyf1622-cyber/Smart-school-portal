'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface ClassOverviewPayload {
  session_id: string;
  summary: {
    class_count: number;
    section_count: number;
    sections_without_class_teacher: number;
  };
  classes: Array<{ id: string; name: string; display_order: number; status: string }>;
  sections: Array<{
    id: string;
    class_id: string;
    class_name: string;
    name: string;
    capacity: number;
    class_teacher_name: string | null;
    student_count: number;
    status: string;
  }>;
  subjects: Array<{ id: string; code: string; name: string; status: string }>;
  teacher_assignments: Array<{
    id: string;
    teacher_name: string;
    class_name: string;
    section_name: string;
    subject_name: string | null;
    assignment_type: string;
    is_active: boolean;
  }>;
}

export default function ClassesSectionsPage() {
  const { me } = useAuth();
  const [data, setData] = useState<ClassOverviewPayload | null>(null);
  const [staff, setStaff] = useState<Array<{ id: string; display_name: string }>>([]);
  const [students, setStudents] = useState<Array<{ id: string; display_name: string; student_number: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [className, setClassName] = useState('');
  const [secForm, setSecForm] = useState({ class_id: '', name: 'A', capacity: 40 });
  const [subForm, setSubForm] = useState({ code: '', name: '' });
  const [assignForm, setAssignForm] = useState({
    staff_id: '',
    section_id: '',
    subject_id: '',
    assignment_type: 'CLASS_TEACHER' as 'CLASS_TEACHER' | 'SUBJECT_TEACHER'
  });
  const [transferForm, setTransferForm] = useState({ student_id: '', target_section_id: '', roll_number: '' });
  const [sessions, setSessions] = useState<Array<{ id: string; name: string; state: string }>>([]);
  const [promoForm, setPromoForm] = useState({ from_session_id: '', to_session_id: '', target_section_id: '', student_ids: [] as string[] });
  const [editingClass, setEditingClass] = useState<{ id: string; name: string; display_order: number } | null>(null);
  const [editingSection, setEditingSection] = useState<{ id: string; name: string; capacity: number } | null>(null);
  const [editingSubject, setEditingSubject] = useState<{ id: string; code: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [clsRes, stfRes, stuRes, setRes] = await Promise.all([
        apiRequest<ClassOverviewPayload>('/classes/overview'),
        apiRequest<Array<{ id: string; display_name: string }>>('/staff?category=TEACHER'),
        apiRequest<Array<{ id: string; display_name: string; student_number: string }>>('/students'),
        apiRequest<{ sessions: Array<{ id: string; name: string; state: string }> }>('/settings').catch(() => ({ sessions: [] }))
      ]);
      setData(clsRes);
      setStaff(stfRes);
      setStudents(stuRes);
      setSessions(setRes.sessions);
      if (clsRes.classes[0] && !secForm.class_id) setSecForm((p) => ({ ...p, class_id: clsRes.classes[0]!.id }));
      if (clsRes.sections[0] && !assignForm.section_id) {
        setAssignForm((p) => ({ ...p, section_id: clsRes.sections[0]!.id }));
        setTransferForm((p) => ({ ...p, target_section_id: clsRes.sections[0]!.id }));
        setPromoForm((p) => ({ ...p, target_section_id: clsRes.sections[0]!.id }));
      }
      if (setRes.sessions[0] && !promoForm.from_session_id) {
        setPromoForm((p) => ({
          ...p,
          from_session_id: me?.active_academic_session?.id ?? setRes.sessions[0]!.id,
          to_session_id: setRes.sessions.find((s) => s.id !== me?.active_academic_session?.id)?.id ?? setRes.sessions[0]!.id
        }));
      }
      if (stfRes[0] && !assignForm.staff_id) setAssignForm((p) => ({ ...p, staff_id: stfRes[0]!.id }));
      if (stuRes[0] && !transferForm.student_id) setTransferForm((p) => ({ ...p, student_id: stuRes[0]!.id }));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load classes overview.');
    } finally {
      setLoading(false);
    }
  }, [secForm.class_id, assignForm.section_id, assignForm.staff_id, transferForm.student_id, promoForm.from_session_id, me?.active_academic_session?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/classes', { method: 'POST', body: { name: className, display_order: 10 } });
    setClassName('');
    setFeedback('Class created.');
    await load();
  }

  async function handleCreateSection(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/sections', {
      method: 'POST',
      body: { ...secForm, session_id: me?.active_academic_session?.id }
    });
    setFeedback('Section created.');
    await load();
  }

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/subjects', { method: 'POST', body: subForm });
    setSubForm({ code: '', name: '' });
    setFeedback('Subject created.');
    await load();
  }

  async function handleAssignTeacher(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/allocations/teachers', {
      method: 'POST',
      body: {
        ...assignForm,
        subject_id: assignForm.assignment_type === 'SUBJECT_TEACHER' ? assignForm.subject_id : undefined,
        session_id: me?.active_academic_session?.id
      }
    });
    setFeedback('Teacher allocation updated with history retained.');
    await load();
  }

  async function handleTransferStudent(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/allocations/students/transfer', {
      method: 'POST',
      body: { ...transferForm, session_id: me?.active_academic_session?.id }
    });
    setFeedback('Student allocated/transferred cleanly.');
    await load();
  }

  async function handleSaveClass(e: React.FormEvent) {
    e.preventDefault();
    if (!editingClass) return;
    await apiRequest(`/classes/${editingClass.id}`, {
      method: 'PATCH',
      body: { name: editingClass.name, display_order: Number(editingClass.display_order) }
    });
    setEditingClass(null);
    setFeedback('Class updated.');
    await load();
  }

  async function handleEntityStatus(kind: 'classes' | 'sections' | 'subjects', id: string, status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED') {
    await apiRequest(`/${kind}/${id}/status`, { method: 'PATCH', body: { status } });
    setFeedback(`${kind.slice(0, -1)} status set to ${status}.`);
    await load();
  }

  async function handleSaveSection(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSection) return;
    await apiRequest(`/sections/${editingSection.id}`, {
      method: 'PATCH',
      body: { name: editingSection.name, capacity: Number(editingSection.capacity) }
    });
    setEditingSection(null);
    setFeedback('Section updated.');
    await load();
  }

  async function handleSaveSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSubject) return;
    await apiRequest(`/subjects/${editingSubject.id}`, {
      method: 'PATCH',
      body: { code: editingSubject.code, name: editingSubject.name }
    });
    setEditingSubject(null);
    setFeedback('Subject updated.');
    await load();
  }

  async function handlePromote(e: React.FormEvent) {
    e.preventDefault();
    if (promoForm.student_ids.length === 0) {
      setError('Select at least one student to promote.');
      return;
    }
    setError(null);
    try {
      await apiRequest('/promotions', { method: 'POST', body: promoForm });
      setPromoForm((p) => ({ ...p, student_ids: [] }));
      setFeedback('Student promotion executed and audited.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Promotion failed.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Classes, Sections &amp; Allocations (ADM-CLS)</h1>
          <p>Separate Class and Section structure, Class Teacher history, Subject allocation, and Student section transfers.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading && <LoadingState />}

      {data && (
        <>
          <div className="grid-3">
            <div className="card">
              <div className="stat-label">Total Active Classes</div>
              <div className="stat-value">{data.summary.class_count}</div>
            </div>
            <div className="card">
              <div className="stat-label">Total Active Sections</div>
              <div className="stat-value">{data.summary.section_count}</div>
            </div>
            <div className="card">
              <div className="stat-label">Sections Without Class Teacher</div>
              <div className="stat-value">{data.summary.sections_without_class_teacher}</div>
            </div>
          </div>

          <div className="grid-3">
            <section className="card">
              <h3>Add Class</h3>
              <form onSubmit={handleCreateClass} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="field">
                  <label>Class Name</label>
                  <input required value={className} onChange={(e) => setClassName(e.target.value)} placeholder="e.g. Class 8" />
                </div>
                <button type="submit" className="btn btn-primary">Add Class</button>
              </form>
            </section>

            <section className="card">
              <h3>Add Section</h3>
              <form onSubmit={handleCreateSection} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="field">
                  <label>Class</label>
                  <select value={secForm.class_id} onChange={(e) => setSecForm({ ...secForm, class_id: e.target.value })}>
                    {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Section Name</label>
                  <input required value={secForm.name} onChange={(e) => setSecForm({ ...secForm, name: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary">Add Section</button>
              </form>
            </section>

            <section className="card">
              <h3>Add Subject</h3>
              <form onSubmit={handleCreateSubject} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="field">
                  <label>Code</label>
                  <input required value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} placeholder="e.g. COMP" />
                </div>
                <div className="field">
                  <label>Subject Name</label>
                  <input required value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} placeholder="Computer Science" />
                </div>
                <button type="submit" className="btn btn-primary">Add Subject</button>
              </form>
            </section>
          </div>

          <div className="grid-2">
            <section className="card">
              <h3>Assign Class Teacher / Subject Teacher</h3>
              <form onSubmit={handleAssignTeacher} className="form-grid">
                <div className="field">
                  <label>Teacher</label>
                  <select value={assignForm.staff_id} onChange={(e) => setAssignForm({ ...assignForm, staff_id: e.target.value })}>
                    {staff.map((s) => <option key={s.id} value={s.id}>{s.display_name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Section</label>
                  <select value={assignForm.section_id} onChange={(e) => setAssignForm({ ...assignForm, section_id: e.target.value })}>
                    {data.sections.map((s) => <option key={s.id} value={s.id}>{s.class_name} - {s.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Role Type</label>
                  <select
                    value={assignForm.assignment_type}
                    onChange={(e) => setAssignForm({ ...assignForm, assignment_type: e.target.value as 'CLASS_TEACHER' | 'SUBJECT_TEACHER' })}
                  >
                    <option value="CLASS_TEACHER">Class Teacher (1 active per section)</option>
                    <option value="SUBJECT_TEACHER">Subject Teacher</option>
                  </select>
                </div>
                {assignForm.assignment_type === 'SUBJECT_TEACHER' && (
                  <div className="field">
                    <label>Subject</label>
                    <select value={assignForm.subject_id} onChange={(e) => setAssignForm({ ...assignForm, subject_id: e.target.value })}>
                      <option value="">Select subject...</option>
                      {data.subjects.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                    </select>
                  </div>
                )}
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="submit" className="btn btn-accent">Save Allocation</button>
                </div>
              </form>
            </section>

            <section className="card">
              <h3>Student Section Allocation / Transfer</h3>
              <form onSubmit={handleTransferStudent} className="form-grid">
                <div className="field">
                  <label>Student</label>
                  <select value={transferForm.student_id} onChange={(e) => setTransferForm({ ...transferForm, student_id: e.target.value })}>
                    {students.map((st) => <option key={st.id} value={st.id}>{st.display_name} ({st.student_number})</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Target Section</label>
                  <select value={transferForm.target_section_id} onChange={(e) => setTransferForm({ ...transferForm, target_section_id: e.target.value })}>
                    {data.sections.map((s) => <option key={s.id} value={s.id}>{s.class_name} - {s.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Roll Number</label>
                  <input value={transferForm.roll_number} onChange={(e) => setTransferForm({ ...transferForm, roll_number: e.target.value })} placeholder="Optional" />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="submit" className="btn btn-primary">Allocate / Transfer Student</button>
                </div>
              </form>
            </section>
          </div>

          {editingClass && (
            <section className="card" style={{ borderColor: 'var(--accent)' }}>
              <h3>Edit Class</h3>
              <form onSubmit={handleSaveClass} className="form-grid">
                <div className="field"><label>Name</label><input required value={editingClass.name} onChange={(e) => setEditingClass({ ...editingClass, name: e.target.value })} /></div>
                <div className="field"><label>Order</label><input type="number" value={editingClass.display_order} onChange={(e) => setEditingClass({ ...editingClass, display_order: Number(e.target.value) })} /></div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-accent">Save</button>
                  <button type="button" className="btn" onClick={() => setEditingClass(null)}>Cancel</button>
                </div>
              </form>
            </section>
          )}
          {editingSection && (
            <section className="card" style={{ borderColor: 'var(--accent)' }}>
              <h3>Edit Section</h3>
              <form onSubmit={handleSaveSection} className="form-grid">
                <div className="field"><label>Section Name</label><input required value={editingSection.name} onChange={(e) => setEditingSection({ ...editingSection, name: e.target.value })} /></div>
                <div className="field"><label>Capacity</label><input type="number" value={editingSection.capacity} onChange={(e) => setEditingSection({ ...editingSection, capacity: Number(e.target.value) })} /></div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-accent">Save</button>
                  <button type="button" className="btn" onClick={() => setEditingSection(null)}>Cancel</button>
                </div>
              </form>
            </section>
          )}
          {editingSubject && (
            <section className="card" style={{ borderColor: 'var(--accent)' }}>
              <h3>Edit Subject</h3>
              <form onSubmit={handleSaveSubject} className="form-grid">
                <div className="field"><label>Code</label><input required value={editingSubject.code} onChange={(e) => setEditingSubject({ ...editingSubject, code: e.target.value })} /></div>
                <div className="field"><label>Name</label><input required value={editingSubject.name} onChange={(e) => setEditingSubject({ ...editingSubject, name: e.target.value })} /></div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-accent">Save</button>
                  <button type="button" className="btn" onClick={() => setEditingSubject(null)}>Cancel</button>
                </div>
              </form>
            </section>
          )}

          <div className="grid-2">
            <section className="card">
              <h3>Classes ({data.classes.length})</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Name</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {data.classes.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.name}</strong></td>
                        <td>{c.display_order}</td>
                        <td><span className="badge">{c.status}</span></td>
                        <td style={{ display: 'flex', gap: 4 }}>
                          <button type="button" className="btn" onClick={() => setEditingClass({ id: c.id, name: c.name, display_order: c.display_order })}>Edit</button>
                          <button type="button" className="btn" onClick={() => void handleEntityStatus('classes', c.id, c.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}>{c.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button>
                          <button type="button" className="btn btn-danger" onClick={() => void handleEntityStatus('classes', c.id, 'ARCHIVED')}>Archive</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card">
              <h3>Subjects ({data.subjects.length})</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Code</th><th>Name</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {data.subjects.map((sub) => (
                      <tr key={sub.id}>
                        <td>{sub.code}</td>
                        <td><strong>{sub.name}</strong></td>
                        <td><span className="badge">{sub.status}</span></td>
                        <td style={{ display: 'flex', gap: 4 }}>
                          <button type="button" className="btn" onClick={() => setEditingSubject({ id: sub.id, code: sub.code, name: sub.name })}>Edit</button>
                          <button type="button" className="btn" onClick={() => void handleEntityStatus('subjects', sub.id, sub.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}>{sub.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button>
                          <button type="button" className="btn btn-danger" onClick={() => void handleEntityStatus('subjects', sub.id, 'ARCHIVED')}>Archive</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="card">
            <h3>Active Sections &amp; Class Teachers</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Section</th>
                    <th>Class Teacher</th>
                    <th>Students</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sections.map((sec) => (
                    <tr key={sec.id}>
                      <td><strong>{sec.class_name}</strong></td>
                      <td>Section {sec.name}</td>
                      <td>{sec.class_teacher_name ?? 'Unassigned'}</td>
                      <td>{sec.student_count} / {sec.capacity}</td>
                      <td><span className="badge badge-success">{sec.status}</span></td>
                      <td style={{ display: 'flex', gap: 4 }}>
                        <button type="button" className="btn" onClick={() => setEditingSection({ id: sec.id, name: sec.name, capacity: sec.capacity })}>Edit</button>
                        <button type="button" className="btn" onClick={() => void handleEntityStatus('sections', sec.id, sec.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}>{sec.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button>
                        <button type="button" className="btn btn-danger" onClick={() => void handleEntityStatus('sections', sec.id, 'ARCHIVED')}>Archive</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h3>Student Promotion Across Academic Sessions</h3>
            <form onSubmit={handlePromote} className="form-grid">
              <div className="field">
                <label>From Session</label>
                <select value={promoForm.from_session_id} onChange={(e) => setPromoForm({ ...promoForm, from_session_id: e.target.value })}>
                  {sessions.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.state})</option>)}
                </select>
              </div>
              <div className="field">
                <label>To Session</label>
                <select value={promoForm.to_session_id} onChange={(e) => setPromoForm({ ...promoForm, to_session_id: e.target.value })}>
                  {sessions.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.state})</option>)}
                </select>
              </div>
              <div className="field">
                <label>Target Section</label>
                <select value={promoForm.target_section_id} onChange={(e) => setPromoForm({ ...promoForm, target_section_id: e.target.value })}>
                  {data.sections.map((s) => <option key={s.id} value={s.id}>{s.class_name} - {s.name}</option>)}
                </select>
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Select Students to Promote</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {students.map((st) => (
                    <label key={st.id} style={{ fontSize: 12.5, display: 'flex', gap: 4, alignItems: 'center' }}>
                      <input
                        type="checkbox"
                        checked={promoForm.student_ids.includes(st.id)}
                        onChange={(e) =>
                          setPromoForm((prev) => ({
                            ...prev,
                            student_ids: e.target.checked
                              ? [...prev.student_ids, st.id]
                              : prev.student_ids.filter((id) => id !== st.id)
                          }))
                        }
                      />
                      {st.display_name} ({st.student_number})
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="btn btn-accent">Execute Audited Promotion</button>
              </div>
            </form>
          </section>
        </>
      )}
    </PortalShell>
  );
}
