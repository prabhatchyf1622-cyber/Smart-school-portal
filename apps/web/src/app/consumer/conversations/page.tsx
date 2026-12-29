'use client';
import React from 'react';
import { PortalShell } from '@/components/PortalShell';
import { UnifiedChatPanel } from '@/components/UnifiedChatPanel';

export default function ConsumerConversationsPage() {
  return (
    <PortalShell>
      <div className="page-header">
        <div>
          <h1>Messages &amp; Call Requests (CON-COMM)</h1>
          <p>Moderated school communication channels. Direct consumer-to-consumer messaging is prohibited.</p>
        </div>
      </div>
      <UnifiedChatPanel />
    </PortalShell>
  );
}
