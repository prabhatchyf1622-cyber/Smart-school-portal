'use client';

import React from 'react';
import { PortalShell } from '@/components/PortalShell';
import { UnifiedChatPanel } from '@/components/UnifiedChatPanel';

export default function AdminCommunicationsPage() {
  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Communications</h1>
          <p>Authorized messaging between school leadership, teachers, parents, and students.</p>
        </div>
      </div>
      <UnifiedChatPanel />
    </PortalShell>
  );
}
