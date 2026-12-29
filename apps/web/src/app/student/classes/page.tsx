'use client';

import React, { useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { ErrorState, LoadingState } from '@/components/DataState';
import { PortalShell } from '@/components/PortalShell';

export default function StudentClassesPage() {
  const { me } = useAuth();
  const [homeData, setHomeData] = useState<{
    student: {
      display_name: string;
      student_number: string;
      class_name: string | null;
      section_name: string | null;
      session_name: string | null;
      class_teacher_name: string | null;
    } | null;
    timetable_preview?: Array<{ subject_name: string; teacher_name: string }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<typeof homeData>('/consumer/home')
      .then(setHomeData)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Failed to load class context.'))
      .finally(() => setLoading(false));
  }, []);

  const uniqueSubjects = Array.from(
    new Map(
      (homeData?.timetable_preview ?? []).map((t) => [t.subject_name, t.teacher_name])
    ).entries()
  );

  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>My Classes &amp; Subjects (CON-CLASS-S)</h1>
          <p>Read-only class allocation sourced from Classes &amp; Sections and Centralized Timetable.</p>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {loading && <LoadingState />}

      {homeData?.student && (
        <div className="grid-2">
          <section className="card">
            <h3>Current Official Allocation</h3>
            <p><strong>Student:</strong> {homeData.student.display_name} ({homeData.student.student_number})</p>
            <p><strong>Academic Session:</strong> {homeData.student.session_name ?? me?.active_academic_session?.name ?? '—'}</p>
            <p><strong>Class &amp; Section:</strong> {homeData.student.class_name ?? 'Unallocated'} — Section {homeData.student.section_name ?? '—'}</p>
            <p><strong>Class Teacher:</strong> {homeData.student.class_teacher_name ?? 'Unassigned'}</p>
            <div className="alert alert-info" style={{ fontSize: 12.5 }}>
              Students cannot modify official class, section, or subject allocations. Contact administration for placement updates.
            </div>
          </section>

          <section className="card">
            <h3>Enrolled Subjects</h3>
            {uniqueSubjects.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No published timetable subject entries yet.</p>
            ) : (
              uniqueSubjects.map(([subject, teacher]) => (
                <div key={subject} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 13.5 }}>
                  <strong>{subject}</strong>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Teacher: {teacher}</div>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </PortalShell>
  );
}
