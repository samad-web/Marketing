import { useState } from 'react';
import { Icon } from '../Icon';

interface ExpandableSectionProps {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

export function ExpandableSection({ title, children, defaultOpen = false }: ExpandableSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: '100%',
          background: 'transparent',
          border: 'none',
          padding: '8px 0',
          cursor: 'pointer',
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--ink-2)',
        }}
      >
        <Icon
          name={isOpen ? 'chevronDown' : 'chevronRight'}
          size={14}
          style={{ transition: 'transform 150ms' }}
        />
        {title}
      </button>

      {isOpen && (
        <div style={{ paddingLeft: 22, display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
          {children}
        </div>
      )}
    </div>
  );
}
