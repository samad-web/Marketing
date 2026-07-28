/**
 * Memory Details — Detailed view and editor for a single memory
 * Phase 7: AI Memory Explorer
 */
import React, { useState } from 'react';
import type { BrandMemory } from '../../lib/memoryApi';
import { deleteMemory, editMemory, pinMemory, unpinMemory, MEMORY_SOURCE_LABELS } from '../../lib/memoryApi';
import { StatusPill } from '../ui';
import { Icon } from '../Icon';

interface MemoryDetailsProps {
  memory: BrandMemory | null;
  onClose: () => void;
  onUpdate: (memory: BrandMemory) => void;
  onDelete: (memoryId: string) => void;
}

export default function MemoryDetails({ memory, onClose, onUpdate, onDelete }: MemoryDetailsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedValue, setEditedValue] = useState(memory?.value || '');
  const [editedConfidence, setEditedConfidence] = useState(memory?.confidenceScore || 0.5);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!memory) {
    return (
      <div style={{
        position: 'fixed',
        right: 0,
        top: 0,
        width: '400px',
        height: '100vh',
        background: 'var(--background-surface)',
        borderLeft: '1px solid var(--border-default)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-tertiary)',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '14px' }}>Select a memory to view details</div>
        </div>
      </div>
    );
  }

  const confidencePercentage = Math.round(memory.confidenceScore * 100);
  const createdDate = new Date(memory.createdAt);
  const lastUsed = memory.lastUsedAt ? new Date(memory.lastUsedAt) : null;

  const handleSave = async () => {
    if (!editedValue.trim()) return;
    setSaving(true);
    try {
      const updated = await editMemory(memory.id, editedValue, editedConfidence);
      onUpdate(updated);
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to update memory', error);
    } finally {
      setSaving(false);
    }
  };

  const handlePin = async () => {
    try {
      const updated = memory.isPinned
        ? await unpinMemory(memory.id)
        : await pinMemory(memory.id);
      onUpdate(updated);
    } catch (error) {
      console.error('Failed to toggle pin', error);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this memory?')) return;
    setDeleting(true);
    try {
      await deleteMemory(memory.id);
      onDelete(memory.id);
    } catch (error) {
      console.error('Failed to delete memory', error);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      right: 0,
      top: 0,
      width: '400px',
      height: '100vh',
      background: 'var(--background-surface)',
      borderLeft: '1px solid var(--border-default)',
      display: 'flex',
      flexDirection: 'column',
      boxShadow: 'var(--shadow-lg)',
      zIndex: 100,
      overflowY: 'auto',
    }}>
      {/* Header */}
      <div style={{ padding: '16px', borderBottom: '1px solid var(--border-default)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: 'none' }}>
        <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>Memory Details</h2>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--text-tertiary)',
            width: '32px',
            height: '32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '6px',
            transition: 'all 150ms ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--background-secondary-subtle)';
            e.currentTarget.style.color = 'var(--text-secondary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'none';
            e.currentTarget.style.color = 'var(--text-tertiary)';
          }}
        >
          <Icon name="x" style={{ width: '18px', height: '18px' }} />
        </button>
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px', overflow: 'auto' }}>
        {/* Value Section */}
        <div>
          <div style={{ fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-tertiary)', marginBottom: '8px' }}>Value</div>
          {isEditing ? (
            <textarea
              value={editedValue}
              onChange={(e) => setEditedValue(e.target.value)}
              style={{
                width: '100%',
                minHeight: '100px',
                padding: '10px',
                border: '1px solid var(--border-focus)',
                borderRadius: '6px',
                background: 'var(--background-secondary-subtle)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                fontFamily: 'var(--font-mono)',
                resize: 'vertical',
              }}
            />
          ) : (
            <div style={{ padding: '10px', background: 'var(--background-secondary-subtle)', borderRadius: '6px', color: 'var(--text-primary)', fontSize: '13px', fontFamily: 'var(--font-mono)', wordBreak: 'break-word', minHeight: '60px', display: 'flex', alignItems: 'center' }}>
              {memory.value}
            </div>
          )}
        </div>

        {/* Metadata */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <MetadataRow label="Type" value={memory.memoryType} />
          <MetadataRow label="Source" value={MEMORY_SOURCE_LABELS[memory.source]} />
          <MetadataRow label="Status" value={memory.isActive ? 'Active' : 'Inactive'} />
          <MetadataRow label="Created" value={formatDate(createdDate)} />
          {lastUsed && <MetadataRow label="Last Used" value={formatDistanceToNow(lastUsed)} />}
          <MetadataRow label="Usage Count" value={`${memory.usageCount}x`} />
        </div>

        {/* Confidence Section */}
        <div>
          <div style={{ fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-tertiary)', marginBottom: '8px' }}>
            Confidence: {Math.round(editedConfidence * 100)}%
          </div>
          {isEditing ? (
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={editedConfidence}
              onChange={(e) => setEditedConfidence(parseFloat(e.target.value))}
              style={{ width: '100%' }}
            />
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ flex: 1, height: '8px', background: 'var(--background-secondary-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${confidencePercentage}%`, background: getConfidenceColor(memory.confidenceScore), transition: 'width 150ms ease' }} />
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', minWidth: '40px', textAlign: 'right' }}>
                {confidencePercentage}%
              </div>
            </div>
          )}
        </div>

        {/* Version History */}
        {memory.metadata?.versions && (
          <div>
            <div style={{ fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--text-tertiary)', marginBottom: '8px' }}>Version History</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {memory.metadata.versions.slice(0, 3).map((v: any, i: number) => (
                <div key={i} style={{ fontSize: '12px', padding: '8px', background: 'var(--background-secondary-subtle)', borderRadius: '4px', color: 'var(--text-secondary)' }}>
                  <div>v{v.version} • {formatDate(new Date(v.createdAt))}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>{v.value}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer - Actions */}
      <div style={{ padding: '16px', borderTop: '1px solid var(--border-default)', display: 'flex', flexDirection: 'column', gap: '8px', flex: 'none' }}>
        {isEditing ? (
          <>
            <button
              onClick={handleSave}
              disabled={saving}
              style={{
                width: '100%',
                padding: '10px',
                background: 'var(--brand-primary)',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 600,
                cursor: saving ? 'not-allowed' : 'pointer',
                opacity: saving ? 0.6 : 1,
              }}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              onClick={() => {
                setIsEditing(false);
                setEditedValue(memory.value);
                setEditedConfidence(memory.confidenceScore);
              }}
              style={{
                width: '100%',
                padding: '10px',
                background: 'var(--background-secondary-subtle)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-default)',
                borderRadius: '6px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => setIsEditing(true)}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: 'var(--background-secondary-subtle)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '6px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Icon name="edit" style={{ width: '14px', height: '14px' }} />
                Edit
              </button>
              <button
                onClick={handlePin}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: memory.isPinned ? 'var(--status-success)' : 'var(--background-secondary-subtle)',
                  color: memory.isPinned ? 'white' : 'var(--text-primary)',
                  border: `1px solid ${memory.isPinned ? 'var(--status-success)' : 'var(--border-default)'}`,
                  borderRadius: '6px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Icon name="pin" style={{ width: '14px', height: '14px' }} />
                Pin
              </button>
            </div>
            <button
              onClick={handleDelete}
              disabled={deleting}
              style={{
                width: '100%',
                padding: '10px',
                background: 'var(--status-error)',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 600,
                cursor: deleting ? 'not-allowed' : 'pointer',
                opacity: deleting ? 0.6 : 1,
              }}
            >
              {deleting ? 'Deleting...' : 'Delete Memory'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function MetadataRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--border-default)' }}>
      <span style={{ fontSize: '12px', color: 'var(--text-tertiary)', fontWeight: 500 }}>{label}</span>
      <span style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: 500 }}>{value}</span>
    </div>
  );
}

function getConfidenceColor(score: number): string {
  if (score >= 0.9) return 'var(--status-success)';
  if (score >= 0.7) return '#10b981';
  if (score >= 0.5) return 'var(--status-warning)';
  if (score >= 0.3) return '#f97316';
  return 'var(--status-error)';
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDistanceToNow(date: Date): string {
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}
