/* ===== AI Design Assistant Sidebar -- Suggestions, metrics, natural language input ===== */
import { useState } from 'react';
import { Icon } from './Icon';
import { Card } from './ui';
import {
  MOCK_SUGGESTIONS,
  MOCK_DESIGN_METRICS,
  getTopSuggestions,
  getSuggestionsByCategory,
  getMetricsColor,
  getMetricsRating,
  applySuggestion,
  type Suggestion
} from '../lib/mockData/suggestions';

/* ===== Natural Language Input ===== */
function NLInput({
  onSubmit,
  isLoading
}: {
  onSubmit: (text: string) => void;
  isLoading: boolean;
}) {
  const [input, setInput] = useState('');

  const handleSubmit = () => {
    if (input.trim()) {
      onSubmit(input);
      setInput('');
    }
  };

  const placeholders = [
    'Make headline bigger...',
    'Use brand color...',
    'Better contrast...',
    'Eye-catching...',
    'Mobile-friendly...'
  ];
  const placeholder = placeholders[Math.floor(Math.random() * placeholders.length)];

  return (
    <Card title="Edit in Natural Language" sub="Describe the changes you want">
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          placeholder={placeholder}
          disabled={isLoading}
          style={{
            flex: 1,
            height: 40,
            padding: '0 12px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--line)',
            background: 'var(--surface)',
            color: 'var(--ink)',
            fontSize: 13,
            outline: 'none',
            opacity: isLoading ? 0.6 : 1
          }}
        />
        <button
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={!input.trim() || isLoading}
          style={{ flex: 'none' }}
        >
          {isLoading ? <Icon name="loader" size={16} /> : <Icon name="send" size={16} />}
        </button>
      </div>
    </Card>
  );
}

/* ===== Suggestion Card ===== */
function SuggestionCard({
  suggestion,
  onApply,
  isApplied = false
}: {
  suggestion: Suggestion;
  onApply: (id: string) => void;
  isApplied?: boolean;
}) {
  const categoryIcons: Record<string, string> = {
    design: 'palette',
    brand: 'sparkles',
    engagement: 'zap',
    platform: 'target'
  };

  const categoryColors: Record<string, string> = {
    design: '#6B2BF2',
    brand: '#E6197C',
    engagement: '#E08A18',
    platform: '#1F9D6B'
  };

  return (
    <div
      style={{
        padding: 12,
        borderRadius: 'var(--radius)',
        border: isApplied ? '1px solid var(--brand)' : '1px solid var(--line)',
        background: isApplied ? 'color-mix(in oklab, var(--brand) 10%, transparent)' : 'var(--surface)',
        display: 'flex',
        gap: 12,
        transition: 'all 0.2s'
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 'var(--radius-sm)',
          background: categoryColors[suggestion.category] + '20',
          color: categoryColors[suggestion.category],
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 'none'
        }}
      >
        <Icon name={categoryIcons[suggestion.category]} size={16} />
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink)' }}>
          {suggestion.title}
        </div>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2, lineHeight: 1.4 }}>
          {suggestion.description}
        </div>
        <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 6, display: 'flex', gap: 8, alignItems: 'center' }}>
          <div
            style={{
              width: 40,
              height: 4,
              borderRadius: 2,
              background: 'var(--line)',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                width: `${suggestion.confidence}%`,
                height: '100%',
                background: categoryColors[suggestion.category]
              }}
            />
          </div>
          <span>{suggestion.confidence}%</span>
        </div>
      </div>

      {/* Priority Badge + Apply Button */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center', flex: 'none' }}>
        <div
          style={{
            fontSize: 9,
            fontWeight: 700,
            padding: '3px 6px',
            borderRadius: 'var(--radius-sm)',
            background:
              suggestion.priority === 'high'
                ? '#E23B3B20'
                : suggestion.priority === 'medium'
                  ? '#E08A1820'
                  : '#8B735520',
            color:
              suggestion.priority === 'high'
                ? '#E23B3B'
                : suggestion.priority === 'medium'
                  ? '#E08A18'
                  : '#8B7355',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap'
          }}
        >
          {suggestion.priority}
        </div>
        <button
          onClick={() => onApply(suggestion.id)}
          style={{
            fontSize: 10,
            padding: '6px 10px',
            width: 'fit-content',
            borderRadius: 'var(--radius-sm)',
            border: 'none',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            transition: 'all 0.2s',
            background: isApplied ? 'var(--brand)' : 'var(--line)',
            color: isApplied ? '#fff' : 'var(--ink)'
          }}
        >
          <Icon name="check" size={12} />
          {isApplied ? 'Applied' : 'Apply'}
        </button>
      </div>
    </div>
  );
}

/* ===== Design Metrics ===== */
function DesignMetricsDisplay() {
  const metrics = MOCK_DESIGN_METRICS;

  return (
    <Card title="Design Quality Metrics" sub="Score: Overall design health">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {[
          { label: 'Readability', value: metrics.readabilityScore },
          { label: 'Brand Consistency', value: metrics.brandConsistency },
          { label: 'Engagement', value: metrics.engagementScore },
          { label: 'Platform Optimization', value: metrics.platformScore }
        ].map((metric) => (
          <div key={metric.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink)' }}>
                {metric.label}
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: getMetricsColor(metric.value)
                }}
              >
                {metric.value}%
              </div>
            </div>
            <div
              style={{
                height: 6,
                borderRadius: 3,
                background: 'var(--line)',
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  width: `${metric.value}%`,
                  height: '100%',
                  background: getMetricsColor(metric.value),
                  transition: 'width 0.3s'
                }}
              />
            </div>
          </div>
        ))}

        {/* Overall Score */}
        <div
          style={{
            padding: 12,
            borderRadius: 'var(--radius)',
            background: 'var(--background-secondary-subtle)',
            marginTop: 8,
            textAlign: 'center'
          }}
        >
          <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4 }}>OVERALL SCORE</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--brand)' }}>
            {Math.round((metrics.readabilityScore + metrics.brandConsistency + metrics.engagementScore + metrics.platformScore) / 4)}%
          </div>
          <div style={{ fontSize: 11, color: 'var(--ink-2)', marginTop: 4 }}>
            {getMetricsRating(Math.round((metrics.readabilityScore + metrics.brandConsistency + metrics.engagementScore + metrics.platformScore) / 4))}
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ===== Applied Suggestions History ===== */
function SuggestionsHistory({ appliedIds, onRemove }: { appliedIds: Set<string>; onRemove: (id: string) => void }) {
  const applied = MOCK_SUGGESTIONS.filter(s => appliedIds.has(s.id));

  if (applied.length === 0) {
    return (
      <Card title="Applied Suggestions" sub="No suggestions applied yet">
        <div style={{ textAlign: 'center', padding: 16, color: 'var(--ink-3)', fontSize: 12 }}>
          Apply suggestions to see them here
        </div>
      </Card>
    );
  }

  return (
    <Card title={`Applied Suggestions (${applied.length})`} sub="Successfully applied changes">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '400px', overflowY: 'auto' }}>
        {applied.map((s) => (
          <div
            key={s.id}
            style={{
              padding: 10,
              borderRadius: 'var(--radius-sm)',
              background: 'color-mix(in oklab, var(--brand) 10%, transparent)',
              border: '1px solid var(--brand)',
              display: 'flex',
              gap: 8,
              alignItems: 'center',
              fontSize: 12,
              transition: 'all 0.2s'
            }}
          >
            <Icon name="check" size={14} style={{ color: 'var(--brand)', flex: 'none' }} />
            <div style={{ flex: 1, color: 'var(--ink)' }}>
              <div style={{ fontWeight: 600, marginBottom: 2 }}>{s.title}</div>
              <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>{s.description}</div>
            </div>
            <button
              onClick={() => onRemove(s.id)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--ink-3)',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                fontSize: 11,
                fontWeight: 600,
                flex: 'none'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--line)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <Icon name="x" size={14} />
              Undo
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ===== Main AI Assistant Sidebar ===== */
export function AIAssistantSidebar() {
  const [appliedSuggestions, setAppliedSuggestions] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('appliedSuggestions');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'design' | 'brand' | 'engagement' | 'platform'>('all');

  const handleApply = (suggestionId: string) => {
    const newApplied = new Set(appliedSuggestions);
    if (newApplied.has(suggestionId)) {
      newApplied.delete(suggestionId);
    } else {
      newApplied.add(suggestionId);
    }
    setAppliedSuggestions(newApplied);
    // Persist to localStorage
    localStorage.setItem('appliedSuggestions', JSON.stringify(Array.from(newApplied)));
  };

  const handleSubmitNL = (text: string) => {
    setIsGenerating(true);
    // Simulate AI processing
    setTimeout(() => setIsGenerating(false), 1000);
  };

  const suggestions = selectedCategory === 'all' ? getTopSuggestions(5) : getSuggestionsByCategory(selectedCategory);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      {/* Natural Language Input */}
      <NLInput onSubmit={handleSubmitNL} isLoading={isGenerating} />

      {/* Category Filter */}
      <Card>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(['all', 'design', 'brand', 'engagement', 'platform'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{
                padding: '6px 10px',
                fontSize: 11,
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: selectedCategory === cat ? '2px solid var(--brand)' : '1px solid var(--line)',
                background: selectedCategory === cat ? 'var(--brand)08' : 'transparent',
                color: selectedCategory === cat ? 'var(--brand)' : 'var(--ink)',
                cursor: 'pointer',
                textTransform: 'capitalize',
                transition: 'all 0.2s'
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </Card>

      {/* Smart Suggestions */}
      {isGenerating ? (
        <Card title="Analyzing Design..." sub="AI is processing your request">
          <div style={{ textAlign: 'center', padding: 24 }}>
            <div style={{ fontSize: 24, marginBottom: 8 }}>✨</div>
            <div style={{ color: 'var(--ink-3)', fontSize: 12 }}>Generating suggestions based on best practices...</div>
          </div>
        </Card>
      ) : (
        <Card title={`Smart Suggestions (${suggestions.length})`} sub="Based on design best practices">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {suggestions.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                onApply={handleApply}
                isApplied={appliedSuggestions.has(suggestion.id)}
              />
            ))}
          </div>
        </Card>
      )}

      {/* Design Metrics */}
      <DesignMetricsDisplay />

      {/* Applied Suggestions History */}
      <SuggestionsHistory appliedIds={appliedSuggestions} onRemove={handleApply} />

      {/* Quick Actions */}
      <Card title="Quick Actions" sub="Powerful design improvements">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button className="btn btn-secondary" style={{ fontSize: 11 }}>
            <Icon name="zap" size={12} />
            Auto-Enhance
          </button>
          <button className="btn btn-secondary" style={{ fontSize: 11 }}>
            <Icon name="shuffle" size={12} />
            Regenerate
          </button>
          <button className="btn btn-secondary" style={{ fontSize: 11 }}>
            <Icon name="copy" size={12} />
            Apply All
          </button>
          <button className="btn btn-secondary" style={{ fontSize: 11 }}>
            <Icon name="undo" size={12} />
            Undo All
          </button>
        </div>
      </Card>
    </div>
  );
}
