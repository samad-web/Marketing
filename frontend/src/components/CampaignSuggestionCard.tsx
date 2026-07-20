import { Icon } from './Icon';
import { Card } from './ui';
import { CampaignSuggestion } from '../lib/mockData/workspace';

interface CampaignSuggestionCardProps {
  suggestions?: CampaignSuggestion[];
  onGenerate?: (id: string) => void;
}

const difficultyColors: Record<string, string> = {
  easy: '#4ECB71',
  medium: '#F5A623',
  hard: '#E75C5C'
};

export function CampaignSuggestionCard({ suggestions = [], onGenerate }: CampaignSuggestionCardProps) {
  return (
    <Card title="Campaign Suggestions" sub="AI-recommended campaigns for your audience">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
        {suggestions.map((campaign) => (
          <div
            key={campaign.id}
            style={{
              padding: 14,
              borderRadius: 'var(--radius)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--background-surface-hover)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              transition: 'all 200ms'
            }}
          >
            {/* Badge */}
            <span className="badge-recommended" style={{ alignSelf: 'flex-start' }}>
              Recommended
            </span>

            {/* Content */}
            <div style={{ flex: 1 }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
                {campaign.title}
              </h4>
              <p style={{ fontSize: 12, margin: 0, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                {campaign.description}
              </p>
            </div>

            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginBottom: 4 }}>Estimated Reach</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {(campaign.estimatedReach / 1000).toFixed(1)}k
                </div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginBottom: 4 }}>Difficulty</div>
                <span
                  style={{
                    display: 'inline-block',
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '2px 6px',
                    borderRadius: 'var(--radius-sm)',
                    background: difficultyColors[campaign.difficulty] + '20',
                    color: difficultyColors[campaign.difficulty],
                    textTransform: 'capitalize'
                  }}
                >
                  {campaign.difficulty}
                </span>
              </div>
            </div>

            {/* Button */}
            <button className="btn btn-ai" style={{ width: '100%' }} onClick={() => onGenerate?.(campaign.id)}>
              <Icon name="sparkles" size={14} />
              Generate Campaign
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}
