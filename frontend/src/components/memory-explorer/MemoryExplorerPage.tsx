/**
 * Memory Explorer Page — Router wrapper
 * Phase 7: AI Memory Explorer
 */
import React from 'react';
import { useParams } from 'react-router-dom';
import MemoryExplorer from './MemoryExplorer';

export default function MemoryExplorerPage() {
  const { clientId } = useParams<{ clientId: string }>();

  if (!clientId) {
    return <div style={{ padding: '32px', textAlign: 'center', color: 'var(--status-error)' }}>Client ID not found</div>;
  }

  return <MemoryExplorer clientId={clientId} />;
}
