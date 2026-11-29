import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement } from 'react';
import { extractRemote, fetchStatus, syncRecords, type LlmStatus } from './api';
import { CaptureView, flowActive } from './components/CaptureView';
import { BottomNav, SampleBanner, SettingsSheet, TopBar } from './components/Shell';
import { StagePanel } from './components/StagePanel';
import { buildPeople, findPerson, scheduleFor } from './extract/schedule';
import { FlowController } from './flow/FlowController';
import { t } from './i18n';
import { useRoute } from './route';
import { Home } from './screens/Home';
import { People } from './screens/People';
import { Person } from './screens/Person';
import { Records } from './screens/Records';
import { Supervisor } from './screens/supervisor/Supervisor';
import { VisitMode } from './screens/VisitMode';
import { DictationInputProvider } from './speech/DictationInputProvider';
import { BrowserSpeaker } from './speech/Speaker';
import { WebSpeechProvider } from './speech/WebSpeechProvider';
import { loadProfile, subscribeProfile } from './store/profile';
import { LocalStorageRecordStore } from './store/RecordStore';
import { LANGS, todayISO, type Lang } from './types';

const LANG_KEY = 'bolsakhi.lang';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY) as Lang | null;
    if (saved && LANGS.includes(saved)) return saved;
  } catch { /* storage blocked */ }
  return 'ta';
}

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}

function useWide(min = 1100) {
  const query = `(min-width: ${min}px)`;
  const subscribe = useCallback((fn: () => void) => {
    const m = window.matchMedia(query);
    m.addEventListener('change', fn);
    return () => m.removeEventListener('change', fn);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

export function App() {
  const route = useRoute();
  if (route.name === 'supervisor') return <Supervisor />;
  return <WorkerApp />;
}

function WorkerApp() {
  const route = useRoute();
  const voiceSupported = WebSpeechProvider.isSupported();
  const { store, flow, voice, dictation } = useMemo(() => {
    const store = new LocalStorageRecordStore();
    const flow = new FlowController({ speaker: new BrowserSpeaker(), store, llm: extractRemote, profile: loadProfile }, initialLang());
    return { store, flow, voice: new WebSpeechProvider(), dictation: new DictationInputProvider() };
  }, []);
  const state = useSyncExternalStore(flow.subscribe, flow.getSnapshot);
  const records = useSyncExternalStore(store.subscribe, () => store.list());
  const profile = useSyncExternalStore(subscribeProfile, loadProfile);
  const [useDictation, setUseDictation] = useState(!voiceSupported);
  const [llm, setLlm] = useState<LlmStatus | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const online = useOnline();
  const wide = useWide();

  const people = useMemo(() => buildPeople(records), [records]);
  const schedule = useMemo(() => scheduleFor(people, todayISO()), [people]);

  // Input provider: Web Speech by default; the dictation field when chosen or when the mic fails.
  useEffect(() => {
    flow.setInput(useDictation || !voiceSupported || state.micProblem ? dictation : voice);
  }, [flow, voice, dictation, useDictation, voiceSupported, state.micProblem]);

  useEffect(() => {
    let alive = true;
    const check = () => fetchStatus().then((st) => { if (alive) { setLlm(st); flow.setLlmEnabled(st === 'ready'); } });
    void check();
    window.addEventListener('online', check);
    return () => { alive = false; window.removeEventListener('online', check); };
  }, [flow]);

  const sync = useCallback(async (quiet = false) => {
    setSyncing(true);
    const r = await syncRecords(store, loadProfile());
    setSyncing(false);
    const str = t(flow.state.lang);
    if (r.ok) {
      const parts = [
        ...(r.synced ? [`${str.syncedSim}: ${r.synced}`] : []),
        ...(r.reviewed ? [`${str.reviewedBySupervisor}: ${r.reviewed}`] : []),
      ];
      if (parts.length) setToast(parts.join(' · '));
      else if (!quiet) setToast(str.allSynced);
    } else if (!quiet) {
      setToast(r.reason === 'offline' ? str.offlineQueued : str.syncFailed);
    }
  }, [store, flow]);

  // Pull supervisor reviews on start and every 30 s (never pushes records by itself).
  useEffect(() => {
    const pull = () => { void syncRecords(store, loadProfile(), { pullOnly: true }); };
    const first = setTimeout(pull, 1500);
    const id = setInterval(pull, 30_000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [store]);

  // Back online → sync (PRD: "a back-online event marks them synced").
  useEffect(() => {
    const onOnline = () => { void sync(true); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [sync]);

  // Play sample ends by syncing, so its flag shows up in the supervisor console.
  const wasSample = useRef(false);
  useEffect(() => {
    if (wasSample.current && !state.sampleRunning) void sync(true);
    wasSample.current = state.sampleRunning;
  }, [state.sampleRunning, sync]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    try { localStorage.setItem(LANG_KEY, state.lang); } catch { /* ignore */ }
    document.documentElement.lang = state.lang;
  }, [state.lang]);

  const flowProps = {
    flow, state, dictation, voiceSupported, useDictation,
    setUseDictation: (on: boolean) => { setUseDictation(on); flow.clearMicProblem(); },
    onDone: () => {},
  };

  const active = flowActive(state);
  let screen: ReactElement;
  if (active) screen = <CaptureView {...flowProps} />;
  else if (route.name === 'visits') screen = <VisitMode flow={flow} schedule={schedule} lang={state.lang} />;
  else if (route.name === 'people') screen = <People flow={flow} people={people} lang={state.lang} />;
  else if (route.name === 'person') screen = <Person person={findPerson(people, route.key)} flow={flow} lang={state.lang} />;
  else if (route.name === 'records') screen = <Records records={records} lang={state.lang} online={online} onSync={() => void sync()} syncing={syncing} initialTab={route.tab} />;
  else screen = <Home {...flowProps} records={records} schedule={schedule} centreName={profile.centreName} onSync={() => void sync()} syncing={syncing} />;

  const openFlags = records.reduce((n, r) => n + r.flags.filter((f) => !f.review).length, 0);

  const phone = (
    <div className={`phone${active ? ' flow-on' : ''}`}>
      <TopBar lang={state.lang} profile={profile} online={online} llm={llm} onOpenSettings={() => setSettings(true)} />
      {state.sampleRunning && <SampleBanner lang={state.lang} onStop={() => flow.stopSample()} />}
      <main className="screen">{screen}</main>
      {!active && <BottomNav route={route} lang={state.lang} badges={{ visits: schedule.due.length, records: openFlags }} />}
      {toast && <div className="toast" role="status">{toast}</div>}
      {settings && (
        <SettingsSheet lang={state.lang} profile={profile} onLang={(l) => flow.setLang(l)} onClose={() => setSettings(false)} />
      )}
    </div>
  );

  if (!wide) return phone;
  return (
    <div className="stage">
      <div className="device">{phone}</div>
      <StagePanel flow={flow} state={state} />
    </div>
  );
}

