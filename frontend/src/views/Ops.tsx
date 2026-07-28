import { useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Page, PageHead, Card, Toolbar, SearchBox, Segmented, StatusPill, thS, tdS } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { AsyncBoundary, Empty } from '../components/Async';
import { EmptyState } from '../components/EmptyState';
import { useApp } from '../lib/appContext';
import { useAsync } from '../lib/useAsync';
import { api, subscribeProgress, type SheetEntryDTO, type Frequency } from '../lib/api';
import { extractError } from '../lib/useAsync';
import { PhoneInput } from '../components/PhoneInput';
import { BrandKitTab } from '../components/BrandKitTab';
import { BrandProfileSection } from '../components/ai/BrandProfileSection';
import { SHEET_SCHEMA, SHEET_STARTER } from '../lib/data';

function fmtDateTime(iso: string | null) {
  return iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
}

const FREQS: Frequency[] = ['once', 'daily', 'weekly', 'monthly', 'yearly'];
const fieldStyle: React.CSSProperties = { width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5, outline: 'none' };

/** Dialog to generate posters for one sheet row: pick template + formats. */
function GenerateRowModal({ entry, clientId, onClose, onDone }: {
  entry: SheetEntryDTO; clientId: string; onClose: () => void; onDone: (msg: string) => void;
}) {
  const templates = useAsync(() => api.templates(clientId), [clientId], { key: `templates:${clientId}` });
  const formats = useAsync(() => api.formats(), [], { key: 'formats' });
  const [templateId, setTemplateId] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [freq, setFreq] = useState<Frequency>('once');
  const [mode, setMode] = useState<'template' | 'ai'>('template');
  const [prompt, setPrompt] = useState('');
  const [phase, setPhase] = useState<'config' | 'running'>('config');
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [err, setErr] = useState('');
  const unsub = useRef<(() => void) | null>(null);

  // sensible defaults once data arrives
  useEffect(() => { if (!templateId && templates.data?.length) setTemplateId(templates.data[0].id); }, [templates.data, templateId]);
  useEffect(() => {
    if (!sel.length && formats.data?.length) {
      const t = templates.data?.find((x) => x.id === templateId);
      const def = (t?.currentVersion?.defaultFormats?.length ? t.currentVersion.defaultFormats : formats.data.filter((f) => f.isDefault).map((f) => f.id))
        .filter((id: string) => formats.data!.some((f) => f.id === id));
      setSel(def.length ? def : formats.data.slice(0, 1).map((f) => f.id));
    }
  }, [formats.data, templates.data, templateId, sel.length]);
  useEffect(() => () => unsub.current?.(), []);

  // prefill frequency + a seed AI prompt from the row
  useEffect(() => {
    const c = entry;
    const ci = (k: string): string => c[k] ?? c[k[0].toUpperCase() + k.slice(1)] ?? '';
    const f = ci('frequency').toLowerCase();
    if (FREQS.includes(f as Frequency)) setFreq(f as Frequency);
    const headline = ci('headline') || ci('title') || ci('concept') || ci('idea');
    const caption = ci('caption') || ci('message') || ci('description') || ci('details');
    const cta = ci('cta');
    const seed = [
      'A polished, professional marketing poster.',
      headline && `Headline text reads exactly: "${headline}".`,
      caption && `Supporting text: "${caption}".`,
      cta && `Call-to-action: "${cta}".`,
      'Modern, bold, high-contrast design with clean legible typography.',
    ].filter(Boolean).join(' ');
    setPrompt(seed);
  }, [entry]);

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const run = async () => {
    if (!templateId || !sel.length) { setErr('Pick a template and at least one format'); return; }
    if (mode === 'ai' && !prompt.trim()) { setErr('Enter an AI prompt'); return; }
    setErr(''); setPhase('running'); setProgress({ done: 0, total: 0 });
    unsub.current = subscribeProgress(clientId, (raw) => {
      const e = raw as { type: string; done?: number; total?: number };
      if (e.type === 'progress') setProgress({ done: Number(e.done), total: Number(e.total) });
      else if (e.type === 'done') { onDone(`Generated ${e.total ?? ''} poster(s) for this row.`); }
      else if (e.type === 'error') { setErr('Generation failed — check the worker/Redis (and OpenAI key for AI mode).'); setPhase('config'); }
    });
    try {
      await api.generate(clientId, {
        templateId, formatIds: sel, rowHashes: [entry.hash], frequency: freq,
        mode, ...(mode === 'ai' ? { prompt } : {}),
      });
    } catch (e) {
      setErr(extractError(e)); setPhase('config'); unsub.current?.();
    }
  };

  const title = entry.headline || entry.title || entry.caption || entry.concept || 'this row';

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} className="card rise" style={{ width: 520, maxWidth: '100%', maxHeight: '88vh', overflowY: 'auto', padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Icon name="sparkles" size={18} style={{ color: 'var(--brand)' }} />
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 17, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Generate — {title}</div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" size={16} /></button>
        </div>

        {phase === 'running' ? (
          <div style={{ padding: '20px 0', textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, marginBottom: 10 }}>Generating…</div>
            <div style={{ height: 10, borderRadius: 20, background: 'var(--paper-2)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 8}%`, background: 'var(--brand)', transition: 'width .25s' }} />
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)', marginTop: 8 }}>{progress.done}/{progress.total || '—'} posters</div>
          </div>
        ) : (
          <>
            <div>
              <div style={lbl2}>Render with</div>
              <div style={{ display: 'inline-flex', background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 10, padding: 3, gap: 2 }}>
                {(['template', 'ai'] as const).map((m) => (
                  <button key={m} onClick={() => setMode(m)} style={{ padding: '7px 14px', borderRadius: 8, fontSize: 12.5, fontWeight: 600,
                    background: mode === m ? 'var(--surface)' : 'transparent', color: mode === m ? 'var(--ink)' : 'var(--ink-3)', boxShadow: mode === m ? 'var(--shadow-1)' : 'none' }}>
                    {m === 'template' ? 'Template engine' : 'AI (gpt-image-1)'}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'ai' && (
              <label style={{ display: 'block' }}>
                <div style={lbl2}>AI prompt <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}>· seeded from the row, edit freely</span></div>
                <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} style={{ ...fieldStyle, height: 'auto', padding: '9px 12px', resize: 'vertical', lineHeight: 1.45 }} />
                <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 5 }}>The AI renders the whole poster including text — wording may vary. One image per format, cropped to size.</div>
              </label>
            )}

            <AsyncBoundary state={templates} empty={(t) => t.length === 0} emptyLabel="No templates yet — create one in the Templates tab first.">
              {(tpls) => (
                <label style={{ display: 'block' }}>
                  <div style={lbl2}>{mode === 'ai' ? 'Template (used to file the poster set)' : 'Template'}</div>
                  <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} style={fieldStyle}>
                    {tpls.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </label>
              )}
            </AsyncBoundary>

            <div>
              <div style={lbl2}>Formats</div>
              <AsyncBoundary state={formats} empty={(f) => f.length === 0} emptyLabel="No social formats configured.">
                {(fmts) => (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {fmts.map((f) => {
                      const on = sel.includes(f.id);
                      return (
                        <button key={f.id} onClick={() => toggle(f.id)} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '7px 11px', borderRadius: 9, fontSize: 12.5, fontWeight: 600,
                          border: `1.5px solid ${on ? 'var(--brand)' : 'var(--line-2)'}`, background: on ? 'color-mix(in oklab,var(--brand) 8%,var(--surface))' : 'var(--surface)', color: on ? 'var(--brand-ink)' : 'var(--ink-2)' }}>
                          {on && <Icon name="check" size={12} sw={2.8} />}{f.name}
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--ink-3)' }}>{f.width}×{f.height}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </AsyncBoundary>
            </div>

            <label style={{ display: 'block', maxWidth: 200 }}>
              <div style={lbl2}>Frequency</div>
              <select value={freq} onChange={(e) => setFreq(e.target.value as Frequency)} style={fieldStyle}>
                {FREQS.map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
              </select>
            </label>

            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Schedule (date/time/recipients) is taken from this sheet row — adjust later in the Schedule tab.</div>
            {err && <div style={{ fontSize: 12.5, color: 'var(--err)' }}>{err}</div>}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button className="btn btn-primary" disabled={!templateId || !sel.length} onClick={run}><Icon name="sparkles" size={15} />Generate</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
const lbl2: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 };

const cellInput: React.CSSProperties = { width: '100%', minWidth: 110, padding: '6px 8px', borderRadius: 7, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 12.5, outline: 'none' };

/** Reference card: which columns the generator reads, grouped, with aliases. */
function SheetSchemaCard() {
  const [open, setOpen] = useState(false);
  const groups = ['Schedule', 'Content', 'Style'] as const;
  return (
    <Card
      title="Column reference"
      sub="Columns the generator understands · matching is case-insensitive · only headline is required"
      right={<button className="btn btn-ghost btn-sm" onClick={() => setOpen((o) => !o)}><Icon name={open ? 'chevronDown' : 'chevron'} size={14} />{open ? 'Hide' : 'Show'}</button>}
    >
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {groups.map((g) => (
            <div key={g}>
              <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 8 }}>{g}</div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ background: 'var(--surface-2)', textAlign: 'left' }}>
                      <th style={thS()}>Column</th>
                      <th style={thS()}>What it does</th>
                      <th style={thS()}>Also accepts</th>
                      <th style={thS()}>Example</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SHEET_SCHEMA.filter((f) => f.group === g).map((f) => (
                      <tr key={f.col} style={{ borderTop: '1px solid var(--line)' }}>
                        <td style={{ ...tdS(), whiteSpace: 'nowrap' }}>
                          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{f.col}</span>
                          {f.required && <span style={{ marginLeft: 6, fontSize: 10.5, color: 'var(--brand)', fontWeight: 700 }}>required</span>}
                        </td>
                        <td style={{ ...tdS(), color: 'var(--ink-2)' }}>{f.help}</td>
                        <td style={{ ...tdS(), color: 'var(--ink-3)', fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>{f.aliases?.join(', ') || '—'}</td>
                        <td style={{ ...tdS(), color: 'var(--ink-3)', fontFamily: 'var(--font-mono)', fontSize: 11.5, whiteSpace: 'pre' }}>{f.example}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function SheetView() {
  const { client, toast } = useApp();
  const navigate = useNavigate();
  const sheet = useAsync(() => api.sheetRows(client!.id), [client?.id], { key: `sheet:${client?.id}` });
  const [genRow, setGenRow] = useState<SheetEntryDTO | null>(null);
  // edit mode: the whole sheet as a 2D grid (grid[0] = header, grid[1..] = rows)
  const [grid, setGrid] = useState<string[][] | null>(null);
  const [saving, setSaving] = useState(false);
  if (!client) {
    return (
      <Page>
        <PageHeader title="Google Sheet" description="No client selected" />
        <EmptyState
          icon="users"
          title="No client selected"
          description="Pick a client from the Clients Hub to manage its Google Sheet."
          primaryAction={{
            label: 'Go to Clients',
            icon: 'users',
            onClick: () => navigate('/admin'),
          }}
        />
      </Page>
    );
  }

  const effSheetId = sheet.data?.sheetId ?? null;
  const sheetUrl = effSheetId ? `https://docs.google.com/spreadsheets/d/${effSheetId}/edit` : null;
  const editing = grid !== null;

  const startEdit = () => {
    const data = sheet.data;
    const header = data?.header.length ? data.header : SHEET_STARTER.map((f) => f.col);
    const rows = (data?.rows ?? []).map((r: any) => header.map((h: string) => r.cells[h] ?? ''));
    setGrid([header, ...(rows.length ? rows : [header.map(() => '')])]);
  };
  // Seed the editor with the recommended columns + one example row so a brand
  // new sheet isn't a blank canvas.
  const startTemplate = () => {
    setGrid([SHEET_STARTER.map((f) => f.col), SHEET_STARTER.map((f) => f.example)]);
  };
  const setCell = (r: number, c: number, v: string) => setGrid((g) => { if (!g) return g; const n = g.map((row) => row.slice()); n[r][c] = v; return n; });
  const addRow = () => setGrid((g) => (g ? [...g, g[0].map(() => '')] : g));
  const addColumn = () => setGrid((g) => (g ? g.map((row, i) => [...row, i === 0 ? `column_${row.length + 1}` : '']) : g));
  const delRow = (r: number) => setGrid((g) => (g ? g.filter((_, i) => i !== r) : g));

  const save = async () => {
    if (!grid) return;
    const header = grid[0].map((h, i) => h.trim() || `Column ${i + 1}`);
    const rows = grid.slice(1)
      .filter((row) => row.some((c) => c.trim()))
      .map((row) => Object.fromEntries(header.map((h, i) => [h, row[i] ?? ''])));
    setSaving(true);
    try {
      await api.updateSheet(client.id, { header, rows });
      toast(`Saved ${rows.length} row(s) to Google Sheets`);
      setGrid(null);
      sheet.refetch();
    } catch (e) {
      toast(`✗ ${extractError(e)} — the service account needs Editor access to the sheet`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Google Sheet"
        description="Your poster concepts — edit here or in Google Sheets"
        action={
          editing ? {
            label: saving ? 'Saving…' : 'Save to Sheet',
            icon: 'check',
            onClick: save,
          } : {
            label: 'Edit sheet',
            icon: 'copy',
            onClick: startEdit,
          }
        }
        secondaryAction={
          editing ? {
            label: 'Cancel',
            onClick: () => setGrid(null),
          } : {
            label: 'Reload',
            icon: 'refresh',
            onClick: () => sheet.refetch(),
          }
        }
      />

      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: 'color-mix(in oklab, var(--ok) 16%, transparent)', color: 'var(--ok)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="sheet" size={22} /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16 }}>{effSheetId ? 'Connected' : 'Not connected'}</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)' }}>{effSheetId ? `${effSheetId.slice(0, 14)}… · ${sheet.data?.sheetRange ?? ''}` : 'Set GOOGLE_SHEET_ID in the backend .env'}</div>
          </div>
          <StatusPill status={effSheetId ? 'ok' : 'pending'} />
        </div>
      </Card>

      <Card title="Concepts" sub={editing ? 'Editing — each row is a poster idea. Save writes back to Google Sheets.' : 'Each row is a poster idea — generate it, then it’s scheduled & sent'}
        right={editing ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-ghost btn-sm" onClick={addColumn}><Icon name="plus" size={13} />Column</button>
            <button className="btn btn-ghost btn-sm" onClick={addRow}><Icon name="plus" size={13} />Row</button>
          </div>
        ) : undefined}>
        {editing ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--surface-2)' }}>
                  {grid![0].map((h, ci) => (
                    <th key={ci} style={{ padding: 6 }}>
                      <input value={h} onChange={(e) => setCell(0, ci, e.target.value)} placeholder={`column ${ci + 1}`}
                        style={{ ...cellInput, fontFamily: 'var(--font-mono)', fontWeight: 700, textTransform: 'lowercase' }} />
                    </th>
                  ))}
                  <th style={{ width: 40 }} />
                </tr>
              </thead>
              <tbody>
                {grid!.slice(1).map((row, ri) => (
                  <tr key={ri} style={{ borderTop: '1px solid var(--line)' }}>
                    {row.map((v, ci) => (
                      <td key={ci} style={{ padding: 6 }}>
                        <input value={v} onChange={(e) => setCell(ri + 1, ci, e.target.value)} style={cellInput} />
                      </td>
                    ))}
                    <td style={{ padding: 6, textAlign: 'center' }}>
                      <button className="icon-btn" style={{ width: 28, height: 28 }} title="Delete row" onClick={() => delRow(ri + 1)}><Icon name="x" size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <AsyncBoundary state={sheet}>
            {(data) => data.rows.length === 0 ? (
              <div style={{ display: 'grid', placeItems: 'center', padding: '40px 20px', textAlign: 'center', gap: 14 }}>
                <div style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--surface-2)', border: '1px dashed var(--line-2)', display: 'grid', placeItems: 'center' }}><Icon name="sheet" size={24} /></div>
                <div style={{ maxWidth: 420 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>No concepts yet</div>
                  <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>
                    {effSheetId
                      ? 'Your sheet is connected but empty. Start with the recommended columns below, or type your plan straight into Google Sheets and Reload.'
                      : 'No sheet connected. Set GOOGLE_SHEET_ID in the backend .env, then Reload.'}
                  </div>
                </div>
                {effSheetId && <button className="btn btn-primary" onClick={startTemplate}><Icon name="plus" size={15} />Start with recommended columns</button>}
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: 'var(--surface-2)', textAlign: 'left' }}>
                      {data.header.map((h: string, i: number) => <th key={i} style={thS()}>{h}</th>)}
                      <th style={thS({ a: 'right' })}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((r: any) => (
                      <tr key={r.hash} style={{ borderTop: '1px solid var(--line)' }}>
                        {data.header.map((h: string, ci: number) => (
                          <td key={ci} style={{ ...tdS(), color: ci === 0 ? 'var(--ink)' : 'var(--ink-2)', maxWidth: 320 }}>{r.cells[h] || '—'}</td>
                        ))}
                        <td style={{ ...tdS(), textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button className="btn btn-primary btn-sm" onClick={() => setGenRow(r)}><Icon name="sparkles" size={13} />Generate</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AsyncBoundary>
        )}
      </Card>

      {!editing && <SheetSchemaCard />}

      {genRow && (
        <GenerateRowModal entry={genRow} clientId={client.id}
          onClose={() => setGenRow(null)}
          onDone={(msg) => { setGenRow(null); toast(msg); navigate('/posters'); }} />
      )}
    </Page>
  );
}

export function SettingsView() {
  const { client, toast, refetchClients } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'brand' | 'ai-profile' | 'integrations' | 'logs' | 'health' | 'formats'>('brand');
  const [form, setForm] = useState<Record<string, string>>({});
  const [logStatus, setLogStatus] = useState('all');
  const [logQ, setLogQ] = useState('');
  const formats = useAsync(() => api.formats(), [], { key: 'formats' });
  const health = useAsync(() => api.health(), [], { key: 'health' });
  const stats = useAsync(() => api.stats(), [], { key: 'stats' });
  const logs = useAsync(() => api.logs(client!.id, logStatus, 1), [client?.id, logStatus], { key: `logs:${client?.id}:${logStatus}` });

  if (!client) {
    return (
      <Page>
        <PageHeader title="Settings" description="No client selected" />
        <EmptyState
          icon="users"
          title="No client selected"
          description="Pick a client from the Clients Hub to manage its settings."
          primaryAction={{
            label: 'Go to Clients',
            icon: 'users',
            onClick: () => navigate('/admin'),
          }}
        />
      </Page>
    );
  }
  const val = (k: keyof typeof client) => form[k] ?? (client[k] as string | null) ?? '';
  const fld = (label: string, k: string, mono?: boolean): ReactNode => (
    <label style={{ display: 'block', marginBottom: 13 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>{label}</div>
      <input value={form[k] ?? (client as never as Record<string, string>)[k] ?? ''} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
        style={{ width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5, outline: 'none', fontFamily: mono ? 'var(--font-mono)' : 'inherit' }} />
    </label>
  );

  const save = async () => {
    await api.updateClient(client.id, form);
    toast('Settings saved');
    await refetchClients();
    setForm({});
  };

  return (
    <Page>
      <PageHeader
        title="Settings"
        description={client.name}
      />

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, borderBottom: '1px solid var(--line)', paddingBottom: 0, overflowX: 'auto' }}>
        {(['brand', 'ai-profile', 'integrations', 'logs', 'health', 'formats'] as const).map((t) => {
          const labels = { brand: 'Brand Kit', 'ai-profile': 'AI Profile', integrations: 'Integrations', logs: 'Logs', health: 'System Health', formats: 'Format Presets' };
          const icons = { brand: 'palette', 'ai-profile': 'sparkles', integrations: 'link', logs: 'history', health: 'activity', formats: 'grid' };
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                paddingBottom: 12,
                paddingTop: 12,
                paddingLeft: 0,
                paddingRight: 16,
                fontSize: 13.5,
                fontWeight: t === tab ? 600 : 500,
                color: t === tab ? 'var(--ink)' : 'var(--ink-3)',
                background: 'transparent',
                border: 'none',
                borderBottom: t === tab ? '2px solid var(--brand)' : 'none',
                cursor: 'pointer',
                transition: 'all 150ms',
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <Icon name={icons[t] as any} size={14} />
              {labels[t]}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'brand' && <BrandKitTab />}

      {tab === 'ai-profile' && <BrandProfileSection clientId={client.id} />}

      {tab === 'integrations' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--gap)', alignItems: 'start' }}>
          <Card title="Client details">
            {fld('Client name', 'name')}
            {fld('Slug', 'slug', true)}
            <div style={{ marginBottom: 13 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>WhatsApp number</div>
              <PhoneInput key={client.id} value={client.phone ?? ''} onChange={(e164) => setForm((f) => ({ ...f, phone: e164 }))} />
            </div>
            <label style={{ display: 'block' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Timezone</div>
              <div style={{ position: 'relative' }}>
                <select value={val('timezone')} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))} style={{ width: '100%', height: 40, padding: '0 30px 0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5, appearance: 'none', outline: 'none' }}>
                  {['Asia/Kolkata', 'Europe/Berlin', 'America/New_York', 'Asia/Tokyo', 'UTC'].map((t) => <option key={t}>{t}</option>)}
                </select>
                <span style={{ position: 'absolute', right: 11, top: 12, pointerEvents: 'none', color: 'var(--ink-3)' }}><Icon name="chevronDown" size={15} /></span>
              </div>
            </label>
            <button className="btn btn-primary" onClick={save} style={{ width: '100%', marginTop: 12 }}><Icon name="check" size={15} />Save client settings</button>
          </Card>

          <Card title="Integrations" sub="Configured globally in backend (.env)">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {([
                ['Google Sheet', 'Set GOOGLE_SHEET_ID'],
                ['Google Drive', 'Posters auto-created'],
                ['Evolution API', 'WhatsApp setup'],
              ] as [string, string][]).map(([t, d]) => (
                <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '11px 13px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                  <Icon name="link" size={16} style={{ color: 'var(--ink-3)' }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{t}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{d}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Danger zone" style={{ borderColor: 'color-mix(in oklab, var(--err) 35%, var(--line))' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>Archive client</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>Pauses all schedules.</div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={async () => { await api.archiveClient(client.id); toast('Client archived'); await refetchClients(); }} style={{ color: 'var(--err)', borderColor: 'color-mix(in oklab, var(--err) 40%, var(--line))' }}><Icon name="archive" size={14} />Archive</button>
            </div>
          </Card>
        </div>
      )}

      {tab === 'logs' && (
        <>
          <div style={{ marginBottom: 16 }}>
            <Toolbar>
              <SearchBox value={logQ} onChange={setLogQ} placeholder="Search phone or format…" />
              <Segmented value={logStatus} onChange={setLogStatus} options={['all', 'sent', 'queued', 'failed', 'skipped']} />
            </Toolbar>
          </div>
          <Card>
          <AsyncBoundary state={logs} empty={(l) => l.length === 0} emptyLabel="No dispatch attempts yet.">
            {(rows) => {
              const list = rows.filter((l) => !logQ || l.phone.includes(logQ) || l.format.toLowerCase().includes(logQ.toLowerCase()));
              return (
                <div style={{ overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead><tr style={{ background: 'var(--surface-2)', textAlign: 'left' }}>{['Time', 'Phone', 'Format', 'Attempts', 'Latency', 'Status'].map((h) => <th key={h} style={thS()}>{h}</th>)}</tr></thead>
                    <tbody>
                      {list.map((l) => (
                        <tr key={l.id} style={{ borderTop: '1px solid var(--line)' }}>
                          <td style={{ ...tdS(), fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-2)', whiteSpace: 'nowrap' }}>{fmtDateTime(l.createdAt)}</td>
                          <td style={{ ...tdS(), fontFamily: 'var(--font-mono)', fontSize: 12 }}>{l.phone}</td>
                          <td style={{ ...tdS(), color: 'var(--ink-3)', fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>{l.format}</td>
                          <td style={{ ...tdS(), color: l.attempts > 1 ? 'var(--warn)' : 'var(--ink-3)' }}>{l.attempts}×</td>
                          <td style={{ ...tdS(), fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)' }}>{l.latencyMs ? l.latencyMs + 'ms' : '—'}</td>
                          <td style={tdS()}>{l.error ? <span title={l.error}><StatusPill status="failed" /></span> : <StatusPill status={l.status} />}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!list.length && <div style={{ padding: 40, textAlign: 'center', color: 'var(--ink-3)' }}>No logs match.</div>}
                </div>
              );
            }}
          </AsyncBoundary>
          </Card>
        </>
      )}

      {tab === 'health' && (
        <AsyncBoundary state={health}>
          {(h) => (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px,1fr))', gap: 'var(--gap)' }}>
              {Object.entries(h.checks).map(([name, st]) => {
                const ok = st === 'up';
                const m = { up: { c: 'var(--ok)', icon: 'check-circle' }, error: { c: 'var(--err)', icon: 'alert-circle' } }[ok ? 'up' : 'error'];
                return (
                  <Card key={name} style={{ padding: 15, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 11, background: `color-mix(in oklab, ${m.c} 14%, transparent)`, color: m.c, display: 'grid', placeItems: 'center', flex: 'none' }}>
                      <Icon name={m.icon} size={18} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, textTransform: 'capitalize' }}>{name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>{ok ? 'Operational' : 'Unreachable'}</div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </AsyncBoundary>
      )}

      {tab === 'formats' && (
        <Card title="Social format presets" sub="Shared across all clients">
          <AsyncBoundary state={formats} empty={(f) => f.length === 0} emptyLabel="No formats configured.">
            {(list) => (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px,1fr))', gap: 10 }}>
                {list.map((f) => (
                  <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 12px', borderRadius: 11, border: '1px solid var(--line)', background: 'var(--surface-2)' }}>
                    <div style={{ width: 34, height: 34, display: 'grid', placeItems: 'center', flex: 'none' }}>
                      <div style={{ width: Math.min(30, 30 * f.width / Math.max(f.width, f.height)), height: Math.min(30, 30 * f.height / Math.max(f.width, f.height)), borderRadius: 3, background: 'var(--brand)' }} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--ink-3)' }}>{f.width}×{f.height}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </AsyncBoundary>
        </Card>
      )}
    </Page>
  );
}
