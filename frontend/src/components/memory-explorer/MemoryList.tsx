/**
 * Memory List — Searchable, filterable memory list
 * Phase 7: AI Memory Explorer
 */
import React, { useEffect, useState } from 'react';
import type { BrandMemory } from '../../lib/memoryApi';
import { getMemories, MEMORY_TYPES, MEMORY_STATUS_LABELS, MEMORY_SOURCE_LABELS } from '../../lib/memoryApi';
import { StatusPill, Toolbar, Segmented } from '../ui';
import { Icon } from '../Icon';

interface MemoryListProps {
  clientId: string;
  onSelectMemory: (memory: BrandMemory) => void;
}

type SortBy = 'confidence' | 'usage' | 'date' | 'status';
type FilterStatus = 'all' | 'approved' | 'pending' | 'rejected' | 'ignored';

export default function MemoryList({ clientId, onSelectMemory }: MemoryListProps) {
  const [memories, setMemories] = useState<BrandMemory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [memoryType, setMemoryType] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [sortBy, setSortBy] = useState<SortBy>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    fetchMemories();
  }, [clientId, search, memoryType, filterStatus, sortBy, sortOrder]);

  async function fetchMemories() {
    setLoading(true);
    try {
      const data = await getMemories(clientId, {
        type: memoryType || undefined,
        status: filterStatus !== 'all' ? (filterStatus as any) : undefined,
        search: search || undefined,
        sortBy,
        sortOrder,
      });
      setMemories(data);
    } catch (error) {
      console.error('Failed to fetch memories', error);
    } finally {
      setLoading(false);
    }
  }

  const statusOptions: Array<{ value: FilterStatus; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'approved', label: 'Approved' },
    { value: 'pending', label: 'Pending' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'ignored', label: 'Ignored' },
  ];

  const sortOptions: Array<{ value: SortBy; label: string }> = [
    { value: 'date', label: 'Date' },
    { value: 'confidence', label: 'Confidence' },
    { value: 'usage', label: 'Usage' },
    { value: 'status', label: 'Status' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Toolbar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'var(--background-secondary-subtle)', padding: '12px', borderRadius: '8px' }}>
        {/* Search */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Icon name="search" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)', width: '18px', height: '18px' }} />
            <input
              type="text"
              placeholder="Search memories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px 8px 32px',
                border: '1px solid var(--border-default)',
                borderRadius: '6px',
                background: 'var(--background-surface)',
                color: 'var(--text-primary)',
                fontSize: '13px',
              }}
            />
          </div>
        </div>

        {/* Filters and Sort */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Memory Type Filter */}
          <select
            value={memoryType}
            onChange={(e) => setMemoryType(e.target.value)}
            style={{
              padding: '6px 10px',
              border: '1px solid var(--border-default)',
              borderRadius: '6px',
              background: 'var(--background-surface)',
              color: 'var(--text-primary)',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            <option value="">All Types</option>
            {Object.entries(MEMORY_TYPES).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>

          {/* Status Filter */}
          <Segmented
            value={filterStatus}
            onChange={(v) => setFilterStatus(v as FilterStatus)}
            options={statusOptions}
          />

          {/* Sort By */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            style={{
              padding: '6px 10px',
              border: '1px solid var(--border-default)',
              borderRadius: '6px',
              background: 'var(--background-surface)',
              color: 'var(--text-primary)',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            {sortOptions.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>

          {/* Sort Order */}
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            style={{
              padding: '6px 10px',
              border: '1px solid var(--border-default)',
              borderRadius: '6px',
              background: 'var(--background-surface)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13px',
            }}
          >
            <Icon name={sortOrder === 'asc' ? 'arrow-up' : 'arrow-down'} style={{ width: '14px', height: '14px' }} />
          </button>

          {/* Result count */}
          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-tertiary)', fontWeight: 500 }}>
            {memories.length} memory{memories.length !== 1 ? 'ies' : ''}
          </div>
        </div>
      </div>

      {/* Memory List */}
      {loading ? (
        <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-tertiary)' }}>Loading memories...</div>
      ) : memories.length === 0 ? (
        <div style={{ padding: '32px', textAlign: 'center' }}>
          <div style={{ color: 'var(--text-tertiary)', fontSize: '14px' }}>No memories found</div>
          <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '4px' }}>Try adjusting your search or filters</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {memories.map((memory) => (
            <MemoryListItem
              key={memory.id}
              memory={memory}
              onClick={() => onSelectMemory(memory)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MemoryListItem({ memory, onClick }: { memory: BrandMemory; onClick: () => void }) {
  const getStatusColor = (isActive: boolean, isPinned: boolean) => {
    if (isPinned) return 'var(--status-success)';
    if (isActive) return 'var(--status-success)';
    return 'var(--status-error)';
  };

  const confidencePercentage = Math.round(memory.confidenceScore * 100);

  return (
    <div
      onClick={onClick}
      style={{
        padding: '12px',
        background: 'var(--background-surface)',
        border: '1px solid var(--border-default)',
        borderRadius: '8px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        transition: 'all 150ms ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-focus)';
        e.currentTarget.style.background = 'var(--background-secondary-subtle)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-default)';
        e.currentTarget.style.background = 'var(--background-surface)';
      }}
    >
      {/* Icon */}
      <div style={{ flex: 'none', width: '32px', height: '32px', borderRadius: '6px', background: `color-mix(in oklab, ${getStatusColor(memory.isActive, memory.isPinned)} 12%, transparent)`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: getStatusColor(memory.isActive, memory.isPinned) }}>
        {memory.isPinned ? <Icon name="pin" style={{ width: '16px', height: '16px' }} /> : <Icon name="lightbulb" style={{ width: '16px', height: '16px' }} />}
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {memory.value}
          </div>
          {memory.isPinned && <span style={{ fontSize: '10px', padding: '2px 6px', background: 'var(--status-success)', color: 'white', borderRadius: '4px', fontWeight: 600 }}>Pinned</span>}
        </div>
        <div style={{ display: 'flex', gap: '8px', fontSize: '12px', color: 'var(--text-tertiary)' }}>
          <span style={{ textTransform: 'capitalize' }}>{memory.memoryType}</span>
          <span>•</span>
          <span>{MEMORY_SOURCE_LABELS[memory.source]}</span>
          <span>•</span>
          <span>Used {memory.usageCount}x</span>
        </div>
      </div>

      {/* Stats */}
      <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
          {confidencePercentage}%
        </div>
        <StatusPill status={memory.isActive ? 'ok' : 'pending'} />
      </div>
    </div>
  );
}
