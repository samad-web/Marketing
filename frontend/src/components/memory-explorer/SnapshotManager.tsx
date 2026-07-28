/**
 * Snapshot Manager — Create, restore, and compare memory snapshots
 * Phase 7: AI Memory Explorer
 */
import React, { useEffect, useState } from 'react';
import type { MemorySnapshot } from '../../lib/memoryApi';
import { getSnapshots, createSnapshot, restoreSnapshot, deleteSnapshot } from '../../lib/memoryApi';
import { Icon } from '../Icon';

interface SnapshotManagerProps {
  clientId: string;
}

export default function SnapshotManager({ clientId }: SnapshotManagerProps) {
  const [snapshots, setSnapshots] = useState<MemorySnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);
  const [descriptionInput, setDescriptionInput] = useState('');
  const [restoringSnapshotId, setRestoringSnapshotId] = useState<string | null>(null);

  useEffect(() => {
    fetchSnapshots();
  }, [clientId]);

  async function fetchSnapshots() {
    setLoading(true);
    try {
      const data = await getSnapshots(clientId);
      setSnapshots(data);
    } catch (error) {
      console.error('Failed to fetch snapshots', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateSnapshot() {
    if (!descriptionInput.trim()) return;
    setCreatingSnapshot(true);
    try {
      const snapshot = await createSnapshot(clientId, descriptionInput);
      setSnapshots([snapshot, ...snapshots]);
      setDescriptionInput('');
    } catch (error) {
      console.error('Failed to create snapshot', error);
    } finally {
      setCreatingSnapshot(false);
    }
  }

  async function handleRestore(snapshotId: string) {
    if (!confirm('Are you sure you want to restore this snapshot? This will affect all memories.')) return;
    setRestoringSnapshotId(snapshotId);
    try {
      await restoreSnapshot(clientId, snapshotId);
      await fetchSnapshots();
    } catch (error) {
      console.error('Failed to restore snapshot', error);
    } finally {
      setRestoringSnapshotId(null);
    }
  }

  async function handleDelete(snapshotId: string) {
    if (!confirm('Are you sure you want to delete this snapshot?')) return;
    try {
      await deleteSnapshot(clientId, snapshotId);
      setSnapshots(snapshots.filter(s => s.id !== snapshotId));
    } catch (error) {
      console.error('Failed to delete snapshot', error);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <label style={{ fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-tertiary)' }}>Create New Snapshot</label>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            placeholder="e.g., Before color change, Post Q4 review..."
            value={descriptionInput}
            onChange={(e) => setDescriptionInput(e.target.value)}
            style={{
              flex: 1,
              padding: '8px 10px',
              border: '1px solid var(--border-default)',
              borderRadius: '6px',
              background: 'var(--background-surface)',
              color: 'var(--text-primary)',
              fontSize: '13px',
            }}
          />
          <button
            onClick={handleCreateSnapshot}
            disabled={creatingSnapshot || !descriptionInput.trim()}
            style={{
              padding: '8px 16px',
              background: 'var(--brand-primary)',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 600,
              cursor: creatingSnapshot ? 'not-allowed' : 'pointer',
              opacity: creatingSnapshot || !descriptionInput.trim() ? 0.6 : 1,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
            }}
          >
            <Icon name="save" style={{ width: '14px', height: '14px' }} />
            Snapshot
          </button>
        </div>
      </div>

      {/* Snapshots List */}
      {loading ? (
        <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-tertiary)' }}>Loading snapshots...</div>
      ) : snapshots.length === 0 ? (
        <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
          <div>No snapshots yet</div>
          <div style={{ fontSize: '12px', marginTop: '4px' }}>Create a snapshot to save the current state of your memories</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {snapshots.map((snapshot) => (
            <div
              key={snapshot.id}
              style={{
                padding: '12px',
                background: 'var(--background-surface)',
                border: '1px solid var(--border-default)',
                borderRadius: '8px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{snapshot.description}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                  {snapshot.memoryCount} memories • {formatDate(new Date(snapshot.createdAt))} • Avg confidence {Math.round(snapshot.confidenceSnapshot.average * 100)}%
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flex: 'none' }}>
                <button
                  onClick={() => handleRestore(snapshot.id)}
                  disabled={restoringSnapshotId === snapshot.id}
                  title="Restore to this state"
                  style={{
                    padding: '6px 10px',
                    background: 'var(--background-secondary-subtle)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-default)',
                    borderRadius: '4px',
                    cursor: restoringSnapshotId === snapshot.id ? 'not-allowed' : 'pointer',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  {restoringSnapshotId === snapshot.id ? 'Restoring...' : 'Restore'}
                </button>
                <button
                  onClick={() => handleDelete(snapshot.id)}
                  title="Delete snapshot"
                  style={{
                    padding: '6px 10px',
                    background: 'transparent',
                    color: 'var(--status-error)',
                    border: '1px solid var(--status-error)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
