/**
 * Today (home). The microphone is still the hero (PRD: "Home is almost entirely one large
 * microphone"); below it, a short list of today's real Anganwadi tasks.
 */
import { DictationBox, DictationToggle, MicButton, MicProblem, Wave, type FlowViewProps } from '../components/CaptureView';
import { ChevronIcon, FlagIcon, HomeVisitIcon, ListIcon, PlayIcon, SyncIcon } from '../components/Icons';
import type { Schedule } from '../extract/schedule';
import { formatDate } from '../flow/summary';
import { t } from '../i18n';
import { navigate } from '../route';
import { todayISO, type DailyFields, type RecordType, type StoredRecord } from '../types';

export interface TodayProps extends FlowViewProps {
  records: StoredRecord[];
  schedule: Schedule;
  centreName: string;
  onSync: () => void;
  syncing: boolean;
}

export function Home(props: TodayProps) {
  const { flow, state, records, schedule, onSync, syncing } = props;
  const s = t(state.lang);
  const today = todayISO();
  const daily = records.find((r) => r.type === 'daily' && (r.fields as DailyFields).date === today);
  const flags = records.flatMap((r) => r.flags);
  const open = flags.filter((f) => !f.review).length;
  const pending = records.filter((r) => r.status !== 'synced').length;
  const modes: { mode: RecordType; label: string }[] = [
    { mode: 'daily', label: s.daily }, { mode: 'visit', label: s.visit }, { mode: 'person', label: s.addPerson },
  ];
  const start = (mode: RecordType) => { flow.setMode(mode); flow.begin(); };
  const showDictation = props.useDictation || !props.voiceSupported || Boolean(state.micProblem);

  return (
    <section className="today">
      <p className="date-line">{formatDate(today, state.lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>

      <div className="hero">
        <div className="segmented" role="tablist">
          {modes.map((m) => (
            <button key={m.mode} role="tab" aria-selected={state.mode === m.mode} className={state.mode === m.mode ? 'on' : ''} onClick={() => flow.setMode(m.mode)}>
              {m.label}
            </button>
          ))}
        </div>
        <MicButton flow={flow} state={state} />
        <Wave on={false} />
        <p className="hero-prompt">{s.initial[state.mode]}</p>
        <MicProblem state={state} voiceSupported={props.voiceSupported} />
        <div className="hero-actions">
          <button className="btn secondary" onClick={() => flow.playSample()} disabled={state.sampleRunning}><PlayIcon /> {s.playSample}</button>
          <DictationToggle {...props} />
        </div>
        {showDictation && <DictationBox state={state} dictation={props.dictation} flow={flow} />}
      </div>

      <h2 className="section-title">{s.nav.today}</h2>
      <div className="tasks">
        <button className="task" onClick={() => start('daily')}>
          <span className="task-icon"><ListIcon /></span>
          <span className="task-text">
            <span className="task-title">{s.dailyTask}</span>
            <span className={`task-sub ${daily ? (daily.status === 'synced' ? 'ok' : 'saved') : 'todo'}`}>
              {daily ? (daily.status === 'synced' ? s.syncedSim : s.savedOnPhone) : s.notDone}
            </span>
          </span>
          <ChevronIcon />
        </button>
        <button className="task" onClick={() => navigate('/visits')}>
          <span className="task-icon"><HomeVisitIcon /></span>
          <span className="task-text">
            <span className="task-title">{s.visitsTaskTitle}</span>
            <span className={`task-sub ${schedule.due.length ? 'todo' : 'ok'}`}>{s.visitsTask(schedule.due.length, schedule.done.length)}</span>
          </span>
          <ChevronIcon />
        </button>
        <button className="task" onClick={() => navigate('/records?tab=flags')}>
          <span className="task-icon flag"><FlagIcon /></span>
          <span className="task-text">
            <span className="task-title">{s.flagsTaskTitle}</span>
            <span className={`task-sub ${open ? 'alert' : 'ok'}`}>{s.flagsTask(open, flags.length - open)}</span>
          </span>
          <ChevronIcon />
        </button>
        <div className="task static">
          <span className="task-icon"><SyncIcon /></span>
          <span className="task-text">
            <span className="task-title">{s.sync}</span>
            <span className={`task-sub ${pending ? 'saved' : 'ok'}`}>{pending ? s.syncTask(pending) : s.allSynced}</span>
          </span>
          {pending > 0 && <button className="btn small" onClick={onSync} disabled={syncing}>{s.syncNow}</button>}
        </div>
      </div>
    </section>
  );
}
