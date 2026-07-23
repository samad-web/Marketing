import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { PhoneInput } from './PhoneInput';
import { useApp } from '../lib/appContext';
import { api, type InspirationCategoryDTO } from '../lib/api';
import { extractError } from '../lib/useAsync';

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const TZS = ['Asia/Kolkata', 'Europe/Berlin', 'America/New_York', 'Asia/Tokyo', 'UTC'];

export function NewClientModal({ onClose, onCreated }: { onClose: () => void; onCreated: (msg: string) => void }) {
  const { refetchClients, setClient } = useApp();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [tz, setTz] = useState('Asia/Kolkata');
  const [phone, setPhone] = useState('');
  const [cats, setCats] = useState<InspirationCategoryDTO[]>([]);
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.inspirationCategories().then(setCats).catch(() => setCats([]));
  }, []);
  const toggleCat = (id: string) =>
    setSelectedCats((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const effSlug = slugTouched ? slug : slugify(name);
  const create = async () => {
    if (!name.trim() || !effSlug) { setErr('Name is required'); return; }
    setBusy(true); setErr('');
    try {
      const created = await api.createClient({ name: name.trim(), slug: effSlug, timezone: tz, phone: phone.trim() || undefined, inspirationCategoryIds: selectedCats.length ? selectedCats : undefined });
      await refetchClients();
      setClient(created);
      onCreated(`Created client “${created.name}”`);
    } catch (e) { setErr(extractError(e)); } finally { setBusy(false); }
  };

  const fld: React.CSSProperties = { width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5, outline: 'none' };
  const lbl: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 };
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} className="card rise" style={{ width: 'min(420px, 90vw)', maxWidth: '100%', padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Icon name="plus" size={18} style={{ color: 'var(--brand)' }} />
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 17, flex: 1 }}>New client</div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" size={16} /></button>
        </div>
        <label><div style={lbl}>Client name</div>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Co." style={fld} /></label>
        <label><div style={lbl}>Slug <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}>· used in URLs/Drive folder</span></div>
          <input value={effSlug} onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }} placeholder="acme-co" style={{ ...fld, fontFamily: 'var(--font-mono)' }} /></label>
        <div><div style={lbl}>WhatsApp number <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}>· where posters are sent</span></div>
          <PhoneInput value={phone} onChange={(e164) => setPhone(e164)} /></div>
        <label><div style={lbl}>Timezone</div>
          <select value={tz} onChange={(e) => setTz(e.target.value)} style={fld}>{TZS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <div>
          <div style={lbl}>Inspiration fields <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}>· categories used to generate posters</span></div>
          {cats.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>No inspiration fields yet — create them in the Inspirations section.</div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
              {cats.map((c) => {
                const on = selectedCats.includes(c.id);
                return (
                  <button key={c.id} type="button" onClick={() => toggleCat(c.id)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 999, cursor: 'pointer', fontSize: 12.5, fontWeight: 600,
                      border: `1px solid ${on ? 'var(--brand)' : 'var(--line-2)'}`,
                      background: on ? 'color-mix(in oklab, var(--brand) 14%, transparent)' : 'var(--surface)',
                      color: on ? 'var(--brand-ink)' : 'var(--ink-2)' }}>
                    {on && <Icon name="check" size={12} />}{c.name}
                    <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}>{c.imageCount}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {err && <div style={{ fontSize: 12.5, color: 'var(--err)' }}>{err}</div>}
        <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>A Drive subfolder is auto-created for this client.</div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !name.trim()} onClick={create}><Icon name="check" size={15} />{busy ? 'Creating…' : 'Create client'}</button>
        </div>
      </div>
    </div>
  );
}
