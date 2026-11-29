/**
 * Supervisor console (demo, desktop-first). Reads what phones synced to the demo server:
 * a flag queue with the worker's own words, and a per-centre summary. Marking a flag reviewed
 * flows back to the worker's phone on her next sync. No login (out of scope); no advice.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supervisorApi, type Overview, type QueueRecord } from '../../api';
import { Highlight } from '../../components/Highlight';
import { BackIcon, CheckIcon, FlagIcon, ShieldIcon, SyncIcon } from '../../components/Icons';
import { RecordCard } from '../../components/RecordCard';
import { t } from '../../i18n';
import { navigate } from '../../route';
import { todayISO, type VisitFields } from '../../types';

const en = t('en');
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function FlagCard({ r, onReviewed }: { r: QueueRecord; onReviewed: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const f = r.fields as VisitFields;
  const review = r.flags.find((x) => x.review)?.review;
  const submit = async () => {
    setBusy(true);
    setError(false);
    try { await supervisorApi.review(r.id, note.trim()); onReviewed(); } catch { setError(true); } finally { setBusy(false); }
  };
  return (
    <article className={`sv-flag${r.open ? ' open' : ' done'}`}>
      <header className="sv-flag-head">
        <div>
          <div className="sv-flag-name">{f.name ?? '—'} <span className="sv-muted">· {f.beneficiaryType ? en.types[f.beneficiaryType] : '—'}</span></div>
          <div className="sv-muted">{r.centreName ?? r.centreId} · visit {f.visitDate}</div>
        </div>
        <span className={`chip ${r.open ? 'chip-flag' : 'chip-ok'}`}>{r.open ? <><FlagIcon /> Open</> : <><CheckIcon /> Reviewed</>}</span>
      </header>
      <ul className="sv-details">{r.flags.map((x, i) => <li key={i}>{x.detail}</li>)}</ul>
      {r.cleaned && r.evidence?.length ? (
        <div className="understood plain">
          <div className="understood-title">What the worker said</div>
          <Highlight text={r.cleaned} evidence={r.evidence} labels={en.labels} />
        </div>
      ) : r.transcript ? <p className="sv-quote">“{r.transcript}”</p> : null}
      <details className="sv-more">
        <summary>Full record</summary>
        <RecordCard type={r.type} fields={r.fields} lang="en" evidence={r.evidence} compact />
      </details>
      {r.open ? (
        <div className="sv-review">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note to the worker (e.g. 'Will visit on Friday')" maxLength={300} aria-label="Note to the worker" />
          <button className="btn primary" onClick={submit} disabled={busy}><CheckIcon /> Mark reviewed</button>
          {error && <span className="sv-error">Couldn't save. Try again.</span>}
        </div>
      ) : (
        <p className="sv-muted">Reviewed {review ? when(review.reviewedAt) : ''}{review?.note ? ` · “${review.note}”` : ''}</p>
      )}
    </article>
  );
}

export function Supervisor() {
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<'open' | 'reviewed' | 'all'>('open');
  const [centre, setCentre] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setData(await supervisorApi.overview(todayISO())); setFailed(false); } catch { setFailed(true); }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(load, 8000); // workers sync from their phones; keep the queue fresh
    return () => clearInterval(id);
  }, [load]);

  const demo = async (on: boolean) => {
    setBusy(true);
    try { if (on) await supervisorApi.seedDemo(todayISO()); else await supervisorApi.removeDemo(); await load(); } finally { setBusy(false); }
  };

  const queue = useMemo(() => (data?.flags ?? [])
    .filter((r) => !centre || r.centreId === centre)
    .filter((r) => (filter === 'all' ? true : filter === 'open' ? r.open : !r.open)), [data, filter, centre]);

  const hasDemo = data?.centres.some((c) => c.demo);

  return (
    <div className="sv">
      <header className="sv-top">
        <button className="link-btn" onClick={() => navigate('/')}><BackIcon /> Worker app</button>
        <div className="sv-title"><ShieldIcon /> Bol Sakhi · Supervisor console</div>
        <div className="sv-top-actions">
          <button className="btn small quiet" onClick={() => void load()}><SyncIcon /> Refresh</button>
          <button className="btn small quiet" onClick={() => demo(!hasDemo)} disabled={busy || !data}>{hasDemo ? 'Remove demo data' : 'Load demo data'}</button>
        </div>
      </header>
      <div className="sv-banner">
        Demo console with <b>no login</b> (out of scope for this prototype; a real deployment needs authentication).
        It shows what phones synced to this demo server. Poshan Tracker / TN ICDS are not connected. Flags restate facts and the worker's words; there is no medical advice.
      </div>

      {failed && data && <div className="banner warn">The demo server can't be reached. Is the app running?</div>}

      {/* Never reached the server (e.g. the worker-only web link): explain how to run the full app. */}
      {failed && !data && (
        <div className="sv-empty">
          <p><b>The supervisor console needs the Bol Sakhi server.</b></p>
          <p className="sv-muted">
            This link hosts only the worker app (it works on its own and keeps records on the phone).
            Sync and this console run on the server, which starts with Docker:
          </p>
          <pre className="sv-cmd">git clone https://github.com/dhruv-socials/Bol-Sakhi{'\n'}cd Bol-Sakhi{'\n'}docker compose up</pre>
          <p className="sv-muted">Then open http://localhost:3000/supervisor</p>
          <button className="btn primary" onClick={() => navigate('/')}>Back to worker app</button>
        </div>
      )}

      {data && (
        <>
          <div className="sv-kpis">
            <div className="kpi"><span className="kpi-n">{data.totals.centres}</span><span className="kpi-l">Centres syncing</span></div>
            <div className="kpi"><span className="kpi-n">{data.totals.submittedToday}/{data.totals.centres}</span><span className="kpi-l">Daily record submitted today</span></div>
            <div className={`kpi${data.totals.openFlags ? ' alert' : ''}`}><span className="kpi-n">{data.totals.openFlags}</span><span className="kpi-l">Open follow-up flags</span></div>
            <div className="kpi"><span className="kpi-n">{data.totals.visitsThisMonth}</span><span className="kpi-l">Home visits this month</span></div>
          </div>

          {data.centres.length === 0 && (
            <div className="sv-empty">
              <p>No phone has synced yet.</p>
              <p className="sv-muted">On the worker app, save a record (or press Play sample) and tap Sync. Or load demo data to see three example centres.</p>
              <button className="btn primary" onClick={() => demo(true)} disabled={busy}>Load demo data</button>
            </div>
          )}

          {data.centres.length > 0 && (
            <div className="sv-grid">
              <section>
                <div className="sv-section-head">
                  <h2>Follow-up flags {centre && <button className="link-btn small" onClick={() => setCentre(null)}>· all centres</button>}</h2>
                  <div className="tabs" role="tablist">
                    {(['open', 'reviewed', 'all'] as const).map((k) => (
                      <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{k[0].toUpperCase() + k.slice(1)}</button>
                    ))}
                  </div>
                </div>
                {queue.length === 0 && <p className="sv-muted">Nothing here.</p>}
                <div className="sv-queue">{queue.map((r) => <FlagCard key={r.id} r={r} onReviewed={load} />)}</div>
              </section>

              <section>
                <h2>Centres</h2>
                <table className="sv-table">
                  <thead>
                    <tr><th>Centre</th><th>Today</th><th>Visits (month)</th><th>Due</th><th>Missed</th><th>Open flags</th></tr>
                  </thead>
                  <tbody>
                    {data.centres.map((c) => (
                      <tr key={c.centreId} className={centre === c.centreId ? 'selected' : ''} onClick={() => setCentre(c.centreId === centre ? null : c.centreId)}>
                        <td><b>{c.centreName}</b>{c.workerName && <div className="sv-muted">{c.workerName} · synced {when(c.lastSyncAt)}</div>}</td>
                        <td>{c.today ? <span><span className="num">{c.today.attendance ?? '—'}</span> / <span className="num">{c.today.hotMeals ?? '—'}</span><div className="sv-muted">att. / meals</div></span> : <span className="sv-warn">Not submitted</span>}</td>
                        <td>{c.visitsThisMonth}</td>
                        <td>{c.due}</td>
                        <td>{c.missed || '—'}</td>
                        <td>{c.openFlags ? <span className="chip chip-flag"><FlagIcon /> {c.openFlags}</span> : <span className="sv-muted">0</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="sv-muted small">Due / missed use the prototype's simplified rule: one visit with a weight per person per month. Click a centre to filter the flags.</p>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
