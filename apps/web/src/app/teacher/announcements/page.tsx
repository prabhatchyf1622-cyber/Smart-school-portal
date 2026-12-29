'use client';

import React, { useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function TeacherAnnouncementsPage() {
  const [rows, setRows] = useState<Array<{ id: string; title: string; content: string; target_audience: string; published_at: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<typeof rows>('/announcements')
      .then(setRows)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Failed to load announcements.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>School Announcements (TCH-ANN)</h1>
          <p>Published notices targeted to Teachers and Staff.</p>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {loading ? (
        <LoadingState />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {rows.map((a) => (
            <section key={a.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0 }}>{a.title}</h3>
                <span className="badge badge-info">{a.target_audience}</span>
              </div>
              <p style={{ marginTop: 8, fontSize: 13.5 }}>{a.content}</p>
            </section>
          ))}
        </div>
      )}
    </PortalShell>
  );
}
