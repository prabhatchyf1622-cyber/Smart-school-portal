'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

interface ConsolidatedReport {
  session_id: string;
  generated_at: string;
  school_overview: {
    active_students: number;
    active_staff: number;
    active_classes: number;
    active_sections: number;
  };
  financial_summary: {
    total_collected: string;
    total_outstanding: string;
    approved_expenses: string;
  };
  academic_performance: Array<{
    examination_name: string;
    total_results: number;
    published_count: number;
    average_percentage: string;
  }>;
  exceptions: Array<{
    exception_type: string;
    module: string;
    record_id: string;
    description: string;
  }>;
  report_history: Array<{
    id: string;
    report_type: string;
    requested_by_name: string;
    status: string;
    row_count: number;
    created_at: string;
  }>;
}

export default function ReportsAnalyticsPage() {
  const [data, setData] = useState<ConsolidatedReport | null>(null);
  const [csvPreview, setCsvPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ConsolidatedReport>('/reports/consolidated');
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleExport(type: 'STUDENTS' | 'FEES' | 'EXCEPTIONS') {
    const res = await apiRequest<{ csv: string }>(`/reports/export?type=${type}&format=json`);
    setCsvPreview(res.csv);
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Reports &amp; Analytics</h1>
          <p>Institution-wide summaries, academic performance, exception alerts, and CSV exports.</p>
        </div>
        <div className="table-actions">
          <button type="button" className="btn btn-sm" onClick={() => void handleExport('STUDENTS')}>
            Export Students CSV
          </button>
          <button type="button" className="btn btn-sm" onClick={() => void handleExport('FEES')}>
            Export Fees CSV
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => void handleExport('EXCEPTIONS')}>
            Export Exceptions CSV
          </button>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && <LoadingState />}

      {csvPreview && (
        <section className="card">
          <div className="card-header-row">
            <h3 style={{ margin: 0 }}>CSV Export Output</h3>
            <button type="button" className="btn btn-sm" onClick={() => setCsvPreview(null)}>
              Close
            </button>
          </div>
          <pre style={{ background: 'var(--surface-muted)', padding: 12, borderRadius: 8, overflowX: 'auto', fontSize: 12 }}>
            {csvPreview}
          </pre>
        </section>
      )}

      {data && (
        <>
          <div className="grid-4">
            <div className="card kpi-blue">
              <div className="stat-label">Active Students</div>
              <div className="stat-value">{data.school_overview.active_students}</div>
            </div>
            <div className="card kpi-violet">
              <div className="stat-label">Active Staff</div>
              <div className="stat-value">{data.school_overview.active_staff}</div>
            </div>
            <div className="card kpi-emerald">
              <div className="stat-label">Collected Fees</div>
              <div className="stat-value">₹{data.financial_summary.total_collected}</div>
            </div>
            <div className="card kpi-amber">
              <div className="stat-label">Outstanding Fees</div>
              <div className="stat-value">₹{data.financial_summary.total_outstanding}</div>
            </div>
          </div>

          <section className="card">
            <h3>Exception &amp; Incomplete-Record Alerts ({data.exceptions.length})</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Owning Module</th>
                    <th>Issue Flag (Read-Only)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.exceptions.map((ex, i) => (
                    <tr key={`${ex.record_id}-${i}`}>
                      <td className="cell-nowrap"><span className="badge badge-warning">{ex.exception_type}</span></td>
                      <td className="cell-nowrap">{ex.module}</td>
                      <td>{ex.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid-2">
            <section className="card">
              <h3>Academic Performance Summary</h3>
              {data.academic_performance.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>No published exam summaries yet.</p>
              ) : (
                data.academic_performance.map((ap) => (
                  <div key={ap.examination_name} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                    <strong>{ap.examination_name}</strong> &bull; Avg: {ap.average_percentage}% ({ap.published_count}/{ap.total_results} published)
                  </div>
                ))
              )}
            </section>
            <section className="card">
              <h3>Generated Report History</h3>
              {data.report_history.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>No report exports logged yet.</p>
              ) : (
                data.report_history.map((rh) => (
                  <div key={rh.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
                    <strong>{rh.report_type}</strong> &bull; {rh.requested_by_name} &bull;{' '}
                    {new Date(rh.created_at).toLocaleString()}
                  </div>
                ))
              )}
            </section>
          </div>
        </>
      )}
    </PortalShell>
  );
}
