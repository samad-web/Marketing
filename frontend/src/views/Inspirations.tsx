/* ===== Inspirations — a global library of "fields" (categories) of reference
   images, and image-to-image poster generation from them via OpenAI. ===== */
import { useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { FormatGrid } from '../components/FormatGrid';
import { Page, PageHead, Card } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { Empty, Loading, ErrorState } from '../components/Async';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useApp } from '../lib/appContext';
import { useAsync, extractError } from '../lib/useAsync';
import {
  Api, cacheUrl, type Frequency, type SocialFormatDTO, type PosterSetDTO,
  type InspirationCategoryDTO, type InspirationCategoryDetailDTO,
} from '../lib/api';

const inputStyle = (kind?: 'textarea' | 'select'): CSSProperties => ({
  width: '100%', background: 'var(--surface)', border: '1px solid var(--line-2)', borderRadius: 10,
  padding: kind === 'textarea' ? '11px 13px' : '0 12px', height: kind === 'textarea' ? 'auto' : 40,
  fontSize: 13.5, color: 'var(--ink)', resize: 'vertical', appearance: 'none', outline: 'none', fontFamily: 'var(--font-ui)',
});
const lbl: CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 };

export default function InspirationsView() {
  const { client, user, toast } = useApp();
  const navigate = useNavigate();
  const cats = useAsync(() => Api.inspirationCategories(), [], { key: 'insp-cats' });
  const formats = useAsync(() => Api.formats(), [], { key: 'formats' });
  const stats = useAsync(() => Api.stats(), [], { key: 'stats' });
  const [tab, setTab] = useState<'generate' | 'library'>('generate');

  if (formats.loading || cats.loading || stats.loading) return <Loading />;
  if (cats.error) return <ErrorState message={cats.error} onRetry={cats.refetch} />;

  const canEdit = user?.role === 'Admin' || user?.role === 'Editor';

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Inspirations"
        description="Reference-image libraries by field — generate posters in that style"
      >
        <div style={{ display: 'flex', gap: 6, background: 'var(--background-secondary-subtle)', padding: 4, borderRadius: 'var(--radius-sm)' }}>
          {(['generate', 'library'] as const).map((t) => (
            <button key={t} className={`btn btn-sm ${tab === t ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab(t)}>
              <Icon name={t === 'generate' ? 'sparkles' : 'layers'} size={14} />{t === 'generate' ? 'Generate' : 'Manage library'}
            </button>
          ))}
        </div>
      </PageHeader>

      {tab === 'generate' ? (
        !client ? (
          <EmptyState
            icon="briefcase"
            title="Select a client"
            description="Choose a client from the dashboard to start generating posters using inspiration categories."
          />
        ) : (
          <GenerateTab
            client={client}
            categories={cats.data ?? []}
            formats={formats.data ?? []}
            aiReady={stats.data?.ai?.configured ?? false}
            model={stats.data?.ai?.model ?? 'gpt-image-1'}
            toast={toast}
            navigate={navigate}
          />
        )
      ) : (
        <LibraryTab categories={cats.data ?? []} canEdit={canEdit} toast={toast} onChange={cats.refetch} />
      )}
    </Page>
  );
}

/* ----------------------------- Generate tab ----------------------------- */
function GenerateTab({ client, categories, formats, aiReady, model, toast, navigate }: {
  client: { id: string; inspirationCategories?: { id: string; name: string }[] };
  categories: InspirationCategoryDTO[]; formats: SocialFormatDTO[]; aiReady: boolean; model: string;
  toast: (m: string, opts?: any) => void; navigate: (to: string) => void;
}) {
  const fmtById = Object.fromEntries(formats.map((f) => [f.id, f]));
  const defaultSel = formats.filter((f) => f.isDefault).map((f) => f.id);

  // Prefer the client's own tagged fields; fall back to the whole library.
  const clientCatIds = new Set((client.inspirationCategories ?? []).map((c) => c.id));
  const ownCats = categories.filter((c) => clientCatIds.has(c.id));
  const pickList = ownCats.length ? ownCats : categories;

  const [categoryId, setCategoryId] = useState(pickList[0]?.id ?? '');
  const [prompt, setPrompt] = useState('');
  const [caption, setCaption] = useState('');
  const [selected, setSelected] = useState<string[]>(defaultSel.slice(0, 1));
  const [scheduleOn, setScheduleOn] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [frequency, setFrequency] = useState<Frequency>('once');

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<PosterSetDTO | null>(null);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const activeCat = categories.find((c) => c.id === categoryId);

  const generate = async () => {
    if (!categoryId) { setErr('Pick an inspiration field.'); return; }
    if (!prompt.trim()) { setErr('Write a prompt first.'); return; }
    if (!selected.length) { setErr('Pick at least one format.'); return; }
    setBusy(true); setErr(''); setResult(null);
    try {
      const scheduledFor = scheduleOn && date ? new Date(`${date}T${time || '09:00'}:00`).toISOString() : undefined;
      const { setId, posters } = await Api.inspirationGenerate(client.id, {
        categoryId, prompt: prompt.trim(), formatIds: selected,
        caption: caption.trim() || undefined, scheduledFor, frequency: scheduleOn ? frequency : undefined,
      });
      setResult(await Api.getSet(client.id, setId));
      toast(`Generated ${posters} poster${posters === 1 ? '' : 's'}`, { type: 'success' });
    } catch (e) {
      const errMsg = extractError(e);
      setErr(errMsg);
      toast(errMsg, { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  if (!categories.length) {
    return <Empty label="No inspiration fields yet. Switch to “Manage library” to create one and add reference images." />;
  }

  return (
    <>
      {!aiReady && (
        <Card style={{ borderColor: 'color-mix(in oklab, var(--err) 35%, var(--line))' }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>AI generation isn’t configured</div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>Add <span style={{ fontFamily: 'var(--font-mono)' }}>OPENAI_API_KEY</span> to <span style={{ fontFamily: 'var(--font-mono)' }}>backend/.env</span> and restart the backend.</div>
        </Card>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(360px, 460px) 1fr', gap: 'var(--gap)', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
          <Card title="Inspiration field" sub={ownCats.length ? 'This client’s fields' : 'No fields tagged on this client — pick from the full library'}>
            <div style={{ position: 'relative' }}>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} style={inputStyle('select')}>
                {pickList.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.imageCount} image{c.imageCount === 1 ? '' : 's'}</option>)}
              </select>
              <span style={{ position: 'absolute', right: 10, top: 12, pointerEvents: 'none', color: 'var(--ink-3)' }}><Icon name="chevronDown" size={14} /></span>
            </div>
            {activeCat && activeCat.imageCount === 0 && (
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--err)' }}>This field has no reference images yet — add some in “Manage library”, or it falls back to text-only generation.</div>
            )}
            {activeCat?.description && <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--ink-3)' }}>{activeCat.description}</div>}
          </Card>

          <Card title="Prompt" sub="What this specific poster should say / show">
            <textarea autoFocus value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5}
              placeholder="e.g. “Grand opening of our new downtown branch — Saturday, free coffee, 20% off first orders.”"
              style={inputStyle('textarea')} />
            <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 8 }}>The field’s reference images and style guidance are combined with this prompt automatically.</div>
          </Card>

          <Card title="Formats" sub="One image is generated per format — each is a separate AI call">
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelected(defaultSel)}>Defaults</button>
              {selected.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setSelected([])}>Clear</button>}
              <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--ink-3)', alignSelf: 'center' }}><b style={{ color: 'var(--brand-ink)' }}>{selected.length}</b> selected</span>
            </div>
            <FormatGrid formats={formats} selected={selected} toggle={toggle} />
          </Card>

          <Card title="Send & schedule" sub="Optional — caption + when to send to the client’s WhatsApp">
            <label style={{ display: 'block', marginBottom: 13 }}>
              <div style={lbl}>Caption</div>
              <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={2} placeholder="🎉 Grand opening this Saturday!" style={inputStyle('textarea')} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer', marginBottom: scheduleOn ? 13 : 0 }}>
              <input type="checkbox" checked={scheduleOn} onChange={(e) => setScheduleOn(e.target.checked)} />
              <span style={{ fontSize: 13 }}>Schedule a send</span>
            </label>
            {scheduleOn && (
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr', gap: 10 }}>
                <label><div style={lbl}>Date</div><input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle()} /></label>
                <label><div style={lbl}>Time</div><input type="time" value={time} onChange={(e) => setTime(e.target.value)} style={inputStyle()} /></label>
                <label><div style={lbl}>Repeat</div>
                  <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)} style={inputStyle('select')}>
                    {(['once', 'daily', 'weekly', 'monthly', 'yearly'] as Frequency[]).map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
                  </select>
                </label>
              </div>
            )}
          </Card>

          {err && <div style={{ fontSize: 13, color: 'var(--err)', padding: '0 4px' }}>✗ {err}</div>}
          <button className="btn btn-primary" disabled={busy || !aiReady} onClick={generate} style={{ height: 46, fontSize: 14.5 }}>
            {busy ? <><Spinner size={16} />Generating… (~10–30s per format)</> : <><Icon name="sparkles" size={17} fill />Generate poster</>}
          </button>
        </div>

        <Card title="Result" sub={result ? `${result.posters.length} poster(s) · saved to this client` : 'Your generated poster appears here'} style={{ minHeight: 360 }}>
          {busy ? (
            <div style={{ display: 'grid', placeItems: 'center', padding: '70px 20px', textAlign: 'center', color: 'var(--ink-3)', gap: 14 }}>
              <span style={{ color: 'var(--brand)' }}><Spinner size={30} /></span>
              <div style={{ maxWidth: 320, fontSize: 13 }}>Calling {model} with the field’s reference images…</div>
            </div>
          ) : result ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
                {result.posters.map((p) => (
                  <div key={p.id} className="rise" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'grid', placeItems: 'center', minHeight: 120, padding: 4, borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                      <img src={cacheUrl(p.id)} alt={p.fileName} style={{ maxWidth: '100%', maxHeight: 300, borderRadius: 6 }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.format?.name ?? fmtById[p.formatId]?.name ?? 'Poster'}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--ink-3)', marginLeft: 'auto' }}>{p.width}×{p.height}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-ghost" onClick={() => { setResult(null); setPrompt(''); }}><Icon name="refresh" size={15} />New poster</button>
                <button className="btn btn-ghost" onClick={() => navigate('/schedule')}><Icon name="calendar" size={15} />Schedule</button>
                <button className="btn btn-primary" disabled={!result.posters[0]} onClick={async () => { await Api.sendNow(client.id, result.posters[0].id); toast('Poster queued for WhatsApp dispatch', { type: 'success' }); }}><Icon name="send" size={15} />Send now</button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', placeItems: 'center', padding: '70px 20px', textAlign: 'center', color: 'var(--ink-3)', gap: 12 }}>
              <div style={{ width: 60, height: 60, borderRadius: 16, background: 'var(--surface-2)', border: '1px dashed var(--line-2)', display: 'grid', placeItems: 'center' }}><Icon name="sparkles" size={26} /></div>
              <div style={{ maxWidth: 320, fontSize: 13 }}>Pick a field, write a prompt, and hit <b>Generate poster</b>.</div>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

/* ----------------------------- Library tab ----------------------------- */
function LibraryTab({ categories, canEdit, toast, onChange }: {
  categories: InspirationCategoryDTO[]; canEdit: boolean; toast: (m: string, opts?: any) => void; onChange: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(categories[0]?.id ?? null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newStyle, setNewStyle] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const createCat = async () => {
    if (!newName.trim()) return;
    setBusy(true);
    try {
      const cat = await Api.createInspirationCategory({ name: newName.trim(), description: newDesc.trim() || undefined, stylePrompt: newStyle.trim() || undefined });
      toast(`Created field “${cat.name}”`, { type: 'success' });
      setCreating(false); setNewName(''); setNewDesc(''); setNewStyle('');
      onChange(); setSelectedId(cat.id);
    } catch (e) { toast(extractError(e), { type: 'error' }); } finally { setBusy(false); }
  };
  const deleteCat = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    try {
      await Api.deleteInspirationCategory(deleteConfirm.id);
      toast('Field deleted', { type: 'success' });
      onChange();
      setSelectedId(null);
      setDeleteConfirm(null);
    } catch (e) {
      toast(extractError(e), { type: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 300px) 1fr', gap: 'var(--gap)', alignItems: 'start' }}>
      <Card title="Fields" right={canEdit && <button className="btn btn-ghost btn-sm" onClick={() => setCreating((v) => !v)}><Icon name="plus" size={14} />New</button>}>
        {creating && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12, padding: 12, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
            <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Field name (e.g. Construction)" style={inputStyle()} />
            <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Short description (optional)" style={inputStyle()} />
            <textarea value={newStyle} onChange={(e) => setNewStyle(e.target.value)} rows={2} placeholder="Style prompt — prepended to every generation (optional)" style={inputStyle('textarea')} />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setCreating(false)}>Cancel</button>
              <button className="btn btn-primary btn-sm" disabled={busy || !newName.trim()} onClick={createCat}><Icon name="check" size={13} />Create</button>
            </div>
          </div>
        )}
        {categories.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--ink-3)', padding: '8px 2px' }}>No fields yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {categories.map((c) => (
              <button key={c.id} onClick={() => setSelectedId(c.id)}
                style={{ textAlign: 'left', padding: '10px 12px', borderRadius: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10,
                  border: `1px solid ${selectedId === c.id ? 'var(--brand)' : 'var(--line)'}`,
                  background: selectedId === c.id ? 'color-mix(in oklab, var(--brand) 10%, transparent)' : 'var(--surface)' }}>
                <Icon name="folder" size={16} style={{ color: 'var(--brand)', flex: 'none' }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>{c.imageCount} image{c.imageCount === 1 ? '' : 's'}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      {selectedId ? (
        <CategoryDetail key={selectedId} categoryId={selectedId} canEdit={canEdit} toast={toast}
          onDeleted={(id, name) => setDeleteConfirm({ id, name })} onImagesChanged={onChange} />
      ) : (
        <Card><Empty label="Select a field to manage its reference images." /></Card>
      )}

      <ConfirmDialog
        open={deleteConfirm !== null}
        title="Delete field?"
        description={`This will permanently delete "${deleteConfirm?.name}" and all its reference images. This action cannot be undone.`}
        actionLabel="Delete"
        cancelLabel="Cancel"
        isDangerous={true}
        isLoading={deleting}
        onConfirm={deleteCat}
        onCancel={() => setDeleteConfirm(null)}
      />
    </div>
  );
}

function CategoryDetail({ categoryId, canEdit, toast, onDeleted, onImagesChanged }: {
  categoryId: string; canEdit: boolean; toast: (m: string, opts?: any) => void;
  onDeleted: (id: string, name: string) => void; onImagesChanged: () => void;
}) {
  const detail = useAsync<InspirationCategoryDetailDTO>(() => Api.inspirationCategory(categoryId), [categoryId], { key: `insp-cat:${categoryId}` });
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [deleteImageConfirm, setDeleteImageConfirm] = useState<string | null>(null);
  const [deletingImage, setDeletingImage] = useState(false);

  if (detail.loading) return <Card><Loading /></Card>;
  if (detail.error || !detail.data) return <Card><ErrorState message={detail.error ?? 'Not found'} onRetry={detail.refetch} /></Card>;
  const cat = detail.data;

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) await Api.uploadInspirationImage(categoryId, f);
      toast(`Uploaded ${files.length} image${files.length === 1 ? '' : 's'}`, { type: 'success' });
      detail.refetch(); onImagesChanged();
    } catch (e) { toast(extractError(e), { type: 'error' }); } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const delImage = async () => {
    if (!deleteImageConfirm) return;
    setDeletingImage(true);
    try {
      await Api.deleteInspirationImage(deleteImageConfirm);
      detail.refetch();
      onImagesChanged();
      setDeleteImageConfirm(null);
    } catch (e) {
      toast(extractError(e), { type: 'error' });
    } finally {
      setDeletingImage(false);
    }
  };

  return (
    <>
    <Card title={cat.name} sub={cat.description ?? `${cat.images.length} reference image(s)`}
      right={
        <div style={{ display: 'flex', gap: 8 }}>
          {canEdit && <>
            <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={(e) => onFiles(e.target.files)} />
            <button className="btn btn-ghost btn-sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {uploading ? <Spinner size={13} /> : <Icon name="plus" size={14} />}Add images
            </button>
            <button className="btn btn-ghost btn-sm" style={{ color: 'var(--err)' }} onClick={() => onDeleted(cat.id, cat.name)}><Icon name="x" size={14} />Delete field</button>
          </>}
        </div>
      }>
      {cat.stylePrompt && (
        <div style={{ marginBottom: 14, padding: '10px 12px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line)', fontSize: 12.5, color: 'var(--ink-2)' }}>
          <span style={{ fontWeight: 600 }}>Style prompt: </span>{cat.stylePrompt}
        </div>
      )}
      {cat.images.length === 0 ? (
        <Empty label={canEdit ? 'No reference images yet — use “Add images”.' : 'No reference images yet.'} />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
          {cat.images.map((img) => (
            <div key={img.id} className="rise" style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--surface-2)' }}>
              <img src={img.url} alt={img.fileName} style={{ display: 'block', width: '100%', height: 140, objectFit: 'cover' }} />
              {canEdit && (
                <button className="icon-btn" onClick={() => setDeleteImageConfirm(img.id)} title="Remove"
                  style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(0,0,0,.55)', color: '#fff' }}>
                  <Icon name="x" size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>

    {/* Image delete confirmation */}
    <ConfirmDialog
      open={deleteImageConfirm !== null}
      title="Delete reference image?"
      description="This will permanently remove this reference image from the field. This action cannot be undone."
      actionLabel="Delete"
      cancelLabel="Cancel"
      isDangerous={true}
      isLoading={deletingImage}
      onConfirm={delImage}
      onCancel={() => setDeleteImageConfirm(null)}
    />
    </>
  );
}

function Spinner({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" style={{ animation: 'spin .8s linear infinite' }}>
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" strokeOpacity=".22" />
    <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>;
}
