// "At a glance" on Today: a sliding Today / This week switch, pastel tiles with
// count-ups, a bar chart you can drag across, and a routines heatmap.
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../store';
import { go } from '../router';
import { addDays, toDay, weekday, WEEKDAY_SHORT, type Day } from '../dates';
import type { CycleInfo } from '../cycle';
import { Count, Heatmap, LensBars, MiniBars, MiniRing, Slider, Tile } from './ui/motion-bits';

type View = 'today' | 'week';

export default function GlanceDeck({ now, routines, cyc, showCycle, replies, mask }: {
  now: Day;
  routines: { routine: { id: string; title: string }; done: boolean }[];
  cyc: CycleInfo;
  showCycle: boolean;
  replies: { sender?: string | null; subject?: string | null }[];
  mask: (s: string) => string;
}) {
  const store = useStore();
  const [view, setView] = useState<View>(() => {
    try { return (localStorage.getItem('ld:glance-view') as View) || 'today'; } catch { return 'today'; }
  });
  const pick = (v: View) => { setView(v); try { localStorage.setItem('ld:glance-view', v); } catch { /* private mode */ } };

  const done = routines.filter((r) => r.done).length;
  const week = Array.from({ length: 7 }, (_, i) => addDays(now, i - 6));
  const doneOn = (d: Day) => store.tasks.filter((t) => t.status === 'done' && t.closed_at && toDay(new Date(t.closed_at)) === d).length;
  const perDay = week.map(doneOn);
  const weekTotal = perDay.reduce((a, b) => a + b, 0);

  // Routines heatmap: each active routine against the last 7 days.
  const active = store.routines.filter((r) => r.active).slice(0, 6);
  const tickOn = (rid: string, d: Day) => store.ticks.find((t) => t.routine_id === rid && t.day === d)?.count ?? 0;
  const cell = (r: number, c: number) => {
    const ro = active[r];
    const d = week[c];
    if (!ro.days.includes(weekday(d))) return null;
    return Math.min(1, tickOn(ro.id, d) / Math.max(1, ro.chunks ?? 1));
  };
  const short = (s: string) => (s.length > 7 ? `${s.slice(0, 6)}…` : s);

  const cycShare = cyc.day === null ? 0 : Math.min(1, cyc.day / Math.max(1, cyc.cycleLen));

  return (
    <section className="section glance-deck">
      <div className="between glance-head">
        <h2 className="h2">At a glance</h2>
      </div>
      <Slider label="Glance range" value={view} onChange={pick} items={[{ id: 'today', label: 'Today' }, { id: 'week', label: 'This week' }]} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          className="glance-body"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {view === 'today' ? (
            <div className="mb-tiles">
              <Tile
                i={0}
                tone="sky"
                label="Routines"
                ariaLabel={`Routines: ${done} of ${routines.length} done. Open routines.`}
                figure={<><Count value={done} /><small> / {routines.length}</small></>}
                art={<MiniRing share={routines.length ? done / routines.length : 0} />}
                foot={routines.length && done === routines.length ? 'All done today' : routines.find((r) => !r.done)?.routine.title ?? 'Nothing due'}
                onClick={() => go('/routines')}
              />
              {showCycle && (
                <Tile
                  i={1}
                  tone="coral"
                  label="Cycle"
                  ariaLabel="Cycle. Open cycle tracker."
                  figure={cyc.day === null ? 'Add dates' : <><small>{cyc.onPeriod ? 'Period ' : ''}Day </small><Count value={cyc.day} /></>}
                  art={cyc.day === null ? undefined : <MiniRing share={cycShare} label={`${cyc.cycleLen}d`} />}
                  foot={cyc.inDays === null || cyc.onPeriod ? 'Tap to open' : cyc.inDays > 0 ? `Next in ~${cyc.inDays} days` : cyc.inDays === 0 ? 'Could start today' : `${-cyc.inDays} days late`}
                  onClick={() => go('/cycle')}
                />
              )}
              <Tile
                i={2}
                tone="lemon"
                label="Email"
                ariaLabel={`Email: ${replies.length} to reply. Open work.`}
                figure={replies.length ? <><Count value={replies.length} /><small> to reply</small></> : 'All replied'}
                foot={replies[0] ? mask(replies[0].sender ?? replies[0].subject ?? '') : 'Nothing waiting on you'}
                onClick={() => go('/content')}
              />
              <Tile i={3} tone="plain" vacant label="Steps" ariaLabel="Steps: Apple Watch coming soon" figure="—" foot="Apple Watch, coming soon" />
            </div>
          ) : (
            <div className="glance-week">
              <div className="mb-tiles">
                <Tile
                  i={0}
                  tone="mint"
                  label="Done this week"
                  figure={<Count value={weekTotal} />}
                  art={<MiniBars values={perDay.slice(-4)} />}
                  foot={weekTotal ? `Best day: ${WEEKDAY_SHORT[weekday(week[perDay.indexOf(Math.max(...perDay))])]}` : 'Tick something off to start'}
                  onClick={() => go('/tasks')}
                />
                <Tile
                  i={1}
                  tone="sky"
                  label="Routines today"
                  figure={<><Count value={done} /><small> / {routines.length}</small></>}
                  art={<MiniRing share={routines.length ? done / routines.length : 0} />}
                  foot="Open routines"
                  onClick={() => go('/routines')}
                />
              </div>
              <div className="mb-card">
                <div className="mb-card-head"><h2>Tasks done</h2><span>Drag across the days</span></div>
                {weekTotal === 0 ? <p className="note">Nothing ticked off in the last 7 days yet. Each task you finish adds a bar here.</p> : <LensBars
                  labels={week.map((d) => (d === now ? 'Today' : WEEKDAY_SHORT[weekday(d)]))}
                  values={perDay}
                  format={(n) => String(Math.round(n))}
                  avgLabel="avg"
                  detail={(i) => (perDay[i] === 1 ? 'task done' : 'tasks done')}
                />}
              </div>
              {active.length > 0 && (
                <div className="mb-card">
                  <div className="mb-card-head"><h2>Routines this week</h2><span>Darker is more done</span></div>
                  <Heatmap
                    label="Routines over the last 7 days"
                    rows={active.map((r) => short(r.title))}
                    cols={week.map((d) => WEEKDAY_SHORT[weekday(d)].slice(0, 1))}
                    cell={cell}
                    tip={(r, c) => {
                      const v = cell(r, c);
                      const day = week[c] === now ? 'today' : WEEKDAY_SHORT[weekday(week[c])];
                      return `${active[r].title}, ${day}: ${v === null ? 'not due' : v >= 1 ? 'done' : v > 0 ? 'part done' : 'not done'}`;
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
