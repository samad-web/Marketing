/* ===== Multi-Platform Generation Panel -- Platform selection, format management, generation status ===== */
import { useState } from 'react';
import { Icon } from './Icon';
import { Card } from './ui';
import { PLATFORMS, getPlatform, getFormatsByCategory, type Platform, type FormatSpec } from '../lib/platforms';
import {
  MOCK_GENERATED_POSTS,
  getGeneratedPostsByPlatform,
  countByPlatform,
  countByStatus,
  type GeneratedPost
} from '../lib/mockData/generation';

type ViewMode = 'platforms' | 'formats' | 'preview';

interface SelectedFormat {
  platformId: string;
  formatId: string;
}

/* ===== Platform Card ===== */
function PlatformCard({
  platform,
  isSelected,
  onToggle,
  formatCount,
  readyCount
}: {
  platform: Platform;
  isSelected: boolean;
  onToggle: () => void;
  formatCount: number;
  readyCount: number;
}) {
  return (
    <div
      onClick={onToggle}
      style={{
        padding: 12,
        borderRadius: 'var(--radius)',
        border: isSelected ? `2px solid ${platform.color}` : '1px solid var(--line)',
        background: isSelected ? `${platform.color}08` : 'var(--surface)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        transition: 'all 0.2s'
      }}
      onMouseEnter={(e) => {
        if (!isSelected) {
          (e.currentTarget as HTMLElement).style.borderColor = 'var(--brand)';
        }
      }}
      onMouseLeave={(e) => {
        if (!isSelected) {
          (e.currentTarget as HTMLElement).style.borderColor = 'var(--line)';
        }
      }}
    >
      {/* Checkbox */}
      <div
        style={{
          width: 20,
          height: 20,
          borderRadius: 'var(--radius-sm)',
          border: `2px solid ${isSelected ? platform.color : 'var(--line)'}`,
          background: isSelected ? platform.color : 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 'none'
        }}
      >
        {isSelected && <Icon name="check" size={12} style={{ color: '#fff' }} />}
      </div>

      {/* Platform info */}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>{platform.name}</div>
        <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 2 }}>
          {formatCount} format{formatCount !== 1 ? 's' : ''} • {readyCount} ready
        </div>
      </div>

      {/* Status indicator */}
      {readyCount > 0 && (
        <div
          style={{
            width: 24,
            height: 24,
            borderRadius: '50%',
            background: '#1F9D6B20',
            color: '#1F9D6B',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 10,
            fontWeight: 700,
            flex: 'none'
          }}
        >
          {readyCount}
        </div>
      )}
    </div>
  );
}

/* ===== Format Grid ===== */
function FormatGrid({
  platform,
  selectedFormats,
  onSelectFormat
}: {
  platform: Platform;
  selectedFormats: Set<string>;
  onSelectFormat: (formatId: string) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {platform.formats.map((format) => {
        const isSelected = selectedFormats.has(format.id);
        const generatedPosts = MOCK_GENERATED_POSTS.filter(
          p => p.platformId === platform.id && p.formatId === format.id && p.status === 'ready'
        );

        return (
          <div
            key={format.id}
            onClick={() => onSelectFormat(format.id)}
            style={{
              padding: 12,
              borderRadius: 'var(--radius-sm)',
              border: isSelected ? `2px solid var(--brand)` : '1px solid var(--line)',
              background: isSelected ? 'var(--brand)08' : 'var(--background-secondary-subtle)',
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.borderColor = 'var(--brand)';
            }}
            onMouseLeave={(e) => {
              if (!isSelected) {
                (e.currentTarget as HTMLElement).style.borderColor = 'var(--line)';
              }
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>
                {format.name}
              </div>
              <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4 }}>
                {format.width}×{format.height}px • {format.aspectRatio}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flex: 'none' }}>
              {generatedPosts.length > 0 && (
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    padding: '4px 8px',
                    borderRadius: 'var(--radius-sm)',
                    background: '#1F9D6B20',
                    color: '#1F9D6B'
                  }}
                >
                  ✓ {generatedPosts.length}
                </div>
              )}
              <div
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 'var(--radius-sm)',
                  border: `2px solid ${isSelected ? 'var(--brand)' : 'var(--line)'}`,
                  background: isSelected ? 'var(--brand)' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {isSelected && <Icon name="check" size={10} style={{ color: '#fff' }} />}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ===== Platform Preview ===== */
function PlatformPreview({ platform }: { platform: Platform }) {
  const generatedPosts = getGeneratedPostsByPlatform(platform.id);
  const stats = countByPlatform(platform.id);

  return (
    <Card title={platform.name} sub={`${stats.total} format${stats.total !== 1 ? 's' : ''}`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
            <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase' }}>Ready</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--status-success)' }}>{stats.ready}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
            <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase' }}>
              Generating
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--brand)' }}>{stats.generating}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
            <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase' }}>Failed</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--status-error)' }}>{stats.failed}</div>
          </div>
        </div>

        {/* Generated posts */}
        {generatedPosts.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-2)', textTransform: 'uppercase' }}>
              Generated Formats
            </div>
            {generatedPosts.slice(0, 5).map((post) => (
              <div
                key={post.id}
                style={{
                  padding: 10,
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--line)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink)' }}>{post.title}</div>
                  <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 2 }}>
                    {post.width}×{post.height}px
                  </div>
                </div>
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    padding: '4px 8px',
                    borderRadius: 'var(--radius-sm)',
                    background:
                      post.status === 'ready'
                        ? '#1F9D6B20'
                        : post.status === 'generating'
                          ? 'var(--brand)20'
                          : '#E23B3B20',
                    color:
                      post.status === 'ready'
                        ? '#1F9D6B'
                        : post.status === 'generating'
                          ? 'var(--brand)'
                          : '#E23B3B',
                    textTransform: 'capitalize'
                  }}
                >
                  {post.status}
                </div>
              </div>
            ))}
            {generatedPosts.length > 5 && (
              <div style={{ fontSize: 10, color: 'var(--ink-3)', textAlign: 'center' }}>
                +{generatedPosts.length - 5} more
              </div>
            )}
          </div>
        )}

        {/* Download button */}
        {generatedPosts.filter(p => p.status === 'ready').length > 0 && (
          <button
            className="btn btn-secondary"
            style={{ width: '100%' }}
          >
            <Icon name="download" size={14} />
            Download All ({generatedPosts.filter(p => p.status === 'ready').length})
          </button>
        )}
      </div>
    </Card>
  );
}

/* ===== Main Multi-Platform Panel ===== */
export function MultiPlatformPanel() {
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<string>>(
    new Set(['instagram', 'facebook', 'tiktok'])
  );
  const [selectedFormats, setSelectedFormats] = useState<Map<string, Set<string>>>(
    new Map([
      ['instagram', new Set(['ig_feed', 'ig_stories'])],
      ['facebook', new Set(['fb_feed'])],
      ['tiktok', new Set(['tt_video'])]
    ])
  );
  const [viewMode, setViewMode] = useState<ViewMode>('platforms');

  const togglePlatform = (platformId: string) => {
    const newSelected = new Set(selectedPlatforms);
    if (newSelected.has(platformId)) {
      newSelected.delete(platformId);
      const newFormats = new Map(selectedFormats);
      newFormats.delete(platformId);
      setSelectedFormats(newFormats);
    } else {
      newSelected.add(platformId);
      const platform = getPlatform(platformId);
      if (platform) {
        const newFormats = new Map(selectedFormats);
        newFormats.set(platformId, new Set([platform.formats[0]?.id || '']));
        setSelectedFormats(newFormats);
      }
    }
    setSelectedPlatforms(newSelected);
  };

  const toggleFormat = (platformId: string, formatId: string) => {
    const newFormats = new Map(selectedFormats);
    const platformFormats = newFormats.get(platformId) || new Set();
    if (platformFormats.has(formatId)) {
      platformFormats.delete(formatId);
    } else {
      platformFormats.add(formatId);
    }
    if (platformFormats.size > 0) {
      newFormats.set(platformId, platformFormats);
    }
    setSelectedFormats(newFormats);
  };

  const stats = countByStatus();
  const totalSelected = Array.from(selectedFormats.values()).reduce((sum, set) => sum + set.size, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      {/* Header Card */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>Multi-Platform Generation</div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>
              {selectedPlatforms.size} platform{selectedPlatforms.size !== 1 ? 's' : ''} • {totalSelected} format
              {totalSelected !== 1 ? 's' : ''}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary">
              <Icon name="sparkles" size={14} />
              Generate
            </button>
            <button className="btn btn-secondary">
              <Icon name="download" size={14} />
              Download All
            </button>
          </div>
        </div>
      </Card>

      {/* Generation Status */}
      {(stats.ready > 0 || stats.generating > 0 || stats.failed > 0) && (
        <Card title="Generation Status" sub="Overall progress">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: '#1F9D6B20' }}>
              <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase' }}>
                Ready
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#1F9D6B' }}>{stats.ready}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--brand)20' }}>
              <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase' }}>
                Generating
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--brand)' }}>{stats.generating}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: '#E23B3B20' }}>
              <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase' }}>
                Failed
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#E23B3B' }}>{stats.failed}</div>
            </div>
          </div>
        </Card>
      )}

      {/* View Selector */}
      <Card>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['platforms', 'formats', 'preview'] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              style={{
                padding: '8px 12px',
                fontSize: 12,
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: mode === viewMode ? '2px solid var(--brand)' : '1px solid var(--line)',
                background: mode === viewMode ? 'var(--brand)08' : 'transparent',
                color: mode === viewMode ? 'var(--brand)' : 'var(--ink)',
                cursor: 'pointer',
                textTransform: 'capitalize',
                transition: 'all 0.2s'
              }}
            >
              {mode === 'platforms' && <Icon name="grid" size={14} style={{ marginRight: 4 }} />}
              {mode === 'formats' && <Icon name="layers" size={14} style={{ marginRight: 4 }} />}
              {mode === 'preview' && <Icon name="eye" size={14} style={{ marginRight: 4 }} />}
              {mode}
            </button>
          ))}
        </div>
      </Card>

      {/* Platforms View */}
      {viewMode === 'platforms' && (
        <Card title="Select Platforms" sub="Choose which platforms to generate for">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
            {PLATFORMS.map((platform) => (
              <PlatformCard
                key={platform.id}
                platform={platform}
                isSelected={selectedPlatforms.has(platform.id)}
                onToggle={() => togglePlatform(platform.id)}
                formatCount={platform.formats.length}
                readyCount={getGeneratedPostsByPlatform(platform.id).filter(p => p.status === 'ready').length}
              />
            ))}
          </div>
        </Card>
      )}

      {/* Formats View */}
      {viewMode === 'formats' && selectedPlatforms.size > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
          {Array.from(selectedPlatforms).map((platformId) => {
            const platform = getPlatform(platformId);
            if (!platform) return null;
            const platformFormats = selectedFormats.get(platformId) || new Set();

            return (
              <Card key={platformId} title={platform.name} sub="Select formats to generate">
                <FormatGrid
                  platform={platform}
                  selectedFormats={platformFormats}
                  onSelectFormat={(formatId) => toggleFormat(platformId, formatId)}
                />
              </Card>
            );
          })}
        </div>
      )}

      {/* Preview View */}
      {viewMode === 'preview' && selectedPlatforms.size > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
          {Array.from(selectedPlatforms).map((platformId) => {
            const platform = getPlatform(platformId);
            if (!platform) return null;
            return <PlatformPreview key={platformId} platform={platform} />;
          })}
        </div>
      )}

      {selectedPlatforms.size === 0 && viewMode !== 'platforms' && (
        <Card>
          <div style={{ textAlign: 'center', padding: 32, color: 'var(--ink-3)' }}>
            <Icon name="inbox" size={32} style={{ marginBottom: 12, opacity: 0.3 }} />
            <div>No platforms selected. Go to "platforms" tab to select.</div>
          </div>
        </Card>
      )}
    </div>
  );
}
