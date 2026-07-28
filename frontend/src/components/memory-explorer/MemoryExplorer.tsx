/**
 * Memory Explorer — Complete AI Memory management interface
 * Phase 7: AI Memory Explorer
 */
import React, { useState } from 'react';
import type { BrandMemory } from '../../lib/memoryApi';
import MemoryDashboard from './MemoryDashboard';
import MemoryList from './MemoryList';
import MemoryDetails from './MemoryDetails';
import SnapshotManager from './SnapshotManager';
import { PageHead, Segmented } from '../ui';
import { Icon } from '../Icon';

interface MemoryExplorerProps {
  clientId: string;
}

type TabType = 'overview' | 'memories' | 'snapshots';

export default function MemoryExplorer({ clientId }: MemoryExplorerProps) {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [selectedMemory, setSelectedMemory] = useState<BrandMemory | null>(null);

  const handleMemoryUpdate = (updatedMemory: BrandMemory) => {
    setSelectedMemory(updatedMemory);
  };

  const handleMemoryDelete = (memoryId: string) => {
    if (selectedMemory?.id === memoryId) {
      setSelectedMemory(null);
    }
  };

  const tabOptions: Array<{ value: TabType; label: string }> = [
    { value: 'overview', label: 'Overview' },
    { value: 'memories', label: 'All Memories' },
    { value: 'snapshots', label: 'Snapshots' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingRight: selectedMemory ? '416px' : '0', transition: 'padding-right 150ms ease' }}>
      {/* Page Header */}
      <PageHead
        title="AI Brand Memory"
        sub="Manage all memories learned from successful generations. Approve, reject, edit, or pin memories to shape future outputs."
        actions={
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <a
              href="#"
              style={{
                padding: '8px 12px',
                background: 'var(--background-secondary-subtle)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-default)',
                borderRadius: '6px',
                textDecoration: 'none',
                fontSize: '13px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <Icon name="help-circle" style={{ width: '14px', height: '14px' }} />
              Help
            </a>
          </div>
        }
      />

      {/* Tab Navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid var(--border-default)' }}>
        <Segmented
          value={activeTab}
          onChange={(v) => setActiveTab(v as TabType)}
          options={tabOptions}
        />
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div>
          <div style={{ marginBottom: '24px' }}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '12px' }}>Key Metrics</div>
            <MemoryDashboard clientId={clientId} />
          </div>

          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '12px' }}>Quick Actions</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <ActionCard
                icon="lightbulb"
                title="View All Memories"
                description="Browse, search, and filter all learned memories"
                onClick={() => setActiveTab('memories')}
              />
              <ActionCard
                icon="save"
                title="Memory Snapshots"
                description="Create and restore memory snapshots"
                onClick={() => setActiveTab('snapshots')}
              />
              <ActionCard
                icon="settings"
                title="Memory Settings"
                description="Configure learning thresholds and approval rules"
                onClick={() => {}}
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'memories' && (
        <MemoryList
          clientId={clientId}
          onSelectMemory={(memory) => {
            setSelectedMemory(memory);
          }}
        />
      )}

      {activeTab === 'snapshots' && (
        <SnapshotManager clientId={clientId} />
      )}

      {/* Memory Details Panel */}
      <MemoryDetails
        memory={selectedMemory}
        onClose={() => setSelectedMemory(null)}
        onUpdate={handleMemoryUpdate}
        onDelete={handleMemoryDelete}
      />
    </div>
  );
}

function ActionCard({
  icon,
  title,
  description,
  onClick,
}: {
  icon: string;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        padding: '16px',
        background: 'var(--background-surface)',
        border: '1px solid var(--border-default)',
        borderRadius: '8px',
        cursor: 'pointer',
        display: 'flex',
        gap: '12px',
        transition: 'all 150ms ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--brand-primary)';
        e.currentTarget.style.background = 'var(--background-secondary-subtle)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-default)';
        e.currentTarget.style.background = 'var(--background-surface)';
      }}
    >
      <div
        style={{
          flex: 'none',
          width: '40px',
          height: '40px',
          borderRadius: '6px',
          background: 'color-mix(in oklab, var(--brand-primary) 12%, transparent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--brand-primary)',
        }}
      >
        <Icon name={icon} style={{ width: '20px', height: '20px' }} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>{title}</div>
        <div style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>{description}</div>
      </div>
    </div>
  );
}
