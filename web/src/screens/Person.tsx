/** One person: status this month, weight history (recorded values only) and every visit. */
import { BackIcon, CheckIcon, FlagIcon, MicIcon } from '../components/Icons';
import { WeightTrend } from '../components/WeightTrend';
import { visitedIn, type Person as P } from '../extract/schedule';
import type { FlowController } from '../flow/FlowController';
import { formatDate, formatValue } from '../flow/summary';
import { t } from '../i18n';
import { navigate } from '../route';
import { monthOf, todayISO, type Lang } from '../types';
import { Avatar } from './VisitMode';

export function Person({ person, flow, lang }: { person: P | undefined; flow: FlowController; lang: Lang }) {
  const s = t(lang);
  if (!person) {
    return (
      <section className="page">
        <button className="link-btn" onClick={() => navigate('/people')}><BackIcon /> {s.back}</button>
        <p className="empty">{s.emptyList}</p>
      </section>
    );
  }
  const visitedNow = visitedIn(person, monthOf(todayISO()));
  return (
    <section className="page">
      <button className="link-btn" onClick={() => navigate('/people')}><BackIcon /> {s.back}</button>
      <div className="person-head">
        <Avatar person={person} />
        <div>
          <h1 className="page-title">{person.name}</h1>
          <p className="person-sub">
            {formatValue('beneficiaryType', person.beneficiaryType, lang)} · {s.visitsCount(person.visits.length)}
          </p>
        </div>
      </div>
      <div className={`status-chip ${visitedNow ? 'ok' : 'todo'}`}>{visitedNow ? <><CheckIcon /> {s.thisMonthDone}</> : s.thisMonthDue}</div>
      <button className="btn primary block" onClick={() => flow.startVisitFor(person.name, person.beneficiaryType)}>
        <MicIcon /> {s.visitNow}
      </button>

      <h2 className="section-title">{s.weightHistory}</h2>
      <div className="card pad">
        {person.visits.some((v) => v.weightKg !== null)
          ? <><WeightTrend visits={person.visits} unit={s.kg} /><p className="note">{s.trendNote}</p></>
          : <p className="empty">{s.noWeights}</p>}
      </div>

      <div className="list">
        {[...person.visits].reverse().map((v) => (
          <div key={v.recordId} className="visit-row">
            <span className="visit-date">{formatDate(v.date, lang, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            <span className="visit-weight">{v.weightKg !== null ? <span className="num">{v.weightKg} {s.kg}</span> : s.notSaid}</span>
            {v.concerns.length > 0 && <span className="visit-concerns">{formatValue('concerns', v.concerns, lang)}</span>}
            {v.flags > 0 && (
              <span className={`chip ${v.reviewed === v.flags ? 'chip-ok' : 'chip-flag'}`}>
                <FlagIcon /> {v.reviewed === v.flags ? s.reviewedBySupervisor : s.flagsTitle}
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
