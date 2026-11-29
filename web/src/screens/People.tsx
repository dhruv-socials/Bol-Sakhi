/** The beneficiary register: everyone she has registered or visited, searchable. */
import { useState } from 'react';
import { PlusIcon, SearchIcon } from '../components/Icons';
import type { Person } from '../extract/schedule';
import type { FlowController } from '../flow/FlowController';
import { t } from '../i18n';
import type { Lang } from '../types';
import { PersonRow } from './VisitMode';

export function People({ flow, people, lang }: { flow: FlowController; people: Person[]; lang: Lang }) {
  const s = t(lang);
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const shown = query ? people.filter((p) => p.name.toLowerCase().includes(query)) : people;
  return (
    <section className="page">
      <h1 className="page-title">{s.nav.people} <span className="count">{people.length}</span></h1>
      <button className="btn primary block" onClick={() => { flow.setMode('person'); flow.begin(); }}>
        <PlusIcon /> {s.addPersonByVoice}
      </button>
      {people.length > 0 && (
        <label className="search">
          <SearchIcon />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={s.searchPeople} aria-label={s.searchPeople} />
        </label>
      )}
      {people.length === 0 && <p className="empty">{s.noPeople}</p>}
      <div className="list">
        {shown.map((p) => <PersonRow key={p.key} p={p} lang={lang} />)}
      </div>
    </section>
  );
}
