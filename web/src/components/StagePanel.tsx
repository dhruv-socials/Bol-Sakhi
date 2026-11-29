/**
 * Desktop only (judges on a laptop): the phone app sits on the left; this panel explains
 * live what Bol Sakhi is doing with her words, and how it compares to today's apps.
 */
import type { FlowController, FlowState } from '../flow/FlowController';
import { issueQuestion } from '../flow/summary';
import { formatValue } from '../flow/summary';
import { t } from '../i18n';
import type { AnyField } from '../types';
import { Highlight, colorOf } from './Highlight';
import { CheckIcon, FlagIcon, PlayIcon, ShieldIcon } from './Icons';

const STEPS = [
  ['Hear', 'She speaks in Tamil, Hindi, Telugu, English or a mix. Web Speech, a dictation app, or Play sample.'],
  ['Understand', 'Words become fields: numbers are paired with what they count, in four languages.'],
  ['Check', 'Hot meals ≤ attendance, plausible weights, required fields. It asks; it never changes a number.'],
  ['Confirm', 'Read back in her language. Nothing is saved until she says yes.'],
  ['Follow up', 'Weight drops and reported concerns reach the supervisor console after sync.'],
];

const COMPARE: [string, string, string][] = [
  ['Entering a record', 'Forms and typing, field by field', 'One sentence, in her own language'],
  ['Weak network', 'Workers report staying late to upload when the network fails', 'Works offline; syncs when back online'],
  ['Same data twice (Tamil Nadu)', 'Poshan Tracker and TN ICDS both need it', 'One entry sheet to copy from'],
  ['Mistakes', 'Found later, if at all', 'Checked and asked back before saving'],
  ['Follow-ups', 'Depend on the worker remembering', 'Flags with her words reach the supervisor'],
];

export function StagePanel({ flow, state }: { flow: FlowController; state: FlowState }) {
  const s = t(state.lang);
  const d = state.draft;
  return (
    <aside className="stage-panel">
      <header className="stage-head">
        <h1>Bol Sakhi</h1>
        <p className="stage-tag">Speak the day's work. Bol Sakhi writes it down, checks it, reads it back, and saves only when she says it's right.</p>
        <div className="stage-actions">
          <button className="btn primary" onClick={() => flow.playSample()} disabled={state.sampleRunning}><PlayIcon /> Play sample</button>
          <a className="btn quiet" href="/supervisor" target="_blank" rel="noopener"><ShieldIcon /> Supervisor console</a>
        </div>
      </header>

      <section className="stage-card live">
        <h2>What Bol Sakhi understood</h2>
        {d && d.cleaned ? (
          <>
            <Highlight text={d.cleaned} evidence={d.evidence} labels={s.labels} />
            <div className="field-chips">
              {d.evidence.map((e) => {
                const v = (d.fields as unknown as Record<string, unknown>)[e.field];
                return (
                  <span key={e.field} className={`field-chip hl-${colorOf(e.field)}`}>
                    {s.labels[e.field as AnyField] ?? e.field}: <b>{formatValue(e.field as AnyField, v, state.lang)}</b>
                  </span>
                );
              })}
            </div>
            <div className="checks">
              {d.issues.length
                ? d.issues.map((i, k) => <div key={k} className="check ask">? {issueQuestion(i, state.lang)}</div>)
                : <div className="check ok"><CheckIcon /> All checks passed. Waiting for her to confirm.</div>}
              {d.flags.map((f, k) => <div key={`f${k}`} className="check flag"><FlagIcon /> {f.detail}</div>)}
            </div>
          </>
        ) : state.interim || state.heard ? (
          <p className="hearing">Hearing: “{state.interim || state.heard}”</p>
        ) : (
          <ol className="steps">
            {STEPS.map(([title, body]) => <li key={title}><b>{title}.</b> {body}</li>)}
          </ol>
        )}
      </section>

      <section className="stage-card">
        <h2>Today's apps vs Bol Sakhi</h2>
        <table className="compare">
          <thead><tr><th /><th>Today</th><th>Bol Sakhi</th></tr></thead>
          <tbody>{COMPARE.map(([k, a, b]) => <tr key={k}><th>{k}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table>
        <p className="sources">
          Sources:{' '}
          <a href="https://behanbox.com/2025/05/14/from-caregivers-to-data-workers-the-hidden-burden-on-tamil-nadus-anganwadi-workers/" target="_blank" rel="noopener">BehanBox</a>,{' '}
          <a href="https://theprint.in/ground-reports/tamil-nadus-anganwadi-workers-are-drowning-in-data-duties-apps-otps-digital-surveillance/2630552/" target="_blank" rel="noopener">ThePrint</a>,{' '}
          <a href="https://odishatv.in/odisha/odisha-anganwadi-workers-protest-in-bhubaneswar-demand-govt-employee-status-and-salary-hike-12834581" target="_blank" rel="noopener">OdishaTV</a>,{' '}
          <a href="https://www.poshantracker.in/" target="_blank" rel="noopener">Poshan Tracker</a>.
          {' '}Prototype: sync goes to a demo server; Poshan Tracker and TN ICDS are not connected. No medical advice.
        </p>
      </section>
    </aside>
  );
}
