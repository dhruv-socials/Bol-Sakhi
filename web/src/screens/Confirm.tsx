/**
 * Confirm screen: the question (if any), "What I understood" with highlighted words, the card,
 * flags, and a sticky action bar so Save / mic / Change / Cancel are always within reach.
 */
import { DictationBox, MicButton, MicProblem, StatusLine, Wave, isListening, type FlowViewProps } from '../components/CaptureView';
import { Highlight } from '../components/Highlight';
import { CheckIcon, CloseIcon } from '../components/Icons';
import { FlagBox, RecordCard } from '../components/RecordCard';
import { t } from '../i18n';

export function Confirm({ flow, state, dictation, voiceSupported, showDictation, modeLabel, onDone }: FlowViewProps & { showDictation: boolean; modeLabel: string }) {
  const s = t(state.lang);

  if (state.phase === 'saved' && state.saved) {
    const r = state.saved;
    return (
      <section className="flow">
        <div className="flow-body">
          <div className="saved-mark"><CheckIcon /> {s.savedOnPhone}</div>
          <RecordCard type={r.type} fields={r.fields} lang={state.lang} evidence={r.evidence} />
          <FlagBox flags={r.flags} lang={state.lang} />
        </div>
        <div className="action-bar">
          <button className="btn quiet" onClick={() => { flow.reset(); onDone(); }} disabled={state.sampleRunning}>{s.close}</button>
          <button className="btn primary grow" onClick={() => flow.begin()} disabled={state.sampleRunning}>{s.newRecord}</button>
        </div>
      </section>
    );
  }

  const d = state.draft!;
  const p = state.pending;
  const problems = d.issues.flatMap((i) => (i.code === 'hot_gt_att' ? ['hotMeals', 'attendance'] : [i.field]));
  const asking = p.kind === 'issue' || p.kind === 'guided' || p.kind === 'which';
  const listening = isListening(state);
  return (
    <section className="flow">
      <div className="flow-head">
        <span className="mode-pill">{modeLabel}</span>
        <button className="icon-btn" onClick={() => { flow.cancel(); onDone(); }} aria-label={s.cancel}><CloseIcon /></button>
      </div>
      <div className="flow-body">
        <div className={`question${asking ? ' asking' : ''}`} aria-live="polite">{asking ? state.prompt : s.isCorrect}</div>
        {!state.promptSpoken && <p className="novoice">{s.noVoice}</p>}
        {d.cleaned && d.evidence.length > 0 && (
          <details className="understood" open>
            <summary>{s.understood}</summary>
            <Highlight text={d.cleaned} evidence={d.evidence} labels={s.labels} />
          </details>
        )}
        <FlagBox flags={d.flags} lang={state.lang} />
        <RecordCard type={d.type} fields={d.fields} lang={state.lang} uncertain={d.uncertain} problems={problems} changed={d.changed} evidence={d.evidence} />
        {(state.interim || (state.heard && state.heard !== d.transcript)) && (
          <div className="transcript small">{state.interim || state.heard}</div>
        )}
        <MicProblem state={state} voiceSupported={voiceSupported} />
        {showDictation && <DictationBox state={state} dictation={dictation} flow={flow} />}
      </div>
      <div className="action-bar">
        <div className="action-mic">
          <MicButton flow={flow} state={state} size="small" />
          <div className="action-status"><Wave on={listening && state.inputKind !== 'dictation'} /><StatusLine state={state} /></div>
        </div>
        <div className="action-row">
          <button className="btn quiet" onClick={() => flow.changeByVoice()} disabled={state.sampleRunning}>{s.changeByVoice}</button>
          <button className="btn primary grow" onClick={() => flow.confirmYes()} disabled={d.issues.length > 0 || state.sampleRunning}>
            <CheckIcon /> {s.yesSave}
          </button>
        </div>
      </div>
    </section>
  );
}
