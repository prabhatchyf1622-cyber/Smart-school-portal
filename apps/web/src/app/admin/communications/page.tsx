'use client';

import React from 'react';
import { PortalShell } from '@/components/PortalShell';
import { UnifiedChatPanel } from '@/components/UnifiedChatPanel';

export default function AdminCommunicationsPage() {
  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Unified Communications &amp; Moderation (ADM-COM)</h1>
          <p>Authorized parent, student, and staff conversations with moderation queue and call signaling.</p>
        </div>
      </div>
      <UnifiedChatPanel />
    </PortalShell>
  );
}
