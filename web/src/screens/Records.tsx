/**
 * Records: everything saved on the phone, the sync queue, flags, and per record the
 * "what you said" highlight plus an entry sheet to copy values into Poshan Tracker / TN ICDS.
 */
import { useState } from 'react';
import { Highlight } from '../components/Highlight';
import { CheckIcon, ChevronIcon, CopyIcon, FlagIcon, SyncIcon } from '../components/Icons';
import { FlagBox, RecordCard } from '../components/RecordCard';
import { formatDate, formatValue, recordTitle, rowsFor } from '../flow/summary';
import { t } from '../i18n';
import type { Lang, StoredRecord } from '../types';

type Tab = 'all' | 'daily' | 'visit' | 'person' | 'flags';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / insecure origins: fall back to a hidden textarea.
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** The values in a fixed order, ready to type (or paste) into the official apps. */
export function EntrySheet({ record, lang }: { record: StoredRecord; lang: Lang }) {
  const s = t(lang);
  const [copied, setCopied] = useState<string | null>(null);
  const values = record.fields as unknown as Record<string, unknown>;
  const rows = rowsFor(record.type).filter((k) => k !== 'note').map((k) => ({ k, label: s.labels[k], value: values[k] }));
  const plain = (v: unknown, k: string) => (v === null || v === undefined || (Array.isArray(v) && !v.length) ? '' : k === 'weightKg' ? String(v) : formatValue(k as never, v, lang));
  const all = rows.map((r) => `${r.label}: ${plain(r.value, r.k) || '—'}`).join('\n');
  const copy = async (key: string, text: string) => { if (await copyText(text)) { setCopied(key); setTimeout(() => setCopied(null), 1500); } };
  return (
    <div className="entry-sheet">
      <div className="entry-head">
        <strong>{s.entrySheet}</strong>
        <button className="btn small quiet" onClick={() => copy('*', all)}>{copied === '*' ? <><CheckIcon /> {s.copied}</> : <><CopyIcon /> {s.copyAll}</>}</button>
      </div>
      <p className="note">{s.entrySheetNote}</p>
      <ol>
        {rows.map((r) => (
          <li key={r.k}>
            <span className="entry-label">{r.label}</span>
            <span className="entry-value">{plain(r.value, r.k) || '—'}</span>
            {plain(r.value, r.k) && (
              <button className="icon-btn small" onClick={() => copy(r.k, plain(r.value, r.k))} aria-label={`${s.copy} ${r.label}`}>
                {copied === r.k ? <CheckIcon /> : <CopyIcon />}
              </button>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function RecordItem({ r, lang }: { r: StoredRecord; lang: Lang }) {
  const s = t(lang);
  const [open, setOpen] = useState(false);
  const flagged = r.flags.length > 0;
  const reviewed = flagged && r.flags.every((f) => f.review);
  const typeLabel = r.type === 'daily' ? s.daily : r.type === 'visit' ? s.visit : s.addPerson;
  return (
    <article className={`rec${open ? ' open' : ''}`}>
      <button className="rec-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="rec-text">
          <span className="rec-title">{recordTitle(r.type, r.fields, lang)}</span>
          <span className="rec-meta">{typeLabel} · {formatDate(r.createdAt.slice(0, 10), lang, { day: 'numeric', month: 'short' })}</span>
        </span>
        <span className="rec-chips">
          {flagged && <span className={`chip ${reviewed ? 'chip-ok' : 'chip-flag'}`}><FlagIcon /></span>}
          <span className={`chip ${r.status === 'synced' ? 'chip-ok' : 'chip-local'}`}>{r.status === 'synced' ? s.syncedSim : s.savedOnPhone}</span>
        </span>
        <ChevronIcon />
      </button>
      {open && (
        <div className="rec-body">
          {r.sample && <p className="note">{s.sampleHistory}</p>}
          {r.cleaned && r.evidence && r.evidence.length > 0 && (
            <div className="understood plain">
              <div className="understood-title">{s.whatYouSaid}</div>
              <Highlight text={r.cleaned} evidence={r.evidence} labels={s.labels} />
            </div>
          )}
          <RecordCard type={r.type} fields={r.fields} lang={lang} evidence={r.evidence} compact />
          <FlagBox flags={r.flags} lang={lang} />
          <EntrySheet record={r} lang={lang} />
        </div>
      )}
    </article>
  );
}

export function Records({ records, lang, online, onSync, syncing, initialTab }: {
  records: StoredRecord[]; lang: Lang; online: boolean; onSync: () => void; syncing: boolean; initialTab: string | null;
}) {
  const s = t(lang);
  const [tab, setTab] = useState<Tab>((['all', 'daily', 'visit', 'person', 'flags'] as Tab[]).includes(initialTab as Tab) ? (initialTab as Tab) : 'all');
  const pending = records.filter((r) => r.status !== 'synced').length;
  const tabs: { key: Tab; label: string; list: StoredRecord[] }[] = [
    { key: 'all', label: s.all, list: records },
    { key: 'daily', label: s.daily, list: records.filter((r) => r.type === 'daily') },
    { key: 'visit', label: s.visit, list: records.filter((r) => r.type === 'visit') },
    { key: 'person', label: s.nav.people, list: records.filter((r) => r.type === 'person') },
    { key: 'flags', label: s.flagsTitle, list: records.filter((r) => r.flags.length) },
  ];
  const list = tabs.find((x) => x.key === tab)!.list;
  return (
    <section className="page">
      <h1 className="page-title">{s.nav.records}</h1>
      <div className="card pad sync-card">
        <div className="sync-row">
          <span className="sync-icon"><SyncIcon /></span>
          <span className="sync-text">
            <strong>{pending ? s.syncTask(pending) : s.allSynced}</strong>
            <span className="note">{online ? s.syncNote : s.offlineQueued}</span>
          </span>
        </div>
        <button className="btn primary block" onClick={onSync} disabled={syncing}>
          <SyncIcon /> {s.syncNow}
        </button>
      </div>
      <div className="tabs scroll" role="tablist">
        {tabs.map((x) => (
          <button key={x.key} role="tab" aria-selected={tab === x.key} className={tab === x.key ? 'on' : ''} onClick={() => setTab(x.key)}>
            {x.label} <b>{x.list.length}</b>
          </button>
        ))}
      </div>
      {list.length === 0 && <p className="empty">{s.emptyList}</p>}
      <div className="list">{list.map((r) => <RecordItem key={r.id} r={r} lang={lang} />)}</div>
    </section>
  );
}
