// Top of Plan › Day: count-up tiles and a "your week ahead" chart.
// Tap a bar to jump the planner to that day.
import { useStore } from '../store';
import { addDays, weekday, WEEKDAY_SHORT, type Day } from '../dates';
import { go } from '../router';
import { Count, LensBars, MiniBars, Tile } from './ui/motion-bits';

export default function PlanDeck({ now, day, onPick }: { now: Day; day: Day; onPick: (d: Day) => void }) {
  const store = useStore();
  const open = store.tasks.filter((t) => t.status === 'open' && t.kind !== 'project' && t.kind !== 'idea' && t.kind !== 'note' && t.kind !== 'goal');
  const ahead = Array.from({ length: 7 }, (_, i) => addDays(now, i));
  const dueOn = (d: Day) => open.filter((t) => t.due === d).length;
  const counts = ahead.map(dueOn);
  const late = open.filter((t) => t.due && t.due < now).length;
  const inbox = open.filter((t) => t.domain_id === store.inbox.id).length;
  const sel = Math.max(0, ahead.indexOf(day));

  return (
    <section className="plan-deck">
      <div className="mb-tiles">
        <Tile
          i={0}
          tone="mint"
          label="Next 7 days"
          figure={<><Count value={counts.reduce((a, b) => a + b, 0)} /><small> due</small></>}
          art={<MiniBars values={counts.slice(0, 4)} />}
          foot={counts[0] ? `${counts[0]} today` : 'Nothing due today'}
        />
        <Tile
          i={1}
          tone={late ? 'coral' : 'sky'}
          label={late ? 'Overdue' : 'Inbox'}
          figure={<Count value={late || inbox} />}
          foot={late ? 'Tap to see them all' : inbox ? 'Need an area' : 'All sorted'}
          onClick={() => go('/tasks')}
        />
      </div>
      <div className="mb-card">
        <div className="mb-card-head"><h2>Your week ahead</h2><span>Tap a day to plan it</span></div>
        <LensBars
          labels={ahead.map((d) => (d === now ? 'Today' : WEEKDAY_SHORT[weekday(d)]))}
          values={counts}
          format={(n) => String(Math.round(n))}
          start={sel}
          onPick={(i) => onPick(ahead[i])}
          detail={(i) => (counts[i] === 1 ? 'thing due' : 'things due')}
        />
      </div>
    </section>
  );
}
