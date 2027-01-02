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
          <h1>Activity &amp; Security Logs</h1>
          <p>Read-only chronological record of administrative actions and account security events.</p>
        </div>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid var(--border)', background: '#ffffff', fontSize: 13 }}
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="card">
            <div className="card-header-row">
              <h3 style={{ margin: 0 }}>Immutable Audit Events ({auditRows.length})</h3>
              <span className="badge badge-success">Verified Append-Only</span>
            </div>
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
                      <td className="cell-nowrap" style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        {new Date(a.occurred_at).toLocaleString()}
                      </td>
                      <td className="cell-nowrap">
                        <strong>{a.actor_name ?? 'System'}</strong>{' '}
                        {a.actor_role && <span className="badge">{a.actor_role}</span>}
                      </td>
                      <td className="cell-nowrap">
                        <span className="badge badge-info">{a.module}</span>
                      </td>
                      <td>
                        <span className="code-pill">{a.action}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <div className="card-header-row">
              <h3 style={{ margin: 0 }}>Security Events ({secRows.length})</h3>
              <span className="badge badge-warning">Access Monitoring</span>
            </div>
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
                      <td className="cell-nowrap" style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        {new Date(s.occurred_at).toLocaleString()}
                      </td>
                      <td>
                        <span className="code-pill">{s.event_type}</span>
                      </td>
                      <td className="cell-nowrap">
                        <span className={`badge ${s.severity === 'HIGH' || s.severity === 'CRITICAL' ? 'badge-danger' : 'badge-warning'}`}>
                          {s.severity}
                        </span>
                      </td>
                      <td className="cell-nowrap">{s.actor_name ?? 'Anonymous / System'}</td>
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
