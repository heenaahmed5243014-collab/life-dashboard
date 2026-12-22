// Where this pay is going: a half gauge of tick marks split into bills, travel,
// spent so far and what's left, with a row for each. Follows "Hide my money".
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../store';
import { budgetView } from '../budget';
import { spendingMoney } from '../bills';
import { useMoneyHidden } from '../hide';
import type { Day } from '../dates';
import { Count } from './ui/motion-bits';

const TICKS = 56;
const P = (r: number, deg: number) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];

export default function AllocationCard({ now }: { now: Day }) {
  const store = useStore();
  const reduce = useReducedMotion();
  const [hidden] = useMoneyHidden();
  const spend = spendingMoney(store.bills ?? [], store.income ?? null, store.payslips ?? [], now);
  if (!spend || spend.pay <= 0) return null;
  const bv = budgetView(store.budgets ?? [], store.spends ?? [], store.income ?? null, store.payslips ?? [], now);
  // Travel is counted on its own, so leave the auto-estimated transport budget out of "spent".
  const spent = bv.categories.filter((c) => !c.auto).reduce((s, c) => s + c.spent, 0);
  const pay = spend.pay;
  const left = Math.max(0, pay - spend.billsTotal - spend.travelTotal - spent);
  const parts = [
    { key: 'Bills', value: spend.billsTotal, colour: '#E89A80' },
    { key: 'Travel', value: spend.travelTotal, colour: '#E3C55A' },
    { key: 'Spent', value: spent, colour: '#9DC4E8' },
    { key: 'Left', value: left, colour: '#1C1C1C' },
  ].filter((p) => p.value > 0 || p.key === 'Left');
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const used = Math.round(((total - left) / total) * 100);
  const gbp = (n: number) => (hidden ? '£••' : '£' + Math.round(n).toLocaleString('en-GB'));

  // Which part each tick belongs to, left to right.
  const edges: number[] = [];
  parts.reduce((acc, p) => { edges.push(acc + p.value / total); return acc + p.value / total; }, 0);
  const partAt = (f: number) => parts[Math.min(parts.length - 1, edges.findIndex((e) => f <= e + 1e-9))];

  return (
    <section className="card alloc">
      <div className="between">
        <span className="eyebrow">Where this pay goes</span>
        <span className="alloc-chip">{spend.payIsEstimate ? '≈ ' : ''}{gbp(pay)} pay</span>
      </div>
      <svg className="alloc-gauge" viewBox="-150 -150 300 162" role="img" aria-label={`${used}% of this pay used. ${parts.map((p) => `${p.key} ${Math.round((p.value / total) * 100)}%`).join(', ')}.`}>
        {Array.from({ length: TICKS + 1 }, (_, i) => {
          const f = i / TICKS;
          const p = partAt(f);
          const a = 180 + f * 180;
          const [x1, y1] = P(136, a);
          const [x2, y2] = P(i % 7 === 0 ? 108 : 116, a);
          return (
            <motion.line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={p.colour} strokeOpacity={p.key === 'Left' ? 0.85 : 1} strokeWidth={3.6} strokeLinecap="round"
              initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: i * 0.012 }} />
          );
        })}
        <text y={-26} textAnchor="middle" fontSize="52" fontWeight="300" fill="#1C1C1C" letterSpacing="-2">
          {used}<tspan fontSize="18" dy="-24" fill="#8A8A85">%</tspan>
        </text>
        <text y={-2} textAnchor="middle" fontSize="12.5" fontWeight="500" fill="#8A8A85">of this pay used</text>
      </svg>
      <div className="alloc-rows">
        {parts.map((p) => (
          <div key={p.key} className="alloc-row">
            <i style={{ background: p.colour }} aria-hidden="true" />
            <span className="alloc-name">{p.key}</span>
            <span className="alloc-pct">{Math.round((p.value / total) * 100)}%</span>
            <span className="alloc-val"><Count value={p.value} format={gbp} /></span>
          </div>
        ))}
      </div>
    </section>
  );
}
