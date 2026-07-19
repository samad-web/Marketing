/**
 * Skeleton — Animated skeleton loaders maintaining layout stability
 *
 * Replaces spinning loaders with sophisticated placeholder animations.
 */

import { CSSProperties } from 'react';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  variant?: 'text' | 'card' | 'avatar' | 'button' | 'table-row';
  count?: number;
  style?: CSSProperties;
}

function SkeletonBase({ width, height, style }: SkeletonProps) {
  return (
    <div
      style={{
        background: 'linear-gradient(90deg, var(--background-surface-hover) 0%, var(--overlay-light) 50%, var(--background-surface-hover) 100%)',
        backgroundSize: '200% 100%',
        animation: 'skeleton-load 1.5s infinite',
        borderRadius: 'var(--radius-sm)',
        width: width || '100%',
        height: height || 16,
        flex: 'none',
        ...style,
      }}
    />
  );
}

export function SkeletonText({ width = '100%', count = 3, style }: SkeletonProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonBase
          key={i}
          width={i === count - 1 ? '80%' : width}
          height={16}
          style={style}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ count = 3 }: SkeletonProps) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card" style={{ padding: 16 }}>
          <SkeletonBase width="100%" height={150} style={{ marginBottom: 12 }} />
          <SkeletonBase width="80%" height={18} style={{ marginBottom: 8 }} />
          <SkeletonBase width="60%" height={14} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonAvatar() {
  return (
    <SkeletonBase
      width={40}
      height={40}
      style={{ borderRadius: 'var(--radius-sm)' }}
    />
  );
}

export function SkeletonButton() {
  return (
    <SkeletonBase
      width={120}
      height={40}
      style={{ borderRadius: 11 }}
    />
  );
}

export function SkeletonTableRow() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 16, padding: 16 }}>
      <SkeletonBase height={16} />
      <SkeletonBase height={16} />
      <SkeletonBase height={16} />
      <SkeletonBase height={16} />
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 16, padding: 16, borderBottom: '1px solid var(--border-default)' }}>
        <SkeletonBase height={14} />
        <SkeletonBase height={14} />
        <SkeletonBase height={14} />
        <SkeletonBase height={14} />
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} style={{ borderBottom: i < rows - 1 ? '1px solid var(--border-subtle)' : 'none' }}>
          <SkeletonTableRow />
        </div>
      ))}
    </div>
  );
}

export function SkeletonGrid({ count = 6 }: SkeletonProps) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SkeletonBase width="100%" height={180} style={{ borderRadius: 'var(--radius-md)' }} />
          <SkeletonBase width="80%" height={16} />
          <SkeletonBase width="60%" height={14} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonLineChart() {
  return (
    <div className="card" style={{ padding: 20, height: 300 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
        <SkeletonBase width="40%" height={18} />
        <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: 8 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonBase key={i} width="12%" height={`${40 + Math.random() * 60}%`} />
          ))}
        </div>
      </div>
    </div>
  );
}
