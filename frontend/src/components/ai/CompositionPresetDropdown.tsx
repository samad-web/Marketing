import { useAsync } from '../../lib/useAsync';
import { Icon } from '../Icon';

interface CompositionPresetDropdownProps {
  value: string;
  onChange: (compositionId: string) => void;
  disabled?: boolean;
}

interface CompositionPreset {
  id: string;
  name: string;
  description?: string;
}

export function CompositionPresetDropdown({
  value,
  onChange,
  disabled = false,
}: CompositionPresetDropdownProps) {
  const presetsState = useAsync(
    async () => {
      const response = await fetch('/api/ai/v1/compositions');
      if (!response.ok) throw new Error('Failed to fetch compositions');
      return response.json() as Promise<CompositionPreset[]>;
    },
    [],
    { key: 'composition-presets' }
  );

  const { data: presets = [], loading } = presetsState;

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
        Loading compositions...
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
        <option value="">Select a composition</option>
        {presets.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.name}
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
