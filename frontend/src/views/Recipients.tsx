import { useState, useRef } from 'react';
import { Icon } from '../components/Icon';
import { Page, PageHead, Toolbar, SearchBox, Segmented, Toggle, Avatar, thS, tdS } from '../components/ui';
import { AsyncBoundary, Empty } from '../components/Async';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useApp } from '../lib/appContext';
import { useAsync, extractError } from '../lib/useAsync';
import { api, type RecipientDTO } from '../lib/api';
import { clientColor } from '../lib/data';

function fmtDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—';
}

/** Parse a simple CSV: header row with name,phone,group (case-insensitive).
 *  Phones are stripped to digits; only rows with a name + exactly 10 digits are kept. */
function parseCsv(text: string): { rows: { name: string; phone: string; groupTag?: string }[]; skipped: number } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return { rows: [], skipped: 0 };
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const ni = header.indexOf('name'), pi = header.indexOf('phone'), gi = header.indexOf('group');
  const start = ni >= 0 && pi >= 0 ? 1 : 0;
  const [nIdx, pIdx, gIdx] = ni >= 0 ? [ni, pi, gi] : [0, 1, 2];
  const parsed = lines.slice(start).map((l) => {
    const cols = l.split(',');
    return {
      name: (cols[nIdx] ?? '').trim(),
      phone: (cols[pIdx] ?? '').replace(/\D/g, ''),
      groupTag: (cols[gIdx] ?? '').trim() || undefined,
    };
  }).filter((r) => r.name || r.phone);
  const rows = parsed.filter((r) => r.name && /^\d{10}$/.test(r.phone));
  return { rows, skipped: parsed.length - rows.length };
}

export default function RecipientsView() {
  const { client, toast } = useApp();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('All');
  const [filter, setFilter] = useState('all');
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', groupTag: '' });
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; name: string } | null>(null);
  const [deletingId, setDeletingId] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const recipients = useAsync(() => api.recipients(client!.id), [client?.id]);

  if (!client) return <Empty label="Create a client to get started." />;
  const selCount = Object.values(sel).filter(Boolean).length;

  const groups = (() => {
    const counts = new Map<string, number>();
    (recipients.data ?? []).forEach((r) => { if (r.groupTag) counts.set(r.groupTag, (counts.get(r.groupTag) ?? 0) + 1); });
    return Array.from(counts.entries());
  })();

  const toggleActive = async (r: RecipientDTO) => {
    await api.updateRecipient(client.id, r.id, { active: !r.active });
    recipients.refetch();
  };
  const onFile = async (file: File) => {
    const { rows, skipped } = parseCsv(await file.text());
    if (!rows.length) { toast('No valid rows found — each needs a name and a 10-digit mobile number'); return; }
    try {
      await api.bulkRecipients(client.id, rows);
      toast(`Imported ${rows.length} recipients${skipped ? ` · ${skipped} skipped (invalid mobile number)` : ''}`);
      recipients.refetch();
    } catch (e) {
      toast(extractError(e));
    }
  };
  const phoneOk = /^\d{10}$/.test(form.phone);
  const addRecipient = async () => {
    if (!form.name || !phoneOk) return;
    try {
      await api.createRecipient(client.id, { name: form.name, phone: form.phone, groupTag: form.groupTag || undefined });
      setForm({ name: '', phone: '', groupTag: '' }); setAdding(false);
      recipients.refetch();
    } catch (e) {
      toast(extractError(e));
    }
  };
  const deleteSelected = async () => {
    const ids = Object.entries(sel).filter(([, v]) => v).map(([k]) => k);
    setDeletingId('bulk');
    try {
      await Promise.all(ids.map((id) => api.deleteRecipient(client.id, id)));
      toast(`Deleted ${ids.length} recipient${ids.length > 1 ? 's' : ''}`);
      setSel({});
      recipients.refetch();
    } catch (e) {
      toast(extractError(e), { type: 'error' });
    } finally {
      setDeletingId('');
    }
  };

  const handleDeleteRecipient = async () => {
    if (!confirmDelete) return;
    setDeletingId(confirmDelete.id);
    try {
      await api.deleteRecipient(client.id, confirmDelete.id);
      toast(`Deleted ${confirmDelete.name}`);
      recipients.refetch();
    } catch (e) {
      toast(extractError(e), { type: 'error' });
    } finally {
      setDeletingId('');
      setConfirmDelete(null);
    }
  };

  return (
    <Page>
      <PageHead title="Recipients" sub="libphonenumber-validated contacts" actions={
        <>
          <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}><Icon name="download" size={16} style={{ transform: 'rotate(180deg)' }} />Import CSV</button>
          <button className="btn btn-primary" onClick={() => setAdding((a) => !a)}><Icon name="plus" size={16} />Add recipient</button>
        </>
      } />

      {adding && (
        <div className="card" style={{ padding: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={inp} />
          <input
            placeholder="10-digit mobile"
            value={form.phone}
            inputMode="numeric"
            maxLength={10}
            onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
            style={{ ...inp, borderColor: form.phone && !phoneOk ? 'var(--err)' : 'var(--line-2)' }}
          />
          <input placeholder="Group (optional)" value={form.groupTag} onChange={(e) => setForm({ ...form, groupTag: e.target.value })} style={inp} />
          <button className="btn btn-primary btn-sm" onClick={addRecipient} disabled={!form.name || !phoneOk}>Save</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setAdding(false)}>Cancel</button>
          {form.phone && !phoneOk && <span style={{ width: '100%', fontSize: 12, color: 'var(--err)' }}>Mobile number must be exactly 10 digits.</span>}
        </div>
      )}

      <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
        {[['All', (recipients.data ?? []).length] as [string, number], ...groups].map(([name, count]) => (
          <button key={name} onClick={() => setGroup(name)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 13px', borderRadius: 11, fontSize: 13, fontWeight: 600,
            border: `1.5px solid ${group === name ? 'var(--brand)' : 'var(--line)'}`, background: group === name ? 'color-mix(in oklab,var(--brand) 8%,var(--surface))' : 'var(--surface)', color: group === name ? 'var(--brand-ink)' : 'var(--ink-2)' }}>
            {name !== 'All' && <span style={{ width: 9, height: 9, borderRadius: 3, background: clientColor(name) }} />}
            {name}
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-3)' }}>{count}</span>
          </button>
        ))}
      </div>

      <Toolbar>
        <SearchBox value={q} onChange={setQ} placeholder="Search name or phone…" />
        <Segmented value={filter} onChange={setFilter} options={['all', 'active', 'invalid']} />
        <div style={{ marginLeft: 'auto' }}>
          {selCount > 0 && <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-2)' }}>{selCount} selected</span>
            <button className="btn btn-ghost btn-sm" onClick={deleteSelected} style={{ color: 'var(--err)' }}>Delete</button>
          </div>}
        </div>
      </Toolbar>

      <AsyncBoundary state={recipients} empty={(r) => r.length === 0} emptyLabel="No recipients yet. Add one or import a CSV.">
        {(rows) => {
          const list = rows.filter((r) =>
            (group === 'All' || r.groupTag === group) &&
            (filter === 'all' || (filter === 'active' && r.active) || (filter === 'invalid' && !r.valid)) &&
            (!q || r.name.toLowerCase().includes(q.toLowerCase()) || r.phone.includes(q)));
          const allSel = list.length > 0 && list.every((r) => sel[r.id]);
          return (
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
                <thead>
                  <tr style={{ background: 'var(--surface-2)', textAlign: 'left' }}>
                    <th style={thS({ w: 38 })}><button onClick={() => { const n: Record<string, boolean> = {}; if (!allSel) list.forEach((r) => (n[r.id] = true)); setSel(n); }} style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${allSel ? 'var(--brand)' : 'var(--line-2)'}`, background: allSel ? 'var(--brand)' : 'transparent', display: 'grid', placeItems: 'center' }}>{allSel && <Icon name="check" size={11} style={{ color: '#fff' }} sw={2.8} />}</button></th>
                    <th style={thS()}>Name</th><th style={thS()}>Phone</th><th style={thS()}>Group</th><th style={thS()}>Last sent</th><th style={thS({ a: 'center' })}>Active</th><th style={thS({ w: 50 })}></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id} style={{ borderTop: '1px solid var(--line)' }}>
                      <td style={tdS()}><button onClick={() => setSel((s) => ({ ...s, [r.id]: !s[r.id] }))} style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${sel[r.id] ? 'var(--brand)' : 'var(--line-2)'}`, background: sel[r.id] ? 'var(--brand)' : 'transparent', display: 'grid', placeItems: 'center' }}>{sel[r.id] && <Icon name="check" size={11} style={{ color: '#fff' }} sw={2.8} />}</button></td>
                      <td style={tdS()}><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar name={r.name} color={clientColor(r.groupTag ?? r.id)} size={30} /><span style={{ fontWeight: 600 }}>{r.name}</span></div></td>
                      <td style={tdS()}><span style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6, color: r.valid ? 'var(--ink-2)' : 'var(--err)' }}>{r.phone}{!r.valid && <Icon name="x" size={13} />}</span></td>
                      <td style={tdS()}>{r.groupTag ? <span className="pill" style={{ background: `color-mix(in oklab, ${clientColor(r.groupTag)} 14%, transparent)`, color: clientColor(r.groupTag) }}>{r.groupTag}</span> : <span style={{ color: 'var(--ink-3)' }}>—</span>}</td>
                      <td style={tdS()}><span style={{ color: 'var(--ink-3)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{fmtDate(r.lastSentAt)}</span></td>
                      <td style={{ ...tdS(), textAlign: 'center' }}><Toggle on={r.active} onClick={() => toggleActive(r)} /></td>
                      <td style={tdS()}><button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => setConfirmDelete({ id: r.id, name: r.name })} title="Delete"><Icon name="x" size={15} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!list.length && <div style={{ padding: 40, textAlign: 'center', color: 'var(--ink-3)' }}>No recipients match.</div>}
            </div>
          );
        }}
      </AsyncBoundary>

      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete recipient?"
        description={`Remove ${confirmDelete?.name} from the contact list.`}
        actionLabel="Delete"
        cancelLabel="Cancel"
        isDangerous={true}
        isLoading={deletingId === confirmDelete?.id}
        onConfirm={handleDeleteRecipient}
        onCancel={() => setConfirmDelete(null)}
      />
    </Page>
  );
}

const inp: React.CSSProperties = { flex: 1, minWidth: 140, height: 38, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5, outline: 'none' };
