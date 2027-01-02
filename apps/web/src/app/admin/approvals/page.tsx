'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface ApprovalRow {
  id: string;
  category: string;
  summary: string;
  amount_involved: string | null;
  assigned_approver_role: string;
  state: string;
  version: number;
  requester_name: string;
  decision_remarks: string | null;
  created_at: string;
  history: Array<{ id: string; actor_name: string; action: string; remarks: string | null; occurred_at: string }>;
}

export default function ApprovalsPage() {
  const { me } = useAuth();
  const [rows, setRows] = useState<ApprovalRow[]>([]);
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ApprovalRow[]>('/approvals');
      setRows(res);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load approvals.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(row: ApprovalRow, decision: 'APPROVED' | 'REJECTED' | 'RETURNED') {
    setError(null);
    setFeedback(null);
    try {
      await apiRequest(`/approvals/${row.id}/decide`, {
        method: 'POST',
        body: {
          decision,
          remarks: remarksMap[row.id] ?? `${decision} after review`,
          expected_version: row.version
        }
      });
      setFeedback(`Request ${decision.toLowerCase()} and source record updated atomically.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Decision failed.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Approvals</h1>
          <p>Review and decide expense requests, fee concessions, and staff leave approvals with audit history.</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading && <LoadingState />}

      {!loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {rows.map((r) => {
            const canDecide =
              (r.state === 'PENDING' || r.state === 'RETURNED') &&
              (me?.user.role === 'DIRECTOR' || r.assigned_approver_role === 'ADMINISTRATOR');
            return (
              <section key={r.id} className="card" style={{ borderLeft: `4px solid ${r.state === 'APPROVED' ? 'var(--success)' : r.state === 'REJECTED' ? 'var(--danger)' : 'var(--amber)'}` }}>
                <div className="card-header-row" style={{ marginBottom: 6 }}>
                  <div>
                    <strong style={{ fontSize: 14.5 }}>{r.category.replace(/_/g, ' ')}</strong>
                    <span style={{ color: 'var(--ink-muted)', fontSize: 13 }}> &bull; Requested by {r.requester_name}</span>
                    {r.amount_involved && <span className="code-pill" style={{ marginLeft: 8 }}>₹{r.amount_involved}</span>}
                  </div>
                  <div className="table-actions">
                    <span className="badge badge-info">Authority: {r.assigned_approver_role}</span>
                    <span className={`badge ${r.state === 'APPROVED' ? 'badge-success' : r.state === 'REJECTED' ? 'badge-danger' : 'badge-warning'}`}>
                      {r.state}
                    </span>
                  </div>
                </div>
                <p style={{ margin: '4px 0 8px', fontSize: 13.5 }}>{r.summary}</p>

                {r.history.length > 0 && (
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 8 }}>
                    History:{' '}
                    {r.history.map((h) => `${h.action} by ${h.actor_name}`).join(' → ')}
                  </div>
                )}

                {(r.state === 'PENDING' || r.state === 'RETURNED') && (
                  <div className="table-actions">
                    <input
                      style={{ flex: 1, minWidth: 220, padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 13 }}
                      placeholder="Decision remarks..."
                      value={remarksMap[r.id] ?? ''}
                      onChange={(e) => setRemarksMap({ ...remarksMap, [r.id]: e.target.value })}
                    />
                    {canDecide ? (
                      <>
                        <button type="button" className="btn btn-sm btn-accent" onClick={() => void decide(r, 'APPROVED')}>Approve</button>
                        <button type="button" className="btn btn-sm" onClick={() => void decide(r, 'RETURNED')}>Return</button>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => void decide(r, 'REJECTED')}>Reject</button>
                      </>
                    ) : (
                      <span className="badge badge-warning">Requires Director Approval</span>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </PortalShell>
  );
}
