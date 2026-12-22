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
// The path up the mountain (viewBox 340 x 230). Camps sit on points 0, 1, 2 and 4.
const PATH: [number, number][] = [[62, 204], [228, 162], [108, 112], [196, 72], [170, 32]];
const CAMP_T = [0, 1, 2, 4];
const COLOURS = ['#1C1C1C', '#E0784F', '#5A8FC4', '#7A9A2E', '#B0699E', '#C79A2A', '#3E8E7E'];
const SEEN = 'ld:climb-seen';

const campIndex = (stage: string | null) => Math.max(0, CAMPS.indexOf(stage ?? 'Applied'));
function pointAt(v: number): [number, number] {
  const t = v <= 2 ? v : 2 + (v - 2) * 2;
  const i = Math.min(PATH.length - 2, Math.floor(t));
  const f = t - i;
  const [ax, ay] = PATH[i];
  const [bx, by] = PATH[i + 1];
  return [ax + (bx - ax) * f, ay + (by - ay) * f];
}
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
  const x = useTransform(p, (v) => pointAt(v)[0] + slot * 15);
  const y = useTransform(p, (v) => pointAt(v)[1] - 11 - Math.abs(slot) * 2);
  // A little hop while moving: bob up and down with the distance travelled.
  const bob = useTransform(p, (v) => (Number.isInteger(Math.round(v * 100) / 100) ? 0 : -Math.abs(Math.sin(v * Math.PI * 4)) * 4));
  return (
    <motion.g style={{ x, y, cursor: 'pointer' }} onClick={onTap} role="button" tabIndex={0} aria-label={title} aria-pressed={selected}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } }}>
      <motion.g style={{ y: bob }}>
        {selected && <circle r={14} fill="none" stroke="#1C1C1C" strokeWidth={2} strokeDasharray="3 3" />}
        <circle r={10} fill={colour} stroke="#fff" strokeWidth={2.5} />
        <text textAnchor="middle" dy="0.35em" fontSize={8} fontWeight={800} fill="#fff">{label}</text>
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

      <svg className="climb-svg" viewBox="0 0 340 230" role="img" aria-label={`Mountain: ${byCamp.map((l, i) => `${l.length} at ${CAMP_LABEL[i]}`).join(', ')}`}>
        <defs>
          <linearGradient id="climb-sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#F4F7E4" /><stop offset="1" stopColor="#FFFFFF" /></linearGradient>
        </defs>
        <rect width="340" height="230" rx="18" fill="url(#climb-sky)" />
        <motion.circle cx="290" cy="46" r="16" fill="#E4F35A" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.8, delay: 0.2 }} />
        <path d="M150 230 L262 92 L340 168 L340 230 Z" fill="#E6E6E2" />
        <path d="M0 230 L170 22 L340 230 Z" fill="#D7D7D2" />
        <path d="M170 22 L146 52 L158 48 L170 58 L182 47 L194 52 Z" fill="#FFFFFF" />
        <path d="M0 230 L58 196 L120 210 L200 192 L340 214 L340 230 Z" fill="#C8DB8A" opacity="0.6" />
        <motion.polyline
          points={PATH.map((p) => p.join(',')).join(' ')}
          fill="none" stroke="#1C1C1C" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1] }}
        />
        {CAMP_T.map((ti, i) => {
          const [cx, cy] = PATH[ti];
          const left = i === 2 || i === 0;
          return (
            <g key={CAMPS[i]}>
              {i === 3 ? (
                <g transform={`translate(${cx} ${cy})`}>
                  <line x1="0" y1="0" x2="0" y2="-24" stroke="#1C1C1C" strokeWidth="2" />
                  <motion.path d="M0 -24 L16 -19 L0 -14 Z" fill="#E4F35A" stroke="#1C1C1C" strokeWidth="1.2"
                    animate={{ skewY: [0, -6, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />
                </g>
              ) : (
                <path d={`M${cx - 7} ${cy + 3} L${cx} ${cy - 7} L${cx + 7} ${cy + 3} Z`} fill={i <= top ? '#1C1C1C' : '#A8A8A2'} />
              )}
              <text x={i === 3 ? cx + 22 : left ? cx - 16 : cx + 16} y={i === 3 ? cy - 14 : cy + 4} textAnchor={i === 3 ? 'start' : left ? 'end' : 'start'} fontSize="9.5" fontWeight="700" fill="#3A3A36">
                {i === 3 ? 'Offer' : CAMPS[i]}
                <tspan fontWeight="500" fill="#6B6B66"> {byCamp[i].length}</tspan>
              </text>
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
