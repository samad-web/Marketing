/**
 * Tooltip — Contextual help for advanced features
 *
 * Shows purpose, benefit, and keyboard shortcut.
 */

import { ReactNode, useState } from 'react';
import { Icon } from './Icon';

interface TooltipProps {
  content: ReactNode;
  shortcut?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  children: ReactNode;
}

export function Tooltip({
  content,
  shortcut,
  side = 'top',
  children,
}: TooltipProps) {
  const [show, setShow] = useState(false);

  const sideStyles = {
    top: { bottom: '100%', left: '50%', transform: 'translateX(-50%) translateY(-8px)' },
    bottom: { top: '100%', left: '50%', transform: 'translateX(-50%) translateY(8px)' },
    left: { right: '100%', top: '50%', transform: 'translateY(-50%) translateX(-8px)' },
    right: { left: '100%', top: '50%', transform: 'translateY(-50%) translateX(8px)' },
  };

  return (
    <div
      style={{ position: 'relative', display: 'inline-block' }}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      {children}
      {show && (
        <div
          style={{
            position: 'absolute',
            ...sideStyles[side],
            background: 'var(--text-primary)',
            color: 'var(--text-inverse)',
            padding: '8px 12px',
            borderRadius: 'var(--radius-sm)',
            fontSize: 12,
            fontWeight: 500,
            whiteSpace: 'nowrap',
            zIndex: 1000,
            pointerEvents: 'none',
            boxShadow: 'var(--shadow-md)',
            animation: 'fadeIn 150ms cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        >
          {content}
          {shortcut && (
            <div style={{ marginTop: 4, opacity: 0.7, fontSize: 11 }}>
              {shortcut}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface HelpIconProps {
  content: string;
  shortcut?: string;
}

export function HelpIcon({ content, shortcut }: HelpIconProps) {
  return (
    <Tooltip content={content} shortcut={shortcut}>
      <div
        style={{
          width: 18,
          height: 18,
          borderRadius: '50%',
          border: '1px solid var(--border-default)',
          display: 'grid',
          placeItems: 'center',
          cursor: 'help',
          color: 'var(--text-tertiary)',
          transition: 'all 150ms',
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)';
          (e.currentTarget as HTMLElement).style.borderColor = 'var(--border-hover)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.color = 'var(--text-tertiary)';
          (e.currentTarget as HTMLElement).style.borderColor = 'var(--border-default)';
        }}
      >
        <Icon name="help-circle" size={14} />
      </div>
    </Tooltip>
  );
}
