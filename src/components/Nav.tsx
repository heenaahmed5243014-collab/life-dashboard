import type { ReactNode } from 'react';
import { go } from '../router';
import { useWorkMode } from '../workmode';
import { openQuickAdd } from './QuickAdd';
import { setLayoutPref, useLayoutPref } from '../layout';

export type Tab = 'today' | 'plan' | 'work' | 'income';

const icon = (children: ReactNode) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const ICONS: Record<Tab, ReactNode> = {
  today: icon(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>),
  plan: icon(<><path d="M10 6h10M10 12h10M10 18h10" /><path d="M4 6l1.2 1.2L7.5 5M4 12l1.2 1.2L7.5 11M4 18l1.2 1.2L7.5 17" /></>),
  work: icon(<><rect x="3" y="7" width="18" height="13" rx="3" /><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18" /></>),
  income: icon(<><path d="M16 7.5a3.5 3.5 0 0 0-6.5 1.8V16c0 1-.6 2-1.5 2.5h9" /><path d="M7 12.5h7" /></>),
};
// Three tabs. Plan holds the day's hours, all tasks, routines and areas. The Work page
// (clients, email, social, content calendar) is off the bar but still opens from Today's Email tile.
const TABS: { key: Tab; label: string; path: string }[] = [
  { key: 'today', label: 'Today', path: '/' },
  { key: 'plan', label: 'Plan', path: '/plan' },
  { key: 'income', label: 'Money', path: '/income' },
];

export default function Nav({ current }: { current: Tab }) {
  const work = useWorkMode();
  const tabs = work.active ? TABS.filter((t) => t.key !== 'income') : TABS;
  const [, mode] = useLayoutPref();
  // The + always sits in the middle (some screens place their own + exactly over it).
  const half = Math.ceil(tabs.length / 2);
  const link = (t: (typeof TABS)[number]) => (
    <a
      key={t.key}
      href={'#' + t.path}
      className={current === t.key ? 'tab on' : 'tab'}
      aria-current={current === t.key ? 'page' : undefined}
      onClick={(e) => { e.preventDefault(); go(t.path, true); }}
    >
      {ICONS[t.key]}
      <span className="tab-label">{t.label}</span>
    </a>
  );
  // Floating bar with the purple + in the middle. Screens with their own + (e.g. "Add a routine")
  // place it exactly over this one, so the middle button always does the right thing.
  return (
    <nav className="nav" aria-label="Main">
      <span className="nav-half">{tabs.slice(0, half).map(link)}</span>
      <button type="button" className="nav-plus" aria-label="Add something" onClick={() => openQuickAdd()}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      <span className="nav-half">{tabs.slice(half).map(link)}</span>
      {mode === 'desktop' && (
        <span className="nav-foot">
          <span className="nav-brand">Life Dashboard</span>
          <button type="button" className="nav-layout" onClick={() => setLayoutPref('phone')}>📱 Phone view</button>
        </span>
      )}
    </nav>
  );
}
