import { Icon } from './Icon';
import { Card } from './ui';

interface MarketingHeroProps {
  businessName?: string;
  currentGoal?: string;
  campaignProgress?: number;
  todayPriority?: string;
}

export function MarketingHero({
  businessName = 'Your Business',
  currentGoal = 'Increase Customer Engagement',
  campaignProgress = 68,
  todayPriority = 'Launch Independence Day Campaign'
}: MarketingHeroProps) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';
  const emoji = hour < 12 ? '👋' : hour < 18 ? '☀️' : '🌙';

  return (
    <Card style={{ background: 'linear-gradient(135deg, var(--card-background) 0%, var(--card-hover) 100%)', minHeight: 180 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 24, height: '100%' }}>
        {/* Left: Greeting */}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 8 }}>
            {greeting} {emoji}
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 700, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
            Welcome back.
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>
            Let's grow {businessName} today.
          </p>
        </div>

        {/* Right: Current Goal & Progress */}
        <div style={{ flex: '0 0 260px' }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 8 }}>
            Current Goal
          </div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>
            {currentGoal}
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>
              Campaign Progress
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ flex: 1, height: 6, background: 'var(--background-surface-hover)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{ width: `${campaignProgress}%`, height: '100%', background: 'var(--brand-accent-primary)', borderRadius: 3, transition: 'width 300ms' }} />
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--brand-accent-primary)' }}>
                {campaignProgress}%
              </div>
            </div>
          </div>

          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>
            <Icon name="bolt" size={14} style={{ marginRight: 6, color: 'var(--brand-accent-primary)' }} />
            {todayPriority}
          </div>
        </div>
      </div>
    </Card>
  );
}
