// Cycle tracker: a calendar to tap in period days, flow, symptoms and notes; predictions of the
// next periods and fertile window; your cycle history; and a one-off import from Clue so you
// can stop using it. Apple Health syncing is optional, tucked away at the bottom.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../store';
import Header from '../components/Header';
import { useToast } from '../toast';
import { addDays, daysBetween, longDate, shortDate, today, type Day } from '../dates';
import { cycleInfo, forecast, FLOWS, PHASES, SYMPTOMS } from '../cycle';
import { readClueExport, readDateList, type ImportRow } from '../clueImport';
import type { Flow } from '../types';
import { go } from '../router';
import { readCycleReminder, setCycleReminder, type CycleReminder } from '../push';

const SB_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://your-project.supabase.co';
const SB_KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? 'your-publishable-key';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function Copy({ label, value }: { label: string; value: string }) {
  const toast = useToast();
  return (
    <div className="copy-row">
      <span className="eyebrow">{label}</span>
      <code className="copy-value">{value}</code>
      <button type="button" className="btn small"
        onClick={() => navigator.clipboard?.writeText(value).then(() => toast({ message: `${label} copied` }), () => toast({ message: 'Couldn’t copy. Press and hold the text instead.' }))}>
        Copy
      </button>
    </div>
  );
}

/** One day: period on/off with flow, symptoms and a note. */
function DaySheet({ day, onClose }: { day: Day; onClose: () => void }) {
  const store = useStore();
  const isPeriod = store.periods.some((p) => p.day === day);
  const log = store.cycleLogs.find((l) => l.day === day);
  const [note, setNote] = useState(log?.note ?? '');
  const flow = log?.flow ?? null;
  const symptoms = log?.symptoms ?? [];

  const setFlow = (f: Flow | null) => {
    store.setCycleLog(day, { flow: f });
    const bleeding = f === 'light' || f === 'medium' || f === 'heavy';
    if (bleeding && !isPeriod) store.setPeriodDay(day, true);
    if (!bleeding && isPeriod) store.setPeriodDay(day, false);
  };
  const togglePeriod = () => {
    if (isPeriod) { store.setPeriodDay(day, false); if (flow && flow !== 'spotting') store.setCycleLog(day, { flow: null }); }
    else { store.setPeriodDay(day, true); if (!flow || flow === 'spotting') store.setCycleLog(day, { flow: 'medium' }); }
  };
  const toggleSym = (k: string) => store.setCycleLog(day, { symptoms: symptoms.includes(k) ? symptoms.filter((s) => s !== k) : [...symptoms, k] });
  const close = () => { if (note !== (log?.note ?? '')) store.setCycleLog(day, { note }); onClose(); };

  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="sheet cy-sheet" role="dialog" aria-modal="true" aria-label={`Log for ${longDate(day)}`}>
        <div className="sheet-head"><h2 className="sheet-title">{day === today() ? 'Today' : longDate(day)}</h2><button type="button" className="link-btn" onClick={close}>Done</button></div>
        <button type="button" className={`cy-period-btn${isPeriod ? ' on' : ''}`} aria-pressed={isPeriod} onClick={togglePeriod}>
          🩸 {isPeriod ? 'Period day' : 'Mark as a period day'}
        </button>
        <span className="eyebrow">Flow</span>
        <div className="cy-flows">
          {FLOWS.map((f) => (
            <button key={f.key} type="button" className={`chip${flow === f.key ? ' on' : ''}`} aria-pressed={flow === f.key} onClick={() => setFlow(flow === f.key ? null : f.key)}>
              <span aria-hidden="true">{f.drops}</span> {f.label}
            </button>
          ))}
        </div>
        <span className="eyebrow">How you feel</span>
        <div className="cy-syms">
          {SYMPTOMS.map((s) => (
            <button key={s.key} type="button" className={`chip${symptoms.includes(s.key) ? ' on' : ''}`} aria-pressed={symptoms.includes(s.key)} onClick={() => toggleSym(s.key)}>
              {s.emoji} {s.label}
            </button>
          ))}
        </div>
        <label className="eyebrow" htmlFor="cy-note">Note</label>
        <textarea id="cy-note" className="smm-brief" rows={2} value={note} placeholder="Anything worth remembering" onChange={(e) => setNote(e.target.value)} />
      </div>
    </div>,
    document.body,
  );
}

function Calendar({ onPick }: { onPick: (d: Day) => void }) {
  const store = useStore();
  const now = today();
  const [month, setMonth] = useState(now.slice(0, 7));
  const days = store.periods.map((p) => p.day);
  const c = cycleInfo(days, now);
  const fc = forecast(c, 4);
  const logged = new Map(store.cycleLogs.map((l) => [l.day, l]));
  const periodSet = new Set(days);
  const first = `${month}-01` as Day;
  const lead = (new Date(`${first}T12:00:00`).getDay() + 6) % 7;
  const [y, m] = month.split('-').map(Number);
  const count = new Date(y, m, 0).getDate();
  const cells: (Day | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
  const shift = (n: number) => { const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); };

  return (
    <section className="card cy-cal">
      <div className="between">
        <button type="button" className="round-btn" aria-label="Previous month" onClick={() => shift(-1)}>‹</button>
        <h2 className="h2">{MONTHS[m - 1]} {y}</h2>
        <button type="button" className="round-btn" aria-label="Next month" onClick={() => shift(1)}>›</button>
      </div>
      <div className="cy-grid" role="grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => <span key={i} className="cy-wd">{l}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const lg = logged.get(d);
          const cls = periodSet.has(d) ? ' period' : d > now && fc.period.has(d) ? ' predicted' : fc.fertile.has(d) ? ' fertile' : '';
          return (
            <button key={d} type="button" className={`cy-day${cls}${d === now ? ' now' : ''}${d > addDays(now, 1) ? ' future' : ''}`}
              aria-label={`${longDate(d)}${periodSet.has(d) ? ', period' : ''}${lg?.symptoms.length ? `, ${lg.symptoms.length} symptoms` : ''}`}
              onClick={() => onPick(d)}>
              <span>{Number(d.slice(8))}</span>
              {(lg?.symptoms.length || lg?.note) ? <i className="cy-dot" /> : null}
            </button>
          );
        })}
      </div>
      <div className="cy-legend">
        <span><i className="lg-period" />Period</span><span><i className="lg-predicted" />Predicted</span><span><i className="lg-fertile" />Fertile window</span><span><i className="lg-log" />Symptoms logged</span>
      </div>
    </section>
  );
}

function Reminders() {
  const toast = useToast();
  const [r, setR] = useState<CycleReminder | null | undefined>(undefined);
  useEffect(() => { readCycleReminder().then(setR, () => setR(null)); }, []);
  const change = (c: { on?: boolean; days?: number }) => {
    if (!r) return;
    const next = { ...r, ...(c.on !== undefined ? { on: c.on } : {}), ...(c.days !== undefined ? { days: c.days } : {}) };
    setR(next);
    setCycleReminder(c).catch(() => { setR(r); toast({ message: 'Couldn’t save. Try again online.' }); });
  };
  return (
    <section className="card stack">
      <span className="eyebrow">🔔 Reminders</span>
      {r === undefined ? <p className="note">Checking…</p> : r === null ? (
        <>
          <p className="note">Reminders come as a notification at your morning debrief time. Switch notifications on for this phone first.</p>
          <button type="button" className="btn small" onClick={() => go('/account')}>Turn on notifications</button>
        </>
      ) : (
        <>
          <label className="cy-replace"><input type="checkbox" checked={r.on} onChange={(e) => change({ on: e.target.checked })} /> Remind me when my period is coming</label>
          {r.on && (
            <>
              <div className="cy-flows" role="group" aria-label="Days before">
                {[1, 2, 3, 5].map((d) => (
                  <button key={d} type="button" className={`chip${r.days === d ? ' on' : ''}`} aria-pressed={r.days === d} onClick={() => change({ days: d })}>{d} day{d === 1 ? '' : 's'} before</button>
                ))}
              </div>
              <p className="note">At {r.time}: {r.days} day{r.days === 1 ? '' : 's'} before, on the day, and if it’s 3 days late. Change the time under Account → Morning debrief.</p>
            </>
          )}
        </>
      )}
    </section>
  );
}

function Import() {
  const store = useStore();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const hadClue = store.periods.some((p) => p.source === 'clue');
  const [replace, setReplace] = useState(true);

  const readFile = async (f?: File) => {
    if (!f) return;
    const r = readClueExport(await f.text());
    setRows(r);
    if (!r.length) toast({ message: 'No period days found in that file' });
  };
  const confirm = async () => {
    if (!rows?.length) return;
    setBusy(true);
    try { await store.importCycle(rows, hadClue && replace); toast({ message: `🩸 ${rows.length} days imported` }); setRows(null); setPaste(''); }
    catch { toast({ message: 'Couldn’t import. Check your connection and try again.' }); }
    setBusy(false);
  };
  const periodDays = rows?.filter((r) => r.flow !== 'spotting').length ?? 0;

  return (
    <section className="card stack">
      <span className="eyebrow">Bring your history over from Clue</span>
      <ol className="steps-list">
        <li>In <b>Clue</b>, go to your profile or <b>Settings</b> and look for <b>Export data</b> or <b>Download my data</b> (sometimes under <b>Privacy</b>). Clue emails you a file or saves one to your phone.</li>
        <li>If it arrives as a <b>.zip</b>, tap it in the Files app to open it.</li>
        <li>Choose the file below. Pick the one with your tracking in it if there are several (often <b>measurements.json</b> or a <b>.cluedata</b> file).</li>
      </ol>
      <button type="button" className="btn" onClick={() => file.current?.click()}>📂 Choose Clue file</button>
      <input ref={file} type="file" accept=".json,.cluedata,.csv,.txt,application/json,text/*" hidden onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ''; }} />
      <details className="cy-paste">
        <summary>No file? Paste your period dates instead</summary>
        <textarea className="smm-brief" rows={3} value={paste} placeholder="2026-11-06, 2026-11-07, 2026-11-08…" onChange={(e) => { setPaste(e.target.value); const t = e.target.value.trim(); setRows(t ? (/^[[{]/.test(t) || /period|bleed|menstru/i.test(t) ? readClueExport(t) : readDateList(t)) : null); }} />
      </details>
      {rows && rows.length > 0 && (
        <div className="cy-preview">
          <p className="cycle-next">Found {periodDays} period day{periodDays === 1 ? '' : 's'}{rows.length > periodDays ? ` and ${rows.length - periodDays} spotting` : ''}, {shortDate(rows[0].day)} {rows[0].day.slice(0, 4)} to {shortDate(rows[rows.length - 1].day)} {rows[rows.length - 1].day.slice(0, 4)}</p>
          {hadClue ? (
            <label className="cy-replace"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace the days from my earlier Clue import</label>
          ) : null}
          <p className="note">Days you tapped in yourself, and any symptoms or notes, stay as they are.</p>
          <div className="row"><button type="button" className="btn primary" disabled={busy || !store.cycleLogReady} onClick={() => void confirm()}>{busy ? 'Importing…' : 'Import'}</button><button type="button" className="link-btn" onClick={() => setRows(null)}>Cancel</button></div>
        </div>
      )}
    </section>
  );
}

export default function CycleScreen() {
  const store = useStore();
  const [code, setCode] = useState<string | null>(null);
  const [pick, setPick] = useState<Day | null>(() => (location.hash.includes('log') ? today() : null));
  const now = today();
  const c = cycleInfo(store.periods.map((p) => p.day), now);
  const ph = c.phase ? PHASES[c.phase] : null;
  const recent = [...c.periods].reverse().slice(0, 8);
  const symptomCounts = new Map<string, number>();
  for (const l of store.cycleLogs) if (l.day >= addDays(now, -180)) for (const s of l.symptoms) symptomCounts.set(s, (symptomCounts.get(s) ?? 0) + 1);
  const topSyms = [...symptomCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);

  useEffect(() => {
    store.stepLink(false).then(setCode, () => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <Header title="Cycle" />
      <main className="page page-form cycle-page">
        {(!store.periodsReady || !store.cycleLogReady) && <p className="note warn-text">Your database needs updates 20 and 21 first.</p>}

        <section className="card stack">
          {c.day === null ? (
            <p className="note">Tap the first day of your last period on the calendar, or import your history from Clue below. Predictions start straight away and get sharper with every cycle.</p>
          ) : (
            <>
              <div className="cycle-head">
                <span className="cycle-day"><b>Day {c.day}</b><small> of ~{c.cycleLen}</small></span>
                {ph && <span className={`cycle-phase ph-${c.phase}`}>{ph.emoji} {ph.label}</span>}
              </div>
              <p className="cycle-next">
                {c.onPeriod ? `Period day ${c.day}` : c.inDays! > 0 ? `Next period in about ${c.inDays} day${c.inDays === 1 ? '' : 's'} · ${shortDate(c.next!)}` : c.inDays === 0 ? 'Next period could start today' : `${-c.inDays!} day${c.inDays === -1 ? '' : 's'} later than usual`}
              </p>
              {ph && <p className="note">{ph.note}</p>}
            </>
          )}
          <button type="button" className="btn primary" onClick={() => setPick(now)}>Log today</button>
        </section>

        <Calendar onPick={setPick} />

        {c.periods.length > 0 && (
          <section className="card stack">
            <div className="cy-stats">
              <div><b>{c.cycleLen}</b><span>avg cycle{c.measured ? '' : ' (guess)'}</span></div>
              <div><b>{c.periodLen}</b><span>avg period</span></div>
              <div><b>{c.measured}</b><span>cycles measured</span></div>
            </div>
            <span className="eyebrow">Recent periods</span>
            <ul className="cycle-list">
              {recent.map((p, i) => {
                const prev = recent[i + 1];
                return (
                  <li key={p.start}>
                    <span>{shortDate(p.start)} {p.start.slice(0, 4) !== now.slice(0, 4) ? p.start.slice(0, 4) : ''}</span>
                    <span className="note">{p.days} day{p.days === 1 ? '' : 's'}{prev ? ` · ${daysBetween(prev.start, p.start)}-day cycle` : ''}</span>
                  </li>
                );
              })}
            </ul>
            {topSyms.length > 0 && (
              <p className="note">Most logged in the last 6 months: {topSyms.map(([k, n]) => { const s = SYMPTOMS.find((x) => x.key === k); return `${s?.emoji ?? ''} ${s?.label ?? k} (${n})`; }).join(', ')}</p>
            )}
            <p className="note">Estimates from your own dates, not medical advice. Irregular cycles make predictions less sure.</p>
          </section>
        )}

        <Reminders />

        <Import />

        <details className="card cy-health">
          <summary className="eyebrow">Optional · keep syncing from Apple Health</summary>
          <p className="note">Only needed if another app writes your period to Health. If you’re logging here instead, skip this.</p>
          <Copy label="Web address" value={`${SB_URL}/rest/v1/rpc/log_period`} />
          <Copy label="Key" value={SB_KEY} />
          {code && <Copy label="Your link code" value={code} />}
          <ol className="steps-list">
            <li>Shortcuts → <b>+</b> → name it <b>Send period</b>. Add <b>Find Health Samples</b>: Type <b>Menstruation</b>, <b>Start Date is in the last 12 months</b>.</li>
            <li><b>Repeat with Each</b> → inside it <b>Format Date</b> (Repeat Item, Custom <b>yyyy-MM-dd</b>). After End Repeat, <b>Combine Text</b> (Repeat Results, Comma).</li>
            <li><b>Get Contents of URL</b>: the web address, Method <b>POST</b>, headers <b>apikey</b> = key and <b>Content-Type</b> = <b>application/json</b>, JSON body <b>p_token</b> = link code and <b>p_days</b> = Combined Text.</li>
          </ol>
        </details>
      </main>
      {pick && <DaySheet key={pick} day={pick} onClose={() => setPick(null)} />}
    </>
  );
}
