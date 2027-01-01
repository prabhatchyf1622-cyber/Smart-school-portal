'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { EmptyState, ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface StudentRow {
  id: string;
  student_number: string;
  display_name: string;
  date_of_birth: string;
  gender: string;
  status: string;
  class_name: string | null;
  section_name: string | null;
  roll_number: string | null;
  version: number;
}

interface GuardianRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  active_children_count: number;
}

interface FamilyLinkRow {
  id: string;
  guardian_name: string;
  student_name: string;
  student_number: string;
  relationship: string;
  state: string;
}

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [guardians, setGuardians] = useState<GuardianRow[]>([]);
  const [links, setLinks] = useState<FamilyLinkRow[]>([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    student_number: '',
    display_name: '',
    date_of_birth: '2014-06-15',
    gender: 'UNSPECIFIED',
    contact_phone: ''
  });

  const [guardianForm, setGuardianForm] = useState({
    name: '',
    phone: '',
    email: ''
  });

  const [linkForm, setLinkForm] = useState({
    guardian_id: '',
    student_id: '',
    relationship: 'PARENT'
  });

  const [editingStudent, setEditingStudent] = useState<StudentRow | null>(null);
  const [stuEditForm, setStuEditForm] = useState({
    display_name: '',
    date_of_birth: '',
    gender: 'UNSPECIFIED'
  });
  const [editingGuardian, setEditingGuardian] = useState<GuardianRow | null>(null);
  const [guarEditForm, setGuarEditForm] = useState({ name: '', phone: '', email: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, gRes, lRes] = await Promise.all([
        apiRequest<StudentRow[]>(
          `/students?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(q)}`
        ),
        apiRequest<GuardianRow[]>('/guardians'),
        apiRequest<FamilyLinkRow[]>('/family-links')
      ]);
      setStudents(sRes);
      setGuardians(gRes);
      setLinks(lRes);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiRequest('/students', { method: 'POST', body: form });
      setForm({ student_number: '', display_name: '', date_of_birth: '2014-06-15', gender: 'UNSPECIFIED', contact_phone: '' });
      setFeedback('Official student profile created and audited.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create student.');
    }
  }

  async function handleCreateGuardian(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/guardians', { method: 'POST', body: guardianForm });
      setGuardianForm({ name: '', phone: '', email: '' });
      setFeedback('Guardian profile created.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create guardian.');
    }
  }

  async function handleCreateLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/family-links', { method: 'POST', body: linkForm });
      setFeedback('Verified guardian-student link activated.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create family link.');
    }
  }

  async function handleStatus(id: string, status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED') {
    await apiRequest(`/students/${id}/status`, { method: 'PATCH', body: { status } });
    await load();
  }

  async function handleLinkState(id: string, state: 'ACTIVE' | 'SUSPENDED' | 'REMOVED') {
    await apiRequest(`/family-links/${id}/state`, { method: 'PATCH', body: { state } });
    await load();
  }

  async function handleSaveStudentEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent) return;
    setError(null);
    try {
      await apiRequest(`/students/${editingStudent.id}`, {
        method: 'PATCH',
        body: { ...stuEditForm, expected_version: editingStudent.version }
      });
      setEditingStudent(null);
      setFeedback('Student profile updated and audited.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update student.');
    }
  }

  async function handleSaveGuardianEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingGuardian) return;
    setError(null);
    try {
      await apiRequest(`/guardians/${editingGuardian.id}`, {
        method: 'PATCH',
        body: {
          name: guarEditForm.name,
          phone: guarEditForm.phone || undefined,
          email: guarEditForm.email || undefined
        }
      });
      setEditingGuardian(null);
      setFeedback('Guardian profile updated and audited.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update guardian.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Students &amp; Guardians Management (ADM-STU)</h1>
          <p>Authoritative owner of official Student Profiles and verified Guardian–Student links.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <div className="grid-2">
        <section className="card">
          <h3>Add Official Student Profile</h3>
          <form onSubmit={handleCreateStudent} className="form-grid">
            <div className="field">
              <label>Student Number</label>
              <input
                required
                value={form.student_number}
                onChange={(e) => setForm({ ...form, student_number: e.target.value })}
                placeholder="e.g. STU-2026-099"
              />
            </div>
            <div className="field">
              <label>Full Name</label>
              <input
                required
                value={form.display_name}
                onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                placeholder="Fictional student name"
              />
            </div>
            <div className="field">
              <label>Date of Birth</label>
              <input
                type="date"
                required
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Gender</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="UNSPECIFIED">Unspecified</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-primary">
                Create Student Record
              </button>
            </div>
          </form>
        </section>

        <section className="card">
          <h3>Add Guardian &amp; Link Student</h3>
          <p className="form-subhead">Step 1 &bull; Add Guardian Profile</p>
          <form onSubmit={handleCreateGuardian} className="form-grid">
            <div className="field">
              <label>Guardian Name</label>
              <input
                required
                value={guardianForm.name}
                onChange={(e) => setGuardianForm({ ...guardianForm, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Demo Contact Email</label>
              <input
                type="email"
                value={guardianForm.email}
                onChange={(e) => setGuardianForm({ ...guardianForm, email: e.target.value })}
                placeholder="name@horizon.demo.invalid"
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-soft">
                Save Guardian
              </button>
            </div>
          </form>

          <hr className="form-section-divider" />
          <p className="form-subhead">Step 2 &bull; Link Guardian to Student</p>
          <form onSubmit={handleCreateLink} className="form-grid">
            <div className="field">
              <label>Guardian</label>
              <select
                required
                value={linkForm.guardian_id}
                onChange={(e) => setLinkForm({ ...linkForm, guardian_id: e.target.value })}
              >
                <option value="">Select guardian...</option>
                {guardians.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Student</label>
              <select
                required
                value={linkForm.student_id}
                onChange={(e) => setLinkForm({ ...linkForm, student_id: e.target.value })}
              >
                <option value="">Select student...</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.display_name} ({s.student_number})
                  </option>
                ))}
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-accent">
                Create Verified Family Link
              </button>
            </div>
          </form>
        </section>
      </div>

      {editingStudent && (
        <section className="card" style={{ borderColor: 'var(--accent)' }}>
          <h3>Edit Student: {editingStudent.student_number} (v{editingStudent.version})</h3>
          <form onSubmit={handleSaveStudentEdit} className="form-grid">
            <div className="field">
              <label>Full Name</label>
              <input required value={stuEditForm.display_name} onChange={(e) => setStuEditForm({ ...stuEditForm, display_name: e.target.value })} />
            </div>
            <div className="field">
              <label>Date of Birth</label>
              <input type="date" required value={stuEditForm.date_of_birth} onChange={(e) => setStuEditForm({ ...stuEditForm, date_of_birth: e.target.value })} />
            </div>
            <div className="field">
              <label>Gender</label>
              <select value={stuEditForm.gender} onChange={(e) => setStuEditForm({ ...stuEditForm, gender: e.target.value })}>
                <option value="UNSPECIFIED">Unspecified</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-accent">Save Changes</button>
              <button type="button" className="btn" onClick={() => setEditingStudent(null)}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      {editingGuardian && (
        <section className="card" style={{ borderColor: 'var(--accent)' }}>
          <h3>Edit Guardian: {editingGuardian.name}</h3>
          <form onSubmit={handleSaveGuardianEdit} className="form-grid">
            <div className="field">
              <label>Name</label>
              <input required value={guarEditForm.name} onChange={(e) => setGuarEditForm({ ...guarEditForm, name: e.target.value })} />
            </div>
            <div className="field">
              <label>Phone</label>
              <input value={guarEditForm.phone} onChange={(e) => setGuarEditForm({ ...guarEditForm, phone: e.target.value })} />
            </div>
            <div className="field">
              <label>Email</label>
              <input type="email" value={guarEditForm.email} onChange={(e) => setGuarEditForm({ ...guarEditForm, email: e.target.value })} />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-accent">Save Guardian</button>
              <button type="button" className="btn" onClick={() => setEditingGuardian(null)}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Official Student Directory ({students.length})</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              placeholder="Search name or student ID..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)' }}
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)' }}
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : students.length === 0 ? (
          <EmptyState title="No student profiles match this filter" />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Class / Section</th>
                  <th>DOB</th>
                  <th>Status</th>
                  <th>Lifecycle Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <td className="cell-nowrap"><span className="code-pill">{s.student_number}</span></td>
                    <td className="cell-nowrap"><strong>{s.display_name}</strong></td>
                    <td className="cell-nowrap">
                      {s.class_name ? `${s.class_name} — Sec ${s.section_name}` : 'Unallocated'}
                    </td>
                    <td className="cell-nowrap">{String(s.date_of_birth).slice(0, 10)}</td>
                    <td className="cell-nowrap">
                      <span className={`badge ${s.status === 'ACTIVE' ? 'badge-success' : 'badge-warning'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="cell-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setEditingStudent(s);
                            setStuEditForm({
                              display_name: s.display_name,
                              date_of_birth: String(s.date_of_birth).slice(0, 10),
                              gender: s.gender || 'UNSPECIFIED'
                            });
                          }}
                        >
                          Edit
                        </button>
                        {s.status !== 'ACTIVE' && (
                          <button type="button" className="btn btn-sm btn-soft" onClick={() => void handleStatus(s.id, 'ACTIVE')}>
                            Activate
                          </button>
                        )}
                        {s.status === 'ACTIVE' && (
                          <button type="button" className="btn btn-sm" onClick={() => void handleStatus(s.id, 'INACTIVE')}>
                            Deactivate
                          </button>
                        )}
                        {s.status !== 'ARCHIVED' && (
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => void handleStatus(s.id, 'ARCHIVED')}>
                            Archive
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h3>Guardians Directory ({guardians.length})</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Phone</th><th>Linked Children</th><th>Action</th></tr>
            </thead>
            <tbody>
              {guardians.map((g) => (
                <tr key={g.id}>
                  <td><strong>{g.name}</strong></td>
                  <td>{g.email ?? '—'}</td>
                  <td>{g.phone ?? '—'}</td>
                  <td>{g.active_children_count}</td>
                  <td className="cell-nowrap">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setEditingGuardian(g);
                        setGuarEditForm({ name: g.name, phone: g.phone ?? '', email: g.email ?? '' });
                      }}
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

      <section className="card">
        <h3>Guardian–Student Family Links ({links.length})</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Guardian</th>
                <th>Student</th>
                <th>Relationship</th>
                <th>State</th>
                <th>Controls</th>
              </tr>
            </thead>
            <tbody>
              {links.map((l) => (
                <tr key={l.id}>
                  <td>{l.guardian_name}</td>
                  <td>{l.student_name} ({l.student_number})</td>
                  <td>{l.relationship}</td>
                  <td className="cell-nowrap"><span className={`badge ${l.state === 'ACTIVE' ? 'badge-success' : 'badge-warning'}`}>{l.state}</span></td>
                  <td className="cell-nowrap">
                    <div className="table-actions">
                      {l.state !== 'ACTIVE' && (
                        <button type="button" className="btn btn-sm btn-soft" onClick={() => void handleLinkState(l.id, 'ACTIVE')}>Verify / Activate</button>
                      )}
                      {l.state === 'ACTIVE' && (
                        <button type="button" className="btn btn-sm" onClick={() => void handleLinkState(l.id, 'SUSPENDED')}>Suspend</button>
                      )}
                      {l.state !== 'REMOVED' && (
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => void handleLinkState(l.id, 'REMOVED')}>Remove</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </PortalShell>
  );
}
