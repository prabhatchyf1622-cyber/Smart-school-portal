'use client';

import React from 'react';
import { PortalShell } from '@/components/PortalShell';
import { UnifiedChatPanel } from '@/components/UnifiedChatPanel';

export default function TeacherCommunicationsPage() {
  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Teacher Communications (TCH-COM)</h1>
          <p>Authorized parent-teacher and student-teacher discussions plus call signaling.</p>
        </div>
      </div>
      <UnifiedChatPanel />
    </PortalShell>
  );
}
