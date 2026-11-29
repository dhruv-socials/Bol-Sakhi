/**
 * The voice flow, full screen: asking/listening (one big mic), then the confirm card, then
 * "Saved on phone". Shown whenever a flow is active, on top of whatever tab she was on.
 */
import { useEffect, useRef, useState } from 'react';
import type { FlowController, FlowState } from '../flow/FlowController';
import { t } from '../i18n';
import type { DictationInputProvider } from '../speech/DictationInputProvider';
import { Confirm } from '../screens/Confirm';
import { CloseIcon, KeyboardIcon, MicIcon } from './Icons';

export interface FlowViewProps {
  flow: FlowController;
  state: FlowState;
  dictation: DictationInputProvider;
  voiceSupported: boolean;
  useDictation: boolean;
  setUseDictation: (on: boolean) => void;
  onDone: () => void;
}

/** Is a flow in progress (so the flow screen should take over)? */
export const flowActive = (s: FlowState) => s.pending.kind !== 'none' || s.draft !== null || s.phase === 'saved' || s.phase === 'processing';

export function Wave({ on }: { on: boolean }) {
  return (
    <div className={`wave${on ? ' on' : ''}`} aria-hidden>
      {Array.from({ length: 13 }, (_, i) => <span key={i} style={{ animationDelay: `${(i % 5) * 0.09}s` }} />)}
    </div>
  );
}

export function Thinking() {
  return <span className="thinking" aria-hidden><span /><span /><span /></span>;
}

export function isListening(state: FlowState) {
  return state.phase === 'listening' || (state.phase === 'confirm' && state.inputKind !== 'dictation' && !state.micProblem);
}

export function MicButton({ flow, state, size = 'big' }: { flow: FlowController; state: FlowState; size?: 'big' | 'small' }) {
  const s = t(state.lang);
  const listening = isListening(state);
  return (
    <button
      className={`mic mic-${size}${listening ? ' listening' : ''}`}
      onClick={() => flow.mic()}
      aria-label={listening ? s.listening : s.tapToSpeak}
      aria-disabled={state.sampleRunning}
      tabIndex={state.sampleRunning ? -1 : 0}
    >
      <MicIcon />
    </button>
  );
}

export function StatusLine({ state }: { state: FlowState }) {
  const s = t(state.lang);
  const text =
    state.phase === 'listening' ? s.listening
      : state.phase === 'speaking' ? ''
        : state.phase === 'waiting' || state.phase === 'idle' ? s.tapToSpeak
          : '';
  return <div className="status" aria-live="polite">{state.phase === 'processing' ? <><Thinking /> {s.understanding}</> : text}</div>;
}

export function DictationBox({ state, dictation, flow }: { state: FlowState; dictation: DictationInputProvider; flow: FlowController }) {
  const s = t(state.lang);
  const [text, setText] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    dictation.onFocusRequest = () => ref.current?.focus();
    return () => { dictation.onFocusRequest = null; };
  }, [dictation]);
  const submit = () => {
    if (!text.trim()) return;
    if (state.inputKind === 'dictation') dictation.submit(text);
    else flow.submitText(text);
    setText('');
  };
  return (
    <div className="dictation">
      <label htmlFor="dictation">{s.dictationHint}</label>
      <textarea
        id="dictation"
        ref={ref}
        value={text}
        lang={s.speechLang}
        rows={2}
        onChange={(e) => { setText(e.target.value); dictation.input(e.target.value); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
      />
      <button className="btn quiet" onClick={submit} disabled={!text.trim() || state.sampleRunning}>{s.useText}</button>
    </div>
  );
}

export function MicProblem({ state, voiceSupported }: { state: FlowState; voiceSupported: boolean }) {
  if (voiceSupported && !state.micProblem) return null;
  const s = t(state.lang);
  const msg = !voiceSupported ? s.micUnsupported
    : state.micProblem?.code === 'denied' ? s.micDenied
      : state.micProblem?.code === 'network' ? s.micNetwork
        : s.micOther;
  return <div className="banner warn" role="alert">{msg}</div>;
}

export function DictationToggle({ state, voiceSupported, useDictation, setUseDictation }: Pick<FlowViewProps, 'state' | 'voiceSupported' | 'useDictation' | 'setUseDictation'>) {
  if (!voiceSupported || state.micProblem) return null;
  const s = t(state.lang);
  return (
    <button className="link-btn" onClick={() => setUseDictation(!useDictation)} aria-pressed={useDictation}>
      <KeyboardIcon /> {s.typeInstead}
    </button>
  );
}

const MODE_LABEL = (state: FlowState) => {
  const s = t(state.lang);
  return state.mode === 'daily' ? s.daily : state.mode === 'visit' ? s.visit : s.addPerson;
};

export function CaptureView(props: FlowViewProps) {
  const { flow, state, dictation, voiceSupported, useDictation } = props;
  const s = t(state.lang);
  const showDictation = useDictation || !voiceSupported || Boolean(state.micProblem);

  if (state.draft || state.phase === 'saved') return <Confirm {...props} showDictation={showDictation} modeLabel={MODE_LABEL(state)} />;

  const listening = state.phase === 'listening';
  const live = state.interim || (state.phase === 'processing' ? state.heard : '');
  return (
    <section className="flow">
      <div className="flow-head">
        <span className="mode-pill">{MODE_LABEL(state)}</span>
        <button className="icon-btn" onClick={() => { flow.cancel(); props.onDone(); }} aria-label={s.cancel}><CloseIcon /></button>
      </div>
      <div className="flow-body center">
        <p className="prompt" aria-live="polite">{state.prompt}</p>
        {!state.promptSpoken && <p className="novoice">{s.noVoice}</p>}
        <MicButton flow={flow} state={state} />
        <Wave on={listening} />
        <StatusLine state={state} />
        {(live || state.heard) && <div className="transcript">{live || state.heard}</div>}
        {state.banner && <div className={`banner ${state.banner.kind}`}>{state.banner.text}</div>}
        <MicProblem state={state} voiceSupported={voiceSupported} />
        <DictationToggle {...props} />
        {showDictation && <DictationBox state={state} dictation={dictation} flow={flow} />}
      </div>
    </section>
  );
}
