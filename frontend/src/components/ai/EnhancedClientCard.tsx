import { useState } from 'react';
import { useAsync } from '../../lib/useAsync';
import { useApp } from '../../lib/appContext';
import { Icon } from '../Icon';
import { clientColor } from '../../lib/data';
import { ExpandableSection } from './ExpandableSection';
import { EditableBrandField } from './EditableBrandField';
import { AIProfileBadge } from './AIProfileBadge';

interface EnhancedClientCardProps {
  clientId: string;
  clientName: string;
  clientSlug: string;
  onOpenClient: () => void;
}

export function EnhancedClientCard({
  clientId,
  clientName,
  clientSlug,
  onOpenClient,
}: EnhancedClientCardProps) {
  const { toast } = useApp();
  const [showAISection, setShowAISection] = useState(false);

  const profileState = useAsync(
    async () => {
      const response = await fetch(`/api/clients/${clientId}/ai/brand-profile`);
      if (response.status === 404) return null;
      if (!response.ok) throw new Error('Failed to fetch brand profile');
      return response.json();
    },
    [clientId],
    { key: `profile:${clientId}` }
  );

  const { data: profile, loading: profileLoading } = profileState;

  const handleFieldUpdate = async (field: string, value: string) => {
    try {
      const response = await fetch(`/api/clients/${clientId}/ai/brand-profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value || null }),
      });

      if (!response.ok) throw new Error('Failed to update');

      toast(`${field} updated`);
      // Refetch to get fresh data
      await profileState.refetch();
    } catch (error: any) {
      toast(error.message || 'Error updating profile');
      throw error;
    }
  };

  return (
    <button
      onClick={onOpenClient}
      style={{
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        textAlign: 'left',
        cursor: 'pointer',
        background: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 'var(--radius-md)',
        transition: 'all 150ms',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = 'var(--line-2)';
        (e.currentTarget as HTMLElement).style.boxShadow = '0 2px 8px rgba(0,0,0,0.06)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = 'var(--line)';
        (e.currentTarget as HTMLElement).style.boxShadow = 'none';
      }}
    >
      {/* Header: Avatar + Name + AI Badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 11, width: '100%' }}>
        <div
          className="client-avatar"
          style={{
            background: clientColor(clientSlug),
            width: 38,
            height: 38,
            fontSize: 16,
            borderRadius: 11,
            display: 'grid',
            placeItems: 'center',
            fontWeight: 700,
            color: 'white',
            flex: 'none',
          }}
        >
          {clientName[0]}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: 14.5,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {clientName}
          </div>
          <div
            style={{
              fontSize: 11.5,
              color: 'var(--ink-3)',
              marginTop: 2,
            }}
          >
            {profileLoading ? (
              'Loading profile...'
            ) : profile ? (
              <AIProfileBadge hasProfile={true} industry={profile.industry} />
            ) : (
              <AIProfileBadge hasProfile={false} />
            )}
          </div>
        </div>
        <Icon name="arrowRight" size={16} style={{ color: 'var(--ink-3)', flex: 'none' }} />
      </div>

      {/* Brand Profile Section */}
      {!profileLoading && profile && (
        <div style={{ fontSize: 12 }}>
          <ExpandableSection title="Brand Profile" defaultOpen={false}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {profile.industry && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 500 }}>
                    Industry
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 2 }}>
                    {profile.subIndustry
                      ? `${profile.industry} → ${profile.subIndustry}`
                      : profile.industry}
                  </div>
                </div>
              )}

              {profile.personality && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 500 }}>
                    Personality
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 2 }}>
                    {profile.personality}
                  </div>
                </div>
              )}

              {profile.preferredTone && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 500 }}>
                    Tone
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 2 }}>
                    {profile.preferredTone}
                  </div>
                </div>
              )}

              {profile.targetAudience && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 500 }}>
                    Target Audience
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 2 }}>
                    {profile.targetAudience}
                  </div>
                </div>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAISection(!showAISection);
                }}
                style={{
                  marginTop: 4,
                  padding: '6px 8px',
                  borderRadius: 4,
                  background: 'color-mix(in oklab, var(--brand) 12%, transparent)',
                  color: 'var(--brand)',
                  border: 'none',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {showAISection ? 'Hide' : 'Edit'} AI Profile
              </button>
            </div>
          </ExpandableSection>
        </div>
      )}

      {/* Inline Edit Section */}
      {showAISection && profile && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            padding: 10,
            borderRadius: 6,
            background: 'var(--surface-2)',
            border: '1px solid var(--line)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <EditableBrandField
            label="Industry"
            value={profile.industry}
            onSave={(v) => handleFieldUpdate('industry', v)}
          />
          <EditableBrandField
            label="Personality"
            value={profile.personality}
            onSave={(v) => handleFieldUpdate('personality', v)}
          />
          <EditableBrandField
            label="Preferred Tone"
            value={profile.preferredTone}
            onSave={(v) => handleFieldUpdate('preferredTone', v)}
          />
          <EditableBrandField
            label="Target Audience"
            value={profile.targetAudience}
            onSave={(v) => handleFieldUpdate('targetAudience', v)}
          />
        </div>
      )}

      {/* Setup CTA */}
      {!profileLoading && !profile && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            padding: 10,
            borderRadius: 6,
            background: 'color-mix(in oklab, var(--brand) 10%, transparent)',
            border: '1px solid var(--brand)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
          }}
        >
          <Icon name="sparkles" size={14} style={{ color: 'var(--brand)' }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--brand)', flex: 1 }}>
            Set up AI Profile
          </span>
          <Icon name="arrowRight" size={12} style={{ color: 'var(--brand)' }} />
        </div>
      )}
    </button>
  );
}
