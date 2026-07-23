/**
 * ConfirmDialog — Premium confirmation for destructive actions
 *
 * Includes warning messaging, danger styling, and keyboard support.
 */

import { ReactNode } from 'react';
import { Icon } from './Icon';
import { Spinner } from './Spinner';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  actionLabel?: string;
  cancelLabel?: string;
  isDangerous?: boolean;
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  children?: ReactNode;
}

export function ConfirmDialog({
  open,
  title,
  description,
  actionLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDangerous = false,
  isLoading = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  if (!open) return null;

  const handleKeydown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onCancel();
    if (e.key === 'Enter' && !isLoading) onConfirm();
  };

  return (
    <div
      onClick={onCancel}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'rgba(0, 0, 0, 0.5)',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
      onKeyDown={handleKeydown}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card rise"
        style={{
          width: 420,
          maxWidth: '100%',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        {/* Header with icon */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 'var(--radius-sm)',
              background: isDangerous
                ? 'color-mix(in oklab, var(--status-error) 12%, transparent)'
                : 'color-mix(in oklab, var(--status-warning) 12%, transparent)',
              color: isDangerous ? 'var(--status-error)' : 'var(--status-warning)',
              display: 'grid',
              placeItems: 'center',
              flex: 'none',
            }}
          >
            <Icon name={isDangerous ? 'alert-triangle' : 'info'} size={20} />
          </div>
          <h2
            style={{
              margin: 0,
              fontSize: 18,
              fontWeight: 700,
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-display)',
            }}
          >
            {title}
          </h2>
        </div>

        {/* Description */}
        {description && (
          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: 'var(--text-secondary)',
              lineHeight: 1.6,
            }}
          >
            {description}
          </p>
        )}

        {/* Custom content */}
        {children}

        {/* Actions */}
        <div
          style={{
            display: 'flex',
            gap: 12,
            justifyContent: 'flex-end',
            paddingTop: 12,
          }}
        >
          <button
            onClick={onCancel}
            className="btn btn-ghost"
            disabled={isLoading}
            style={{ minWidth: 100 }}
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={isDangerous ? 'btn btn-secondary' : 'btn btn-primary'}
            disabled={isLoading}
            style={{ minWidth: 100 }}
          >
            {isLoading ? (
              <>
                <Spinner size={14} />
                {actionLabel}
              </>
            ) : (
              actionLabel
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
