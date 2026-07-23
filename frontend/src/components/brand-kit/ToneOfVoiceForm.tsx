import React, { useState, useEffect } from 'react';
import type { ToneOfVoice } from '../../types/brand-kit';
import { api } from '../../lib/api';

interface ToneOfVoiceFormProps {
  clientId: string;
  tone?: ToneOfVoice | null;
  onUpdate: () => void;
}

export default function ToneOfVoiceForm({ clientId, tone, onUpdate }: ToneOfVoiceFormProps) {
  const [data, setData] = useState({
    personality: tone?.personality || 'professional',
    descriptors: tone?.descriptors || [],
    tone: tone?.tone || [],
    doList: tone?.doList || [],
    dontList: tone?.dontList || [],
    examples: tone?.examples || [],
  });
  const [saving, setSaving] = useState(false);
  const [newDescriptor, setNewDescriptor] = useState('');

  async function handleSave() {
    setSaving(true);
    try {
      await api.patch(`/clients/${clientId}/brand-kit/tone`, data);
      onUpdate();
    } catch (error) {
      console.error('Failed to save tone of voice', error);
    } finally {
      setSaving(false);
    }
  }

  function addDescriptor() {
    if (newDescriptor.trim()) {
      setData({
        ...data,
        descriptors: [...data.descriptors, newDescriptor],
      });
      setNewDescriptor('');
    }
  }

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body">
        <h3 className="card-title">Brand Voice & Tone</h3>

        <div>
          <label className="label text-sm font-semibold">Primary Personality</label>
          <select
            className="select select-bordered w-full"
            value={data.personality}
            onChange={e => setData({ ...data, personality: e.target.value })}
          >
            <option value="professional">Professional</option>
            <option value="friendly">Friendly</option>
            <option value="casual">Casual</option>
            <option value="formal">Formal</option>
            <option value="playful">Playful</option>
          </select>
        </div>

        <div>
          <label className="label text-sm font-semibold">Brand Descriptors</label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              className="input input-bordered input-sm flex-1"
              placeholder="e.g., innovative, trustworthy"
              value={newDescriptor}
              onChange={e => setNewDescriptor(e.target.value)}
              onKeyPress={e => e.key === 'Enter' && addDescriptor()}
            />
            <button
              className="btn btn-sm btn-outline"
              onClick={addDescriptor}
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.descriptors.map((desc, i) => (
              <div key={i} className="badge badge-primary">
                {desc}
                <button
                  onClick={() => setData({
                    ...data,
                    descriptors: data.descriptors.filter((_, idx) => idx !== i),
                  })}
                  className="ml-2"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="label text-sm font-semibold">Do List</label>
            <textarea
              className="textarea textarea-bordered text-sm"
              placeholder="One per line"
              value={data.doList.join('\n')}
              onChange={e => setData({ ...data, doList: e.target.value.split('\n').filter(Boolean) })}
              rows={4}
            />
          </div>
          <div>
            <label className="label text-sm font-semibold">Don't List</label>
            <textarea
              className="textarea textarea-bordered text-sm"
              placeholder="One per line"
              value={data.dontList.join('\n')}
              onChange={e => setData({ ...data, dontList: e.target.value.split('\n').filter(Boolean) })}
              rows={4}
            />
          </div>
        </div>

        <button
          className="btn btn-primary w-full"
          onClick={handleSave}
          disabled={saving}
        >
          Save Voice Guidelines
        </button>
      </div>
    </div>
  );
}
