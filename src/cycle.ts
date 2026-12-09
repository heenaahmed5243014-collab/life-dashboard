// Cycle maths from period days: groups days into periods, then estimates cycle length,
// today's cycle day, the phase and the next period. Estimates only, not medical advice.
import { addDays, daysBetween, type Day } from './dates';

export interface Period { start: Day; end: Day; days: number }
export type Phase = 'period' | 'follicular' | 'fertile' | 'luteal';

export interface CycleInfo {
  periods: Period[]; // oldest first
  cycleLen: number; // average of recent cycles, or 28
  periodLen: number; // average period length, or 5
  measured: number; // how many cycles the average is based on
  day: number | null; // today's cycle day (1 = first day of the last period)
  phase: Phase | null;
  next: Day | null; // estimated start of the next period
  inDays: number | null; // days until next (negative = late)
  onPeriod: boolean;
}

/** Days next to each other (a one-day gap allowed) count as one period. */
export function groupPeriods(days: Day[]): Period[] {
  const sorted = [...new Set(days)].sort();
  const out: Period[] = [];
  for (const d of sorted) {
    const last = out[out.length - 1];
    if (last && daysBetween(last.end, d) <= 2) { last.end = d; last.days++; }
    else out.push({ start: d, end: d, days: 1 });
  }
  return out;
}

const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);

export function cycleInfo(days: Day[], now: Day): CycleInfo {
  const periods = groupPeriods(days.filter((d) => d <= now));
  const gaps = periods.slice(1).map((p, i) => daysBetween(periods[i].start, p.start)).filter((g) => g >= 18 && g <= 50).slice(-6);
  const cycleLen = gaps.length ? avg(gaps) : 28;
  const periodLen = periods.length ? Math.min(10, avg(periods.slice(-6).map((p) => p.days))) : 5;
  const last = periods[periods.length - 1];
  if (!last) return { periods, cycleLen, periodLen, measured: gaps.length, day: null, phase: null, next: null, inDays: null, onPeriod: false };
  const day = daysBetween(last.start, now) + 1;
  const next = addDays(last.start, cycleLen);
  const inDays = daysBetween(now, next);
  // On a period if today is marked, or yesterday was and it's still within your usual length.
  const onPeriod = last.end === now || (daysBetween(last.end, now) === 1 && day <= periodLen);
  const ovulation = cycleLen - 14; // cycle day, roughly
  const phase: Phase = onPeriod ? 'period' : day >= ovulation - 4 && day <= ovulation + 1 ? 'fertile' : day < ovulation - 4 ? 'follicular' : 'luteal';
  return { periods, cycleLen, periodLen, measured: gaps.length, day, phase, next, inDays, onPeriod };
}

export const PHASES: Record<Phase, { emoji: string; label: string; note: string }> = {
  period: { emoji: '🩸', label: 'Period', note: 'Go gentle. Warmth, iron-rich food and lighter plans help.' },
  follicular: { emoji: '🌱', label: 'Follicular', note: 'Energy usually rises. A good stretch for shoots and big tasks.' },
  fertile: { emoji: '🌸', label: 'Fertile window', note: 'Often your most social, confident days.' },
  luteal: { emoji: '🍂', label: 'Luteal', note: 'Energy can dip towards the end. Leave some room in the plan.' },
};
