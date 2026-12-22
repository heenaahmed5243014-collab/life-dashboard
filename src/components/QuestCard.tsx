// Daily quest board on Today: 3 to 5 small quests that tick themselves off as you do the real things.
// Clear the board for a streak.
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { useToast } from '../toast';
import { go } from '../router';
import { markCleared, questDone, questStreak, repickQuests, todaysQuests, type Quest, type QuestWorld } from '../quests';

export default function QuestCard({ world }: { world: Omit<QuestWorld, 'tickCount'> }) {
  const store = useStore();
  const toast = useToast();
  const w: QuestWorld = { ...world, tickCount: store.tickCount };
  const [quests, setQuests] = useState<Quest[]>(() => todaysQuests(w));
  // A new day while the app stays open: pick a new board.
  useEffect(() => { setQuests(todaysQuests(w)); }, [world.now]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = useMemo(() => quests.map((q) => questDone(q, w)), [quests, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = done.filter(Boolean).length;
  const all = quests.length > 0 && n === quests.length;
  const [streak, setStreak] = useState(() => questStreak(world.now));

  useEffect(() => {
    if (all && markCleared(world.now)) {
      setStreak(questStreak(world.now));
      toast({ message: '🏆 Quest board cleared. See you tomorrow' });
    }
  }, [all, world.now]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = (q: Quest, isDone: boolean) => {
    if (isDone) return;
    if (q.type === 'task' || q.type === 'todo') {
      const t = store.tasks.find((x) => x.id === q.id);
      if (t) { store.updateTask(t.id, { status: 'done', closed_at: new Date().toISOString(), starred: false }); toast({ message: `${q.emoji} Quest done`, undo: () => store.updateTask(t.id, { status: 'open', closed_at: null, starred: t.starred }) }); }
    } else if (q.type === 'routine') {
      const r = store.routines.find((x) => x.id === q.id);
      if (r) { const before = store.tickCount(r.id, world.now); store.setTickCount(r.id, world.now, r.chunks ?? 1); toast({ message: `${q.emoji} Quest done`, undo: () => store.setTickCount(r.id, world.now, before) }); }
    } else if (q.type === 'client') {
      const c = store.clients.find((x) => x.id === q.id);
      if (c) { store.updateClient(c.id, { checklist: { ...c.checklist, [q.key!]: true } }); toast({ message: `${q.emoji} Quest done`, undo: () => store.updateClient(c.id, { checklist: { ...c.checklist, [q.key!]: false } }) }); }
    } else if (q.type === 'post') go('/content/calendar');
    else if (q.type === 'steps') go('/routines');
  };

  if (!quests.length) return null;
  const tickable = (q: Quest) => q.type !== 'post' && q.type !== 'steps';
  return (
    <section className={`card quest-card${all ? ' cleared' : ''}`} aria-label="Daily quests">
      <div className="between">
        <span className="eyebrow">🗺️ Daily quests</span>
        <span className="quest-meta">
          {streak > 0 && <span className="tag tag-today">🔥 {streak} day{streak === 1 ? '' : 's'}</span>}
          <span className="count">{n}/{quests.length}</span>
        </span>
      </div>
      <div className="quest-bar" role="progressbar" aria-valuemin={0} aria-valuemax={quests.length} aria-valuenow={n}>
        {quests.map((q, i) => <i key={q.type + q.id} className={done[i] ? 'on' : ''} />)}
      </div>
      {all && <p className="quest-win">🏆 Board cleared. Everything else today is a bonus</p>}
      <ul className="quest-list">
        {quests.map((q, i) => (
          <li key={q.type + q.id} className={`quest${done[i] ? ' done' : ''}`}>
            <button type="button" className="quest-tick" disabled={done[i]} aria-pressed={done[i]}
              aria-label={done[i] ? `${q.label}: done` : tickable(q) ? `Mark ${q.label} done` : `Open ${q.label}`}
              onClick={() => act(q, done[i])}>
              <span className="quest-emoji" aria-hidden="true">{done[i] ? '✓' : q.emoji}</span>
            </button>
            <span className="quest-main">
              <b>{q.label}</b>
              <span className="note">{q.hint}</span>
            </span>
            {!done[i] && !tickable(q) && <button type="button" className="link-btn quest-go" onClick={() => act(q, false)}>Go</button>}
          </li>
        ))}
      </ul>
      {n === 0 && <button type="button" className="link-btn quest-repick" onClick={() => setQuests(repickQuests(w))}>New quests</button>}
    </section>
  );
}
