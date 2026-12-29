'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface FinanceOverview {
  sandbox_notice: string;
  summary: { total_collected: number; total_pending: number; total_overdue: number };
  fee_items: Array<{
    id: string;
    student_id: string;
    student_name: string;
    student_number: string;
    category: string;
    amount: string;
    paid_amount: string;
    concession_amount: string;
    due_on: string;
    state: string;
  }>;
  payments: Array<{
    id: string;
    provider_reference: string;
    student_name: string;
    amount: string;
    payment_method: string;
    state: string;
    is_sandbox: boolean;
  }>;
  receipts: Array<{ id: string; receipt_number: string; student_name: string; amount: string; issued_at: string }>;
  fee_structures?: Array<{ id: string; category: string; amount: string; frequency: string; class_name: string | null }>;
}

export default function FeesFinancePage() {
  const { me } = useAuth();
  const [data, setData] = useState<FinanceOverview | null>(null);
  const [expenses, setExpenses] = useState<Array<{ id: string; category: string; amount: string; expense_date: string; state: string; description: string }>>([]);
  const [concessions, setConcessions] = useState<Array<{ id: string; request_type: string; student_name: string; fee_category: string; amount: string; reason: string; state: string }>>([]);
  const [students, setStudents] = useState<Array<{ id: string; display_name: string; student_number: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [structForm, setStructForm] = useState({ category: 'Tuition Fee', amount: 12000, frequency: 'QUARTERLY' });
  const [concForm, setConcForm] = useState({ fee_item_id: '', request_type: 'CONCESSION' as 'CONCESSION' | 'REFUND', amount: 1000, reason: '' });

  const [feeForm, setFeeForm] = useState({
    student_id: '',
    category: 'Term 2 Tuition Fee',
    amount: 8000,
    due_on: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  });
  const [expForm, setExpForm] = useState({
    category: 'Library Books',
    amount: 3200,
    expense_date: new Date().toISOString().slice(0, 10),
    description: 'Reference books for Class 6-7'
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [feeRes, expRes, stuRes, concRes] = await Promise.all([
        apiRequest<FinanceOverview>('/fees'),
        apiRequest<typeof expenses>('/expenses'),
        apiRequest<typeof students>('/students'),
        apiRequest<typeof concessions>('/fees/concessions-refunds').catch(() => [])
      ]);
      setData(feeRes);
      setExpenses(expRes);
      setStudents(stuRes);
      setConcessions(concRes);
      if (stuRes[0] && !feeForm.student_id) setFeeForm((p) => ({ ...p, student_id: stuRes[0]!.id }));
      if (feeRes.fee_items[0] && !concForm.fee_item_id) setConcForm((p) => ({ ...p, fee_item_id: feeRes.fee_items[0]!.id }));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load financial records.');
    } finally {
      setLoading(false);
    }
  }, [feeForm.student_id, concForm.fee_item_id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreateFeeItem(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/fees/items', {
      method: 'POST',
      body: { ...feeForm, amount: Number(feeForm.amount), session_id: me?.active_academic_session?.id }
    });
    setFeedback('Student fee obligation assigned.');
    await load();
  }

  async function handleCollect(feeItemId: string, remaining: number, outcome: 'SUCCESSFUL' | 'FAILED') {
    setError(null);
    try {
      const res = await apiRequest<{ counted_as_collected: boolean; receipt: { receipt_number: string } | null }>(
        '/fees/collect',
        {
          method: 'POST',
          headers: { 'Idempotency-Key': `web-col-${feeItemId}-${outcome}-${Date.now()}` },
          body: {
            fee_item_id: feeItemId,
            amount: remaining,
            payment_method: 'CARD_SANDBOX',
            simulate_outcome: outcome
          }
        }
      );
      setFeedback(
        res.counted_as_collected
          ? `Sandbox payment confirmed & receipt ${res.receipt?.receipt_number} issued.`
          : 'Simulated FAILED transaction logged; NOT counted as collected.'
      );
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Payment action failed.');
    }
  }

  async function handleCreateExpense(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/expenses', {
      method: 'POST',
      body: { ...expForm, amount: Number(expForm.amount) }
    });
    setFeedback('Expense recorded and routed to Approvals per financial threshold.');
    await load();
  }

  async function handleCreateStructure(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/fees/structures', {
      method: 'POST',
      body: { ...structForm, amount: Number(structForm.amount), session_id: me?.active_academic_session?.id }
    });
    setFeedback('Fee structure created in C1.');
    await load();
  }

  async function handleRequestConcession(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/fees/concessions-refunds', {
        method: 'POST',
        body: { ...concForm, amount: Number(concForm.amount) }
      });
      setConcForm((p) => ({ ...p, reason: '' }));
      setFeedback('Concession/refund request submitted to Approvals workflow (C6).');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Concession/refund request failed.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Fees &amp; Finance Management (ADM-FIN)</h1>
          <p>{data?.sandbox_notice ?? 'Sandbox Payment Adapter Mode — No real money transferred.'}</p>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading && <LoadingState />}

      {data && (
        <>
          <div className="grid-3">
            <div className="card">
              <div className="stat-label">Collected (Successful Only)</div>
              <div className="stat-value">₹{data.summary.total_collected}</div>
            </div>
            <div className="card">
              <div className="stat-label">Pending Fees</div>
              <div className="stat-value">₹{data.summary.total_pending}</div>
            </div>
            <div className="card">
              <div className="stat-label">Overdue Fees</div>
              <div className="stat-value" style={{ color: 'var(--danger)' }}>₹{data.summary.total_overdue}</div>
            </div>
          </div>

          <div className="grid-2">
            <section className="card">
              <h3>Assign Student Fee Obligation (C2)</h3>
              <form onSubmit={handleCreateFeeItem} className="form-grid">
                <div className="field">
                  <label>Student</label>
                  <select value={feeForm.student_id} onChange={(e) => setFeeForm({ ...feeForm, student_id: e.target.value })}>
                    {students.map((s) => <option key={s.id} value={s.id}>{s.display_name} ({s.student_number})</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Category</label>
                  <input required value={feeForm.category} onChange={(e) => setFeeForm({ ...feeForm, category: e.target.value })} />
                </div>
                <div className="field">
                  <label>Amount (₹)</label>
                  <input type="number" required value={feeForm.amount} onChange={(e) => setFeeForm({ ...feeForm, amount: Number(e.target.value) })} />
                </div>
                <div className="field">
                  <label>Due Date</label>
                  <input type="date" required value={feeForm.due_on} onChange={(e) => setFeeForm({ ...feeForm, due_on: e.target.value })} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="submit" className="btn btn-primary">Create Fee Item</button>
                </div>
              </form>
            </section>

            <section className="card">
              <h3>Record School Expense (C7)</h3>
              <form onSubmit={handleCreateExpense} className="form-grid">
                <div className="field">
                  <label>Category</label>
                  <input required value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} />
                </div>
                <div className="field">
                  <label>Amount (₹)</label>
                  <input type="number" required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })} />
                </div>
                <div className="field">
                  <label>Description</label>
                  <input required value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="submit" className="btn">Submit Expense for Approval</button>
                </div>
              </form>
            </section>
          </div>

          <section className="card">
            <h3>Student Fee Items &amp; Sandbox Collection (C3/C5)</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Category</th>
                    <th>Amount / Paid / Concession</th>
                    <th>Due On</th>
                    <th>State</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.fee_items.map((fi) => {
                    const rem = Math.max(0, Number(fi.amount) - Number(fi.paid_amount) - Number(fi.concession_amount));
                    return (
                      <tr key={fi.id}>
                        <td><strong>{fi.student_name}</strong> ({fi.student_number})</td>
                        <td>{fi.category}</td>
                        <td>₹{fi.amount} / Paid ₹{fi.paid_amount} / Conc ₹{fi.concession_amount}</td>
                        <td>{String(fi.due_on).slice(0, 10)}</td>
                        <td><span className={`badge ${fi.state === 'PAID' ? 'badge-success' : fi.state === 'OVERDUE' ? 'badge-danger' : 'badge-warning'}`}>{fi.state}</span></td>
                        <td style={{ display: 'flex', gap: 6 }}>
                          {rem > 0 && (
                            <>
                              <button type="button" className="btn btn-accent" onClick={() => void handleCollect(fi.id, rem, 'SUCCESSFUL')}>
                                Collect (Sandbox Success)
                              </button>
                              <button type="button" className="btn" onClick={() => void handleCollect(fi.id, rem, 'FAILED')}>
                                Simulate Failed
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid-2">
            <section className="card">
              <h3>Receipts (C4)</h3>
              {data.receipts.map((r) => (
                <div key={r.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <strong>{r.receipt_number}</strong> &bull; {r.student_name} &bull; ₹{r.amount}
                </div>
              ))}
            </section>
            <section className="card">
              <h3>Expenses ({expenses.length})</h3>
              {expenses.map((ex) => (
                <div key={ex.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <strong>{ex.category}</strong> (₹{ex.amount}) &bull; <span className="badge">{ex.state}</span>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{ex.description}</div>
                </div>
              ))}
            </section>
          </div>

          <div className="grid-2">
            <section className="card">
              <h3>Fee Structures (C1)</h3>
              <form onSubmit={handleCreateStructure} className="form-grid" style={{ marginBottom: 10 }}>
                <div className="field"><label>Category</label><input required value={structForm.category} onChange={(e) => setStructForm({ ...structForm, category: e.target.value })} /></div>
                <div className="field"><label>Amount (₹)</label><input type="number" required value={structForm.amount} onChange={(e) => setStructForm({ ...structForm, amount: Number(e.target.value) })} /></div>
                <div className="field"><label>Frequency</label><select value={structForm.frequency} onChange={(e) => setStructForm({ ...structForm, frequency: e.target.value })}><option value="MONTHLY">Monthly</option><option value="QUARTERLY">Quarterly</option><option value="ANNUAL">Annual</option></select></div>
                <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn btn-primary">Add Fee Structure</button></div>
              </form>
              {(data.fee_structures ?? []).map((fs) => (
                <div key={fs.id} style={{ padding: '4px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
                  <strong>{fs.category}</strong> &bull; ₹{fs.amount} ({fs.frequency}) {fs.class_name ? `• ${fs.class_name}` : ''}
                </div>
              ))}
            </section>

            <section className="card">
              <h3>Concessions &amp; Refunds (C6)</h3>
              <form onSubmit={handleRequestConcession} className="form-grid" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label>Fee Item</label>
                  <select value={concForm.fee_item_id} onChange={(e) => setConcForm({ ...concForm, fee_item_id: e.target.value })}>
                    {data.fee_items.map((fi) => <option key={fi.id} value={fi.id}>{fi.student_name} — {fi.category} (₹{fi.amount})</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Type</label>
                  <select value={concForm.request_type} onChange={(e) => setConcForm({ ...concForm, request_type: e.target.value as 'CONCESSION' | 'REFUND' })}>
                    <option value="CONCESSION">Concession</option>
                    <option value="REFUND">Refund</option>
                  </select>
                </div>
                <div className="field"><label>Amount (₹)</label><input type="number" required value={concForm.amount} onChange={(e) => setConcForm({ ...concForm, amount: Number(e.target.value) })} /></div>
                <div className="field"><label>Reason</label><input required value={concForm.reason} onChange={(e) => setConcForm({ ...concForm, reason: e.target.value })} /></div>
                <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn">Submit for Approval</button></div>
              </form>
              {concessions.map((c) => (
                <div key={c.id} style={{ padding: '4px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
                  <strong>{c.request_type}</strong> ₹{c.amount} &bull; {c.student_name} <span className="badge">{c.state}</span>
                </div>
              ))}
            </section>
          </div>

          <section className="card">
            <h3>Sandbox Payment Transactions Log ({data.payments.length})</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Reference</th><th>Student</th><th>Method</th><th>Amount</th><th>State</th></tr></thead>
                <tbody>
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td><code>{p.provider_reference}</code></td>
                      <td>{p.student_name}</td>
                      <td>{p.payment_method} {p.is_sandbox ? '(SANDBOX)' : ''}</td>
                      <td>₹{p.amount}</td>
                      <td><span className={`badge ${p.state === 'SUCCESSFUL' ? 'badge-success' : p.state === 'FAILED' ? 'badge-danger' : 'badge-warning'}`}>{p.state}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </PortalShell>
  );
}
