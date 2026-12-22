// Top of the Routines page: count-up tiles (done today, best run going, this week)
// and a bar chart of how much got done each day or week, which you drag across.
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../store';
import { addDays, toDay, weekday, WEEKDAY_SHORT, shortDate, type Day } from '../dates';
import { routineStats } from '../routines';
import { Count, LensBars, MiniRing, Slider, Tile } from './ui/motion-bits';

type View = 'week' | 'month';
const pct = (n: number) => `${Math.round(n)}%`;

export default function RoutineDeck({ now }: { now: Day }) {
  const store = useStore();
  const [view, setView] = useState<View>('week');
  const active = store.routines.filter((r) => r.active);
  if (!active.length) return null;

  const tick = (rid: string, d: Day) => store.ticks.find((t) => t.routine_id === rid && t.day === d)?.count ?? 0;
  /** Share of routines due on a day that were fully done (null when none were due). */
  const dayShare = (d: Day) => {
    const due = active.filter((r) => r.days.includes(weekday(d)) && toDay(new Date(r.created_at)) <= d);
    if (!due.length) return null;
    return due.filter((r) => tick(r.id, d) >= (r.chunks ?? 1)).length / due.length;
  };
  const avgOf = (days: Day[]) => {
    const v = days.map(dayShare).filter((x): x is number => x !== null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  };

  const stats = active.map((r) => ({ r, s: routineStats(r, store.ticks, now) }));
  const dueToday = stats.filter((x) => x.s.dueToday);
  const doneToday = dueToday.filter((x) => x.s.doneToday).length;
  const best = stats.reduce((b, x) => (x.s.current > (b?.s.current ?? -1) ? x : b), stats[0]);

  const monday = addDays(now, -weekday(now));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weekPast = week.filter((d) => d <= now);
  const weekVals = week.map((d) => (d > now ? 0 : (dayShare(d) ?? 0) * 100));
  const weeks = Array.from({ length: 4 }, (_, i) => addDays(monday, (i - 3) * 7));
  const weeksVals = weeks.map((m) => avgOf(Array.from({ length: 7 }, (_, j) => addDays(m, j)).filter((d) => d <= now)) * 100);

  return (
    <section className="routine-deck">
      <div className="mb-tiles">
        <Tile
          i={0}
          tone="sky"
          label="Done today"
          figure={<><Count value={doneToday} /><small> / {dueToday.length}</small></>}
          art={<MiniRing share={dueToday.length ? doneToday / dueToday.length : 0} />}
          foot={dueToday.length === 0 ? 'Nothing due today' : doneToday === dueToday.length ? 'All done' : `Next: ${dueToday.find((x) => !x.s.doneToday)?.r.title}`}
        />
        <Tile
          i={1}
          tone="lemon"
          label="Best run going"
          figure={<><Count value={best?.s.current ?? 0} /><small> {best?.s.current === 1 ? 'day' : 'days'}</small></>}
          foot={best && best.s.current > 0 ? best.r.title : 'Tick one to start a run'}
        />
      </div>
      <div className="mb-card">
        <div className="mb-card-head">
          <h2>{view === 'week' ? 'This week' : 'Last 4 weeks'}</h2>
          <span><Count value={(view === 'week' ? avgOf(weekPast) : avgOf(weeks.flatMap((m) => Array.from({ length: 7 }, (_, j) => addDays(m, j))).filter((d) => d <= now))) * 100} format={pct} /> done</span>
        </div>
        <Slider label="Routine chart range" value={view} onChange={setView} items={[{ id: 'week', label: 'By day' }, { id: 'month', label: 'By week' }]} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.3 }}>
            {view === 'week' ? (
              <LensBars
                labels={week.map((d) => (d === now ? 'Today' : WEEKDAY_SHORT[weekday(d)]))}
                values={weekVals}
                format={pct}
                avg={avgOf(weekPast) * 100}
                max={108}
                short
                start={weekday(now)}
                detail={(i) => (week[i] > now ? 'still to come' : dayShare(week[i]) === null ? 'nothing due' : 'of routines done')}
              />
            ) : (
              <LensBars
                labels={weeks.map((m, i) => (i === 3 ? 'This wk' : shortDate(m).replace(/^\w+ /, '')))}
                values={weeksVals}
                format={pct}
                max={108}
                short
                detail={(i) => `week of ${shortDate(weeks[i])}`}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
