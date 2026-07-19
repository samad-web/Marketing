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

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  title?: string;
  showDetails?: boolean;
}

export function ErrorState({ message, onRetry, title, showDetails }: ErrorStateProps) {
  const friendlyTitle = title || 'Something went wrong';

  const getHelpText = () => {
    if (message.includes('401') || message.includes('Unauthorized')) return 'Your session may have expired. Please refresh the page.';
    if (message.includes('403') || message.includes('Forbidden')) return 'You do not have permission to access this resource.';
    if (message.includes('404') || message.includes('Not found')) return 'The resource could not be found.';
    if (message.includes('500') || message.includes('Internal')) return 'A server error occurred. Please try again later.';
    if (message.includes('Network') || message.includes('fetch')) return 'Check your internet connection and try again.';
    if (message.includes('timeout')) return 'The request took too long. Please try again.';
    return 'Please check your internet connection or try again later.';
  };

  return (
    <div style={{ display: 'grid', placeItems: 'center', padding: '60px 40px', textAlign: 'center' }}>
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 'var(--radius-md)',
          background: 'color-mix(in oklab, var(--status-error) 12%, transparent)',
          color: 'var(--status-error)',
          display: 'grid',
          placeItems: 'center',
          marginBottom: 20,
        }}
      >
        <Icon name="alert-circle" size={28} />
      </div>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 8px 0', fontFamily: 'var(--font-display)' }}>
        {friendlyTitle}
      </h2>
      <p
        style={{
          fontSize: 14,
          color: 'var(--text-secondary)',
          maxWidth: 420,
          lineHeight: 1.6,
          margin: 0,
        }}
      >
        {getHelpText()}
      </p>
      {showDetails && (
        <div
          style={{
            fontSize: 12,
            color: 'var(--text-tertiary)',
            marginTop: 12,
            padding: 12,
            background: 'var(--background-secondary)',
            borderRadius: 'var(--radius-sm)',
            maxWidth: 380,
            fontFamily: 'var(--font-mono)',
            wordBreak: 'break-all',
          }}
        >
          {message}
        </div>
      )}
      {onRetry && (
        <button
          className="btn btn-primary"
          style={{ marginTop: 20 }}
          onClick={onRetry}
        >
          <Icon name="refresh" size={16} />
          Try again
        </button>
      )}
    </div>
  );
}
