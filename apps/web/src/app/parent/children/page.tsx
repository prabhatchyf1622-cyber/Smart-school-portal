'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function ParentChildrenPage() {
  const { setSelectedChildId } = useAuth();
  const [children, setChildren] = useState<Array<{ link_id: string; student_id: string; student_number: string; display_name: string; class_name: string | null; section_name: string | null; relationship: string; link_state: string }>>([]);
  const [studentNumber, setStudentNumber] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setChildren(await apiRequest<typeof children>('/consumer/children'));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load linked children.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function requestLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/family-links', {
        method: 'POST',
        body: { student_number: studentNumber.trim(), relationship: 'PARENT' }
      });
      setStudentNumber('');
      setFeedback('Pending family link verification request submitted to school administration.');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to submit link request.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>My Children &amp; Family Linking (CON-CHILDREN)</h1>
          <p>Switch between active verified student profiles or request linking an additional child.</p>
        </div>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}
      {feedback && <div className="alert alert-info">{feedback}</div>}
      {loading ? <LoadingState /> : (
        <div className="grid-2">
          {children.map((c) => (
            <section key={c.link_id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0 }}>{c.display_name}</h3>
                <span className={`badge ${c.link_state === 'ACTIVE' ? 'badge-success' : 'badge-warning'}`}>{c.link_state}</span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                {c.student_number} &bull; {c.class_name ?? 'Unallocated'} {c.section_name ? `- Sec ${c.section_name}` : ''} &bull; {c.relationship}
              </p>
              {c.link_state === 'ACTIVE' && (
                <button type="button" className="btn btn-primary" onClick={() => setSelectedChildId(c.student_id)}>
                  Set Active Child Context
                </button>
              )}
            </section>
          ))}
        </div>
      )}

      <section className="card">
        <h3>Request Family Link Verification</h3>
        <form onSubmit={requestLink} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            required
            value={studentNumber}
            onChange={(e) => setStudentNumber(e.target.value)}
            placeholder="Official Student Number (e.g. STU-2026-003)"
            style={{ flex: 1, minWidth: 240, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <button type="submit" className="btn btn-accent">Request Link</button>
        </form>
      </section>
    </PortalShell>
  );
}
