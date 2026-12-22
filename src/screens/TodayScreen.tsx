// Today, in the Brain Planner's format: greeting + pills, Top 3 card, Slipping,
// Routine checklist, the lists, the hourly plan, "Do this next", and a calm send-off.
import { taskEmoji } from '../emoji';
import MorningDebrief from '../components/MorningDebrief';
import { debriefDoneToday, openDebrief, useDebrief } from '../debrief';
import { stepOnce } from '../repeat';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore } from '../store';
import { buildDay, buildToday } from '../today';
import { addDays, daysBetween, dueLabel, shortDate, longDate, parseDay, toDay, today, weekday, WEEKDAY_SHORT, type Day } from '../dates';
import { go } from '../router';
import type { Task } from '../types';
import ItemRow, { EffortTags, whenText } from '../components/ItemRow';
import Nav from '../components/Nav';
import Planner from '../components/Planner';
import { openQuickAdd } from '../components/QuickAdd';
import { useToast } from '../toast';
import { cheer } from '../cheers';
import { Check, Person, Plus } from '../icons';
import { routineStats } from '../routines';
import ChunkTicks from '../components/ChunkTicks';
import MoneyCard from '../components/MoneyCard';
import CancelReminders from '../components/CancelReminders';
import SmmCard from '../components/SmmCard';
import EmailCard from '../components/EmailCard';
import OnboardCard from '../components/OnboardCard';
import QuestCard from '../components/QuestCard';
import CycleCard from '../components/CycleCard';
import { onboardingProgress } from '../onboarding';
import { PinGate, useMoneyMask } from '../pin';
import WeightCard, { WeightHidden } from '../components/WeightCard';
import QuickWin from '../components/QuickWin';
import WeekProgress from '../components/WeekProgress';
import MirrorCard, { QUIET_RE } from '../components/MirrorCard';
import { DurationPicker, hasSessions, isGym, plannedSession, SessionPicker } from '../components/GymSessions';
import { useBalanceCheckDue } from '../components/BalancePrompt';
import { dueFollowUps } from '../components/OutreachTab';
import { useWorkMode } from '../workmode';
import { useShowWeight } from '../weightPref';
import { CARDS, colOf, CustomiseSheet, Folded, Foldable, useLayout, type CardId, type CardPref } from '../todayLayout';
import { DeckItem } from '../components/DeckDrag';
import { ModeSwitch, setSleep, useSleep } from '../sleepmode';
import { useLayoutPref } from '../layout';
import { resetDoneToday } from './ResetScreen';
import PlanTabs from '../components/PlanTabs';
import { cycleInfo } from '../cycle';

/** Brain Planner style day pills: Gym morning, Quiet moment, Fun night tonight. */
function dayPill(title: string): { text: string; cls: string } {
  if (/gym/i.test(title)) return { text: 'Gym morning', cls: 'p-sage' };
  if (QUIET_RE.test(title)) return { text: 'Quiet moment', cls: 'p-violet' };
  if (/fun night/i.test(title)) return { text: 'Fun night tonight 🎉', cls: 'p-pink' };
  return { text: title, cls: '' };
}
const PILL_ORDER = [/gym/i, QUIET_RE, /fun night/i];

const FOCUS_KEY = 'ld:focus';
const readFocus = () => { try { return localStorage.getItem(FOCUS_KEY) === '1'; } catch { return false; } };

const NAME = 'Heena';
const CAP = 7; // lines shown in the lists before "Show more"
const DAY_KEY = 'ld:todayDay';
/** How far ahead the date strip and month view go. */
const RANGE = 31;
/** How many past days the strip shows, so you can go back and log things. */
const BACK = 14;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TIME_LABEL = { commute: 'Commute', day: 'Daytime', evening: 'Evening' } as const;

function readDay(now: Day): Day {
  try {
    const d = sessionStorage.getItem(DAY_KEY);
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) && Math.abs(daysBetween(now, d)) <= 400 ? d : now;
  } catch {
    return now;
  }
}

/** Things that have sat too long: carried over 3+ days, or untouched for 2+ weeks. */
function slipping(tasks: Task[], now: Day): { task: Task; why: string }[] {
  const out: { task: Task; why: string }[] = [];
  for (const t of tasks) {
    if (t.status === 'done' && t.refund_status === 'waiting') {
      const since = t.dropped_off_on ?? (t.closed_at ? toDay(new Date(t.closed_at)) : null);
      const n = since ? daysBetween(since, now) : 0;
      if (n >= 14) out.push({ task: t, why: `Refund${t.refund_amount ? ` of £${t.refund_amount.toFixed(2)}` : ''} not received after ${n} days` });
      continue;
    }
    if (t.paused) continue;
    if (t.status !== 'open' || t.kind === 'idea' || t.kind === 'note' || t.kind === 'goal') continue;
    if (t.due && daysBetween(t.due, now) >= 3) {
      out.push({ task: t, why: `Carried over since ${WEEKDAY_SHORT[weekday(t.due)]} ${parseDay(t.due).getDate()}` });
      continue;
    }
    const age = daysBetween(toDay(new Date(t.touched_at)), now);
    if (!t.due && age >= 14) out.push({ task: t, why: `On your list ${age} days` });
  }
  return out;
}

export default function TodayScreen() {
  const store = useStore();
  const now = today();
  const day = now;
  const sleeping = useSleep();
  const plan = buildDay(store.tasks, store.routines, store.ticks, day);
  const hour = new Date().getHours();
  const special = plan.routines.filter((r) => PILL_ORDER.some((re) => re.test(r.routine.title)))
    .sort((a, b) => PILL_ORDER.findIndex((re) => re.test(a.routine.title)) - PILL_ORDER.findIndex((re) => re.test(b.routine.title)));
  const pills = special.map((r) => {
    const p = dayPill(r.routine.title);
    const planned = plannedSession(r.routine, day);
    return planned && /gym/i.test(r.routine.title) ? { ...p, text: `${p.text} · ${planned}` } : p;
  });

  return (
    <>
      <main className="page planner-page">
        <header className="page-head">
          <div className="page-head-row">
            <span className="greet">
              <img src="/img/focus.png" alt="" className="greet-avatar" />
              <span className="greet-text">
                <span className="greet-small">Good {hour < 12 ? 'morning ☀️' : hour < 18 ? 'afternoon 🌤️' : 'evening 🌙'}</span>
                <h1 className="h1 greet-name">{NAME}</h1>
              </span>
            </span>
            <span className="head-btns">
              <button type="button" className="icon-btn debrief-btn" aria-label="Open today’s debrief" title="Debrief" onClick={openDebrief}>☀️</button>
              <button type="button" className="icon-btn" aria-label="Account" onClick={() => go('/account')}><Person /></button>
            </span>
          </div>
          <div className="sub-row"><p className="sub">{longDate(day)}</p><ModeSwitch /></div>
          {pills.length > 0 && <div className="pills">{pills.map((p, i) => <span key={p.text + i} className={`pill ${p.cls}`}>{p.text}</span>)}</div>}
        </header>

        {sleeping ? <SleepScreen /> : <div className="today-body"><TodayBody /></div>}
      </main>

      <button type="button" className="fab" aria-label="Add something" onClick={() => openQuickAdd()}><Plus /></button>
      <Nav current="today" />
    </>
  );
}

/** Plan → Day: pick any day on the strip and see its hours, plus what's coming up, the inbox,
 *  what's slipping and the daily quests (all moved here from Today). */
export function PlanDayScreen() {
  const store = useStore();
  const work = useWorkMode();
  const now = today();
  const [day, setDayState] = useState(() => readDay(now));
  const setDay = (d: Day) => {
    setDayState(d);
    try { sessionStorage.setItem(DAY_KEY, d); } catch { /* ignore */ }
  };
  const isToday = day === now;
  const stripStart = day >= addDays(now, -BACK) && day <= addDays(now, RANGE - 1) ? addDays(now, -BACK) : addDays(day, -weekday(day));
  const week = Array.from({ length: RANGE + BACK }, (_, i) => addDays(stripStart, i));
  const plan = buildDay(store.tasks, store.routines, store.ticks, day);
  const data = buildToday(store.tasks, store.routines, store.ticks, store.inbox.id, now);
  const tray = isToday ? [...data.top, ...data.also].filter((t) => !t.due_time && t.kind !== 'project') : plan.anytime;

  return (
    <>
      <main className="page planner-page">
        <PlanTabs current="day" />
        <DayStrip days={week} selected={day} now={now} onPick={setDay} />
        {!isToday && plan.anytime.length > 0 && (
          <section className="section">
            <div className="between"><h2 className="h2">Any time this day</h2><span className="count">{plan.anytime.length}</span></div>
            <div className="list">{plan.anytime.map((t) => <ItemRow key={t.id} task={t} />)}</div>
          </section>
        )}
        {day < now && <DayLog day={day} />}
        <PlanSection day={day} isToday={isToday} items={plan.timed} tray={tray} />
        {isToday ? (
          <>
            {data.soon.length > 0 && <ListSection title="Next 3 days" tasks={data.soon} />}
            {data.inbox.length > 0 && <ListSection title="Inbox · needs an area" tasks={data.inbox} />}
            <SlipCard />
            <div className="card"><span className="eyebrow">Short on time?</span><QuickWin /></div>
            <QuestCard world={{ now, tasks: store.tasks, top: data.top, todos: data.also, routines: data.routines, steps: store.steps, allRoutines: store.routines, clients: store.clients, posts: store.posts, work: work.active }} />
          </>
        ) : plan.routines.length > 0 && (
          <section className="section">
            <div className="between"><h2 className="h2">Routine</h2><span className="count">{plan.routines.length}</span></div>
            <ul className="check-list">
              {plan.routines.map(({ routine }) => (
                <li key={routine.id} className="check-row static">
                  <span className="row-title">{routine.title}</span>
                  <span className="meta"><span className="tag t-violet">{TIME_LABEL[routine.time_of_day]}</span></span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <button type="button" className="fab" aria-label="Add something" onClick={() => openQuickAdd(isToday ? {} : { date: day })}><Plus /></button>
      <Nav current="plan" />
    </>
  );
}

/** Tasks carried over 3+ days, untouched for 2+ weeks, overdue refunds and due follow-ups. */
function SlipCard() {
  const store = useStore();
  const toast = useToast();
  const mask = useMoneyMask();
  const now = today();
  const slip = slipping(store.tasks, now);
  const follows = dueFollowUps(store.leads, now);
  if (slip.length + follows.length === 0) return null;
  const snooze = (t: Task) => {
    const before = { due: t.due };
    store.updateTask(t.id, { due: addDays(now, 3) });
    toast({ message: `Snoozed to ${dueLabel(addDays(now, 3), now)}. No guilt.`, undo: () => store.updateTask(t.id, before) });
  };
  return (
    <div className="card slip">
      <div className="between"><span className="eyebrow">Slipping · {slip.length + follows.length}</span></div>
      <p className="note">These have sat too long. Do one, or snooze it for 3 days, guilt-free.</p>
      <ul className="check-list in-card">
        {slip.slice(0, 6).map(({ task, why }) => (
          <li key={task.id} className="check-row">
            <button type="button" className="row-body" onClick={() => go(`/item/${task.id}`)}>
              <span className="row-title">{mask(task.title)}</span>
              <span className="meta"><span className="tag t-amber">{mask(why)}</span></span>
            </button>
            <button type="button" className="btn small" onClick={() => snooze(task)}>Snooze</button>
          </li>
        ))}
      </ul>
      {follows.length > 0 && (
        <ul className="check-list in-card">
          {follows.map((l) => (
            <li key={l.id} className="check-row">
              <button type="button" className="row-body" onClick={() => go(`/area/${l.domain_id}/outreach`)}>
                <span className="row-title">Follow up: {l.name}</span>
                <span className="meta"><span className="tag t-amber">{l.follow_up! < now ? `Follow-up was due ${shortDate(l.follow_up!)}` : 'Follow-up due today'}</span></span>
              </button>
              <button type="button" className="btn small" onClick={() => {
                store.updateLead(l.id, { follow_up: addDays(now, 3) });
                toast({ message: 'Snoozed for 3 days. No guilt.', undo: () => store.updateLead(l.id, { follow_up: l.follow_up }) });
              }}>Snooze</button>
            </li>
          ))}
        </ul>
      )}
      {slip.length > 6 && <p className="note">+{slip.length - 6} more</p>}
    </div>
  );
}

function PlanSection({ day, isToday, items, tray }: { day: Day; isToday: boolean; items: Task[]; tray: Task[] }) {
  return (
    <section className="section">
      <div className="between">
        <h2 className="h2">{isToday ? 'Today’s plan' : 'Plan'}</h2>
        <span className="note">Tap an hour to add</span>
      </div>
      <Planner day={day} isToday={isToday} items={items} tray={tray} />
    </section>
  );
}

function DayStrip({ days, selected, now, onPick }: { days: Day[]; selected: Day; now: Day; onPick: (d: Day) => void }) {
  const store = useStore();
  const [month, setMonth] = useState(false);
  const sel = parseDay(selected);
  const [view, setView] = useState(() => ({ y: sel.getFullYear(), m: sel.getMonth() }));
  const strip = useRef<HTMLDivElement>(null);
  const counts = new Map<Day, number>();
  // Each day's events, colour-coded by area (one dot per area, up to three)
  const colours = new Map<Day, string[]>();
  const mark = (d: Day, colour: string) => {
    counts.set(d, (counts.get(d) ?? 0) + 1);
    const c = colours.get(d) ?? [];
    if (!c.includes(colour)) colours.set(d, [...c, colour]);
  };
  for (const t of store.tasks) {
    if (!t.due || t.kind === 'idea' || t.kind === 'note' || t.kind === 'goal') continue;
    if (t.status !== 'open' && !(t.status === 'done' && t.due < now)) continue; // past days keep what was done
    const colour = store.domain(t.domain_id).color;
    const d = t.status === 'open' && t.due < now ? now : t.due;
    mark(d, colour);
    // Repeating events: count their next few dates too
    if (t.repeat && t.status === 'open') for (let x = stepOnce(t.due, t.repeat), i = 0; i < 20 && x <= addDays(now, 400); x = stepOnce(x, t.repeat), i++) mark(x, colour);
  }
  const dots = (d: Day) => {
    const c = colours.get(d) ?? [];
    return c.length
      ? <span className="day-dots" aria-hidden="true">{c.slice(0, 3).map((x) => <i key={x} style={{ background: x }} />)}</span>
      : <span className="day-pill-dot is-none" aria-hidden="true" />;
  };
  const legend = store.domains.filter((d) => !d.is_inbox && [...colours.values()].some((c) => c.includes(d.color)));

  // Keep the chosen day in view when it changes (e.g. picked from the month view).
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (el && strip.current) strip.current.scrollTo({ left: Math.max(0, el.offsetLeft - strip.current.clientWidth / 2 + el.clientWidth / 2), behavior: 'smooth' });
  }, [selected, month]);

  const openMonth = () => {
    setView({ y: sel.getFullYear(), m: sel.getMonth() });
    setMonth(true);
  };
  const shift = (n: number) => setView((v) => {
    const d = new Date(v.y, v.m + n, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const pad = (n: number) => String(n).padStart(2, '0');
  const first = `${view.y}-${pad(view.m + 1)}-01` as Day;
  const gridStart = addDays(first, -weekday(first));
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const weeks = Math.ceil((weekday(first) + daysInMonth) / 7);
  const grid = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const nowD = parseDay(now);
  const viewingThisMonth = view.y === nowD.getFullYear() && view.m === nowD.getMonth();

  const dayCell = (d: Day) => {
    const n = counts.get(d) ?? 0;
    const on = d === selected;
    const inMonth = parseDay(d).getMonth() === view.m;
    return (
      <button
        key={d}
        type="button"
        aria-pressed={on}
        aria-label={`${longDate(d)}${n ? `, ${n} due` : ''}`}
        className={`month-day${on ? ' on' : ''}${d === now ? ' is-today' : ''}${inMonth ? '' : ' other'}${d < now ? ' past' : ''}`}
        onClick={() => { onPick(d); setMonth(false); }}
      >
        <span className="month-num">{parseDay(d).getDate()}</span>
        {dots(d)}
      </button>
    );
  };

  return (
    <div className="day-nav">
      {month ? (
        <>
          <div className="month-head">
            <button type="button" className="icon-btn small month-arrow" aria-label="Previous month" onClick={() => shift(-1)}>‹</button>
            <span className="day-nav-month" aria-live="polite">{MONTHS[view.m]} {view.y}</span>
            <button type="button" className="icon-btn small month-arrow" aria-label="Next month" onClick={() => shift(1)}>›</button>
            <span className="month-head-actions">
              {!viewingThisMonth && <button type="button" className="link-btn" onClick={() => setView({ y: nowD.getFullYear(), m: nowD.getMonth() })}>This month</button>}
              <button type="button" className="link-btn" onClick={() => setMonth(false)}>Close</button>
            </span>
          </div>
          <div className="month-grid" role="grid" aria-label={`${MONTHS[view.m]} ${view.y}`}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => <span key={i} className="month-wd" aria-hidden="true">{w}</span>)}
            {grid.map(dayCell)}
          </div>
          {legend.length > 0 && (
            <div className="cal-legend">
              {legend.map((d) => <span key={d.id}><i style={{ background: d.color }} />{d.short_name}</span>)}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="between day-nav-head">
            <span className="day-nav-month">{MONTHS[sel.getMonth()]} {sel.getFullYear()}</span>
            <span className="month-head-actions">
              {selected !== now && <button type="button" className="link-btn" onClick={() => onPick(now)}>Today</button>}
              <button type="button" className="link-btn" aria-expanded={month} onClick={openMonth}>Month</button>
            </span>
          </div>
          <div className="day-strip" ref={strip} role="radiogroup" aria-label="Choose a day">
            {days.map((d) => {
              const n = counts.get(d) ?? 0;
              const on = d === selected;
              const date = parseDay(d).getDate();
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={`${longDate(d)}${n ? `, ${n} due` : ''}`}
                  className={`day-pill${on ? ' on' : ''}${d === now ? ' is-today' : ''}${date === 1 ? ' month-start' : ''}`}
                  onClick={() => onPick(d)}
                >
                  <span className="day-pill-name">{d === now ? 'Today' : date === 1 ? MONTHS[parseDay(d).getMonth()].slice(0, 3) : WEEKDAY_SHORT[weekday(d)]}</span>
                  <span className="day-pill-num">{date}</span>
                  {dots(d)}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function TodayBody() {
  const store = useStore();
  const toast = useToast();
  const now = today();
  const slip = slipping(store.tasks, now);
  const slipIds = new Set(slip.map((s) => s.task.id));
  const follows = dueFollowUps(store.leads, now);
  const data = buildToday(store.tasks.filter((t) => !slipIds.has(t.id)), store.routines, store.ticks, store.inbox.id, now);
  const plan = buildDay(store.tasks, store.routines, store.ticks, now);
  const [expanded, setExpanded] = useState(false);
  const [skip, setSkip] = useState(0);
  const [focus, setFocusState] = useState(readFocus);
  const work = useWorkMode();
  const mask = useMoneyMask();
  const layout = useLayout();
  const [, screenMode] = useLayoutPref();
  const desktop = screenMode === 'desktop';
  const [customising, setCustomising] = useState(false);
  const showWeight = useShowWeight();
  const balanceDue = useBalanceCheckDue();
  const debrief = useDebrief();
  const [debriefOpen, setDebriefOpen] = useState(() => new URLSearchParams(location.search).has('debrief') || debrief.on && new Date().getHours() < debrief.untilHour && new Date().getHours() >= 4 && !debriefDoneToday(today()));
  useEffect(() => {
    const open = () => { setDebriefOpen(true); scrollTo({ top: 0, behavior: 'smooth' }); };
    addEventListener('ld:open-debrief', open);
    return () => removeEventListener('ld:open-debrief', open);
  }, []);
  const debriefCard = debriefOpen ? <MorningDebrief onClose={() => setDebriefOpen(false)} /> : null;
  const setFocus = (on: boolean) => {
    setFocusState(on);
    try { localStorage.setItem(FOCUS_KEY, on ? '1' : '0'); } catch { /* ignore */ }
  };

  let budget = expanded ? Infinity : CAP;
  const take = (list: Task[]) => {
    const shown = list.slice(0, Math.max(0, budget));
    budget -= shown.length;
    return shown;
  };
  const also = take(data.also);
  const soon = take(data.soon);
  const inbox = take(data.inbox);
  const hidden = data.also.length + data.soon.length + data.inbox.length - also.length - soon.length - inbox.length;

  const routinesDone = data.routines.filter((r) => r.done).length;
  const queue = [...data.top, ...data.also, ...plan.timed, ...data.soon, ...slip.map((s) => s.task)];
  const next = queue.length ? queue[skip % queue.length] : null;
  const evening = new Date().getHours() >= 18;

  const doneNext = (t: Task) => {
    store.updateTask(t.id, { status: 'done', closed_at: new Date().toISOString(), starred: false });
    if (!t.repeat) toast({ message: cheer(), undo: () => store.updateTask(t.id, { status: 'open', closed_at: null }) });
  };

  // "Pick for me": star the next most sensible things until there are 3.
  const topIds = new Set(data.top.map((t) => t.id));
  const AREA_ORDER = ['returns', 'quick admin'];
  const pickable = store.tasks
    .filter((t) => t.status === 'open' && t.kind === 'task' && !topIds.has(t.id) && t.domain_id !== store.inbox.id)
    .sort((a, b) => {
      const g = (t: Task) => {
        const sub = store.subcategories.find((x) => x.id === t.subcategory_id)?.name.trim().toLowerCase() ?? '';
        const i = AREA_ORDER.indexOf(sub);
        return i < 0 ? AREA_ORDER.length : i;
      };
      return (a.due ?? '9999').localeCompare(b.due ?? '9999') || g(a) - g(b) || (a.minutes ?? 30) - (b.minutes ?? 30);
    });
  const pickForMe = () => {
    const chosen = pickable.slice(0, 3 - data.top.length);
    chosen.forEach((t) => store.updateTask(t.id, { starred: true }));
    toast({ message: `Picked ${chosen.length}: ${chosen.map((t) => t.title).join(', ')}`, undo: () => chosen.forEach((t) => store.updateTask(t.id, { starred: false })) });
  };
  const [todo, setTodo] = useState('');
  const home = store.domains.find((d) => d.name === 'Personal & home') ?? store.domains.find((d) => !d.is_inbox) ?? store.inbox;
  const addTodo = () => {
    const title = todo.trim();
    if (!title) return;
    store.addTask({ title, domain_id: home.id, due: now });
    setTodo('');
  };
  const mirror = data.routines.some(({ routine }) => QUIET_RE.test(routine.title));
  // One-time rename of the old "Mirror work" routine (streak and history stay the same)
  useEffect(() => {
    for (const r of store.routines) if (/mirror work/i.test(r.title)) store.updateRoutine(r.id, { title: r.title.replace(/mirror work/i, 'Quiet moment') });
  }, [store.routines]); // eslint-disable-line react-hooks/exhaustive-deps
  const funNight = data.routines.some(({ routine }) => /fun night/i.test(routine.title));

  const nowTime = `${String(new Date().getHours()).padStart(2, '0')}:00`;
  const comingUp = plan.timed.filter((t) => (t.due_time ?? '') >= nowTime).slice(0, 2);

  const top = (
    <div className="card hero">
      <div className="between"><span className="eyebrow">Top 3 today</span><span className="count">{data.top.length}/3</span></div>
      {data.top.length
        ? <div className="list in-card">{data.top.map((t) => <ItemRow key={t.id} task={t} />)}</div>
        : <p className="empty-note">Nothing picked yet. Star things on your lists, or let me pick.</p>}
      {data.top.length < 3 && pickable.length > 0 && (
        <div className="row"><button type="button" className="btn small" onClick={pickForMe}>Pick for me</button></div>
      )}
      <QuickWin />
    </div>
  );
  const modeSwitch = (
    <div className={`quick-tiles${work.active ? ' three' : ''}`}>
      <button type="button" className="quick-tile" onClick={() => { setDebriefOpen(true); scrollTo({ top: 0, behavior: 'smooth' }); }}>
        <img src="/img/coffee.png" alt="" className="qt-pic" />Debrief
      </button>
      <button type="button" className={`quick-tile${focus ? ' on' : ''}`} aria-pressed={focus} onClick={() => setFocus(!focus)}>
        <img src="/img/focus.png" alt="" className="qt-pic" />{focus ? 'Focus on' : 'Focus'}
      </button>
      {!work.active && (
        <button type="button" className="quick-tile" onClick={() => go('/income')}>
          <img src="/img/purse.png" alt="" className="qt-pic" />Spend
        </button>
      )}
      <button type="button" className="quick-tile" onClick={() => go('/reset')}>
        <img src="/img/sleep.png" alt="" className="qt-pic" />Reset
      </button>
    </div>
  );

  // Evening reset prompt: from 6pm until it's done for the day.
  const left = store.tasks.filter((t) => t.status === 'open' && t.kind === 'task' && ((t.due && t.due <= now) || t.starred)).length;
  const resetCard = evening && !resetDoneToday() ? (
    <div className="card reset-prompt">
      <div className="between"><span className="eyebrow">Evening reset · 2 minutes</span>{left > 0 && <span className="count">{left} left</span>}</div>
      <p className="note">{left ? 'Decide what happens to what’s left, then pick tomorrow’s Top 3.' : 'Nothing left over. Just pick tomorrow’s Top 3.'}</p>
      <div className="row"><button type="button" className="btn primary small" onClick={() => go('/reset')}>Start</button></div>
    </div>
  ) : null;

  if (focus) {
    return (
      <>
        {debriefCard}
        {modeSwitch}
        {resetCard}
        {top}
        {comingUp.length > 0 && <ListSection title="Coming up" tasks={comingUp} />}
        <p className="note center-note">Focus mode: everything else is hidden, not gone. Switch to Everything when you’re ready.</p>
      </>
    );
  }

  const todayList = [...data.top, ...data.also].filter((t) => t.id !== next?.id);
  const replies = store.emails.filter((e) => e.kind === 'reply' && e.status !== 'done');
  const cyc = cycleInfo(store.periods.map((p) => p.day), now);
  const cards: Record<CardId, ReactNode> = {
    today: (
      <section className="section">
        <div className="between"><h2 className="h2">Today</h2>{todayList.length > 0 && <span className="count">{todayList.length} left</span>}</div>
        {todayList.length > 0
          ? <div className="list">{todayList.slice(0, 6).map((t) => <ItemRow key={t.id} task={t} />)}</div>
          : <p className="muted small empty-line">{next ? 'Just the one above. Nice.' : 'Nothing else due today.'}</p>}
        {(todayList.length > 6 || (data.top.length < 3 && pickable.length > 0)) && <div className="row">
          {todayList.length > 6 && <button type="button" className="btn small" onClick={() => go('/tasks')}>See all {todayList.length}</button>}
          {data.top.length < 3 && pickable.length > 0 && <button type="button" className="btn small" onClick={pickForMe}>Pick my Top 3</button>}
        </div>}
        <form className="add-sub todo-add" onSubmit={(e) => { e.preventDefault(); addTodo(); }}>
          <label className="visually-hidden" htmlFor="today-in">Add a to-do for today</label>
          <input id="today-in" className="step-input" value={todo} placeholder="Add a to-do for today" autoComplete="off" onChange={(e) => setTodo(e.target.value)} />
          <button type="submit" className="btn primary">Add</button>
        </form>
      </section>
    ),
    glance: (
      <section className="section">
        <h2 className="h2">At a glance</h2>
        <div className="glance-tiles">
          <button type="button" className="g-tile" onClick={() => go('/routines')}>
            <span className="g-label">Routines</span>
            <span className="g-num">{routinesDone} of {data.routines.length}</span>
            <span className="g-bar" aria-hidden="true"><i style={{ width: `${data.routines.length ? (routinesDone / data.routines.length) * 100 : 0}%` }} /></span>
          </button>
          {!work.active && (
            <button type="button" className="g-tile" onClick={() => go('/cycle')}>
              <span className="g-label">Cycle</span>
              <span className="g-num">{cyc.day === null ? 'Add dates' : cyc.onPeriod ? `Period day ${cyc.day}` : `Day ${cyc.day}`}</span>
              <span className="g-sub">{cyc.inDays === null || cyc.onPeriod ? 'Tap to open' : cyc.inDays > 0 ? `Next in ~${cyc.inDays} days` : cyc.inDays === 0 ? 'Could start today' : `${-cyc.inDays} days late`}</span>
            </button>
          )}
          <button type="button" className="g-tile" onClick={() => go('/content')}>
            <span className="g-label">Email</span>
            <span className="g-num">{replies.length ? `${replies.length} to reply` : 'All replied'}</span>
            <span className="g-sub">{replies[0] ? mask(replies[0].sender ?? replies[0].subject ?? '') : 'Nothing waiting on you'}</span>
          </button>
          <div className="g-tile vacant" aria-label="Steps: Apple Watch coming soon">
            <span className="g-label">Steps</span>
            <span className="g-num">—</span>
            <span className="g-sub">Apple Watch, coming soon</span>
          </div>
        </div>
      </section>
    ),
    quick: (
      <>
        <div className="glance" aria-label="Today at a glance">
          <div className="glance-item"><span className="glance-num">{data.top.filter((t) => t.status === 'done').length}<small>/{Math.max(3, data.top.length)}</small></span><span className="glance-label">Top 3 done{data.top.length && data.top.every((t) => t.status === 'done') ? <i className="glance-tag">Done</i> : null}</span></div>
          <button type="button" className="glance-item" onClick={() => go('/routines')}><span className="glance-num">{(() => { const v = store.steps.find((x) => x.day === now)?.count ?? 0; return v >= 1000 ? `${(Math.round(v / 100) / 10).toLocaleString('en-GB')}k` : v; })()}</span><span className="glance-label">Steps</span></button>
          <div className="glance-item"><span className="glance-num">{routinesDone}<small>/{data.routines.length}</small></span><span className="glance-label">Routines done{data.routines.length > 0 && routinesDone === data.routines.length ? <i className="glance-tag">All</i> : null}</span></div>
          <div className="glance-item"><span className="glance-num">{also.filter((t) => t.status !== 'done').length}</span><span className="glance-label">To-dos</span></div>
        </div>
        {modeSwitch}
      </>
    ),
    top,
    slip: <SlipCard />,
    routines: data.routines.length === 0 ? null : (
      <>
      {data.routines.length > 0 && (
        <section className="section">
          <div className="between"><h2 className="h2">Routine</h2><span className="count">{routinesDone}/{data.routines.length}</span></div>
          <div className="progress"><div className="bar"><i style={{ width: `${(routinesDone / data.routines.length) * 100}%` }} /></div></div>
          <ul className="check-list">
            {data.routines.map(({ routine, done, count }) => {
              const s = routineStats(routine, store.ticks, now);
              const chunked = routine.chunks > 1;
              return (
                <li key={routine.id} className={`check-row${done ? ' done' : ''}${chunked ? ' chunked' : ''}`}>
                  {!chunked && (
                    <button
                      type="button"
                      className="tick"
                      aria-pressed={done}
                      aria-label={`${done ? 'Untick' : 'Tick'} ${routine.title}`}
                      onClick={() => {
                        if (!done && hasSessions(routine)) store.setSession(routine.id, now, plannedSession(routine, now));
                        else store.toggleTick(routine.id, now);
                        if (!done) toast({ message: cheer() });
                      }}
                    >
                      <span className="box"><Check size={16} /></span>
                    </button>
                  )}
                  <button type="button" className="row-body" onClick={() => go(`/routine/${routine.id}`)}>
                    <span className="between">
                      <span className="row-title">{routine.title}</span>
                      {chunked && <span className="count">{count} of {routine.chunks}</span>}
                    </span>
                    <span className="meta">
                      <span className="tag t-violet">{TIME_LABEL[routine.time_of_day]}</span>
                      {s.current > 1 && <span className="tag t-sage">🔥 {s.current} day streak</span>}
                      {chunked && !done && s.current > 0 && <span className="tag">Finish all {routine.chunks} to keep it</span>}
                    </span>
                  </button>
                  {chunked && <ChunkTicks routine={routine} day={now} />}
                  {hasSessions(routine) && <SessionPicker routine={routine} day={now} />}
                  {!hasSessions(routine) && isGym(routine) && done && <DurationPicker routine={routine} day={now} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      </>
    ),
    smm: <SmmCard />,
    email: <EmailCard />,
    onboard: <OnboardCard />,
    quest: <QuestCard world={{ now, tasks: store.tasks, top: data.top, todos: also, routines: data.routines, steps: store.steps, allRoutines: store.routines, clients: store.clients, posts: store.posts, work: work.active }} />,
    subs: !work.active && (store.bills ?? []).some((b) => b.active && b.cancel_by && daysBetween(now, b.cancel_by) <= 7) ? <CancelReminders /> : null,
    mirror: mirror && !work.active ? <MirrorCard day={now} /> : null,
    todos: (
      <section className="section">
        <div className="between"><h2 className="h2">Today’s to-dos</h2><span className="count">{also.length}</span></div>
        <p className="note">Little one-off jobs. Anything unfinished moves to tomorrow by itself.</p>
        {also.length > 0 ? <div className="list">{also.map((t) => <ItemRow key={t.id} task={t} />)}</div> : <p className="muted small empty-line">Nothing here yet.</p>}
        <form className="add-sub todo-add" onSubmit={(e) => { e.preventDefault(); addTodo(); }}>
          <label className="visually-hidden" htmlFor="todo-in">Add a to-do for today</label>
          <input id="todo-in" className="step-input" value={todo} placeholder="e.g. Pick up parcel" autoComplete="off" onChange={(e) => setTodo(e.target.value)} />
          <button type="submit" className="btn primary">Add</button>
        </form>
      </section>
    ),
    plan: <PlanSection day={now} isToday items={plan.timed} tray={[...data.top, ...data.also].filter((t) => !t.due_time && t.kind !== 'project')} />,
    next: (
      <div className="card">
        <span className="eyebrow">Do this next</span>
        <div className="big">{next ? `${taskEmoji(next, store.domain(next.domain_id).name)} ${mask(next.title)}` : 'All clear. Go enjoy your evening 💗'}</div>
        {next?.step && <p className="first-step"><span className="tag t-pink">First step</span> {next.step}</p>}
        {next && <span className="meta"><span className="tag">{store.domain(next.domain_id).short_name} · {whenText(next)}</span><EffortTags task={next} /></span>}
        {next && (
          <div className="row">
            <button type="button" className="btn primary" onClick={() => doneNext(next)}>Done ✓</button>
            {queue.length > 1 && <button type="button" className="btn" onClick={() => setSkip((n) => n + 1)}>Not now</button>}
          </div>
        )}
      </div>
    ),
    soon: soon.length + inbox.length + hidden > 0 ? (
      <>
      {(soon.length > 0 || inbox.length > 0) && (
        <>
          {soon.length > 0 && <ListSection title="Next 3 days" tasks={soon} />}
          {inbox.length > 0 && <ListSection title="Inbox · needs an area" tasks={inbox} />}
        </>
      )}
      {hidden > 0 && <button type="button" className="btn small more" onClick={() => setExpanded(true)}>Show {hidden} more</button>}
      </>
    ) : null,
    week: <WeekProgress />,
    cycle: !work.active ? <CycleCard /> : null,
    money: !work.active ? <PinGate compact label="Net worth"><MoneyCard /></PinGate> : null,
    weight: !work.active ? (showWeight ? <WeightCard /> : <WeightHidden />) : null,
  };
  const summaries: Partial<Record<CardId, string>> = {
    smm: store.smm.filter((t) => t.status !== 'posted').length ? `${store.smm.filter((t) => t.status !== 'posted').length} on` : undefined,
    onboard: (() => { const n = store.clients.filter((c) => !c.archived && onboardingProgress(c).next).length; return n ? `${n} onboarding` : undefined; })(),
    email: store.emails.filter((e) => e.kind === 'reply').length ? `${store.emails.filter((e) => e.kind === 'reply').length} to reply` : undefined,
    top: `${data.top.length}/3`,
    slip: slip.length + follows.length ? String(slip.length + follows.length) : undefined,
    routines: data.routines.length ? `${routinesDone}/${data.routines.length}` : undefined,
    todos: also.length ? String(also.length) : undefined,
    next: next ? mask(next.title) : 'All clear',
    soon: soon.length + inbox.length ? String(soon.length + inbox.length) : undefined,
  };
  // The balance check jumps up under Slipping (and opens) when it's due.
  const order = layout.filter((p) => p.show && !(balanceDue && p.id === 'money'));
  const shown: CardPref[] = [];
  for (const p of order) {
    shown.push(p);
    if (p.id === 'slip' && balanceDue && layout.find((x) => x.id === 'money')?.show) shown.push({ id: 'money', show: true, fold: false });
  }

  const renderCard = (p: CardPref) => {
    const el = cards[p.id];
    if (!el) return null;
    const inner = p.fold ? <Folded id={p.id} summary={summaries[p.id]} /> : p.id === 'quick' || p.id === 'money' && balanceDue ? <Fragment>{el}</Fragment> : <Foldable id={p.id}>{el}</Foldable>;
    if (p.id === 'quick') return <Fragment key={p.id}>{inner}</Fragment>;
    return <DeckItem key={p.id} id={p.id} label={CARDS.find((c) => c.id === p.id)?.label ?? 'card'}>{inner}</DeckItem>;
  };
  const customise = (
    <>
      <button type="button" className="btn small more customise-btn" onClick={() => setCustomising(true)}>⚙️ Customise Today</button>
      {customising && <CustomiseSheet desktop={desktop} onClose={() => setCustomising(false)} />}
    </>
  );
  const calm = <div className="calm">{funNight ? 'It’s fun night. Close the laptop and go enjoy it. 💗' : evening ? 'Close the laptop and go enjoy your evening. 💗' : 'After this: enjoy life and stop stressing. 💗'}</div>;

  // Desktop: your day on the left, a side column for what's next, what's slipping, money and progress.
  if (desktop) {
    const top = shown.filter((p) => p.id === 'quick');
    const rail = shown.filter((p) => p.id !== 'quick' && colOf(p) === 'rail');
    const main = shown.filter((p) => p.id !== 'quick' && colOf(p) === 'main');
    return (
      <>
        {debriefCard}
        {resetCard}
        {top.map(renderCard)}
        <div className="dash">
          <div className="dash-main" data-col="main">{main.map(renderCard)}<div className="deck-end" aria-hidden="true" /></div>
          <aside className="dash-rail" data-col="rail" aria-label="At a glance">{rail.map(renderCard)}<div className="deck-end" aria-hidden="true" />{customise}</aside>
        </div>
        {calm}
      </>
    );
  }

  return (
    <>
      {debriefCard}
      {resetCard}
      {shown.map(renderCard)}
      {customise}
      {calm}
    </>
  );
}



function ListSection({ title, tasks }: { title: string; tasks: Task[] }) {
  return (
    <section className="section">
      <div className="between"><h2 className="h2">{title}</h2><span className="count">{tasks.length}</span></div>
      <div className="list">{tasks.map((t) => <ItemRow key={t.id} task={t} />)}</div>
    </section>
  );
}

/** Sleep mode: one calm card. Everything else waits until morning. */
function SleepScreen() {
  const store = useStore();
  const now = today();
  const tomorrow = addDays(now, 1);
  const first = store.tasks.filter((t) => t.status === 'open' && t.due === tomorrow && t.due_time).sort((a, b) => (a.due_time ?? '').localeCompare(b.due_time ?? ''))[0];
  const tops = store.tasks.filter((t) => t.status === 'open' && t.starred).length;
  return (
    <section className="card sleep-card" aria-label="Sleep mode">
      <img src="/img/sleep.png" alt="" className="sleep-pic" />
      <h2 className="sleep-title">Sleep mode</h2>
      <p className="note">Everything else is tucked away until 6am. Nothing is lost.</p>
      <ul className="sleep-facts">
        <li><span aria-hidden="true">⏰</span><span>{first ? <>Tomorrow starts with <b>{first.title}</b> at {first.due_time!.slice(0, 5)}</> : 'Nothing timed tomorrow morning'}</span></li>
        <li><span aria-hidden="true">⭐</span><span>{tops ? `${tops} in your Top 3, ready for tomorrow` : 'No Top 3 picked yet'}</span></li>
      </ul>
      <div className="row sleep-btns">
        {!resetDoneToday() && <button type="button" className="btn small" onClick={() => go('/reset')}>Do the evening reset first</button>}
        <button type="button" className="btn primary small" onClick={() => setSleep(false)}>Wake up</button>
      </div>
    </section>
  );
}

/** On a past day: fill in what you didn't log at the time (steps, gym session and how long). */
function DayLog({ day }: { day: Day }) {
  const store = useStore();
  const toast = useToast();
  const saved = store.steps.find((x) => x.day === day)?.count ?? null;
  const [steps, setSteps] = useState(saved === null ? '' : String(saved));
  useEffect(() => { setSteps(saved === null ? '' : String(saved)); }, [day, saved]);
  const gym = store.routines.filter((r) => r.active && isGym(r));
  const saveSteps = () => {
    const v = Math.round(Number(steps.replace(/[,\s]/g, '')));
    if (!steps.trim() || !Number.isFinite(v) || v < 0 || v > 200000) return;
    store.setSteps(day, v);
    toast({ message: `Steps saved for ${shortDate(day)}` });
  };
  return (
    <section className="card day-log" aria-label={`Log for ${longDate(day)}`}>
      <div className="between"><span className="eyebrow">✏️ Log for this day</span><span className="note">{shortDate(day)}</span></div>
      <form className="money-row" onSubmit={(e) => { e.preventDefault(); saveSteps(); }}>
        <span className="money-name">👟 Steps</span>
        <span className="money-input"><input inputMode="numeric" aria-label={`Steps on ${shortDate(day)}`} value={steps} placeholder="0" onChange={(e) => setSteps(e.target.value)} /></span>
        <button type="submit" className="btn small">Save</button>
      </form>
      {gym.map((r) => {
        const done = store.tickCount(r.id, day) >= (r.chunks ?? 1);
        return (
          <div key={r.id} className="day-log-gym">
            <div className="check-row in-log">
              <button type="button" className="tick" aria-pressed={done} aria-label={`${done ? 'Untick' : 'Tick'} ${r.title} on ${shortDate(day)}`} onClick={() => store.toggleTick(r.id, day)}>
                <span className="box"><Check size={16} /></span>
              </button>
              <span className="row-title">{r.title}</span>
            </div>
            {hasSessions(r) ? <SessionPicker routine={r} day={day} /> : done && <DurationPicker routine={r} day={day} />}
          </div>
        );
      })}
      {gym.length === 0 && <p className="note">Add a gym routine on the Routines tab to log sessions here.</p>}
    </section>
  );
}
