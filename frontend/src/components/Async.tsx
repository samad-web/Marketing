import type { ReactNode } from 'react';
import type { AsyncState } from '../lib/useAsync';
import { Icon } from './Icon';

interface AsyncBoundaryProps<T> {
  state: AsyncState<T>;
  children: (data: T) => ReactNode;
  empty?: (data: T) => boolean;
  emptyLabel?: string;
  skeleton?: ReactNode;
}

/** Renders loading / error / empty states for an async resource, else children. */
export function AsyncBoundary<T>({
  state, children, empty, emptyLabel = 'Nothing here yet.', skeleton,
}: AsyncBoundaryProps<T>) {
  if (state.loading && state.data === undefined) return skeleton ? <>{skeleton}</> : <Loading />;
  if (state.error) return <ErrorState message={state.error} onRetry={state.refetch} />;
  if (state.data === undefined) return skeleton ? <>{skeleton}</> : <Loading />;
  if (empty && empty(state.data)) return <Empty label={emptyLabel} />;
  return <>{children(state.data)}</>;
}

export function Loading() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', padding: 60, color: 'var(--ink-3)' }}>
      <svg width={26} height={26} viewBox="0 0 24 24" style={{ animation: 'spin .8s linear infinite' }}>
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" strokeOpacity=".22" />
        <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function Empty({ label }: { label: string }) {
  return (
    <div style={{ display: 'grid', placeItems: 'center', padding: 56, textAlign: 'center', color: 'var(--ink-3)' }}>
      <div style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--surface-2)', border: '1px dashed var(--line-2)', display: 'grid', placeItems: 'center', marginBottom: 12 }}>
        <Icon name="images" size={24} />
      </div>
      <div style={{ fontSize: 14, color: 'var(--ink-2)', maxWidth: 360 }}>{label}</div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div style={{ display: 'grid', placeItems: 'center', padding: 48, textAlign: 'center' }}>
      <div style={{ width: 48, height: 48, borderRadius: 13, background: 'color-mix(in oklab, var(--err) 14%, transparent)', color: 'var(--err)', display: 'grid', placeItems: 'center', marginBottom: 12 }}>
        <Icon name="x" size={22} sw={2.4} />
      </div>
      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Couldn’t load this</div>
      <div style={{ fontSize: 13, color: 'var(--ink-3)', maxWidth: 420 }}>{message}</div>
      {onRetry && <button className="btn btn-ghost btn-sm" style={{ marginTop: 14 }} onClick={onRetry}><Icon name="refresh" size={14} />Retry</button>}
    </div>
  );
}
