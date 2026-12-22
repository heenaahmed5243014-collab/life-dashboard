// The Plan tab's header: one title and a switch between the day's hours, every task,
// routines and areas (these used to be separate tabs).
import { useState } from 'react';
import { go } from '../router';
import { useWorkMode } from '../workmode';
import { Slider } from './ui/motion-bits';

const LAST = 'ld:plan-tab';

export type PlanView = 'day' | 'tasks' | 'routines' | 'areas';
const VIEWS: { key: PlanView; label: string; path: string }[] = [
  { key: 'day', label: 'Day', path: '/plan' },
  { key: 'tasks', label: 'All tasks', path: '/tasks' },
  { key: 'routines', label: 'Routines', path: '/routines' },
  { key: 'areas', label: 'Areas', path: '/areas' },
];

export default function PlanTabs({ current }: { current: PlanView }) {
  const work = useWorkMode();
  const views = work.active ? VIEWS.filter((v) => v.key !== 'routines') : VIEWS;
  // Slide the pill from the view you came from (remembered for this visit only).
  const [from] = useState(() => {
    let prev: string | null = null;
    try { prev = sessionStorage.getItem(LAST); sessionStorage.setItem(LAST, current); } catch { /* private mode */ }
    return views.findIndex((v) => v.key === prev);
  });
  return (
    <header className="page-head plan-head">
      <h1 className="h1">Plan</h1>
      <Slider
        className="plan-slider"
        label="Plan view"
        value={current}
        fromIndex={from >= 0 ? from : undefined}
        items={views.map((v) => ({ id: v.key, label: v.label }))}
        onChange={(k) => { const v = views.find((x) => x.key === k); if (v) go(v.path, true); }}
      />
    </header>
  );
}
