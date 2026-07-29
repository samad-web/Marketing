/* ===== Brand Kit Tab -- Brand identity, colors, typography, assets, voice ===== */
import { useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { Card } from './ui';

interface BrandIdentity {
  name: string;
  tagline: string;
  values: string[];
}

interface BrandColors {
  primary: string;
  secondary: string;
  accent: string;
  neutrals: { light: string; medium: string; dark: string };
  semantic: { success: string; warning: string; error: string; info: string };
}

interface BrandFont {
  name: string;
  family: string;
}

interface BrandKit {
  identity: BrandIdentity;
  colors: BrandColors;
  fonts: { display: BrandFont; ui: BrandFont; mono: BrandFont };
  voice: { tone: string; guidelines: string; dos: string[]; donts: string[] };
}

// Mock data
const MOCK_BRAND: BrandKit = {
  identity: {
    name: 'Stella Collections',
    tagline: 'Timeless Fashion for Modern Life',
    values: ['Sustainability', 'Quality', 'Accessibility', 'Innovation']
  },
  colors: {
    primary: '#E6197C',
    secondary: '#6D8FA3',
    accent: '#93CACA',
    neutrals: {
      light: '#FAFAF9',
      medium: '#8B7355',
      dark: '#1A151E'
    },
    semantic: {
      success: '#1F9D6B',
      warning: '#E08A18',
      error: '#E23B3B',
      info: '#6B2BF2'
    }
  },
  fonts: {
    display: { name: 'Bricolage Grotesque', family: 'Bricolage Grotesque, sans-serif' },
    ui: { name: 'Hanken Grotesk', family: 'Hanken Grotesk, system-ui, sans-serif' },
    mono: { name: 'Space Mono', family: 'Space Mono, monospace' }
  },
  voice: {
    tone: 'Sophisticated, approachable, inspiring. We speak to modern women who value quality and sustainability. Bold but not aggressive. Elegant but not pretentious.',
    guidelines: 'Always emphasize quality over quantity. Celebrate sustainability efforts. Empower customers to make conscious choices. Show real people and real stories.',
    dos: ['Use inclusive language', 'Celebrate diversity', 'Be transparent', 'Use quality imagery', 'Tell real stories'],
    donts: ['Use clichés', 'Over-promise', 'Ignore sustainability', 'Use low-quality images', 'Be condescending']
  }
};

// Section: Brand Identity
function BrandIdentitySection({ brand, onUpdate }: { brand: BrandKit; onUpdate: (updates: Partial<BrandKit>) => void }) {
  return (
    <Card title="Brand Identity" sub="Core brand definition">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Brand Name */}
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6, display: 'block' }}>Brand Name</label>
          <input
            type="text"
            value={brand.identity.name}
            onChange={(e) => onUpdate({ ...brand, identity: { ...brand.identity, name: e.target.value } })}
            style={{ width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5 }}
          />
        </div>

        {/* Tagline */}
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6, display: 'block' }}>Tagline</label>
          <input
            type="text"
            value={brand.identity.tagline}
            onChange={(e) => onUpdate({ ...brand, identity: { ...brand.identity, tagline: e.target.value } })}
            style={{ width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5 }}
          />
        </div>

        {/* Values */}
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8, display: 'block' }}>Brand Values</label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {brand.identity.values.map((value) => (
              <span key={value} style={{ fontSize: 12, padding: '6px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--brand)', color: '#fff', fontWeight: 600 }}>
                {value}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

// Section: Color Palette
function ColorPaletteSection({ brand }: { brand: BrandKit }) {
  const ColorSwatch = ({ name, hex }: { name: string; hex: string }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottom: '1px solid var(--line)' }}>
      <div style={{ width: 60, height: 60, borderRadius: 'var(--radius-sm)', background: hex, border: '1px solid var(--line)' }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>{name}</div>
        <div style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>{hex}</div>
      </div>
    </div>
  );

  return (
    <Card title="Color Palette" sub="Brand colors and palette">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
        {/* Primary Colors */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 12 }}>Primary</div>
          <ColorSwatch name="Primary" hex={brand.colors.primary} />
          <ColorSwatch name="Secondary" hex={brand.colors.secondary} />
          <ColorSwatch name="Accent" hex={brand.colors.accent} />
        </div>

        {/* Neutrals */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 12 }}>Neutrals</div>
          <ColorSwatch name="Light" hex={brand.colors.neutrals.light} />
          <ColorSwatch name="Medium" hex={brand.colors.neutrals.medium} />
          <ColorSwatch name="Dark" hex={brand.colors.neutrals.dark} />
        </div>

        {/* Semantic */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 12 }}>Semantic</div>
          <ColorSwatch name="Success" hex={brand.colors.semantic.success} />
          <ColorSwatch name="Warning" hex={brand.colors.semantic.warning} />
          <ColorSwatch name="Error" hex={brand.colors.semantic.error} />
          <ColorSwatch name="Info" hex={brand.colors.semantic.info} />
        </div>
      </div>
    </Card>
  );
}

// Section: Typography
function TypographySection({ brand }: { brand: BrandKit }) {
  const FontPreview = ({ type, font }: { type: string; font: BrandFont }) => (
    <div style={{ paddingBottom: 16, borderBottom: '1px solid var(--line)' }}>
      <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 8 }}>
        {type === 'display' ? 'Display' : type === 'ui' ? 'UI' : 'Monospace'}
      </div>
      <div style={{ fontSize: 32, fontFamily: font.family, fontWeight: 700, marginBottom: 4, color: 'var(--ink)' }}>
        Preview
      </div>
      <div style={{ fontSize: 12, color: 'var(--ink-2)', fontFamily: 'var(--font-mono)' }}>
        {font.name}
      </div>
      <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4 }}>
        {font.family}
      </div>
    </div>
  );

  return (
    <Card title="Typography" sub="Brand fonts and families">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 20 }}>
        <FontPreview type="display" font={brand.fonts.display} />
        <FontPreview type="ui" font={brand.fonts.ui} />
        <FontPreview type="mono" font={brand.fonts.mono} />
      </div>
    </Card>
  );
}

// Section: Brand Voice
function BrandVoiceSection({ brand }: { brand: BrandKit }) {
  return (
    <Card title="Brand Voice & Tone" sub="Messaging guidelines and principles">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Tone */}
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8, display: 'block' }}>Tone of Voice</label>
          <div style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--ink)', padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
            {brand.voice.tone}
          </div>
        </div>

        {/* Guidelines */}
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8, display: 'block' }}>Messaging Guidelines</label>
          <div style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--ink)', padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
            {brand.voice.guidelines}
          </div>
        </div>

        {/* Do's and Don'ts */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16 }}>
          {/* Do's */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 12 }}>Do's</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {brand.voice.dos.map((item) => (
                <div key={item} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13 }}>
                  <Icon name="check-circle" size={16} style={{ color: 'var(--status-success)', flex: 'none', marginTop: 2 }} />
                  <span style={{ color: 'var(--ink)' }}>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Don'ts */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 12 }}>Don'ts</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {brand.voice.donts.map((item) => (
                <div key={item} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13 }}>
                  <Icon name="x-circle" size={16} style={{ color: 'var(--status-error)', flex: 'none', marginTop: 2 }} />
                  <span style={{ color: 'var(--ink)' }}>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

// Section: Export
function ExportSection({ brand }: { brand: BrandKit }) {
  const handleExport = () => {
    const content = JSON.stringify(brand, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brand-kit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card title="Export & Sharing" sub="Download brand guidelines">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--background-secondary-subtle)' }}>
        <Icon name="download" size={20} style={{ color: 'var(--brand)', flex: 'none' }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>Export Brand Kit</div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>Download as JSON for sharing with team and partners</div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={handleExport}>
          <Icon name="download" size={14} />
          Export JSON
        </button>
      </div>
    </Card>
  );
}

export function BrandKitTab() {
  const [brand, setBrand] = useState<BrandKit>(MOCK_BRAND);
  const [isSaving, setIsSaving] = useState(false);

  const handleUpdate = (updates: Partial<BrandKit>) => {
    setBrand((prev) => ({ ...prev, ...updates }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // TODO: Add API call to save brand kit
      // await api.updateBrandKit(brand);
      console.log('Brand Kit saved:', brand);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
        <button className="btn btn-secondary btn-sm" disabled={isSaving}>
          Discard
        </button>
        <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
      <BrandIdentitySection brand={brand} onUpdate={handleUpdate} />
      <ColorPaletteSection brand={brand} />
      <TypographySection brand={brand} />
      <BrandVoiceSection brand={brand} />
      <ExportSection brand={brand} />
    </div>
  );
}
