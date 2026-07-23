import { useAsync } from '../../lib/useAsync';
import { Icon } from '../Icon';

interface IndustrySelectorProps {
  value: string;
  onChange: (industry: string) => void;
  disabled?: boolean;
}

interface Industry {
  id: string;
  name: string;
}

export function IndustrySelector({ value, onChange, disabled = false }: IndustrySelectorProps) {
  const industriesState = useAsync(
    async () => {
      const response = await fetch('/api/ai/v1/industries');
      if (!response.ok) throw new Error('Failed to fetch industries');
      return response.json() as Promise<Industry[]>;
    },
    [],
    { key: 'industries' }
  );

  const { data: industries = [], loading } = industriesState;

  if (loading) {
    return (
      <div
        style={{
          width: '100%',
          height: 40,
          borderRadius: 8,
          border: '1px solid var(--line)',
          background: 'var(--surface-2)',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--ink-3)',
          fontSize: 12,
        }}
      >
        Loading industries...
      </div>
    );
  }

  return (
    <div style={{ position: 'relative' }}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        style={{
          width: '100%',
          padding: '10px 12px',
          paddingRight: 30,
          borderRadius: 8,
          border: '1px solid var(--line)',
          background: 'var(--surface-2)',
          color: 'var(--ink)',
          fontSize: 13.5,
          fontFamily: 'inherit',
          outline: 'none',
          cursor: disabled ? 'not-allowed' : 'pointer',
          appearance: 'none',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <option value="">Select an industry</option>
        {industries.map((industry) => (
          <option key={industry.id} value={industry.id}>
            {industry.name}
          </option>
        ))}
      </select>
      <Icon
        name="chevronDown"
        size={14}
        style={{
          position: 'absolute',
          right: 12,
          top: '50%',
          transform: 'translateY(-50%)',
          pointerEvents: 'none',
          color: 'var(--ink-3)',
        }}
      />
    </div>
  );
}
