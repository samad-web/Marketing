import React, { useState } from 'react';
import type { FontConfiguration } from '../../types/brand-kit';
import { api } from '../../lib/api';

interface FontSelectorProps {
  clientId: string;
  configs?: FontConfiguration[];
  onUpdate: () => void;
}

export default function FontSelector({ clientId, configs, onUpdate }: FontSelectorProps) {
  const [name, setName] = useState('');
  const [fonts, setFonts] = useState({
    headingFont: 'Arial',
    bodyFont: 'Arial',
    accentFont: 'Georgia',
    h1Size: 48,
    h2Size: 36,
    h3Size: 28,
    bodySize: 16,
    captionSize: 12,
    headingWeight: '700',
    bodyWeight: '400',
  });
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await api.post(`/clients/${clientId}/brand-kit/fonts`, {
        name: name || 'Font Config',
        ...fonts,
      });
      setName('');
      onUpdate();
    } catch (error) {
      console.error('Failed to save font config', error);
    } finally {
      setSaving(false);
    }
  }

  const fontOptions = [
    'Arial',
    'Helvetica',
    'Times New Roman',
    'Georgia',
    'Verdana',
    'Courier New',
    'Comic Sans',
  ];

  return (
    <div className="space-y-6">
      <div className="card bg-base-100 shadow">
        <div className="card-body">
          <h3 className="card-title">Create Font Configuration</h3>

          <input
            type="text"
            placeholder="Config name"
            className="input input-bordered w-full mb-4"
            value={name}
            onChange={e => setName(e.target.value)}
          />

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="label text-sm">Heading Font</label>
              <select
                className="select select-bordered w-full"
                value={fonts.headingFont}
                onChange={e => setFonts({ ...fonts, headingFont: e.target.value })}
              >
                {fontOptions.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <label className="label text-sm">Body Font</label>
              <select
                className="select select-bordered w-full"
                value={fonts.bodyFont}
                onChange={e => setFonts({ ...fonts, bodyFont: e.target.value })}
              >
                {fontOptions.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>

            <div>
              <label className="label text-sm">H1 Size</label>
              <input
                type="number"
                className="input input-bordered w-full"
                value={fonts.h1Size}
                onChange={e => setFonts({ ...fonts, h1Size: parseInt(e.target.value) })}
              />
            </div>
            <div>
              <label className="label text-sm">Body Size</label>
              <input
                type="number"
                className="input input-bordered w-full"
                value={fonts.bodySize}
                onChange={e => setFonts({ ...fonts, bodySize: parseInt(e.target.value) })}
              />
            </div>
          </div>

          <button
            className="btn btn-primary w-full mt-4"
            onClick={handleSave}
            disabled={saving}
          >
            Save Font Configuration
          </button>
        </div>
      </div>

      {configs && configs.length > 0 && (
        <div className="grid md:grid-cols-2 gap-4">
          {configs.map(config => (
            <div key={config.id} className="card bg-base-100 shadow-sm">
              <div className="card-body">
                <h4 className="text-sm font-semibold">{config.name}</h4>
                <p className="text-xs text-gray-600">Heading: {config.headingFont}</p>
                <p className="text-xs text-gray-600">Body: {config.bodyFont}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
