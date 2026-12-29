'use client';

import React, { useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function TeacherTimetablePage() {
  const [data, setData] = useState<{
    version: { title: string; state: string } | null;
    entries: Array<{ id: string; day_of_week: number; period_label: string; starts_at: string; ends_at: string; class_name: string; section_name: string; subject_name: string; room: string }>;
    substitutions: Array<{ id: string; substitution_date: string; substitute_teacher_name: string; reason: string }>;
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
          <h1>My Timetable (TCH-TT)</h1>
          <p>Read-only view sourced directly from Centralized Timetable Management.</p>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {loading && <LoadingState />}

      {data && (
        <div className="grid-2">
          <section className="card">
            <h3>{data.version?.title ?? 'Published Timetable'}</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Period</th>
                    <th>Class / Section</th>
                    <th>Subject</th>
                    <th>Room</th>
                  </tr>
                </thead>
                <tbody>
                  {data.entries.map((e) => (
                    <tr key={e.id}>
                      <td>Day {e.day_of_week}</td>
                      <td>{e.period_label} ({e.starts_at}–{e.ends_at})</td>
                      <td>{e.class_name} - {e.section_name}</td>
                      <td>{e.subject_name}</td>
                      <td>{e.room}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h3>Active Teacher Substitutions</h3>
            {data.substitutions.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No active substitutions.</p>
            ) : (
              data.substitutions.map((s) => (
                <div key={s.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  {String(s.substitution_date).slice(0, 10)} &bull; Substitute: <strong>{s.substitute_teacher_name}</strong> ({s.reason})
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </PortalShell>
  );
}
