import React, { useState } from 'react';
import type { ColorPalette } from '../../types/brand-kit';
import { api } from '../../lib/api';

interface ColorPaletteEditorProps {
  clientId: string;
  palettes?: ColorPalette[];
  onUpdate: () => void;
}

export default function ColorPaletteEditor({ clientId, palettes, onUpdate }: ColorPaletteEditorProps) {
  const [name, setName] = useState('');
  const [colors, setColors] = useState({
    primary: '#000000',
    secondary: '#333333',
    accent: '#0066cc',
    neutral: '#666666',
    background: '#ffffff',
    text: '#000000',
  });
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await api.post(`/clients/${clientId}/brand-kit/colors`, {
        name: name || 'Palette ' + new Date().toLocaleDateString(),
        ...colors,
      });
      setName('');
      onUpdate();
    } catch (error) {
      console.error('Failed to save palette', error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="card bg-base-100 shadow">
        <div className="card-body">
          <h3 className="card-title">Create New Palette</h3>
          <input
            type="text"
            placeholder="Palette name"
            className="input input-bordered w-full mb-4"
            value={name}
            onChange={e => setName(e.target.value)}
          />

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {Object.entries(colors).map(([key, value]) => (
              <div key={key}>
                <label className="label text-sm capitalize">{key}</label>
                <input
                  type="color"
                  value={value}
                  onChange={e => setColors({ ...colors, [key]: e.target.value })}
                  className="input input-bordered w-full"
                />
              </div>
            ))}
          </div>

          <button
            className="btn btn-primary w-full mt-4"
            onClick={handleSave}
            disabled={saving}
          >
            Save Palette
          </button>
        </div>
      </div>

      {palettes && palettes.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {palettes.map(palette => (
            <div key={palette.id} className="card bg-base-100 shadow-sm">
              <div className="card-body">
                <h4 className="text-sm font-semibold">{palette.name}</h4>
                <div className="flex gap-2">
                  {[palette.primary, palette.secondary, palette.accent].map((color, i) => (
                    <div
                      key={i}
                      className="w-8 h-8 rounded border"
                      style={{ backgroundColor: color || '#ccc' }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
