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
// A straight climb up the middle of a tall peak (viewBox 340 x 400). Camps are ledges,
// Applied at the bottom and Offer at the summit.
const ROPE_X = 170;
const CAMP_Y = [352, 258, 164, 70];
const COLOURS = ['#1C1C1C', '#E0784F', '#5A8FC4', '#7A9A2E', '#B0699E', '#C79A2A', '#3E8E7E'];
const SEEN = 'ld:climb-seen';

const campIndex = (stage: string | null) => Math.max(0, CAMPS.indexOf(stage ?? 'Applied'));
function yAt(v: number): number {
  const i = Math.min(CAMP_Y.length - 2, Math.max(0, Math.floor(v)));
  const f = v - i;
  return CAMP_Y[i] + (CAMP_Y[i + 1] - CAMP_Y[i]) * f;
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
  const x = ROPE_X + slot * 26;
  const y = useTransform(p, (v) => yAt(v) - 13);
  // Hand over hand: a little sway from side to side while climbing.
  const bob = useTransform(p, (v) => (Math.abs(v - Math.round(v)) < 0.01 ? 0 : Math.sin(v * Math.PI * 6) * 3));
  return (
    <motion.g style={{ x, y, cursor: 'pointer' }} onClick={onTap} role="button" tabIndex={0} aria-label={title} aria-pressed={selected}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } }}>
      <motion.g style={{ x: bob }}>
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

      <svg className="climb-svg" viewBox="0 0 340 400" role="img" aria-label={`Mountain: ${byCamp.map((l, i) => `${l.length} at ${CAMP_LABEL[i]}`).join(', ')}`}>
        <defs>
          <linearGradient id="climb-sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#F4F7E4" /><stop offset="1" stopColor="#FFFFFF" /></linearGradient>
        </defs>
        <rect width="340" height="400" rx="18" fill="url(#climb-sky)" />
        <motion.circle cx="286" cy="52" r="18" fill="#E4F35A" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.8, delay: 0.2 }} />
        <path d="M0 400 L70 210 L150 400 Z" fill="#E6E6E2" />
        <path d="M200 400 L278 170 L340 300 L340 400 Z" fill="#E6E6E2" />
        <path d="M36 400 L170 30 L304 400 Z" fill="#D7D7D2" />
        <path d="M170 30 L148 90 L160 82 L170 96 L181 81 L193 90 Z" fill="#FFFFFF" />
        <path d="M0 400 L0 372 L90 362 L170 372 L250 360 L340 370 L340 400 Z" fill="#C8DB8A" opacity="0.6" />
        {/* The rope, and how far up the highest climber has got */}
        <line x1={ROPE_X} y1={CAMP_Y[0] + 6} x2={ROPE_X} y2={CAMP_Y[3]} stroke="#1C1C1C" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
        {top > 0 && (
          <motion.line x1={ROPE_X} x2={ROPE_X} y1={CAMP_Y[0]} stroke="#1C1C1C" strokeWidth="3" strokeLinecap="round"
            initial={{ y2: CAMP_Y[0] }} animate={{ y2: CAMP_Y[top] }} transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1], delay: 0.4 }} />
        )}
        {CAMP_Y.map((cy, i) => (
          <g key={CAMPS[i]}>
            {i === 3 ? (
              <g transform={`translate(${ROPE_X} ${cy - 30})`}>
                <line x1="0" y1="0" x2="0" y2="-26" stroke="#1C1C1C" strokeWidth="2" />
                <motion.path d="M0 -26 L18 -20 L0 -14 Z" fill="#E4F35A" stroke="#1C1C1C" strokeWidth="1.2"
                  animate={{ skewY: [0, -6, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />
              </g>
            ) : null}
            <rect x={ROPE_X - 58} y={cy} width="116" height="5" rx="2.5" fill={i <= top ? '#1C1C1C' : '#A8A8A2'} />
            <text x="18" y={cy + 2} fontSize="12" fontWeight="700" fill="#2A2A26">{i === 3 ? 'Offer' : CAMPS[i]}</text>
            <text x="18" y={cy + 16} fontSize="9.5" fill="#6B6B66">{CAMP_LABEL[i].toLowerCase()}</text>
            <text x="322" y={cy + 5} textAnchor="end" fontSize="15" fontWeight="800" fill={byCamp[i].length ? '#1C1C1C' : '#A8A8A2'}>{byCamp[i].length}</text>
          </g>
        ))}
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
