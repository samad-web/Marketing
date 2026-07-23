import { useState } from 'react';
import { useApp } from '../../lib/appContext';
import { Icon } from '../Icon';
import { GenerateBrandProfileModal } from './GenerateBrandProfileModal';
import { IndustrySelector } from './IndustrySelector';
import { StylePresetDropdown } from './StylePresetDropdown';
import { CompositionPresetDropdown } from './CompositionPresetDropdown';

interface BrandProfileFormProps {
  clientId: string;
  onSaved?: () => void;
}

export function BrandProfileForm({ clientId, onSaved }: BrandProfileFormProps) {
  const { toast } = useApp();
  const [formData, setFormData] = useState({
    businessName: '',
    industry: '',
    subIndustry: '',
    businessDescription: '',
    personality: '',
    preferredStyle: '',
    preferredTone: '',
    preferredComposition: '',
    targetAudience: '',
    visualQuality: 'professional',
  });
  const [saving, setSaving] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(`/api/clients/${clientId}/ai/brand-profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error('Failed to save brand profile');
      }

      toast('Brand profile saved successfully');
      onSaved?.();
    } catch (error: any) {
      toast(error.message || 'Error saving brand profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 bg-white rounded-lg p-6 shadow">
      <h2 className="text-2xl font-bold text-gray-900">Brand Profile</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Business Name *
          </label>
          <input
            type="text"
            name="businessName"
            value={formData.businessName}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
            placeholder="Your business name"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Industry *
          </label>
          <IndustrySelector
            value={formData.industry}
            onChange={(industry) => setFormData(prev => ({ ...prev, industry }))}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Sub-Industry
          </label>
          <input
            type="text"
            name="subIndustry"
            value={formData.subIndustry}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
            placeholder="e.g., SaaS, Fitness"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Visual Quality
          </label>
          <select
            name="visualQuality"
            value={formData.visualQuality}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
          >
            <option value="draft">Draft</option>
            <option value="professional">Professional</option>
            <option value="premium">Premium</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Business Description
        </label>
        <textarea
          name="businessDescription"
          value={formData.businessDescription}
          onChange={handleChange}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
          placeholder="Tell us about your business..."
          rows={3}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Personality
          </label>
          <input
            type="text"
            name="personality"
            value={formData.personality}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
            placeholder="e.g., Professional, Playful"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Preferred Tone
          </label>
          <input
            type="text"
            name="preferredTone"
            value={formData.preferredTone}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
            placeholder="e.g., Friendly, Formal"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Preferred Style
          </label>
          <StylePresetDropdown
            value={formData.preferredStyle}
            onChange={(style) => setFormData(prev => ({ ...prev, preferredStyle: style }))}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Preferred Composition
          </label>
          <CompositionPresetDropdown
            value={formData.preferredComposition}
            onChange={(composition) => setFormData(prev => ({ ...prev, preferredComposition: composition }))}
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Target Audience
        </label>
        <input
          type="text"
          name="targetAudience"
          value={formData.targetAudience}
          onChange={handleChange}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500"
          placeholder="Who is your target audience?"
        />
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 disabled:bg-gray-400 font-medium"
        >
          {saving ? 'Saving...' : 'Save Brand Profile'}
        </button>

        <button
          type="button"
          onClick={() => setShowGenerateModal(true)}
          disabled={saving}
          className="flex-1 bg-purple-600 text-white py-2 rounded-md hover:bg-purple-700 disabled:bg-gray-400 font-medium flex items-center justify-center gap-2"
        >
          <Icon name="sparkles" size={14} />
          Generate with AI
        </button>
      </div>

      {showGenerateModal && (
        <GenerateBrandProfileModal
          clientId={clientId}
          onClose={() => setShowGenerateModal(false)}
          onGenerated={(profile) => {
            setFormData(prev => ({ ...prev, ...profile }));
            onSaved?.();
          }}
        />
      )}
    </form>
  );
}
