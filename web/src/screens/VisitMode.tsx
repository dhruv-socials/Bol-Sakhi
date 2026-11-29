/**
 * Home visits: Due / Done / Missed, like Poshan Tracker's home-visit lists, using a
 * simplified monthly rule that is labelled on screen. "Visit" starts a voice visit for that person.
 */
import { useState } from 'react';
import { MicIcon } from '../components/Icons';
import type { Person, Schedule } from '../extract/schedule';
import type { FlowController } from '../flow/FlowController';
import { formatDate, formatValue } from '../flow/summary';
import { t } from '../i18n';
import { navigate, personPath } from '../route';
import type { Lang } from '../types';

export function Avatar({ person }: { person: Pick<Person, 'name' | 'beneficiaryType'> }) {
  return <span className={`avatar type-${person.beneficiaryType ?? 'none'}`} aria-hidden>{[...person.name][0]}</span>;
}

export function PersonRow({ p, lang, onVisit }: { p: Person; lang: Lang; onVisit?: () => void }) {
  const s = t(lang);
  const last = p.lastVisit;
  return (
    <div className="person-row">
      <button className="person-main" onClick={() => navigate(personPath(p.key))}>
        <Avatar person={p} />
        <span className="person-text">
          <span className="person-name">{p.name}</span>
          <span className="person-sub">
            {formatValue('beneficiaryType', p.beneficiaryType, lang)}
            {' · '}
            {last ? `${s.lastVisit}: ${formatDate(last.date, lang, { day: 'numeric', month: 'short' })}${last.weightKg !== null ? `, ${last.weightKg} ${s.kg}` : ''}` : s.never}
          </span>
        </span>
      </button>
      {onVisit && <button className="btn small" onClick={onVisit}><MicIcon /> {s.visitNow}</button>}
    </div>
  );
}

export function VisitMode({ flow, schedule, lang }: { flow: FlowController; schedule: Schedule; lang: Lang }) {
  const s = t(lang);
  const [tab, setTab] = useState<'due' | 'done' | 'missed'>('due');
  const tabs = [
    { key: 'due' as const, label: s.due, list: schedule.due },
    { key: 'done' as const, label: s.done, list: schedule.done },
    { key: 'missed' as const, label: s.missed, list: schedule.missed },
  ];
  const list = tabs.find((x) => x.key === tab)!.list;
  return (
    <section className="page">
      <h1 className="page-title">{s.visitsTaskTitle}</h1>
      <div className="tabs scroll" role="tablist">
        {tabs.map((x) => (
          <button key={x.key} role="tab" aria-selected={tab === x.key} className={tab === x.key ? 'on' : ''} onClick={() => setTab(x.key)}>
            {x.label} <b>{x.list.length}</b>
          </button>
        ))}
      </div>
      <p className="note">{s.scheduleNote}</p>
      {list.length === 0 && <p className="empty">{s.emptyList}</p>}
      <div className="list">
        {list.map((p) => (
          <PersonRow key={p.key} p={p} lang={lang} onVisit={tab !== 'done' ? () => flow.startVisitFor(p.name, p.beneficiaryType) : undefined} />
        ))}
      </div>
    </section>
  );
}
