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

/** A day starts a new period only 14+ days after the last one started; bleeding in between
 *  (a light day a few days later, say) belongs to the same period. Same rule as the reminders. */
export function groupPeriods(days: Day[]): Period[] {
  const sorted = [...new Set(days)].sort();
  const out: Period[] = [];
  for (const d of sorted) {
    const last = out[out.length - 1];
    if (last && daysBetween(last.start, d) < 14) { last.end = d; last.days++; }
    else out.push({ start: d, end: d, days: 1 });
  }
  return out;
}

const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2); };

export function cycleInfo(days: Day[], now: Day): CycleInfo {
  const periods = groupPeriods(days.filter((d) => d <= now));
  const gaps = periods.slice(1).map((p, i) => daysBetween(periods[i].start, p.start)).filter((g) => g >= 18 && g <= 50).slice(-6);
  // The middle value, so one odd cycle doesn't drag the estimate (same as the reminders use).
  const cycleLen = gaps.length ? median(gaps) : 28;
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

/** Predicted period and fertile days for the next few cycles, for the calendar. */
export function forecast(c: CycleInfo, cycles = 3): { period: Set<Day>; fertile: Set<Day> } {
  const period = new Set<Day>();
  const fertile = new Set<Day>();
  const last = c.periods[c.periods.length - 1];
  if (!last) return { period, fertile };
  for (let k = 0; k <= cycles; k++) {
    const start = addDays(last.start, c.cycleLen * k);
    if (k > 0) for (let i = 0; i < c.periodLen; i++) period.add(addDays(start, i));
    const ov = addDays(start, c.cycleLen - 14 - 1);
    for (let i = -4; i <= 1; i++) fertile.add(addDays(ov, i));
  }
  return { period, fertile };
}

export const SYMPTOMS: { key: string; emoji: string; label: string }[] = [
  { key: 'cramps', emoji: '😣', label: 'Cramps' },
  { key: 'headache', emoji: '🤕', label: 'Headache' },
  { key: 'bloating', emoji: '🎈', label: 'Bloating' },
  { key: 'tired', emoji: '😴', label: 'Tired' },
  { key: 'low', emoji: '🌧️', label: 'Low mood' },
  { key: 'irritable', emoji: '😤', label: 'Irritable' },
  { key: 'anxious', emoji: '😰', label: 'Anxious' },
  { key: 'happy', emoji: '😊', label: 'Good mood' },
  { key: 'energetic', emoji: '⚡', label: 'Energetic' },
  { key: 'cravings', emoji: '🍫', label: 'Cravings' },
  { key: 'acne', emoji: '🔴', label: 'Skin' },
  { key: 'tender', emoji: '💗', label: 'Tender breasts' },
  { key: 'backache', emoji: '🔙', label: 'Backache' },
  { key: 'nausea', emoji: '🤢', label: 'Nausea' },
  { key: 'sleep', emoji: '🌙', label: 'Poor sleep' },
  { key: 'discharge', emoji: '💧', label: 'Discharge' },
];

export const FLOWS: { key: 'spotting' | 'light' | 'medium' | 'heavy'; label: string; drops: string }[] = [
  { key: 'spotting', label: 'Spotting', drops: '·' },
  { key: 'light', label: 'Light', drops: '💧' },
  { key: 'medium', label: 'Medium', drops: '💧💧' },
  { key: 'heavy', label: 'Heavy', drops: '💧💧💧' },
];
