/** The record as large rows with highlighted numbers, plus the follow-up flag box. */
import { formatValue, rowsFor } from '../flow/summary';
import { t } from '../i18n';
import { FLAG_TEXT, type AnyField, type AnyFields, type Evidence, type Flag, type Lang, type RecordType } from '../types';
import { colorOf } from './Highlight';
import { CheckIcon, FlagIcon } from './Icons';

const NUMERIC = new Set<AnyField>(['attendance', 'hotMeals', 'thrChildren', 'thrPregnant', 'thrLactating', 'weightKg']);

export function RecordCard({ type, fields, lang, uncertain = [], problems = [], changed = [], evidence = [], compact }: {
  type: RecordType; fields: AnyFields; lang: Lang;
  uncertain?: string[]; problems?: string[]; changed?: string[]; evidence?: Evidence[]; compact?: boolean;
}) {
  const s = t(lang);
  const values = fields as unknown as Record<string, unknown>;
  const heard = new Set(evidence.map((e) => e.field));
  return (
    <div className={`card record${compact ? ' compact' : ''}`}>
      {rowsFor(type).map((k) => {
        const v = values[k];
        if ((k === 'note' || k === 'concerns') && (v === null || (Array.isArray(v) && !v.length))) return null;
        const missing = v === null;
        const cls = ['row', uncertain.includes(k) && 'uncertain', problems.includes(k) && 'problem', changed.includes(k) && 'changed'].filter(Boolean).join(' ');
        return (
          <div className={cls} key={`${k}-${String(v)}`}>
            <span className="label">
              {heard.has(k) && <i className={`dot hl-${colorOf(k)}`} aria-hidden />}
              {s.labels[k]}
            </span>
            <span className={`value${missing ? ' missing' : ''}${k === 'note' ? ' note' : ''}`}>
              {missing ? s.notSaid : NUMERIC.has(k) ? <span className="num">{formatValue(k, v, lang)}</span> : formatValue(k, v, lang)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function FlagBox({ flags, lang }: { flags: Flag[]; lang: Lang }) {
  if (!flags.length) return null;
  const s = t(lang);
  const reviewed = flags.filter((f) => f.review);
  return (
    <div className="flags" role="note">
      <div className="flags-head"><FlagIcon /> <strong>{FLAG_TEXT}</strong></div>
      {lang !== 'en' && <div className="flags-sub">{s.flagged}</div>}
      <ul>{flags.map((f, i) => <li key={i}>{f.detail}</li>)}</ul>
      {reviewed.length > 0
        ? (
          <div className="flags-reviewed">
            <CheckIcon /> {s.reviewedBySupervisor}
            {reviewed[0].review?.note && <em> · “{reviewed[0].review.note}”</em>}
          </div>
        )
        : <div className="flags-hint">{s.flagHint}</div>}
    </div>
  );
}
