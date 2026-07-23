import { Icon } from '../Icon';

interface AIProfileBadgeProps {
  hasProfile: boolean;
  industry?: string;
}

export function AIProfileBadge({ hasProfile, industry }: AIProfileBadgeProps) {
  if (!hasProfile) {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 8px',
          borderRadius: 4,
          background: 'color-mix(in oklab, var(--warn) 12%, transparent)',
          color: 'var(--warn)',
          fontSize: 11,
          fontWeight: 600,
          whiteSpace: 'nowrap',
        }}
      >
        <Icon name="alertCircle" size={12} />
        No AI Profile
      </span>
    );
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '4px 8px',
        borderRadius: 4,
        background: 'color-mix(in oklab, var(--brand) 12%, transparent)',
        color: 'var(--brand)',
        fontSize: 11,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      <Icon name="sparkles" size={12} />
      {industry ? `${industry}` : 'AI Ready'}
    </span>
  );
}
