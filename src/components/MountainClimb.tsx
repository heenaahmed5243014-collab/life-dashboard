// Job applications as a mountain climb. Each application is a climber on the path:
// Applied is base camp, then Test and Interview camps, and Offer is the summit.
// Move one on and you watch it climb to the next camp. Closed ones rest at the foot.
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useStore } from '../store';
import { go } from '../router';
import { useToast } from '../toast';
import { useWorkMode } from '../workmode';
import type { Task } from '../types';
import { Count } from './ui/motion-bits';

const CAMPS = ['Applied', 'Test', 'Interview', 'Offer'];
const CAMP_LABEL = ['Base camp', 'Test camp', 'Interview camp', 'Summit'];
// The red line follows the ridge of the photo (viewBox 1200 x 800), rising left to right.
// Camps sit on ridge points 1, 4, 8 and 11 (the summit).
const RIDGE: [number, number][] = [[0, 600], [110, 565], [200, 545], [250, 560], [365, 468], [440, 490], [525, 452], [570, 465], [700, 330], [780, 318], [830, 300], [955, 172], [1060, 240], [1140, 235], [1200, 240]];
const CAMP_IDX = [1, 4, 8, 11];
const PHOTO = `${import.meta.env.BASE_URL}climb-mountains.jpg`;
const COLOURS = ['#1C1C1C', '#E0784F', '#5A8FC4', '#7A9A2E', '#B0699E', '#C79A2A', '#3E8E7E'];
const SEEN = 'ld:climb-seen';

const campIndex = (stage: string | null) => Math.max(0, CAMPS.indexOf(stage ?? 'Applied'));
// Camp units (0 = Applied ... 3 = Offer) to a point on the ridge.
function ridgeAt(v: number): [number, number] {
  let t: number;
  if (v <= 0) t = Math.max(0, CAMP_IDX[0] + v * CAMP_IDX[0]);
  else if (v >= 3) t = Math.min(RIDGE.length - 1, CAMP_IDX[3] + (v - 3) * 3);
  else { const i = Math.floor(v); t = CAMP_IDX[i] + (v - i) * (CAMP_IDX[i + 1] - CAMP_IDX[i]); }
  const i = Math.min(RIDGE.length - 2, Math.floor(t));
  const f = t - i;
  return [RIDGE[i][0] + (RIDGE[i + 1][0] - RIDGE[i][0]) * f, RIDGE[i][1] + (RIDGE[i + 1][1] - RIDGE[i][1]) * f];
}
const pts = (list: [number, number][]) => list.map((q) => q.join(',')).join(' ');
const readSeen = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(SEEN) ?? '{}'); } catch { return {}; } };
const initials = (s: string) => s.replace(/\bapplication\b/i, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
const nameOf = (t: Task) => t.title.replace(/\s*application\s*$/i, '');

function Climber({ to, from, slot, colour, label, selected, onTap, title }: {
  to: number; from: number; slot: number; colour: string; label: string; selected: boolean; onTap: () => void; title: string;
}) {
  const reduce = useReducedMotion();
  const p = useMotionValue(from);
  useEffect(() => {
    if (reduce) { p.set(to); return; }
    const c = animate(p, to, { duration: 0.6 + Math.abs(to - p.get()) * 1.1, ease: [0.45, 0, 0.25, 1], delay: 0.3 });
    return () => c.stop();
  }, [to, reduce, p]);
  const x = useTransform(p, (v) => ridgeAt(v + slot * 0.22)[0]);
  const y = useTransform(p, (v) => ridgeAt(v + slot * 0.22)[1] - 48);
  // A little hop with each step while climbing.
  const bob = useTransform(p, (v) => (Math.abs(v - Math.round(v)) < 0.01 ? 0 : -Math.abs(Math.sin(v * Math.PI * 5)) * 14));
  return (
    <motion.g style={{ x, y, cursor: 'pointer' }} onClick={onTap} role="button" tabIndex={0} aria-label={title} aria-pressed={selected}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } }}>
      <motion.g style={{ y: bob }}>
        <line x1={0} y1={30} x2={0} y2={46} stroke="#fff" strokeOpacity={0.7} strokeWidth={3} />
        {selected && <circle r={48} fill="none" stroke="#fff" strokeWidth={5} strokeDasharray="10 9" />}
        <circle r={36} fill={colour} stroke="#fff" strokeWidth={7} />
        <text textAnchor="middle" dy="0.35em" fontSize={28} fontWeight={800} fill="#fff">{label}</text>
      </motion.g>
    </motion.g>
  );
}

export default function MountainClimb({ compact = false }: { compact?: boolean }) {
  const store = useStore();
  const work = useWorkMode();
  const toast = useToast();
  const job = store.domains.find((d) => d.name === 'Job search');
  const apps = useMemo(
    () => (job ? store.tasks.filter((t) => t.domain_id === job.id && t.kind === 'project' && t.status === 'open') : []),
    [store.tasks, job],
  );
  const climbing = apps.filter((t) => t.stage !== 'Closed');
  const closed = apps.filter((t) => t.stage === 'Closed');
  const [seen] = useState(readSeen);
  const [pick, setPick] = useState<string | null>(null);

  // Remember where each climber got to, so next time only new progress is climbed.
  useEffect(() => {
    const next: Record<string, number> = {};
    for (const t of climbing) next[t.id] = campIndex(t.stage);
    try { localStorage.setItem(SEEN, JSON.stringify(next)); } catch { /* private mode */ }
  }, [climbing]);

  if (!job || work.active) return null;

  const byCamp = CAMPS.map((_, i) => climbing.filter((t) => campIndex(t.stage) === i));
  const top = byCamp.reduce((hi, list, i) => (list.length ? i : hi), -1);
  const chosen = apps.find((t) => t.id === pick) ?? null;
  const colourOf = (t: Task) => COLOURS[apps.indexOf(t) % COLOURS.length];

  const move = (t: Task, stage: string) => {
    const before = t.stage;
    store.updateTask(t.id, { stage });
    const message = stage === 'Closed' ? `${nameOf(t)} is closed. On to the next one.` : stage === 'Offer' ? `${nameOf(t)} reached the summit! 🎉` : `${nameOf(t)} climbed to ${CAMP_LABEL[campIndex(stage)].toLowerCase()}`;
    toast({ message, undo: () => store.updateTask(t.id, { stage: before }) });
  };

  return (
    <section className="climb card">
      <div className="climb-head">
        <div>
          <span className="eyebrow">Job search</span>
          <h2 className="h2">The climb</h2>
        </div>
        <div className="climb-alt">
          <b><Count value={climbing.length} /></b>
          <span>climbing</span>
        </div>
      </div>
      <p className="muted small climb-sub">
        {top < 0 ? 'Send an application to set off from base camp.' : top === 3 ? 'Someone reached the summit: you have an offer!' : `Highest so far: ${CAMP_LABEL[top].toLowerCase()}. Tap a climber to move it on.`}
      </p>

      <svg className="climb-svg" viewBox="0 0 1200 800" role="img" aria-label={`Mountain: ${byCamp.map((l, i) => `${l.length} at ${CAMP_LABEL[i]}`).join(', ')}`}>
        <defs>
          <linearGradient id="climb-shade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0E1420" stopOpacity="0.35" /><stop offset="0.5" stopColor="#0E1420" stopOpacity="0" /><stop offset="1" stopColor="#0E1420" stopOpacity="0.45" /></linearGradient>
        </defs>
        <image href={PHOTO} width="1200" height="800" preserveAspectRatio="xMidYMid slice" />
        <rect width="1200" height="800" fill="url(#climb-shade)" />
        {/* The whole route, then how far the highest climber has got */}
        <polyline points={pts(RIDGE)} fill="none" stroke="#FF5A4E" strokeOpacity="0.45" strokeWidth="4" strokeLinejoin="round" />
        {top > 0 && (
          <motion.polyline points={pts(RIDGE.slice(0, CAMP_IDX[top] + 1))} fill="none" stroke="#FF5A4E" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: [0.65, 0, 0.35, 1], delay: 0.3 }} />
        )}
        {CAMP_IDX.map((ri, i) => {
          const [cx, cy] = RIDGE[ri];
          const summit = i === 3;
          const ly = summit ? cy - 40 : cy - 150;
          const lx = summit ? cx + 34 : cx;
          return (
            <g key={CAMPS[i]}>
              {!summit && <line x1={cx} y1={cy - 16} x2={cx} y2={ly + 14} stroke="#fff" strokeOpacity="0.55" strokeWidth="2.5" />}
              <circle cx={cx} cy={cy} r={i <= top ? 15 : 12} fill="#fff" stroke={i <= top ? '#FF5A4E' : 'none'} strokeWidth="6" />
              <text x={lx} y={ly - 32} textAnchor={summit ? 'start' : 'middle'} fontSize="44" fontWeight="800" fill="#FF6B5E">
                {summit ? 'Offer' : CAMPS[i]} <tspan fill="#fff">{byCamp[i].length}</tspan>
              </text>
              <text x={lx} y={ly + 6} textAnchor={summit ? 'start' : 'middle'} fontSize="30" fill="#fff" fillOpacity="0.85">{CAMP_LABEL[i].toLowerCase()}</text>
            </g>
          );
        })}
        {climbing.map((t) => {
          const i = campIndex(t.stage);
          const group = byCamp[i];
          const k = group.indexOf(t);
          const slot = k - (group.length - 1) / 2;
          return (
            <Climber
              key={t.id}
              to={i}
              from={Math.min(seen[t.id] ?? 0, i)}
              slot={slot}
              colour={colourOf(t)}
              label={initials(t.title)}
              selected={pick === t.id}
              title={`${nameOf(t)}, ${CAMP_LABEL[i]}`}
              onTap={() => setPick((p) => (p === t.id ? null : t.id))}
            />
          );
        })}
      </svg>

      <AnimatePresence mode="wait" initial={false}>
        {chosen ? (
          <motion.div key={chosen.id} className="climb-pick" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}>
            <span className="climb-dot" style={{ background: colourOf(chosen) }} aria-hidden="true" />
            <div className="climb-pick-text">
              <b>{nameOf(chosen)}</b>
              <span className="muted small">{chosen.stage === 'Closed' ? 'Closed' : CAMP_LABEL[campIndex(chosen.stage)]}</span>
            </div>
            <div className="climb-pick-btns">
              {chosen.stage !== 'Closed' && campIndex(chosen.stage) < 3 && (
                <button type="button" className="btn small primary" onClick={() => move(chosen, CAMPS[campIndex(chosen.stage) + 1])}>Climb to {CAMPS[campIndex(chosen.stage) + 1]}</button>
              )}
              {chosen.stage !== 'Closed' && <button type="button" className="btn small" onClick={() => { move(chosen, 'Closed'); setPick(null); }}>Closed</button>}
              {chosen.stage === 'Closed' && <button type="button" className="btn small" onClick={() => move(chosen, 'Applied')}>Back on the climb</button>}
              <button type="button" className="btn small ghost" onClick={() => go(`/item/${chosen.id}`)}>Open</button>
            </div>
          </motion.div>
        ) : !compact && closed.length > 0 ? (
          <motion.div key="closed" className="climb-closed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <span className="muted small">Rested at the foot ({closed.length}):</span>
            <div className="climb-chips">
              {closed.map((t) => <button key={t.id} type="button" className="climb-chip" onClick={() => setPick(t.id)}>{nameOf(t)}</button>)}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {climbing.length === 0 && (
        <button type="button" className="btn small" onClick={() => go(`/area/${job.id}`)}>Add an application</button>
      )}
      {compact && apps.length > 0 && (
        <button type="button" className="link-btn climb-more" onClick={() => go(`/area/${job.id}`)}>All applications</button>
      )}
    </section>
  );
}
