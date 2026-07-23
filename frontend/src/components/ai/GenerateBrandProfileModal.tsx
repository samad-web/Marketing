import { useState } from 'react';
import { useApp } from '../../lib/appContext';
import { Icon } from '../Icon';

interface GenerateBrandProfileModalProps {
  clientId: string;
  onClose: () => void;
  onGenerated: (profile: any) => void;
}

export function GenerateBrandProfileModal({
  clientId,
  onClose,
  onGenerated,
}: GenerateBrandProfileModalProps) {
  const { toast } = useApp();
  const [businessName, setBusinessName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [generatedProfile, setGeneratedProfile] = useState<any>(null);

  const handleGenerate = async () => {
    if (!businessName.trim()) {
      toast('Please enter a business name');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/clients/${clientId}/ai/brand-profile/generate-ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: businessName.trim(),
          description: description.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to generate profile');
      }

      const profile = await response.json();
      setGeneratedProfile(profile);
      toast('Profile generated! Review and save to apply.');
    } catch (error: any) {
      toast(error.message || 'Error generating profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!generatedProfile) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/clients/${clientId}/ai/brand-profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(generatedProfile),
      });

      if (!response.ok) {
        throw new Error('Failed to save profile');
      }

      const saved = await response.json();
      toast('Profile saved successfully!');
      onGenerated(saved);
      onClose();
    } catch (error: any) {
      toast(error.message || 'Error saving profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'rgba(0,0,0,.45)',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--surface)',
          borderRadius: 'var(--radius-lg)',
          width: 520,
          maxWidth: '100%',
          maxHeight: '88vh',
          overflowY: 'auto',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Icon name="sparkles" size={18} style={{ color: 'var(--brand)' }} />
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: 17,
              flex: 1,
            }}
          >
            {generatedProfile ? 'Review Generated Profile' : 'Generate Brand Profile'}
          </div>
          <button
            className="icon-btn"
            onClick={onClose}
            disabled={loading}
            style={{ opacity: loading ? 0.5 : 1, cursor: loading ? 'not-allowed' : 'pointer' }}
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        {/* Content */}
        {!generatedProfile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: 13.5, color: 'var(--ink-2)', margin: 0 }}>
              Tell us about your business and we'll generate AI-powered suggestions for your brand profile.
            </p>

            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', display: 'block', marginBottom: 6 }}>
                Business Name *
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g., TechFlow Solutions"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--line)',
                  background: 'var(--surface-2)',
                  color: 'var(--ink)',
                  fontSize: 13.5,
                  fontFamily: 'inherit',
                  outline: 'none',
                }}
                disabled={loading}
              />
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', display: 'block', marginBottom: 6 }}>
                Business Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what your business does, your target market, and unique offerings..."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--line)',
                  background: 'var(--surface-2)',
                  color: 'var(--ink)',
                  fontSize: 13.5,
                  fontFamily: 'inherit',
                  outline: 'none',
                  minHeight: 100,
                  resize: 'vertical',
                }}
                disabled={loading}
              />
            </div>

            <button
              onClick={handleGenerate}
              disabled={loading || !businessName.trim()}
              style={{
                padding: '10px 16px',
                borderRadius: 8,
                background: 'var(--brand)',
                color: 'white',
                border: 'none',
                fontSize: 13.5,
                fontWeight: 600,
                cursor: loading || !businessName.trim() ? 'not-allowed' : 'pointer',
                opacity: loading || !businessName.trim() ? 0.6 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              {loading ? (
                <>
                  <Icon name="loader" size={14} style={{ animation: 'spin 1s linear infinite' }} />
                  Generating...
                </>
              ) : (
                <>
                  <Icon name="sparkles" size={14} />
                  Generate Profile
                </>
              )}
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: 13.5, color: 'var(--ink-2)', margin: 0 }}>
              Review and edit the generated profile below, then save to apply.
            </p>

            {/* Profile Display */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 12, background: 'var(--surface-2)', borderRadius: 8 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>Business Name</div>
                <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 4 }}>{generatedProfile.businessName}</div>
              </div>

              <div style={{ borderTop: '1px solid var(--line)' }} />

              <div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>Industry</div>
                <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 4 }}>
                  {generatedProfile.industry}
                  {generatedProfile.subIndustry && ` → ${generatedProfile.subIndustry}`}
                </div>
              </div>

              {generatedProfile.personality && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>Personality</div>
                  <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 4 }}>{generatedProfile.personality}</div>
                </div>
              )}

              {generatedProfile.preferredTone && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>Preferred Tone</div>
                  <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 4 }}>{generatedProfile.preferredTone}</div>
                </div>
              )}

              {generatedProfile.targetAudience && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>Target Audience</div>
                  <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 4 }}>{generatedProfile.targetAudience}</div>
                </div>
              )}

              {generatedProfile.keywords && generatedProfile.keywords.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>Keywords</div>
                  <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {generatedProfile.keywords.map((kw: string) => (
                      <span
                        key={kw}
                        style={{
                          padding: '4px 8px',
                          background: 'var(--surface)',
                          borderRadius: 4,
                          border: '1px solid var(--line)',
                          fontSize: 12,
                        }}
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => setGeneratedProfile(null)}
                disabled={loading}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  borderRadius: 8,
                  background: 'var(--surface-2)',
                  color: 'var(--ink)',
                  border: '1px solid var(--line)',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                }}
              >
                Back
              </button>
              <button
                onClick={handleSave}
                disabled={loading}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  borderRadius: 8,
                  background: 'var(--brand)',
                  color: 'white',
                  border: 'none',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                {loading ? (
                  <>
                    <Icon name="loader" size={14} style={{ animation: 'spin 1s linear infinite' }} />
                    Saving...
                  </>
                ) : (
                  <>
                    <Icon name="check" size={14} />
                    Save Profile
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
