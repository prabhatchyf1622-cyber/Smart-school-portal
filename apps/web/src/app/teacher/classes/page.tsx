'use client';

import React, { useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function TeacherClassesPage() {
  const { me } = useAuth();
  const [students, setStudents] = useState<Array<{ id: string; student_number: string; display_name: string; class_name: string; section_name: string; roll_number: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<typeof students>('/students')
      .then((res) => setStudents(res))
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Failed to load assigned students.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>My Assigned Classes &amp; Sections (TCH-CLS)</h1>
          <p>Scoped strictly to classes, sections, and subjects assigned to you by school administration.</p>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      <section className="card">
        <h3>Assigned Scopes</h3>
        {me?.teacher_assignments.map((ta) => (
          <div key={ta.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13.5 }}>
            <strong>{ta.class_name} — Section {ta.section_name}</strong> &bull;{' '}
            <span className="badge badge-info">{ta.assignment_type}</span>{' '}
            {ta.subject_name ? `(${ta.subject_name})` : ''}
          </div>
        ))}
      </section>

      <section className="card">
        <h3>Students in My Assigned Sections ({students.length})</h3>
        {loading ? (
          <LoadingState />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Roll #</th>
                  <th>Name</th>
                  <th>Class / Section</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <td>{s.student_number}</td>
                    <td>{s.roll_number ?? '—'}</td>
                    <td><strong>{s.display_name}</strong></td>
                    <td>{s.class_name} - {s.section_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PortalShell>
  );
}
