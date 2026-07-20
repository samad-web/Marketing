/* ===== Campaign Builder -- Campaign management, timeline, goals, analytics ===== */
import { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Card, Page } from '../components/ui';
import { MOCK_CAMPAIGNS, getCampaignById, getProgressPercentage, Campaign, CampaignPoster } from '../lib/mockData/campaigns';

/* ===== Campaign Card Component ===== */
function CampaignCard({ campaign }: { campaign: Campaign }) {
  const progress = getProgressPercentage(campaign);
  const statusColors: Record<Campaign['status'], string> = {
    active: '#1F9D6B',
    draft: '#8B7355',
    scheduled: '#6B2BF2',
    completed: '#6D8FA3',
    paused: '#E08A18'
  };

  return (
    <div
      style={{
        padding: 16,
        borderRadius: 'var(--radius)',
        border: '1px solid var(--line)',
        background: 'var(--surface)',
        cursor: 'pointer',
        transition: 'all 0.2s',
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}
      onMouseEnter={(e) => {
        const el = e.currentTarget;
        el.style.borderColor = 'var(--brand)';
        el.style.boxShadow = '0 4px 12px rgba(230, 25, 124, 0.1)';
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget;
        el.style.borderColor = 'var(--line)';
        el.style.boxShadow = 'none';
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>{campaign.name}</div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>{campaign.description}</div>
        </div>
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            padding: '4px 10px',
            borderRadius: 'var(--radius-sm)',
            background: statusColors[campaign.status],
            color: '#fff',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap'
          }}
        >
          {campaign.status}
        </span>
      </div>

      {/* Progress Bar */}
      <div>
        <div
          style={{
            height: 4,
            borderRadius: 2,
            background: 'var(--line)',
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progress}%`,
              background: 'var(--brand)',
              transition: 'width 0.3s'
            }}
          />
        </div>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4 }}>
          {progress}% complete • {campaign.posters.length} posters
        </div>
      </div>

      {/* Dates */}
      <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 2 }}>START DATE</div>
          {new Date(campaign.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
        <div>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 2 }}>END DATE</div>
          {new Date(campaign.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
      </div>

      {/* Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
        <div style={{ fontSize: 12 }}>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4 }}>REACH</div>
          <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{(campaign.metrics.impressions / 1000).toFixed(0)}K</div>
        </div>
        <div style={{ fontSize: 12 }}>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4 }}>ENGAGEMENT</div>
          <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{(campaign.metrics.engagementRate * 100).toFixed(1)}%</div>
        </div>
      </div>

      {/* Channels */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {campaign.channels.map((channel) => (
          <span
            key={channel}
            style={{
              fontSize: 11,
              padding: '4px 8px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--background-secondary-subtle)',
              color: 'var(--ink-2)'
            }}
          >
            {channel}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ===== Campaign Detail Tabs ===== */

function OverviewTab({ campaign }: { campaign: Campaign }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      {/* Goals */}
      <Card title="Campaign Goals" sub="Target metrics for this campaign">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          {campaign.goals.reach && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>Target Reach</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--brand)' }}>
                {(campaign.goals.reach / 1000).toFixed(0)}K
              </div>
            </div>
          )}
          {campaign.goals.engagement && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>Engagement Target</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--brand)' }}>{campaign.goals.engagement}</div>
            </div>
          )}
          {campaign.goals.conversions && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>Conversion Target</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--brand)' }}>{campaign.goals.conversions}</div>
            </div>
          )}
          {campaign.goals.sales && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>Revenue Target</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--brand)' }}>
                ${(campaign.goals.sales / 1000).toFixed(0)}K
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Timeline & Milestones */}
      <Card title="Timeline & Milestones" sub="Key dates and milestones">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {campaign.milestones.map((milestone, idx) => (
            <div
              key={milestone.name}
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
                paddingBottom: idx < campaign.milestones.length - 1 ? 12 : 0,
                borderBottom: idx < campaign.milestones.length - 1 ? '1px solid var(--line)' : 'none'
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: milestone.status === 'completed' ? 'var(--status-success)' : 'var(--line)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flex: 'none'
                }}
              >
                {milestone.status === 'completed' && <Icon name="check" size={16} style={{ color: '#fff' }} />}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>{milestone.name}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>
                  {new Date(milestone.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Current Performance */}
      <Card title="Current Performance" sub="Real-time campaign metrics">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16 }}>
          <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', marginBottom: 8 }}>Impressions</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink)' }}>{(campaign.metrics.impressions / 1000).toFixed(0)}K</div>
          </div>
          <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', marginBottom: 8 }}>Clicks</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink)' }}>{campaign.metrics.clicks}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', marginBottom: 8 }}>Conversions</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink)' }}>{campaign.metrics.conversions}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', marginBottom: 8 }}>Engagement Rate</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink)' }}>{(campaign.metrics.engagementRate * 100).toFixed(1)}%</div>
          </div>
        </div>
      </Card>
    </div>
  );
}

function ContentTab({ campaign }: { campaign: Campaign }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      <Card title="Campaign Posters & Assets" sub={`${campaign.posters.length} posters in this campaign`}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: 16
          }}
        >
          {campaign.posters.map((poster) => (
            <div
              key={poster.id}
              style={{
                borderRadius: 'var(--radius)',
                border: '1px solid var(--line)',
                overflow: 'hidden',
                background: 'var(--surface)',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              {/* Thumbnail placeholder */}
              <div
                style={{
                  height: 120,
                  background: 'linear-gradient(135deg, var(--brand) 0%, var(--background-secondary) 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Icon name="image" size={32} style={{ color: 'rgba(255, 255, 255, 0.4)' }} />
              </div>
              {/* Info */}
              <div style={{ padding: 12, flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>{poster.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>{poster.format}</div>
                </div>
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    padding: '4px 8px',
                    borderRadius: 'var(--radius-sm)',
                    background: poster.status === 'published' ? '#1F9D6B33' : poster.status === 'scheduled' ? '#6B2BF233' : '#8B735533',
                    color: poster.status === 'published' ? '#1F9D6B' : poster.status === 'scheduled' ? '#6B2BF2' : '#8B7355',
                    textTransform: 'uppercase',
                    width: 'fit-content'
                  }}
                >
                  {poster.status}
                </div>
              </div>
            </div>
          ))}

          {/* New poster button */}
          <button
            className="btn btn-secondary"
            style={{
              height: 'auto',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              minHeight: 200,
              borderStyle: 'dashed'
            }}
          >
            <Icon name="plus" size={24} />
            <div style={{ fontSize: 12, fontWeight: 600 }}>Generate New Poster</div>
          </button>
        </div>
      </Card>
    </div>
  );
}

function SchedulingTab({ campaign }: { campaign: Campaign }) {
  const scheduledPosters = campaign.posters.filter((p) => p.scheduledDate);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      <Card title="Post Schedule" sub="Scheduled posts for this campaign">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {scheduledPosters.length > 0 ? (
            scheduledPosters.map((poster) => (
              <div
                key={poster.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 12,
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--background-secondary-subtle)',
                  borderLeft: '4px solid var(--brand)'
                }}
              >
                <Icon name="calendar" size={16} style={{ color: 'var(--brand)' }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>{poster.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>
                    {new Date(poster.scheduledDate || '').toLocaleDateString('en-US', {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--ink-3)' }}>No scheduled posts yet</div>
          )}
        </div>
      </Card>

      <Card title="Schedule a New Post" sub="Add another post to the campaign calendar">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 12
          }}
        >
          <button className="btn btn-primary">
            <Icon name="calendar-plus" size={14} />
            Schedule Existing Post
          </button>
          <button className="btn btn-secondary">
            <Icon name="plus" size={14} />
            Create & Schedule New
          </button>
        </div>
      </Card>
    </div>
  );
}

function AnalyticsTab({ campaign }: { campaign: Campaign }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      <Card title="Campaign Analytics" sub="Performance metrics and insights">
        {/* Charts placeholder */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16 }}>
          <div
            style={{
              height: 200,
              borderRadius: 'var(--radius)',
              background: 'linear-gradient(135deg, var(--background-secondary) 0%, var(--background-secondary-subtle) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <Icon name="bar-chart-3" size={32} style={{ color: 'var(--ink-3)' }} />
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Reach Trend (Chart)</div>
          </div>

          <div
            style={{
              height: 200,
              borderRadius: 'var(--radius)',
              background: 'linear-gradient(135deg, var(--background-secondary) 0%, var(--background-secondary-subtle) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <Icon name="bar-chart-3" size={32} style={{ color: 'var(--ink-3)' }} />
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Engagement Trend (Chart)</div>
          </div>

          <div
            style={{
              height: 200,
              borderRadius: 'var(--radius)',
              background: 'linear-gradient(135deg, var(--background-secondary) 0%, var(--background-secondary-subtle) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <Icon name="bar-chart-3" size={32} style={{ color: 'var(--ink-3)' }} />
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Conversion Funnel (Chart)</div>
          </div>
        </div>
      </Card>

      {/* Detailed Metrics Table */}
      <Card title="Detailed Metrics" sub="By-channel performance breakdown">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line)' }}>
                <th style={{ textAlign: 'left', padding: '8px 0', fontWeight: 600, color: 'var(--ink-2)' }}>Channel</th>
                <th style={{ textAlign: 'right', padding: '8px 0', fontWeight: 600, color: 'var(--ink-2)' }}>Impressions</th>
                <th style={{ textAlign: 'right', padding: '8px 0', fontWeight: 600, color: 'var(--ink-2)' }}>Clicks</th>
                <th style={{ textAlign: 'right', padding: '8px 0', fontWeight: 600, color: 'var(--ink-2)' }}>CTR</th>
                <th style={{ textAlign: 'right', padding: '8px 0', fontWeight: 600, color: 'var(--ink-2)' }}>Conversions</th>
              </tr>
            </thead>
            <tbody>
              {campaign.channels.map((channel) => (
                <tr key={channel} style={{ borderBottom: '1px solid var(--line)' }}>
                  <td style={{ padding: '12px 0', color: 'var(--ink)' }}>{channel}</td>
                  <td style={{ textAlign: 'right', padding: '12px 0', color: 'var(--ink)' }}>
                    {Math.round(campaign.metrics.impressions / campaign.channels.length).toLocaleString()}
                  </td>
                  <td style={{ textAlign: 'right', padding: '12px 0', color: 'var(--ink)' }}>
                    {Math.round(campaign.metrics.clicks / campaign.channels.length)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '12px 0', color: 'var(--ink)' }}>
                    {((campaign.metrics.clicks / campaign.metrics.impressions) * 100).toFixed(2)}%
                  </td>
                  <td style={{ textAlign: 'right', padding: '12px 0', color: 'var(--ink)' }}>
                    {Math.round(campaign.metrics.conversions / campaign.channels.length)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function SettingsTab({ campaign }: { campaign: Campaign }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      <Card title="Campaign Information" sub="Basic campaign details">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6, display: 'block' }}>Campaign Name</label>
            <input
              type="text"
              value={campaign.name}
              readOnly
              style={{ width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5 }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6, display: 'block' }}>Description</label>
            <textarea
              value={campaign.description}
              readOnly
              style={{
                width: '100%',
                minHeight: 80,
                padding: '12px',
                borderRadius: 10,
                border: '1px solid var(--line-2)',
                background: 'var(--surface)',
                color: 'var(--ink)',
                fontSize: 13.5,
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6, display: 'block' }}>Objective</label>
            <input
              type="text"
              value={campaign.objective}
              readOnly
              style={{ width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5 }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6, display: 'block' }}>Target Audience</label>
            <input
              type="text"
              value={campaign.targetAudience}
              readOnly
              style={{ width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5 }}
            />
          </div>
        </div>
      </Card>

      <Card title="Brand Kit" sub="Select brand guidelines to apply">
        <div
          style={{
            padding: 16,
            borderRadius: 'var(--radius-sm)',
            background: 'var(--background-secondary-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>Stella Collections</div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4 }}>Using current brand kit for this campaign</div>
          </div>
          <button className="btn btn-secondary btn-sm">Change</button>
        </div>
      </Card>

      <Card title="Channels" sub="Distribution channels for this campaign">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {campaign.channels.map((channel) => (
            <span
              key={channel}
              style={{
                fontSize: 12,
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--brand)33',
                color: 'var(--brand)',
                fontWeight: 600
              }}
            >
              {channel}
            </span>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ===== Campaign Detail View ===== */
function CampaignDetailView({ campaign }: { campaign: Campaign }) {
  const [tab, setTab] = useState<'overview' | 'content' | 'scheduling' | 'analytics' | 'settings'>('overview');

  return (
    <Page>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Header */}
        <div>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--ink)' }}>{campaign.name}</div>
          <div style={{ fontSize: 14, color: 'var(--ink-3)', marginTop: 4 }}>{campaign.description}</div>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: 'flex',
            gap: 24,
            borderBottom: '1px solid var(--line)',
            position: 'relative'
          }}
        >
          {(['overview', 'content', 'scheduling', 'analytics', 'settings'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: '12px 0',
                fontSize: 13,
                fontWeight: 600,
                color: tab === t ? 'var(--brand)' : 'var(--ink-3)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                textTransform: 'capitalize',
                borderBottom: tab === t ? '2px solid var(--brand)' : 'none',
                marginBottom: -1,
                transition: 'all 0.2s'
              }}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {tab === 'overview' && <OverviewTab campaign={campaign} />}
        {tab === 'content' && <ContentTab campaign={campaign} />}
        {tab === 'scheduling' && <SchedulingTab campaign={campaign} />}
        {tab === 'analytics' && <AnalyticsTab campaign={campaign} />}
        {tab === 'settings' && <SettingsTab campaign={campaign} />}
      </div>
    </Page>
  );
}

/* ===== Campaign List View ===== */
function CampaignListView() {
  const [statusFilter, setStatusFilter] = useState<Campaign['status'] | 'all'>('all');

  const filteredCampaigns = useMemo(() => {
    if (statusFilter === 'all') return MOCK_CAMPAIGNS;
    return MOCK_CAMPAIGNS.filter((c) => c.status === statusFilter);
  }, [statusFilter]);

  return (
    <Page>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--ink)' }}>Campaigns</div>
            <div style={{ fontSize: 14, color: 'var(--ink-3)', marginTop: 4 }}>Manage your marketing campaigns</div>
          </div>
          <button className="btn btn-primary">
            <Icon name="plus" size={16} />
            New Campaign
          </button>
        </div>

        {/* Filter */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['all', 'active', 'draft', 'scheduled', 'completed', 'paused'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              style={{
                padding: '8px 16px',
                fontSize: 12,
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: statusFilter === status ? `2px solid var(--brand)` : '1px solid var(--line)',
                background: statusFilter === status ? 'var(--brand)08' : 'transparent',
                color: statusFilter === status ? 'var(--brand)' : 'var(--ink)',
                cursor: 'pointer',
                transition: 'all 0.2s',
                textTransform: 'capitalize'
              }}
            >
              {status === 'all' ? 'All Campaigns' : status}
            </button>
          ))}
        </div>

        {/* Campaign Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: 16
          }}
        >
          {filteredCampaigns.map((campaign) => (
            <div
              key={campaign.id}
              onClick={() => window.history.pushState({}, '', `/campaigns/${campaign.id}`)}
              style={{ cursor: 'pointer' }}
            >
              <CampaignCard campaign={campaign} />
            </div>
          ))}
        </div>

        {filteredCampaigns.length === 0 && (
          <div style={{ textAlign: 'center', padding: 48, color: 'var(--ink-3)' }}>
            <Icon name="inbox" size={32} style={{ marginBottom: 12, opacity: 0.5 }} />
            <div>No campaigns found</div>
          </div>
        )}
      </div>
    </Page>
  );
}

/* ===== Main Component ===== */
export function CampaignsView() {
  const { campaignId } = useParams<{ campaignId?: string }>();

  if (campaignId) {
    const campaign = getCampaignById(campaignId);
    if (!campaign) {
      return (
        <Page>
          <div style={{ textAlign: 'center', padding: 48 }}>
            <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)' }}>Campaign not found</div>
            <button
              onClick={() => window.history.back()}
              className="btn btn-secondary"
              style={{ marginTop: 16 }}
            >
              Go Back
            </button>
          </div>
        </Page>
      );
    }
    return <CampaignDetailView campaign={campaign} />;
  }

  return <CampaignListView />;
}
