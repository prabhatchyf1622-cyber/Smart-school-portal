'use client';

import React, { useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { EmptyState, ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function StudentTimetablePage() {
  const [data, setData] = useState<{
    version: { title: string; state: string; published_at: string | null } | null;
    entries: Array<{
      id: string;
      day_of_week: number;
      period_label: string;
      starts_at: string;
      ends_at: string;
      subject_name: string;
      teacher_name: string;
      room: string;
    }>;
    substitutions: Array<{
      id: string;
      substitution_date: string;
      substitute_teacher_name: string;
      reason: string;
    }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<typeof data>('/timetable')
      .then(setData)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Failed to load timetable.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>My Published Timetable (CON-TT-S)</h1>
          <p>Read-only class schedule consumed from Centralized Timetable Management.</p>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {loading ? (
        <LoadingState />
      ) : !data?.version ? (
        <EmptyState title="No published timetable available" detail="Timetable entries appear here once published by administration." />
      ) : (
        <div className="grid-2">
          <section className="card">
            <h3>{data.version.title}</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Period</th>
                    <th>Subject</th>
                    <th>Teacher</th>
                    <th>Room</th>
                  </tr>
                </thead>
                <tbody>
                  {data.entries.map((e) => (
                    <tr key={e.id}>
                      <td>Day {e.day_of_week}</td>
                      <td>{e.period_label} ({e.starts_at}–{e.ends_at})</td>
                      <td><strong>{e.subject_name}</strong></td>
                      <td>{e.teacher_name}</td>
                      <td>{e.room}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h3>Temporary Substitutions</h3>
            {data.substitutions.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No active temporary teacher substitutions.</p>
            ) : (
              data.substitutions.map((s) => (
                <div key={s.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  {String(s.substitution_date).slice(0, 10)} &bull; Substitute: <strong>{s.substitute_teacher_name}</strong>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{s.reason}</div>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </PortalShell>
  );
}
