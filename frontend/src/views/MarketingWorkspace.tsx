/* ===== Marketing Workspace -- AI-powered strategy, briefs, and campaign ideas ===== */
import { useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { Page, Card } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { EmptyState } from '../components/EmptyState';
import { useApp } from '../lib/appContext';

interface BriefSummary {
  id: string;
  title: string;
  objective: string;
  targetAudience: string;
  tone: string;
  channels: string[];
  keyMessages: string[];
  conceptCount: number;
  status: 'draft' | 'active' | 'completed';
}

interface Concept {
  id: string;
  title: string;
  description: string;
  tone: string;
  channels: string[];
  status: 'draft' | 'approved' | 'rejected';
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

// Mock data
const MOCK_BRIEF: BriefSummary = {
  id: 'brief-001',
  title: 'Summer Collection 2026',
  objective: 'Drive 40% increase in online sales and brand awareness',
  targetAudience: 'Fashion-conscious women 25-45, urban areas',
  tone: 'Energetic, sophisticated, playful',
  channels: ['Instagram', 'TikTok', 'Facebook', 'Email'],
  keyMessages: [
    'Exclusive summer collection now available',
    'Limited-time launch offers',
    'Free shipping on orders over $50'
  ],
  conceptCount: 5,
  status: 'active'
};

const MOCK_CONCEPTS: Concept[] = [
  {
    id: 'concept-1',
    title: 'Summer Vibes Campaign',
    description: 'Bright, tropical aesthetic showcasing new beach collection. Energetic music, dynamic transitions, user-generated content.',
    tone: 'Playful & uplifting',
    channels: ['Instagram', 'TikTok'],
    status: 'approved'
  },
  {
    id: 'concept-2',
    title: 'Limited Edition Drops',
    description: 'Exclusive limited-edition releases announced weekly. FOMO-driven storytelling with countdown timers and scarcity messaging.',
    tone: 'Exclusive & urgent',
    channels: ['Instagram Stories', 'Email'],
    status: 'approved'
  },
  {
    id: 'concept-3',
    title: 'Behind-the-Scenes Series',
    description: 'Documentary-style content showing design process, production, and styling. Authentic, transparent, educational.',
    tone: 'Authentic & informative',
    channels: ['YouTube', 'Instagram Reels'],
    status: 'draft'
  },
  {
    id: 'concept-4',
    title: 'Influencer Collaborations',
    description: 'Partner with fashion influencers for authentic product reviews and styling tips. Lifestyle integration approach.',
    tone: 'Aspirational & relatable',
    channels: ['Instagram', 'TikTok'],
    status: 'draft'
  },
  {
    id: 'concept-5',
    title: 'Interactive Shopping',
    description: 'Shoppable posts and reels with direct checkout. AR try-on features. Interactive quizzes for product recommendations.',
    tone: 'Engaging & helpful',
    channels: ['Instagram', 'Facebook'],
    status: 'draft'
  }
];

const MOCK_CHAT: ChatMessage[] = [
  {
    id: 'msg-1',
    role: 'user',
    content: 'What tone should we use for the summer campaign?',
    timestamp: new Date(Date.now() - 1800000)
  },
  {
    id: 'msg-2',
    role: 'assistant',
    content: 'For a summer campaign targeting fashion-conscious women 25-45, I recommend an "energetic yet sophisticated" tone that balances playfulness with elegance. This resonates well with aspirational audiences during seasonal campaigns.',
    timestamp: new Date(Date.now() - 1700000)
  },
  {
    id: 'msg-3',
    role: 'user',
    content: 'Generate 3 concept ideas for Instagram Reels',
    timestamp: new Date(Date.now() - 1200000)
  },
  {
    id: 'msg-4',
    role: 'assistant',
    content: 'Here are 3 Instagram Reel concepts:\n\n1. **Trend Riding** - Use trending audio with new collection styling\n2. **Styling Tips** - Quick 15-second look transformations\n3. **Day-to-Night** - Show versatility of pieces from casual to evening',
    timestamp: new Date(Date.now() - 1100000)
  }
];

// Component: Brief Summary Card
function BriefCard({ brief }: { brief: BriefSummary }) {
  return (
    <Card title={brief.title} sub={brief.objective}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Target Audience</div>
          <div style={{ fontSize: 13.5, fontWeight: 500 }}>{brief.targetAudience}</div>
        </div>
        <div>
          <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Tone</div>
          <div style={{ fontSize: 13.5, fontWeight: 500 }}>{brief.tone}</div>
        </div>
        <div>
          <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Channels</div>
          <div style={{ fontSize: 13.5, fontWeight: 500 }}>{brief.channels.length} channels</div>
        </div>
        <div>
          <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Concepts</div>
          <div style={{ fontSize: 13.5, fontWeight: 500 }}>{brief.conceptCount} ideas</div>
        </div>
      </div>
      <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
        <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 8 }}>Key Messages</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {brief.keyMessages.map((msg, i) => (
            <div key={i} style={{ fontSize: 13.5, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <span style={{ color: 'var(--brand)', fontWeight: 600, flex: 'none' }}>•</span>
              <span>{msg}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

// Component: Concept Card
function ConceptCard({ concept }: { concept: Concept }) {
  const statusColor = concept.status === 'approved' ? 'var(--brand)' : concept.status === 'draft' ? 'var(--ink-3)' : 'var(--err)';

  return (
    <div style={{ padding: 16, border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', cursor: 'pointer', transition: 'all 150ms', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 200 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 700, flex: 1, color: 'var(--ink)' }}>{concept.title}</div>
          <span style={{ fontSize: 10, fontWeight: 700, padding: '4px 8px', borderRadius: 'var(--radius-sm)', background: statusColor, color: '#fff', textTransform: 'uppercase' }}>{concept.status}</span>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>{concept.description}</p>
      </div>
      <div style={{ marginTop: 'auto' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', marginBottom: 6 }}>
          <strong>{concept.tone}</strong>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {concept.channels.map((ch) => (
            <span key={ch} style={{ fontSize: 11, padding: '3px 7px', borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)', color: 'var(--text-secondary)' }}>
              {ch}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// Component: Chat Interface
function CopilotChat({ messages }: { messages: ChatMessage[] }) {
  const [input, setInput] = useState('');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* Header */}
      <div style={{ paddingBottom: 12, borderBottom: '1px solid var(--line)', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <Icon name="brain" size={18} style={{ color: 'var(--brand)' }} />
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Marketing Copilot</h3>
        </div>
        <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-3)' }}>AI-powered strategy assistant</p>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.map((msg) => (
          <div key={msg.id} style={{ display: 'flex', gap: 10, justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
            {msg.role === 'assistant' && (
              <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--brand)', display: 'grid', placeItems: 'center', flex: 'none', color: '#fff' }}>
                <Icon name="sparkles" size={14} />
              </div>
            )}
            <div style={{
              maxWidth: '80%',
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              background: msg.role === 'user' ? 'var(--brand)' : 'var(--background-secondary-subtle)',
              color: msg.role === 'user' ? '#fff' : 'var(--text-primary)',
              fontSize: 13,
              lineHeight: 1.5,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word'
            }}>
              {msg.content}
            </div>
          </div>
        ))}
      </div>

      {/* Input */}
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => {
            if (e.key === 'Enter' && input.trim()) {
              setInput('');
            }
          }}
          placeholder="Ask marketing questions..."
          style={{
            flex: 1,
            height: 40,
            padding: '0 12px',
            border: '1px solid var(--line)',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--surface)',
            color: 'var(--ink)',
            fontSize: 13,
            outline: 'none'
          }}
        />
        <button className="icon-btn" title="Send" style={{ width: 40, height: 40 }}>
          <Icon name="send" size={16} />
        </button>
      </div>
    </div>
  );
}

export default function MarketingWorkspaceView() {
  const { client } = useApp();

  if (!client) {
    return (
      <Page>
        <EmptyState
          icon="briefcase"
          title="Select a client"
          description="Choose a client from the dashboard to access Marketing Workspace."
        />
      </Page>
    );
  }

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Marketing Workspace"
        description="AI-powered campaign strategy, briefs, and content ideas"
        action={{
          label: 'New Brief',
          icon: 'plus',
          onClick: () => null
        }}
      />

      {/* Two-column responsive layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--gap)', alignItems: 'start' }}>
        {/* Left: Brief + Concepts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
          {/* Campaign Brief */}
          <BriefCard brief={MOCK_BRIEF} />

          {/* Concepts Grid */}
          <Card title="Campaign Concepts" sub={`${MOCK_CONCEPTS.length} ideas generated`}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
              {MOCK_CONCEPTS.map((concept) => (
                <ConceptCard key={concept.id} concept={concept} />
              ))}
            </div>
          </Card>
        </div>

        {/* Right: Copilot Chat */}
        <Card title="" sub="" style={{ minHeight: 600 }}>
          <CopilotChat messages={MOCK_CHAT} />
        </Card>
      </div>
    </Page>
  );
}
