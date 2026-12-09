// Cycle on Today: cycle day, phase and when the next period is due.
// Days come from Clue through Apple Health (see the Cycle screen), or are tapped in here.
import { useStore } from '../store';
import { useToast } from '../toast';
import { go } from '../router';
import { today, shortDate } from '../dates';
import { cycleInfo, PHASES } from '../cycle';

export default function CycleCard() {
  const store = useStore();
  const toast = useToast();
  const now = today();
  const days = store.periods.map((p) => p.day);
  const c = cycleInfo(days, now);
  const todayOn = days.includes(now);

  const toggle = () => {
    store.setPeriodDay(now, !todayOn);
    toast({ message: todayOn ? 'Today unmarked' : '🩸 Period day saved', undo: () => store.setPeriodDay(now, todayOn) });
  };

  const ph = c.phase ? PHASES[c.phase] : null;
  return (
    <section className="card cycle-card" aria-label="Cycle">
      <div className="between">
        <span className="eyebrow">🌙 Cycle</span>
        <button type="button" className="link-btn" onClick={() => go('/cycle')}>{store.periods.some((p) => p.source === 'apple health') ? 'Details' : 'Connect Clue'}</button>
      </div>
      {!store.periodsReady && <p className="note">Needs database update 20 to save.</p>}
      {c.day === null ? (
        <p className="note">No period days yet. Connect Clue through Apple Health, or tap below on the first day of your next period.</p>
      ) : (
        <>
          <div className="cycle-head">
            <span className="cycle-day"><b>Day {c.day}</b><small> of ~{c.cycleLen}</small></span>
            {ph && <span className={`cycle-phase ph-${c.phase}`}>{ph.emoji} {ph.label}</span>}
          </div>
          <div className="cycle-track" aria-hidden="true">
            <i className="cycle-p" style={{ width: `${(c.periodLen / c.cycleLen) * 100}%` }} />
            <i className="cycle-f" style={{ left: `${((c.cycleLen - 18) / c.cycleLen) * 100}%`, width: `${(6 / c.cycleLen) * 100}%` }} />
            <b className="cycle-now" style={{ left: `${Math.min(100, ((c.day - 0.5) / c.cycleLen) * 100)}%` }} />
          </div>
          <p className="cycle-next">
            {c.onPeriod ? `Period day ${c.day}` : c.inDays! > 1 ? `Next period in about ${c.inDays} days · ${shortDate(c.next!)}` : c.inDays === 1 ? 'Next period could start tomorrow' : c.inDays === 0 ? 'Next period could start today' : `Period is ${-c.inDays!} day${c.inDays === -1 ? '' : 's'} later than usual`}
          </p>
          {ph && <p className="note">{ph.note}</p>}
        </>
      )}
      <button type="button" className={`btn small${todayOn ? '' : ' primary'} cycle-btn`} onClick={toggle} disabled={!store.periodsReady}>
        {todayOn ? 'Not a period day' : '🩸 Period today'}
      </button>
    </section>
  );
}
