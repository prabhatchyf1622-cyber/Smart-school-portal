'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface AuditRow {
  id: string;
  action: string;
  module: string;
  record_type: string;
  record_id: string | null;
  actor_role: string | null;
  actor_name: string | null;
  correlation_id: string;
  occurred_at: string;
}

interface SecurityRow {
  id: string;
  event_type: string;
  severity: string;
  actor_name: string | null;
  occurred_at: string;
}

export default function ActivityLogsPage() {
  const [auditRows, setAuditRows] = useState<AuditRow[]>([]);
  const [secRows, setSecRows] = useState<SecurityRow[]>([]);
  const [moduleFilter, setModuleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = moduleFilter ? `?module=${encodeURIComponent(moduleFilter)}` : '';
      const [aRes, sRes] = await Promise.all([
        apiRequest<AuditRow[]>(`/audit-events${qs}`),
        apiRequest<SecurityRow[]>('/security-events')
      ]);
      setAuditRows(aRes);
      setSecRows(sRes);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load audit events.');
    } finally {
      setLoading(false);
    }
  }, [moduleFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Activity &amp; Security Audit Logs (ADM-AUD)</h1>
          <p>Backed by append-only PostgreSQL tables protected against UPDATE and DELETE mutations.</p>
        </div>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border)' }}
        >
          <option value="">All Modules</option>
          <option value="Identity">Identity</option>
          <option value="Students">Students</option>
          <option value="Admissions">Admissions</option>
          <option value="Attendance">Attendance</option>
          <option value="Examinations">Examinations</option>
          <option value="Results">Results</option>
          <option value="Fees & Finance">Fees &amp; Finance</option>
          <option value="Approvals">Approvals</option>
          <option value="Communication">Communication</option>
          <option value="School Settings">School Settings</option>
        </select>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && <LoadingState />}

      {!loading && (
        <div className="grid-2">
          <section className="card">
            <h3>Immutable Audit Events ({auditRows.length})</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor</th>
                    <th>Module</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {auditRows.map((a) => (
                    <tr key={a.id}>
                      <td>{new Date(a.occurred_at).toLocaleString()}</td>
                      <td>{a.actor_name ?? 'System'} ({a.actor_role})</td>
                      <td>{a.module}</td>
                      <td><strong>{a.action}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h3>Security Events ({secRows.length})</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Event</th>
                    <th>Severity</th>
                    <th>Actor</th>
                  </tr>
                </thead>
                <tbody>
                  {secRows.map((s) => (
                    <tr key={s.id}>
                      <td>{new Date(s.occurred_at).toLocaleString()}</td>
                      <td><strong>{s.event_type}</strong></td>
                      <td><span className={`badge ${s.severity === 'HIGH' || s.severity === 'CRITICAL' ? 'badge-danger' : 'badge-warning'}`}>{s.severity}</span></td>
                      <td>{s.actor_name ?? 'Anonymous / System'}</td>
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
