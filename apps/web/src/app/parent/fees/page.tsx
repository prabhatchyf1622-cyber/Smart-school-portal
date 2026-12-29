'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function ParentFeesPage() {
  const { selectedChildId } = useAuth();
  const [data, setData] = useState<{
    sandbox_notice: string;
    summary: { total_collected: number; total_pending: number; total_overdue: number } | null;
    fee_items: Array<{ id: string; category: string; amount: string; paid_amount: string; concession_amount: string; due_on: string; state: string }>;
    receipts: Array<{ id: string; receipt_number: string; amount: string; issued_at: string }>;
  } | null>(null);
  const [pendingIntent, setPendingIntent] = useState<{
    provider_reference: string;
    amount: number;
    sandbox_test_webhook_signature: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = selectedChildId ? `?student_id=${encodeURIComponent(selectedChildId)}` : '';
      setData(await apiRequest<typeof data>(`/fees${qs}`));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load fees.');
    } finally {
      setLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => { void load(); }, [load]);

  async function startSandboxIntent(feeItemId: string) {
    setError(null);
    const res = await apiRequest<typeof pendingIntent>('/payments/intents', {
      method: 'POST',
      body: { fee_item_id: feeItemId, provider: 'sandbox_pay' }
    });
    setPendingIntent(res);
    setFeedback('Sandbox payment intent started. Confirm via signed provider webhook below.');
    await load();
  }

  async function triggerSandboxWebhook(outcome: 'SUCCESSFUL' | 'FAILED') {
    if (!pendingIntent) return;
    await apiRequest('/payments/webhooks/sandbox_pay', {
      method: 'POST',
      headers: { 'x-sandbox-signature': pendingIntent.sandbox_test_webhook_signature },
      body: { provider_reference: pendingIntent.provider_reference, outcome }
    });
    setFeedback(
      outcome === 'SUCCESSFUL'
        ? 'Sandbox webhook confirmed payment and issued official receipt.'
        : 'Sandbox webhook recorded FAILED payment (not counted as paid).'
    );
    setPendingIntent(null);
    await load();
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Fees &amp; Receipts (CON-FEE-P)</h1>
          <p>{data?.sandbox_notice ?? 'Simulated Sandbox Checkout — No real payment processed.'}</p>
        </div>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading && <LoadingState />}

      {pendingIntent && (
        <section className="card" style={{ borderColor: 'var(--accent)' }}>
          <h3>Sandbox Payment Gateway Simulation</h3>
          <p style={{ fontSize: 13 }}>
            Reference: <code>{pendingIntent.provider_reference}</code> &bull; Amount: <strong>₹{pendingIntent.amount}</strong>
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-accent" onClick={() => void triggerSandboxWebhook('SUCCESSFUL')}>
              Simulate Signed Success Webhook
            </button>
          </div>
        </section>
      )}

      {data && (
        <>
          <div className="grid-3">
            <div className="card"><div className="stat-label">Paid</div><div className="stat-value">₹{data.summary?.total_collected ?? 0}</div></div>
            <div className="card"><div className="stat-label">Pending</div><div className="stat-value">₹{data.summary?.total_pending ?? 0}</div></div>
            <div className="card"><div className="stat-label">Overdue</div><div className="stat-value" style={{ color: 'var(--danger)' }}>₹{data.summary?.total_overdue ?? 0}</div></div>
          </div>
          <section className="card">
            <h3>Fee Obligations</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Category</th><th>Amount / Paid</th><th>Due On</th><th>State</th><th>Sandbox Action</th></tr></thead>
                <tbody>
                  {data.fee_items.map((fi) => {
                    const rem = Math.max(0, Number(fi.amount) - Number(fi.paid_amount) - Number(fi.concession_amount));
                    return (
                      <tr key={fi.id}>
                        <td><strong>{fi.category}</strong></td>
                        <td>₹{fi.amount} / Paid ₹{fi.paid_amount}</td>
                        <td>{String(fi.due_on).slice(0, 10)}</td>
                        <td><span className={`badge ${fi.state === 'PAID' ? 'badge-success' : 'badge-warning'}`}>{fi.state}</span></td>
                        <td>
                          {rem > 0 && (
                            <button type="button" className="btn btn-primary" onClick={() => void startSandboxIntent(fi.id)}>
                              Pay ₹{rem} (Sandbox)
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h3>Authoritative Receipts</h3>
            {data.receipts.map((r) => (
              <div key={r.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                <strong>{r.receipt_number}</strong> &bull; ₹{r.amount} &bull; {new Date(r.issued_at).toLocaleDateString()}
              </div>
            ))}
          </section>
        </>
      )}
    </PortalShell>
  );
}
