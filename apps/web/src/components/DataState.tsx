'use client';

import React from 'react';

export function LoadingState({ label = 'Loading authoritative school records...' }: { label?: string }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: 28, color: 'var(--ink-muted)' }}>
      {label}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="alert alert-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: 24 }}>
      <strong>{title}</strong>
      {detail && <p style={{ margin: '6px 0 0', color: 'var(--ink-muted)', fontSize: 13 }}>{detail}</p>}
    </div>
  );
}
