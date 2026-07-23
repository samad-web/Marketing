import { useState } from 'react';
import { Icon } from '../Icon';

interface EditableBrandFieldProps {
  label: string;
  value: string | null | undefined;
  onSave: (value: string) => Promise<void>;
  editable?: boolean;
  multiline?: boolean;
}

export function EditableBrandField({
  label,
  value,
  onSave,
  editable = true,
  multiline = false,
}: EditableBrandFieldProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(editValue);
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to save:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditValue(value || '');
    setIsEditing(false);
  };

  if (!editable || !isEditing) {
    return (
      <div
        onClick={() => editable && setIsEditing(true)}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 10,
          padding: '6px 0',
          cursor: editable ? 'pointer' : 'default',
          opacity: value ? 1 : 0.6,
        }}
      >
        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 500 }}>{label}</div>
          <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 2 }}>
            {value || '—'}
          </div>
        </div>
        {editable && (
          <Icon name="edit2" size={14} style={{ color: 'var(--ink-3)', flex: 'none', marginTop: 4 }} />
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '6px 0' }}>
      <label style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 500 }}>
        {label}
      </label>
      {multiline ? (
        <textarea
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 10px',
            borderRadius: 6,
            border: '1px solid var(--line)',
            background: 'var(--surface)',
            color: 'var(--ink)',
            fontSize: 12,
            fontFamily: 'inherit',
            outline: 'none',
            resize: 'vertical',
            minHeight: 60,
          }}
          autoFocus
          onFocus={(e) => e.target.select()}
        />
      ) : (
        <input
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 10px',
            borderRadius: 6,
            border: '1px solid var(--line)',
            background: 'var(--surface)',
            color: 'var(--ink)',
            fontSize: 12,
            fontFamily: 'inherit',
            outline: 'none',
          }}
          autoFocus
          onFocus={(e) => e.target.select()}
        />
      )}

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            flex: 1,
            padding: '6px 10px',
            borderRadius: 6,
            background: 'var(--brand)',
            color: 'white',
            border: 'none',
            fontSize: 12,
            fontWeight: 600,
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.6 : 1,
          }}
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button
          onClick={handleCancel}
          disabled={saving}
          style={{
            flex: 1,
            padding: '6px 10px',
            borderRadius: 6,
            background: 'var(--surface-2)',
            color: 'var(--ink)',
            border: '1px solid var(--line)',
            fontSize: 12,
            fontWeight: 600,
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.6 : 1,
          }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
