// The Plan tab's header: one title and a switch between the day's hours, every task,
// routines and areas (these used to be separate tabs).
import { go } from '../router';
import { useWorkMode } from '../workmode';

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
  return (
    <header className="page-head plan-head">
      <h1 className="h1">Plan</h1>
      <div className="segmented plan-tabs" role="tablist" aria-label="Plan view">
        {views.map((v) => (
          <button key={v.key} type="button" role="tab" aria-selected={current === v.key} className={current === v.key ? 'seg on' : 'seg'} onClick={() => go(v.path, true)}>{v.label}</button>
        ))}
      </div>
    </header>
  );
}
