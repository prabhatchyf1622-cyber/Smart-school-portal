'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface AdmissionRow {
  id: string;
  application_number: string;
  applicant_name: string;
  date_of_birth: string;
  target_class_name: string;
  guardian_name: string;
  guardian_phone: string;
  state: string;
  converted_student_id: string | null;
}

interface ClassesOverview {
  classes: Array<{ id: string; name: string }>;
  sections: Array<{ id: string; class_name: string; name: string }>;
}

export default function AdmissionsPage() {
  const { me } = useAuth();
  const [apps, setApps] = useState<AdmissionRow[]>([]);
  const [cls, setCls] = useState<ClassesOverview>({ classes: [], sections: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    applicant_name: '',
    date_of_birth: '2015-03-18',
    gender: 'UNSPECIFIED',
    target_class_id: '',
    guardian_name: '',
    guardian_phone: '+00-90000-00100',
    submit_now: true
  });

  const [convertMap, setConvertMap] = useState<Record<string, { student_number: string; section_id: string }>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, cRes] = await Promise.all([
        apiRequest<AdmissionRow[]>('/admissions'),
        apiRequest<ClassesOverview>('/classes/overview')
      ]);
      setApps(aRes);
      setCls(cRes);
      if (cRes.classes[0] && !form.target_class_id) {
        setForm((prev) => ({ ...prev, target_class_id: cRes.classes[0]!.id }));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load admissions.');
    } finally {
      setLoading(false);
    }
  }, [form.target_class_id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/admissions', {
        method: 'POST',
        body: {
          ...form,
          session_id: me?.active_academic_session?.id
        }
      });
      setForm((prev) => ({ ...prev, applicant_name: '', guardian_name: '' }));
      setFeedback('Admission application recorded.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to submit application.');
    }
  }

  async function handleTransition(id: string, state: string) {
    setError(null);
    try {
      const remarks = state === 'REJECTED' ? 'Rejected during admissions review' : 'Reviewed by school office';
      await apiRequest(`/admissions/${id}/transition`, {
        method: 'POST',
        body: { state, remarks }
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Invalid state transition.');
    }
  }

  async function handleConvert(id: string) {
    setError(null);
    const cfg = convertMap[id] ?? {
      student_number: `STU-${new Date().getFullYear()}-${Math.floor(200 + Math.random() * 700)}`,
      section_id: cls.sections[0]?.id ?? ''
    };
    try {
      const res = await apiRequest<{ student: { student_number: string } }>(`/admissions/${id}/convert`, {
        method: 'POST',
        body: {
          student_number: cfg.student_number,
          section_id: cfg.section_id || undefined
        }
      });
      setFeedback(`Converted cleanly to official student profile ${res.student.student_number}.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Conversion failed.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Admissions</h1>
          <p>Review incoming applications, approve applicants, and enroll students cleanly.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}

      <section className="card">
        <h3>Create Admission Application</h3>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="field">
            <label>Applicant Name</label>
            <input
              required
              value={form.applicant_name}
              onChange={(e) => setForm({ ...form, applicant_name: e.target.value })}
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
            <label>Target Class</label>
            <select
              required
              value={form.target_class_id}
              onChange={(e) => setForm({ ...form, target_class_id: e.target.value })}
            >
              {cls.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Guardian Name</label>
            <input
              required
              value={form.guardian_name}
              onChange={(e) => setForm({ ...form, guardian_name: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Demo Guardian Phone</label>
            <input
              required
              value={form.guardian_phone}
              onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })}
            />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn btn-primary">
              Submit Admission Application
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>Admission Applications ({apps.length})</h3>
        {loading ? (
          <LoadingState />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Application #</th>
                  <th>Applicant</th>
                  <th>Target Class</th>
                  <th>Guardian</th>
                  <th>State</th>
                  <th>Workflow &amp; Conversion</th>
                </tr>
              </thead>
              <tbody>
                {apps.map((a) => (
                  <tr key={a.id}>
                    <td className="cell-nowrap"><span className="code-pill">{a.application_number}</span></td>
                    <td className="cell-nowrap"><strong>{a.applicant_name}</strong></td>
                    <td className="cell-nowrap"><span className="badge badge-info">{a.target_class_name}</span></td>
                    <td className="cell-nowrap" style={{ fontSize: 12.5 }}>
                      <div><strong>{a.guardian_name}</strong></div>
                      <div style={{ color: 'var(--ink-muted)' }}>{a.guardian_phone}</div>
                    </td>
                    <td>
                      <span className={`badge ${a.state === 'CONVERTED' || a.state === 'APPROVED' ? 'badge-success' : a.state === 'REJECTED' ? 'badge-danger' : 'badge-warning'}`}>
                        {a.state}
                      </span>
                    </td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      {(a.state === 'SUBMITTED' || a.state === 'UNDER_REVIEW') && (
                        <>
                          {a.state === 'SUBMITTED' && (
                            <button type="button" className="btn" onClick={() => void handleTransition(a.id, 'UNDER_REVIEW')}>
                              Under Review
                            </button>
                          )}
                          <button type="button" className="btn btn-accent" onClick={() => void handleTransition(a.id, 'APPROVED')}>
                            Approve
                          </button>
                          <button type="button" className="btn btn-danger" onClick={() => void handleTransition(a.id, 'REJECTED')}>
                            Reject
                          </button>
                        </>
                      )}
                      {a.state === 'APPROVED' && (
                        <>
                          <input
                            style={{ width: 130, padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border)' }}
                            placeholder="STU-2026-..."
                            value={convertMap[a.id]?.student_number ?? ''}
                            onChange={(e) =>
                              setConvertMap((prev) => ({
                                ...prev,
                                [a.id]: {
                                  student_number: e.target.value,
                                  section_id: prev[a.id]?.section_id ?? cls.sections[0]?.id ?? ''
                                }
                              }))
                            }
                          />
                          <button type="button" className="btn btn-primary" onClick={() => void handleConvert(a.id)}>
                            Convert to Student
                          </button>
                        </>
                      )}
                      {a.state === 'CONVERTED' && (
                        <span className="badge badge-info">Converted ({a.converted_student_id?.slice(0, 8)})</span>
                      )}
                    </td>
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
