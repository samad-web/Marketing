import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import type { BrandKit } from '../../types/brand-kit';
import LogoUploader from './LogoUploader';
import ColorPaletteEditor from './ColorPaletteEditor';
import FontSelector from './FontSelector';
import ToneOfVoiceForm from './ToneOfVoiceForm';

export default function BrandKitManager() {
  const { clientId } = useParams<{ clientId: string }>();
  const [brandKit, setBrandKit] = useState<BrandKit | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'assets' | 'colors' | 'fonts' | 'voice'>('overview');

  useEffect(() => {
    fetchBrandKit();
  }, [clientId]);

  async function fetchBrandKit() {
    try {
      const res = await api.get(`/clients/${clientId}/brand-kit`);
      setBrandKit(res.data);
    } catch (error) {
      console.error('Failed to fetch brand kit', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <div className="text-center py-12">Loading brand kit...</div>;
  }

  if (!brandKit) {
    return <div className="text-center py-12 text-error">Failed to load brand kit</div>;
  }

  return (
    <div className="brand-kit-manager">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Brand Kit</h1>
        <p className="text-gray-600">Manage your brand identity and guidelines</p>
      </div>

      <div className="tabs tabs-bordered mb-6">
        {(['overview', 'assets', 'colors', 'fonts', 'voice'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`tab ${activeTab === tab ? 'tab-active' : ''}`}
          >
            {tab === 'overview' && '📊 Overview'}
            {tab === 'assets' && '🖼️ Assets'}
            {tab === 'colors' && '🎨 Colors'}
            {tab === 'fonts' && '✏️ Fonts'}
            {tab === 'voice' && '💬 Voice'}
          </button>
        ))}
      </div>

      <div className="tab-content">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="stat bg-base-100 shadow">
              <div className="stat-title">Brand Assets</div>
              <div className="stat-value text-primary">{brandKit.assets?.count || 0}</div>
            </div>
            <div className="stat bg-base-100 shadow">
              <div className="stat-title">Color Palettes</div>
              <div className="stat-value text-primary">{brandKit.colors?.count || 0}</div>
            </div>
            <div className="stat bg-base-100 shadow">
              <div className="stat-title">Font Configs</div>
              <div className="stat-value text-primary">{brandKit.fonts?.length || 0}</div>
            </div>
            <div className="stat bg-base-100 shadow">
              <div className="stat-title">Brand Voice</div>
              <div className="stat-value text-primary">{brandKit.tone ? '✓' : '✕'}</div>
            </div>
          </div>
        )}

        {activeTab === 'assets' && (
          <div className="space-y-6">
            <LogoUploader clientId={clientId!} onUpdate={fetchBrandKit} />
            {brandKit.assets?.items && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {brandKit.assets.items.map(asset => (
                  <div key={asset.id} className="card bg-base-100 shadow-sm">
                    <div className="card-body">
                      <h3 className="card-title text-sm">{asset.name}</h3>
                      <span className="badge badge-sm">{asset.type}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'colors' && (
          <ColorPaletteEditor clientId={clientId!} palettes={brandKit.colors?.items} onUpdate={fetchBrandKit} />
        )}

        {activeTab === 'fonts' && (
          <FontSelector clientId={clientId!} configs={brandKit.fonts} onUpdate={fetchBrandKit} />
        )}

        {activeTab === 'voice' && (
          <ToneOfVoiceForm clientId={clientId!} tone={brandKit.tone} onUpdate={fetchBrandKit} />
        )}
      </div>
    </div>
  );
}
