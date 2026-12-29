'use client';

import React, { useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { EmptyState, ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function StudentMaterialsPage() {
  const [rows, setRows] = useState<Array<{
    id: string;
    title: string;
    description: string | null;
    subject_name: string;
    teacher_name: string;
    class_name: string;
    section_name: string;
    file_id: string | null;
    published_at: string | null;
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<typeof rows>('/study-materials')
      .then(setRows)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Failed to load study materials.'))
      .finally(() => setLoading(false));
  }, []);

  async function openAttachment(fileId: string) {
    try {
      const signed = await apiRequest<{ download_path: string }>(`/files/${fileId}/access-url`);
      const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1').replace(/\/v1$/, '');
      window.open(`${apiBase}${signed.download_path}`, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to generate secure download link.');
    }
  }

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Study Materials (CON-MATERIAL-S)</h1>
          <p>Published learning materials authorized for your class, section, and subject scope.</p>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {loading ? (
        <LoadingState />
      ) : rows.length === 0 ? (
        <EmptyState title="No published study materials yet" detail="Materials appear here once your teachers publish them." />
      ) : (
        <div className="grid-2">
          {rows.map((m) => (
            <section key={m.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>{m.title}</h3>
                <span className="badge badge-info">{m.subject_name}</span>
              </div>
              {m.description && <p style={{ fontSize: 13.5, margin: '8px 0' }}>{m.description}</p>}
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: m.file_id ? 10 : 0 }}>
                {m.class_name} - {m.section_name} &bull; Teacher: {m.teacher_name}
              </div>
              {m.file_id && (
                <button type="button" className="btn btn-accent" onClick={() => void openAttachment(m.file_id!)}>
                  Download Secure Attachment
                </button>
              )}
            </section>
          ))}
        </div>
      )}
    </PortalShell>
  );
}
