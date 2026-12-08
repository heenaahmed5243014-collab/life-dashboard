// Daily quest board: each morning, 3 to 5 small quests are picked from what's already in the app
// (steps, a Top 3 item, a routine, a client's next onboarding step, a post that needs work, a to-do).
// The day's picks are remembered on this phone, so finished quests stay ticked and don't get swapped out.
// Each quest finishes itself when the real thing is done, wherever you do it.
import type { Client, ContentPost, Routine, StepDay, Task } from './types';
import { addDays, type Day } from './dates';
import { onboardingProgress, ONBOARDING } from './onboarding';
import { stepGoal } from './steps';

export type QuestType = 'steps' | 'task' | 'routine' | 'client' | 'post' | 'todo';
export interface Quest { type: QuestType; id: string; key?: string; emoji: string; label: string; hint: string }

interface Saved { day: Day; quests: Quest[] }
const KEY = 'ld:quests';
const CLEARED = 'ld:quests-cleared';

export interface QuestWorld {
  now: Day;
  tasks: Task[];
  top: Task[];
  todos: Task[];
  routines: { routine: Routine; done: boolean }[];
  steps: StepDay[];
  allRoutines: Routine[];
  clients: Client[];
  posts: ContentPost[];
  work: boolean;
  tickCount: (routineId: string, day: Day) => number;
}

function pick(w: QuestWorld): Quest[] {
  const q: Quest[] = [];
  const goal = stepGoal(w.allRoutines);
  if (!w.work) q.push({ type: 'steps', id: 'steps', emoji: '👟', label: `Walk ${goal.toLocaleString('en-GB')} steps`, hint: 'Finishes when your steps come in' });
  const t = w.top[0];
  if (t) q.push({ type: 'task', id: t.id, emoji: '⭐', label: t.title, hint: 'From your Top 3' });
  const clients = w.clients.filter((c) => !c.archived);
  const ob = clients.map((c) => ({ c, ...onboardingProgress(c) })).filter((x) => x.next).sort((a, b) => a.done - b.done)[0];
  if (ob) q.push({ type: 'client', id: ob.c.id, key: ob.next!.key, emoji: ob.next!.emoji, label: `${ob.next!.label} for ${ob.c.name}`, hint: 'Next onboarding step' });
  const post = w.posts
    .filter((p) => p.day >= w.now && p.day <= addDays(w.now, 6) && clients.some((c) => c.id === p.client_id) && (!p.image_path || p.status === 'idea' || p.status === 'draft'))
    .sort((a, b) => a.day.localeCompare(b.day))[0];
  if (post) {
    const who = clients.find((c) => c.id === post.client_id)?.name ?? 'a client';
    q.push({ type: 'post', id: post.id, emoji: '📸', label: post.image_path ? `Get ${who}’s post approved` : `Add a picture to ${who}’s post`, hint: 'In the Content calendar' });
  }
  if (!w.work) {
    const r = w.routines.find((x) => !x.done && !/steps/i.test(x.routine.title));
    if (r) q.push({ type: 'routine', id: r.routine.id, emoji: '🔁', label: r.routine.title, hint: 'From today’s routines' });
  }
  const todo = w.todos.find((x) => x.id !== t?.id);
  if (todo && q.length < 5) q.push({ type: 'todo', id: todo.id, emoji: '✅', label: todo.title, hint: 'From today’s to-dos' });
  return q.slice(0, 5);
}

/** Today's quests: the morning's picks if they exist, otherwise a fresh pick saved for the day. */
export function todaysQuests(w: QuestWorld): Quest[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (saved?.day === w.now && saved.quests.length) return saved.quests;
  } catch { /* ignore */ }
  const quests = pick(w);
  if (quests.length >= 3) {
    try { localStorage.setItem(KEY, JSON.stringify({ day: w.now, quests })); } catch { /* ignore */ }
  }
  return quests;
}

/** Throw today's board away and pick again. */
export function repickQuests(w: QuestWorld): Quest[] {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  return todaysQuests(w);
}

export function questDone(q: Quest, w: QuestWorld): boolean {
  switch (q.type) {
    case 'steps': return (w.steps.find((s) => s.day === w.now)?.count ?? 0) >= stepGoal(w.allRoutines);
    case 'task': case 'todo': { const t = w.tasks.find((x) => x.id === q.id); return !t || t.status !== 'open'; }
    case 'routine': { const r = w.allRoutines.find((x) => x.id === q.id); return !r || w.tickCount(r.id, w.now) >= (r.chunks ?? 1); }
    case 'client': { const c = w.clients.find((x) => x.id === q.id); return !c || !!c.checklist[q.key!] || !ONBOARDING.some((s) => s.key === q.key); }
    case 'post': { const p = w.posts.find((x) => x.id === q.id); return !p || (!!p.image_path && p.status !== 'idea' && p.status !== 'draft'); }
  }
}

export function clearedDays(): Day[] {
  try { return JSON.parse(localStorage.getItem(CLEARED) ?? '[]') as Day[]; } catch { return []; }
}

/** Marks the day as cleared. Returns true the first time, so the celebration only shows once. */
export function markCleared(day: Day): boolean {
  const days = clearedDays();
  if (days.includes(day)) return false;
  try { localStorage.setItem(CLEARED, JSON.stringify([...days, day].slice(-120))); } catch { /* ignore */ }
  return true;
}

/** Days in a row with the board cleared, counting today only once it's cleared. */
export function questStreak(now: Day): number {
  const set = new Set(clearedDays());
  let d = set.has(now) ? now : addDays(now, -1);
  let n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
