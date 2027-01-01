'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface StaffRow {
  id: string;
  employee_code: string;
  display_name: string;
  staff_category: 'TEACHER' | 'NON_TEACHING';
  designation: string;
  department: string | null;
  status: string;
  account_email: string | null;
  active_assignments_count: number;
  timetable_periods_count: number;
}

export default function TeachersStaffPage() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    employee_code: '',
    display_name: '',
    staff_category: 'TEACHER' as 'TEACHER' | 'NON_TEACHING',
    designation: '',
    department: ''
  });

  const [attForm, setAttForm] = useState({
    staff_id: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'PRESENT'
  });
  const [editingStaff, setEditingStaff] = useState<StaffRow | null>(null);
  const [editForm, setEditForm] = useState({ display_name: '', designation: '', department: '' });
  const [leaves, setLeaves] = useState<Array<{ id: string; staff_name?: string; starts_on: string; ends_on: string; leave_type: string; reason: string; state: string }>>([]);
  const [duties, setDuties] = useState<Array<{ id: string; staff_name?: string; title: string; scheduled_on: string; notes: string | null }>>([]);
  const [dutyForm, setDutyForm] = useState({ staff_id: '', title: '', scheduled_on: new Date().toISOString().slice(0, 10), notes: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = category ? `?category=${encodeURIComponent(category)}` : '';
      const [res, lRes, dRes] = await Promise.all([
        apiRequest<StaffRow[]>(`/staff${qs}`),
        apiRequest<typeof leaves>('/staff/leave-requests').catch(() => []),
        apiRequest<typeof duties>('/staff/duties').catch(() => [])
      ]);
      setStaff(res);
      setLeaves(lRes);
      setDuties(dRes);
      if (res[0] && !attForm.staff_id) {
        setAttForm((prev) => ({ ...prev, staff_id: res[0]!.id }));
      }
      if (res[0] && !dutyForm.staff_id) {
        setDutyForm((prev) => ({ ...prev, staff_id: res[0]!.id }));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load staff.');
    } finally {
      setLoading(false);
    }
  }, [category, attForm.staff_id, dutyForm.staff_id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/staff', { method: 'POST', body: form });
      setForm({ employee_code: '', display_name: '', staff_category: 'TEACHER', designation: '', department: '' });
      setFeedback('Staff profile created. Provision a user login under User Management if needed.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create staff.');
    }
  }

  async function handleStatus(id: string, status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED') {
    await apiRequest(`/staff/${id}/status`, { method: 'PATCH', body: { status } });
    await load();
  }

  async function handleStaffAttendance(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/staff/attendance', { method: 'POST', body: attForm });
    setFeedback('Staff attendance recorded in Part E2.');
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStaff) return;
    setError(null);
    await apiRequest(`/staff/${editingStaff.id}`, {
      method: 'PATCH',
      body: {
        display_name: editForm.display_name,
        designation: editForm.designation,
        department: editForm.department || undefined
      }
    });
    setEditingStaff(null);
    setFeedback('Staff profile updated and audited.');
    await load();
  }

  async function handleCreateDuty(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    await apiRequest('/staff/duties', { method: 'POST', body: dutyForm });
    setDutyForm((prev) => ({ ...prev, title: '', notes: '' }));
    setFeedback('Staff duty scheduled.');
    await load();
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Teachers &amp; Staff Management (ADM-STAFF)</h1>
          <p>Staff profiles, E1 workload visibility (from centralized allocations/timetable), and E2 attendance.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <div className="grid-2">
        <section className="card">
          <h3>Add Teacher / Non-Teaching Staff</h3>
          <form onSubmit={handleCreate} className="form-grid">
            <div className="field">
              <label>Employee Code</label>
              <input
                required
                value={form.employee_code}
                onChange={(e) => setForm({ ...form, employee_code: e.target.value })}
                placeholder="e.g. EMP-T09"
              />
            </div>
            <div className="field">
              <label>Full Name</label>
              <input
                required
                value={form.display_name}
                onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Category</label>
              <select
                value={form.staff_category}
                onChange={(e) => setForm({ ...form, staff_category: e.target.value as 'TEACHER' | 'NON_TEACHING' })}
              >
                <option value="TEACHER">Teacher</option>
                <option value="NON_TEACHING">Non-Teaching Staff</option>
              </select>
            </div>
            <div className="field">
              <label>Designation</label>
              <input
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="e.g. Science Teacher"
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-primary">
                Add Staff Record
              </button>
            </div>
          </form>
        </section>

        <section className="card">
          <h3>Record Staff Attendance (Part E2)</h3>
          <form onSubmit={handleStaffAttendance} className="form-grid">
            <div className="field">
              <label>Staff Member</label>
              <select
                required
                value={attForm.staff_id}
                onChange={(e) => setAttForm({ ...attForm, staff_id: e.target.value })}
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.display_name} ({s.employee_code})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Date</label>
              <input
                type="date"
                value={attForm.date}
                onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Status</label>
              <select
                value={attForm.status}
                onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
              >
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="LEAVE">Leave</option>
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-accent">
                Save Staff Attendance
              </button>
            </div>
          </form>
        </section>
      </div>

      {editingStaff && (
        <section className="card" style={{ borderColor: 'var(--accent)' }}>
          <h3>Edit Staff: {editingStaff.employee_code}</h3>
          <form onSubmit={handleSaveEdit} className="form-grid">
            <div className="field">
              <label>Full Name</label>
              <input required value={editForm.display_name} onChange={(e) => setEditForm({ ...editForm, display_name: e.target.value })} />
            </div>
            <div className="field">
              <label>Designation</label>
              <input required value={editForm.designation} onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })} />
            </div>
            <div className="field">
              <label>Department</label>
              <input value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })} />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-accent">Save Changes</button>
              <button type="button" className="btn" onClick={() => setEditingStaff(null)}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Staff Directory &amp; Workload ({staff.length})</h3>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)' }}
          >
            <option value="">All Staff</option>
            <option value="TEACHER">Teachers Only</option>
            <option value="NON_TEACHING">Non-Teaching Staff Only</option>
          </select>
        </div>

        {loading ? (
          <LoadingState />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Category &amp; Role</th>
                  <th>Workload (Allocations / Timetable)</th>
                  <th>Account</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td className="cell-nowrap">
                      <span className="code-pill">{s.employee_code}</span>
                    </td>
                    <td className="cell-nowrap"><strong>{s.display_name}</strong></td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--primary)' }}>
                        {s.staff_category.replace(/_/g, ' ')}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{s.designation}</div>
                    </td>
                    <td className="cell-nowrap" style={{ fontSize: 12.5 }}>
                      <span><strong>{s.active_assignments_count}</strong> allocations</span>
                      <span style={{ color: 'var(--ink-muted)' }}> &bull; </span>
                      <span><strong>{s.timetable_periods_count}</strong> periods</span>
                    </td>
                    <td style={{ fontSize: 12.5, color: s.account_email ? 'var(--ink)' : 'var(--ink-muted)' }}>
                      {s.account_email ?? 'No login linked'}
                    </td>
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
                            setEditingStaff(s);
                            setEditForm({ display_name: s.display_name, designation: s.designation, department: s.department ?? '' });
                          }}
                        >
                          Edit
                        </button>
                        {s.status !== 'ACTIVE' && (
                          <button type="button" className="btn btn-sm btn-soft" onClick={() => void handleStatus(s.id, 'ACTIVE')}>Activate</button>
                        )}
                        {s.status === 'ACTIVE' && (
                          <button type="button" className="btn btn-sm" onClick={() => void handleStatus(s.id, 'INACTIVE')}>Deactivate</button>
                        )}
                        {s.status !== 'ARCHIVED' && (
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => void handleStatus(s.id, 'ARCHIVED')}>Archive</button>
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

      <div className="grid-2">
        <section className="card">
          <h3>Staff Leave Requests ({leaves.length})</h3>
          {leaves.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No leave requests submitted.</p>
          ) : (
            leaves.map((l) => (
              <div key={l.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span><strong>{l.staff_name ?? 'Staff'}</strong>: {String(l.starts_on).slice(0, 10)} → {String(l.ends_on).slice(0, 10)} ({l.leave_type})</span>
                <span className="badge">{l.state}</span>
              </div>
            ))
          )}
        </section>

        <section className="card">
          <h3>Assign Staff Duty</h3>
          <form onSubmit={handleCreateDuty} className="form-grid" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>Staff Member</label>
              <select value={dutyForm.staff_id} onChange={(e) => setDutyForm({ ...dutyForm, staff_id: e.target.value })}>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.display_name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Duty Title</label>
              <input required value={dutyForm.title} onChange={(e) => setDutyForm({ ...dutyForm, title: e.target.value })} placeholder="e.g. Gate Supervision" />
            </div>
            <div className="field">
              <label>Date</label>
              <input type="date" required value={dutyForm.scheduled_on} onChange={(e) => setDutyForm({ ...dutyForm, scheduled_on: e.target.value })} />
            </div>
            <div className="field">
              <label>Notes</label>
              <input value={dutyForm.notes} onChange={(e) => setDutyForm({ ...dutyForm, notes: e.target.value })} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-primary">Assign Duty</button>
            </div>
          </form>
          {duties.slice(0, 6).map((d) => (
            <div key={d.id} style={{ padding: '4px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
              <strong>{d.title}</strong> &bull; {d.staff_name ?? 'Staff'} ({String(d.scheduled_on).slice(0, 10)})
            </div>
          ))}
        </section>
      </div>
    </PortalShell>
  );
}
