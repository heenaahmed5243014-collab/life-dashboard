// Job search as a mountain climb: one climber (you) who goes up the ridge with every
// application sent this year. The summit is the year's goal.
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue, useSpring } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import { useToast } from '../toast';
import { useStore } from '../store';
import { go } from '../router';
import { useWorkMode } from '../workmode';
import { Count } from './ui/motion-bits';

// The route follows the mountain's ridge (viewBox 1200 x 800), rising left to right.
const RAW: [number, number][] = [[0, 600], [110, 565], [200, 545], [250, 560], [365, 468], [440, 490], [525, 452], [570, 465], [700, 330], [780, 318], [830, 300], [955, 172], [1060, 240], [1140, 235], [1200, 240]];
// Squashed to 40% height so the scene is wide and slim.
const squash = (y: number) => 81 + y * 0.4;
const RIDGE: [number, number][] = RAW.map(([x, y]) => [x, squash(y)]);
const SEEN = 'ld:climb-count';

// The summit is this year's goal; if you pass it, the goal doubles.
const GOAL_KEY = 'ld:applications-goal';
const readGoal = () => { try { return Number(localStorage.getItem(GOAL_KEY)) || 1000; } catch { return 1000; } };
const START = 1, SUMMIT = 11; // ridge points where the climb starts and peaks
// A count of applications to a point on the ridge.
function ridgeAt(n: number, goal: number): [number, number] {
  const t = START + Math.min(1, Math.max(0, n / goal)) * (SUMMIT - START);
  const i = Math.min(RIDGE.length - 2, Math.floor(t));
  const g = t - i;
  return [RIDGE[i][0] + (RIDGE[i + 1][0] - RIDGE[i][0]) * g, RIDGE[i][1] + (RIDGE[i + 1][1] - RIDGE[i][1]) * g];
}
const pts = (list: [number, number][]) => list.map((q) => q.join(',')).join(' ');
const readSeen = () => { try { return Number(localStorage.getItem(SEEN) ?? 0) || 0; } catch { return 0; } };

// A little hiker: sun hat, backpack, trekking pole, legs that stride while climbing.
function Hiker({ stride }: { stride: MotionValue<number> }) {
  const legB = useTransform(stride, (v) => -v);
  const arm = useTransform(stride, (v) => -v * 0.6);
  const ink = '#1C1C1C';
  return (
    <g transform="rotate(8)">
      <g transform="translate(-3 -34)"><motion.g style={{ rotate: legB }}><line x1="0" y1="0" x2="0" y2="32" stroke={ink} strokeOpacity="0.5" strokeWidth="10" strokeLinecap="round" /></motion.g></g>
      <rect x="-24" y="-74" width="17" height="32" rx="6" fill="#E4F35A" stroke={ink} strokeWidth="4" />
      <line x1="2" y1="-70" x2="-3" y2="-34" stroke={ink} strokeWidth="13" strokeLinecap="round" />
      <g transform="translate(-3 -34)"><motion.g style={{ rotate: stride }}><line x1="0" y1="0" x2="0" y2="32" stroke={ink} strokeWidth="10" strokeLinecap="round" /></motion.g></g>
      <g transform="translate(2 -64)"><motion.g style={{ rotate: arm }}>
        <line x1="0" y1="0" x2="16" y2="16" stroke={ink} strokeWidth="8" strokeLinecap="round" />
        <line x1="16" y1="16" x2="22" y2="62" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
      </motion.g></g>
      <circle cx="5" cy="-86" r="12" fill={ink} />
      <path d="M-10 -92 Q5 -110 20 -92 Z" fill="#E4F35A" stroke={ink} strokeWidth="3" />
    </g>
  );
}

// The dial: how far through this year's goal, with a + to log an application.
function Dial({ total, prev, next, onAdd, onRemove }: { total: number; prev: number; next: number; onAdd: () => void; onRemove: () => void }) {
  const share = Math.max(0, Math.min(1, (total - prev) / Math.max(1, next - prev)));
  // One soft spring drives the arc and the knob that rides its end, so every change glides.
  const p = useSpring(0, { stiffness: 60, damping: 18, mass: 1 });
  useEffect(() => { p.set(Math.max(0.012, share)); }, [share, p]);
  const kx = useTransform(p, (v) => 60 + 50 * Math.sin(v * 2 * Math.PI));
  const ky = useTransform(p, (v) => 60 - 50 * Math.cos(v * 2 * Math.PI));
  return (
    <div className="climb-dial">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="climb-dial-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C9DE3E" />
            <stop offset="100%" stopColor="#1C1C1C" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="50" fill="none" stroke="#1C1C1C" strokeOpacity="0.07" strokeWidth="7" />
        <motion.circle cx="60" cy="60" r="50" fill="none" stroke="url(#climb-dial-grad)" strokeWidth="7" strokeLinecap="round" transform="rotate(-90 60 60)" style={{ pathLength: p }} />
        <motion.circle cx={kx} cy={ky} r="7.5" fill="#fff" stroke="#1C1C1C" strokeWidth="2.5" />
      </svg>
      <div className="climb-dial-mid"><b><Count value={total} /></b></div>
      <motion.button type="button" className="climb-minus" aria-label="Take off the last application" onClick={onRemove} disabled={total === 0} whileTap={{ scale: 0.88 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}><Minus size={20} strokeWidth={2.4} /></motion.button>
      <motion.button type="button" className="climb-plus" aria-label="Add an application" onClick={onAdd} whileTap={{ scale: 0.88 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}><Plus size={22} strokeWidth={2.4} /></motion.button>
    </div>
  );
}

export default function MountainClimb(_props: { compact?: boolean }) {
  const store = useStore();
  const work = useWorkMode();
  const reduce = useReducedMotion();
  const job = store.domains.find((d) => d.name === 'Job search');
  // Applications sent this year, closed ones too: it's the climb, not the outcome.
  const year = String(new Date().getFullYear());
  const apps = useMemo(() => (job ? store.tasks.filter((t) => t.domain_id === job.id && t.kind === 'project' && t.status !== 'not_doing' && (t.created_at ?? '').startsWith(year)) : []), [store.tasks, job, year]);
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const total = apps.length;
  const interviews = apps.filter((t) => t.stage === 'Interview' || t.stage === 'Offer').length;
  const [goal, setGoal] = useState(readGoal);
  const editGoal = () => {
    const v = Number(prompt('Your goal for the year (applications)', String(goal))?.replace(/[^0-9]/g, ''));
    if (v > 0) { setGoal(v); try { localStorage.setItem(GOAL_KEY, String(v)); } catch { /* private mode */ } }
  };
  const [from] = useState(() => Math.min(readSeen(), total));

  const n = useMotionValue(from);
  useEffect(() => {
    if (reduce) { n.set(total); return; }
    const c = animate(n, total, { duration: 0.8 + Math.min(2, Math.abs(total - n.get()) * 0.25), ease: [0.45, 0, 0.25, 1], delay: 0.4 });
    return () => c.stop();
  }, [total, reduce, n]);
  useEffect(() => { try { localStorage.setItem(SEEN, String(total)); } catch { /* private mode */ } }, [total]);
  const x = useTransform(n, (v) => ridgeAt(v, goal)[0]);
  const y = useTransform(n, (v) => ridgeAt(v, goal)[1] - 3);
  // Legs stride while the count is moving, and stand still once arrived.
  const stride = useTransform(n, (v) => (Math.abs(v - total) < 0.01 ? 0 : Math.sin(v * Math.PI * 2) * 28));

  if (!job || work.active) return null;

  const [hx] = ridgeAt(total, goal);
  const add = (e?: React.FormEvent) => {
    e?.preventDefault();
    const title = name.trim() || `Application ${total + 1}`;
    const t = store.addTask({ title, domain_id: job.id, kind: 'project', stage: 'Applied' });
    setName(''); setAdding(false);
    toast({ message: `${title} added. One step up!`, undo: () => store.updateTask(t.id, { status: 'not_doing' }) });
  };
  // Minus: take off the most recently added application this year (undo puts it back).
  const remove = () => {
    const last = [...apps].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    if (!last) return;
    store.updateTask(last.id, { status: 'not_doing' });
    toast({ message: `${last.title} taken off.`, undo: () => store.updateTask(last.id, { status: last.status }) });
  };
  const done = RIDGE.filter(([px]) => px <= hx).concat([ridgeAt(total, goal)]);

  return (
    <section className="climb card">
      <div className="climb-head">
        <div>
          <span className="eyebrow">Progress</span>
        </div>
      </div>

      <svg className="climb-svg" viewBox="0 84 1200 256" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${total} applications sent in ${year}, goal ${goal}.`}>
        <defs>
          <linearGradient id="climb-sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#E3EFF9" /><stop offset="1" stopColor="#F9F9F7" /></linearGradient>
          <pattern id="climb-hatch" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <rect width="18" height="18" fill="#ECECE7" /><rect width="5" height="18" fill="#1C1C1C" fillOpacity="0.09" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1200" height="800" fill="url(#climb-sky)" />
        <motion.circle cx="170" cy="140" r="26" fill="#E4F35A" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.8, delay: 0.2 }} />
        {/* Back range, the climbing mountain (hatched like the dashboard's bars), its snow cap and the foothills */}
        <g transform="translate(0 81) scale(1 0.4)">
        <path d="M0 520 L160 420 L300 470 L470 360 L620 430 L780 300 L900 380 L1040 290 L1200 360 L1200 800 L0 800 Z" fill="#CFE4F6" fillOpacity="0.8" />
        </g>
        <polygon points={`${pts(RIDGE)} 1200,800 0,800`} fill="url(#climb-hatch)" />
        <g transform="translate(0 81) scale(1 0.4)">
        <polygon points="955,172 905,232 926,222 944,242 968,222 1004,238" fill="#FFFFFF" />
        <path d="M0 640 C180 600 300 625 450 610 C620 592 760 630 900 615 C1030 602 1120 620 1200 610 L1200 800 L0 800 Z" fill="#CDEFDF" />
        </g>
        {/* The route: dashed all the way, solid where you have climbed */}
        <polyline points={pts(RIDGE)} fill="none" stroke="#1C1C1C" strokeOpacity="0.35" strokeWidth="4" strokeDasharray="10 12" strokeLinecap="round" strokeLinejoin="round" />
        {total > 0 && (
          <motion.polyline points={pts(done)} fill="none" stroke="#1C1C1C" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: [0.65, 0, 0.35, 1], delay: 0.3 }} />
        )}
        {/* A flag on the summit: this year's goal */}
        <g transform={`translate(${RIDGE[SUMMIT][0]} ${RIDGE[SUMMIT][1]})`}>
          <line x1="0" y1="0" x2="0" y2="-58" stroke="#1C1C1C" strokeWidth="5" strokeLinecap="round" />
          <motion.path d="M0 -58 L40 -46 L0 -34 Z" fill="#E4F35A" stroke="#1C1C1C" strokeWidth="4" strokeLinejoin="round"
            animate={{ skewY: [0, -6, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />
        </g>
        <motion.g style={{ x, y }}><g transform="scale(0.8)"><Hiker stride={stride} /></g></motion.g>
      </svg>

      <div className="climb-foot">
        <Dial total={total} prev={0} next={goal} onAdd={() => setAdding((v) => !v)} onRemove={remove} />
        <div className="climb-foot-text">
          <span className="eyebrow">Sent in {year}</span>
          <button type="button" className="climb-next" onClick={editGoal} aria-label={`${total} of ${goal}. Change the goal`}>{total} of {goal}</button>
          <span className="muted small">{total === 0 ? 'Tap + when you send your first one.' : `${Math.max(0, goal - total)} more to the top${interviews ? ` · ${interviews} reached interview` : ''}`}</span>
          {total > 0 && <button type="button" className="link-btn climb-more" onClick={() => go(`/area/${job.id}`)}>All applications</button>}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {adding && (
          <motion.form key="add" className="climb-add" onSubmit={add} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <input autoFocus className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Company or role (optional)" aria-label="Company or role" />
            <button type="submit" className="btn small primary">Add</button>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  );
}
