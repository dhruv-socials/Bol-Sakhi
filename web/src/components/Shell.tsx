/** App chrome: compact top bar, bottom navigation, settings sheet, Play-sample banner. */
import { useEffect, useRef, useState, type ReactElement } from 'react';
import type { LlmStatus } from '../api';
import { t } from '../i18n';
import { navigate, type Route } from '../route';
import { saveProfile } from '../store/profile';
import { LANGS, type CentreProfile, type Lang } from '../types';
import { CloseIcon, GlobeIcon, HomeVisitIcon, ListIcon, PeopleIcon, StopIcon, SunIcon } from './Icons';

export function TopBar({ lang, profile, online, llm, onOpenSettings }: {
  lang: Lang; profile: CentreProfile; online: boolean; llm: LlmStatus | null; onOpenSettings: () => void;
}) {
  const s = t(lang);
  const ai = llm === 'ready' ? s.aiReady : llm === 'key not set' ? s.aiKeyNotSet : llm === 'unreachable' ? s.aiOffline : null;
  return (
    <header className="topbar">
      <div className="brand-block">
        <div className="brand">Bol Sakhi</div>
        <button className="centre-name" onClick={onOpenSettings}>{profile.centreName}</button>
      </div>
      <div className="topbar-right">
        {ai && <span className={`chip ${llm === 'ready' ? 'chip-ok' : 'chip-muted'}`} title="ANTHROPIC_API_KEY">{ai}</span>}
        <span className={`net ${online ? 'on' : 'off'}`} title={online ? s.online : s.offline} aria-label={online ? s.online : s.offline} />
        <button className="lang-btn" onClick={onOpenSettings} aria-label={`${s.language}: ${s.langName}`}>
          <GlobeIcon /> <span>{s.langName}</span>
        </button>
      </div>
    </header>
  );
}

const NAV: { name: Route['name']; path: string; key: 'today' | 'visits' | 'people' | 'records'; Icon: () => ReactElement }[] = [
  { name: 'today', path: '/', key: 'today', Icon: SunIcon },
  { name: 'visits', path: '/visits', key: 'visits', Icon: HomeVisitIcon },
  { name: 'people', path: '/people', key: 'people', Icon: PeopleIcon },
  { name: 'records', path: '/records', key: 'records', Icon: ListIcon },
];

export function BottomNav({ route, lang, badges }: { route: Route; lang: Lang; badges: Partial<Record<'visits' | 'records', number>> }) {
  const s = t(lang);
  const active = route.name === 'person' ? 'people' : route.name;
  return (
    <nav className="bottomnav" aria-label="Main">
      {NAV.map(({ name, path, key, Icon }) => (
        <button key={name} className={`nav-item${active === name ? ' active' : ''}`} onClick={() => navigate(path)} aria-current={active === name ? 'page' : undefined}>
          <span className="nav-icon"><Icon />{(badges as Record<string, number | undefined>)[key] ? <b className="nav-badge">{(badges as Record<string, number>)[key]}</b> : null}</span>
          <span className="nav-label">{s.nav[key]}</span>
        </button>
      ))}
    </nav>
  );
}

export function SettingsSheet({ lang, profile, onLang, onClose }: {
  lang: Lang; profile: CentreProfile; onLang: (l: Lang) => void; onClose: () => void;
}) {
  const s = t(lang);
  const [centre, setCentre] = useState(profile.centreName);
  const [worker, setWorker] = useState(profile.workerName);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const done = () => {
    saveProfile({ centreName: centre.trim() || profile.centreName, workerName: worker.trim() });
    onClose();
  };
  return (
    <div className="sheet-backdrop" onClick={done}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={s.settings} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{s.settings}</h2>
          <button className="icon-btn" onClick={done} aria-label={s.close}><CloseIcon /></button>
        </div>
        <div className="field-label">{s.language}</div>
        <div className="lang-grid">
          {LANGS.map((l, i) => (
            <button key={l} ref={i === 0 ? first : undefined} className={`lang-option${l === lang ? ' selected' : ''}`} lang={l} onClick={() => onLang(l)}>
              {t(l).langName}
            </button>
          ))}
        </div>
        <label className="field">
          <span className="field-label">{s.centreName}</span>
          <input value={centre} onChange={(e) => setCentre(e.target.value)} maxLength={80} />
        </label>
        <label className="field">
          <span className="field-label">{s.workerName}</span>
          <input value={worker} onChange={(e) => setWorker(e.target.value)} maxLength={60} />
        </label>
        <button className="btn primary block" onClick={done}>{s.close}</button>
      </div>
    </div>
  );
}

export function SampleBanner({ lang, onStop }: { lang: Lang; onStop: () => void }) {
  const s = t(lang);
  return (
    <div className="sample-banner" role="status">
      <span className="pulse" aria-hidden /> {s.samplePlaying}
      <button className="sample-stop" onClick={onStop}><StopIcon /> {s.stop}</button>
    </div>
  );
}
