// Job search as a mountain climb: one climber (you) who goes up the ridge with every
// application sent. Milestones sit on the ridge; the summit is the next big number.
import { useEffect, useMemo, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useStore } from '../store';
import { go } from '../router';
import { useWorkMode } from '../workmode';
import { Count } from './ui/motion-bits';

// The red line follows the ridge of the photo (viewBox 1200 x 800), rising left to right.
const RIDGE: [number, number][] = [[0, 600], [110, 565], [200, 545], [250, 560], [365, 468], [440, 490], [525, 452], [570, 465], [700, 330], [780, 318], [830, 300], [955, 172], [1060, 240], [1140, 235], [1200, 240]];
const STOP_IDX = [1, 4, 6, 8, 11]; // start, three milestones, summit
const PHOTO = `${import.meta.env.BASE_URL}climb-mountains.jpg`;
const SEEN = 'ld:climb-count';

// Milestones grow with you: 10, 25, 50, 100, then 25, 50, 100, 200 and so on.
function milestonesFor(n: number): number[] {
  let m = [10, 25, 50, 100];
  while (n >= m[3]) m = [m[1], m[2], m[3], m[3] * 2];
  return [0, ...m];
}
// An application count to a point on the ridge.
function ridgeAt(n: number, stops: number[]): [number, number] {
  let k = stops.length - 2;
  for (let i = 0; i < stops.length - 1; i++) if (n < stops[i + 1]) { k = i; break; }
  const f = Math.min(1, Math.max(0, (n - stops[k]) / (stops[k + 1] - stops[k])));
  const t = STOP_IDX[k] + f * (STOP_IDX[k + 1] - STOP_IDX[k]);
  const i = Math.min(RIDGE.length - 2, Math.floor(t));
  const g = t - i;
  return [RIDGE[i][0] + (RIDGE[i + 1][0] - RIDGE[i][0]) * g, RIDGE[i][1] + (RIDGE[i + 1][1] - RIDGE[i][1]) * g];
}
const pts = (list: [number, number][]) => list.map((q) => q.join(',')).join(' ');
const readSeen = () => { try { return Number(localStorage.getItem(SEEN) ?? 0) || 0; } catch { return 0; } };

export default function MountainClimb({ compact = false }: { compact?: boolean }) {
  const store = useStore();
  const work = useWorkMode();
  const reduce = useReducedMotion();
  const job = store.domains.find((d) => d.name === 'Job search');
  // Every application ever sent counts, closed ones too: it's the climb, not the outcome.
  const apps = useMemo(() => (job ? store.tasks.filter((t) => t.domain_id === job.id && t.kind === 'project') : []), [store.tasks, job]);
  const total = apps.length;
  const interviews = apps.filter((t) => t.stage === 'Interview' || t.stage === 'Offer').length;
  const stops = milestonesFor(total);
  const [from] = useState(() => Math.min(readSeen(), total));

  const n = useMotionValue(from);
  useEffect(() => {
    if (reduce) { n.set(total); return; }
    const c = animate(n, total, { duration: 0.8 + Math.min(2, Math.abs(total - n.get()) * 0.25), ease: [0.45, 0, 0.25, 1], delay: 0.4 });
    return () => c.stop();
  }, [total, reduce, n]);
  useEffect(() => { try { localStorage.setItem(SEEN, String(total)); } catch { /* private mode */ } }, [total]);
  const x = useTransform(n, (v) => ridgeAt(v, stops)[0]);
  const y = useTransform(n, (v) => ridgeAt(v, stops)[1] - 56);
  const bob = useTransform(n, (v) => (Math.abs(v - Math.round(v)) < 0.02 ? 0 : -Math.abs(Math.sin(v * Math.PI)) * 16));

  if (!job || work.active) return null;

  const next = stops.find((s) => s > total) ?? stops[4];
  const reachedIdx = stops.reduce((hi, s, i) => (total >= s ? i : hi), 0);
  const [hx] = ridgeAt(total, stops);
  const done = RIDGE.filter(([px]) => px <= hx).concat([ridgeAt(total, stops)]);

  return (
    <section className="climb card">
      <div className="climb-head">
        <div>
          <span className="eyebrow">Job search</span>
          <h2 className="h2">The climb</h2>
        </div>
        <div className="climb-alt">
          <b><Count value={total} /></b>
          <span>applied</span>
        </div>
      </div>
      <p className="muted small climb-sub">
        {total === 0 ? 'Every application is a step up the mountain. Send your first to set off.' : `${next - total} more to reach ${next}.${interviews ? ` ${interviews} reached interview stage.` : ''}`}
      </p>

      <svg className="climb-svg" viewBox="0 110 1200 540" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${total} applications sent. Next milestone ${next}.`}>
        <defs>
          <linearGradient id="climb-shade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0E1420" stopOpacity="0.35" /><stop offset="0.5" stopColor="#0E1420" stopOpacity="0" /><stop offset="1" stopColor="#0E1420" stopOpacity="0.45" /></linearGradient>
        </defs>
        <image href={PHOTO} width="1200" height="800" preserveAspectRatio="xMidYMid slice" />
        <rect width="1200" height="800" fill="url(#climb-shade)" />
        <polyline points={pts(RIDGE)} fill="none" stroke="#FF5A4E" strokeOpacity="0.45" strokeWidth="4" strokeLinejoin="round" />
        {total > 0 && (
          <motion.polyline points={pts(done)} fill="none" stroke="#FF5A4E" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: [0.65, 0, 0.35, 1], delay: 0.3 }} />
        )}
        {STOP_IDX.map((ri, i) => {
          const [cx, cy] = RIDGE[ri];
          const summit = i === 4;
          const reached = i <= reachedIdx && total > 0;
          const ly = summit ? cy - 6 : cy - 120;
          const lx = summit ? cx + 34 : cx;
          const below = false;
          return (
            <g key={ri}>
              {!summit && <line x1={cx} y1={below ? cy + 16 : cy - 16} x2={cx} y2={below ? ly - 76 : ly + 14} stroke="#fff" strokeOpacity="0.55" strokeWidth="2.5" />}
              <circle cx={cx} cy={cy} r={reached ? 15 : 12} fill="#fff" stroke={reached ? '#FF5A4E' : 'none'} strokeWidth="6" />
              <text x={lx} y={ly - 32} textAnchor={summit ? 'start' : 'middle'} fontSize="46" fontWeight="800" fill="#FF6B5E">{i === 0 ? 'Start' : stops[i]}</text>
              <text x={lx} y={ly + 6} textAnchor={summit ? 'start' : 'middle'} fontSize="30" fill="#fff" fillOpacity="0.85">{i === 0 ? 'first step' : 'applied'}</text>
            </g>
          );
        })}
        <motion.g style={{ x, y }}>
          <motion.g style={{ y: bob }}>
            <line x1={0} y1={34} x2={0} y2={52} stroke="#fff" strokeOpacity={0.7} strokeWidth={3} />
            <circle r={40} fill="#1C1C1C" stroke="#fff" strokeWidth={7} />
            <text textAnchor="middle" dy="0.35em" fontSize={30} fontWeight={800} fill="#fff">You</text>
          </motion.g>
        </motion.g>
      </svg>

      <div className="climb-actions">
        <button type="button" className="btn small primary" onClick={() => go(`/area/${job.id}`)}>Add an application</button>
        {compact && total > 0 && <button type="button" className="link-btn" onClick={() => go(`/area/${job.id}`)}>All applications</button>}
      </div>
    </section>
  );
}
