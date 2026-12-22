// Money at a glance: pastel tiles with count-ups, a spending donut you can touch,
// and monthly spending bars with a lens you drag across. Follows "Hide my money".
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../store';
import { budgetView, monthlyTotals } from '../budget';
import { shortDate, type Day } from '../dates';
import { useMoneyHidden } from '../hide';
import { Count, Donut, LensBars, MiniBars, MiniRing, Slider, Tile } from './ui/motion-bits';

const COLOURS = ['#1C1C1C', '#9DC4E8', '#E89A80', '#C3D95A', '#E3C55A', '#9AD3B8', '#B8B8B8'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
type View = 'now' | 'spending';

export default function MoneyDeck({ now, perWeek, nextPayday, dueTotal, dueCount }: {
  now: Day; perWeek: number | null; nextPayday: Day; dueTotal: number; dueCount: number;
}) {
  const store = useStore();
  const [hidden] = useMoneyHidden();
  const [view, setView] = useState<View>('now');
  const gbp = (n: number) => (hidden ? '£••' : '£' + Math.round(n).toLocaleString('en-GB'));

  const bv = budgetView(store.budgets ?? [], store.spends ?? [], store.income ?? null, store.payslips ?? [], now);
  const months = monthlyTotals(store.spends ?? [], store.budgets ?? [], now, 6);
  const parts = bv.categories
    .filter((c) => c.spent > 0)
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 6)
    .map((c, i) => ({ label: `${c.budget.emoji} ${c.budget.name}`, value: c.spent, color: COLOURS[i % COLOURS.length] }));
  const used = bv.budgeted ? bv.spent / bv.budgeted : 0;

  return (
    <section className="money-deck">
      <Slider label="Money view" value={view} onChange={setView} items={[{ id: 'now', label: 'Until payday' }, { id: 'spending', label: 'Spending' }]} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          className="glance-body"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {view === 'now' ? (
            <div className="mb-tiles">
              {perWeek !== null && (
                <Tile
                  i={0}
                  tone="mint"
                  label="Spend until payday"
                  figure={<><Count value={Math.max(0, perWeek)} format={gbp} /><small> /wk</small></>}
                  foot={`Payday ${shortDate(nextPayday)}`}
                />
              )}
              <Tile
                i={1}
                tone="coral"
                label="Due before payday"
                figure={<Count value={dueTotal} format={gbp} />}
                foot={dueCount ? `${dueCount} bill${dueCount === 1 ? '' : 's'}` : 'Nothing due'}
              />
              {bv.budgeted > 0 && (
                <Tile
                  i={2}
                  tone="sky"
                  label="Budget used"
                  figure={<Count value={bv.spent} format={gbp} />}
                  art={<MiniRing share={used} />}
                  foot={hidden ? `Day ${bv.dayIndex} of ${bv.days}` : `${gbp(Math.max(0, bv.left))} left of ${gbp(bv.budgeted)}`}
                />
              )}
              <Tile
                i={3}
                tone="lemon"
                label="Last 4 months"
                figure={<Count value={months.slice(-4).reduce((s, m) => s + m.total, 0)} format={gbp} />}
                art={<MiniBars values={months.slice(-4).map((m) => m.total)} />}
                foot="Logged spending"
              />
            </div>
          ) : (
            <>
              <div className="mb-card">
                <div className="mb-card-head"><h2>This pay month</h2><span>Touch a slice</span></div>
                {parts.length ? (
                  <Donut parts={parts} format={gbp} total="Spent this pay month" />
                ) : (
                  <p className="note">Nothing logged yet this pay month. Spends you add under Budget show up here.</p>
                )}
              </div>
              <div className="mb-card">
                <div className="mb-card-head"><h2>Spending by month</h2><span>Drag across the months</span></div>
                <LensBars
                  labels={months.map((m) => MONTHS[Number(m.key.slice(5, 7)) - 1])}
                  values={months.map((m) => m.total)}
                  format={gbp}
                  avg={(() => { const v = months.slice(0, -1).filter((m) => m.total > 0); return v.length ? v.reduce((a, m) => a + m.total, 0) / v.length : undefined; })()}
                  avgLabel="avg"
                  detail={(i) => (i === months.length - 1 ? 'so far this month' : `in ${MONTHS[Number(months[i].key.slice(5, 7)) - 1]}`)}
                />
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
