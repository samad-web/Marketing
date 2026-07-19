/**
 * EmptyState — Premium empty states for pages with no content
 *
 * Replaces generic "No data found" with friendly, actionable states.
 */

import { ReactNode } from 'react';
import { Icon } from './Icon';

interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  primaryAction?: {
    label: string;
    onClick: () => void;
    icon?: string;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
    icon?: string;
  };
  children?: ReactNode;
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  primaryAction,
  secondaryAction,
  children,
}: EmptyStateProps) {
  return (
    <div style={{ display: 'grid', placeItems: 'center', padding: '60px 40px', textAlign: 'center' }}>
      {/* Icon */}
      <div
        style={{
          width: 80,
          height: 80,
          borderRadius: 'var(--radius-md)',
          background: 'color-mix(in oklab, var(--brand-primary) 12%, transparent)',
          color: 'var(--brand-primary)',
          display: 'grid',
          placeItems: 'center',
          marginBottom: 24,
          flex: 'none',
        }}
      >
        <Icon name={icon} size={40} />
      </div>

      {/* Title */}
      <h2
        style={{
          margin: 0,
          fontSize: 20,
          fontWeight: 700,
          color: 'var(--text-primary)',
          fontFamily: 'var(--font-display)',
          letterSpacing: '-.01em',
          marginBottom: 8,
        }}
      >
        {title}
      </h2>

      {/* Description */}
      {description && (
        <p
          style={{
            margin: 0,
            fontSize: 14,
            color: 'var(--text-tertiary)',
            maxWidth: 400,
            marginBottom: 24,
            lineHeight: 1.6,
          }}
        >
          {description}
        </p>
      )}

      {/* Actions */}
      {(primaryAction || secondaryAction) && (
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          {primaryAction && (
            <button
              onClick={primaryAction.onClick}
              className="btn btn-primary"
              style={{ minWidth: 160 }}
            >
              {primaryAction.icon && <Icon name={primaryAction.icon} size={16} />}
              {primaryAction.label}
            </button>
          )}
          {secondaryAction && (
            <button
              onClick={secondaryAction.onClick}
              className="btn btn-ghost"
              style={{ minWidth: 160 }}
            >
              {secondaryAction.icon && <Icon name={secondaryAction.icon} size={16} />}
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}

      {/* Additional content */}
      {children && (
        <div style={{ marginTop: 24, maxWidth: 500 }}>
          {children}
        </div>
      )}
    </div>
  );
}
