import { useState } from 'react';
import { Icon } from './Icon';
import { Card } from './ui';

const suggestedPrompts = [
  'Create a Diwali Campaign',
  'Plan August Content',
  'Promote My Business',
  'Generate Festival Offers',
  'Improve Instagram Reach',
  'Generate Lead Magnet',
  'Create WhatsApp Campaign'
];

export function MarketingChat() {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'ai'; content: string }>>([
    { role: 'ai', content: 'Hello! I\'m your AI marketing copilot. How can I help you grow your business today?' }
  ]);
  const [input, setInput] = useState('');

  const handleSend = () => {
    if (!input.trim()) return;
    setMessages([...messages, { role: 'user', content: input }]);
    setInput('');
    // Simulate AI response
    setTimeout(() => {
      setMessages(prev => [
        ...prev,
        { role: 'ai', content: 'That\'s a great idea! I can help you create compelling content for that. What\'s your target audience?' }
      ]);
    }, 600);
  };

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', minHeight: 500, padding: 0 }}>
      {/* Header */}
      <div style={{ padding: 16, borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <Icon name="sparkles" size={18} className="icon-ai" />
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>Marketing Copilot</div>
          <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>AI-powered strategy assistant</div>
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.length === 1 && messages[0].role === 'ai' && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 10, textTransform: 'uppercase' }}>
              Suggested Prompts
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
              {suggestedPrompts.map((prompt, i) => (
                <button
                  key={i}
                  className="btn btn-ghost btn-sm"
                  onClick={() => setInput(prompt)}
                  style={{ textAlign: 'left', whiteSpace: 'normal', height: 'auto', padding: '10px 12px' }}
                >
                  <Icon name="arrow-right" size={12} style={{ marginRight: 6 }} />
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} style={{ display: 'flex', gap: 10, justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
            {msg.role === 'ai' && (
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: 'var(--brand-accent-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flex: 'none',
                  color: 'var(--brand-accent-primary)'
                }}
              >
                <Icon name="sparkles" size={14} />
              </div>
            )}
            <div
              style={{
                maxWidth: '75%',
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                background: msg.role === 'user' ? 'var(--brand-accent-primary)' : 'var(--background-surface-hover)',
                color: msg.role === 'user' ? '#0B1426' : 'var(--text-primary)',
                fontSize: 13,
                lineHeight: 1.5
              }}
            >
              {msg.content}
            </div>
          </div>
        ))}
      </div>

      {/* Input */}
      <div style={{ padding: 16, borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => {
            if (e.key === 'Enter') handleSend();
          }}
          placeholder="Ask marketing questions..."
          style={{
            flex: 1,
            padding: '10px 12px',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--input-background)',
            color: 'var(--input-text)',
            fontSize: 13,
            outline: 'none',
            transition: 'border-color 150ms'
          }}
        />
        <button className="btn btn-ai" onClick={handleSend}>
          <Icon name="send" size={14} />
        </button>
      </div>
    </Card>
  );
}
