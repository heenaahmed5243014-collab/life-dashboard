// "Add money" to a savings goal, with the liquid-glass checkout. Each goal is a glass card,
// filled with water as far as the goal is (40% saved = 40% full). Adding money raises the
// water and adds the amount to the savings account the goal counts, as this month's balance.
// It records money you've moved yourself: nothing is charged and no bank is contacted.
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LiquidCheckout, type LiquidWalletCard, type NimbusCardTheme } from '@/components/ui/liquid-glass-checkout';
import { useStore } from '../store';
import { useToast } from '../toast';
import { today } from '../dates';
import { balanceAt, monthKey } from './MoneyCard';
import type { Account, SavingsGoal } from '../types';

export type GoalProgress = { goal: SavingsGoal; have: number; target: number | null };

const THEMES: NimbusCardTheme[] = ['sky', 'deep', 'glass'];
const CHIPS = [10, 25, 50, 100, 250];
const gbp = (n: number) => '£' + Math.round(n).toLocaleString('en-GB');
const fill = (have: number, target: number | null) => (target ? Math.max(0.06, Math.min(1, have / target)) : 0.42);

export default function GoalDepositSheet({ goals, savers, onClose }: { goals: GoalProgress[]; savers: Account[]; onClose: () => void }) {
  const store = useStore();
  const toast = useToast();
  const [amount, setAmount] = useState(50);
  const [custom, setCustom] = useState('');
  const pickable = savers.filter((a) => !/current/i.test(a.name));
  const [intoId, setIntoId] = useState(pickable[0]?.id ?? savers[0]?.id ?? '');
  const anyUnlinked = goals.some((g) => !g.goal.account_id);

  const cards: LiquidWalletCard[] = goals.map(({ goal, have, target }, i) => {
    const pct = target ? Math.min(100, Math.round((have / target) * 100)) : null;
    return {
      id: goal.id,
      label: goal.name,
      theme: THEMES[i % THEMES.length],
      brand: pct === null ? '' : `${pct}%`,
      last4: '',
      logo: goal.name.slice(0, 22),
      numberText: target ? `${gbp(have)} of ${gbp(target)}` : gbp(have),
      holderLabel: 'Saved',
      holder: gbp(have),
      expiryLabel: target ? 'To go' : 'Target',
      expiry: target ? gbp(Math.max(0, target - have)) : 'auto',
      level: fill(have, target),
      levelAfter: fill(have + amount, target),
    };
  });

  const pickAmount = (n: number) => { setAmount(n); setCustom(''); };
  const typed = (v: string) => {
    setCustom(v);
    const n = Number(v.replace(/[£,\s]/g, ''));
    if (n > 0 && n < 100000) setAmount(Math.round(n * 100) / 100);
  };

  const add = (details: { method: string; card?: LiquidWalletCard }) => {
    const g = goals.find((x) => x.goal.id === details.card?.id)?.goal;
    if (!g) throw new Error('Pick a goal first.');
    const acct = savers.find((a) => a.id === (g.account_id ?? intoId));
    if (!acct) throw new Error('Add a savings account in your balances first.');
    const month = monthKey(new Date());
    const before = store.balances.find((b) => b.account_id === acct.id && b.month === month);
    const now = balanceAt(acct, month, store.balances) ?? 0;
    store.setBalance({ account_id: acct.id, month, amount: Math.round((now + amount) * 100) / 100, recorded_on: today() });
    window.setTimeout(() => {
      toast({
        message: `${gbp(amount)} added to ${g.name} 💧`,
        undo: () => store.setBalance(before ?? { account_id: acct.id, month, amount: Math.round(now * 100) / 100, recorded_on: today() }),
      });
      onClose();
    }, 1900);
  };

  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet pay-sheet" role="dialog" aria-modal="true" aria-label="Add money to a savings goal">
        <div className="sheet-head">
          <div><span className="pay-kicker">Savings</span><h2 className="sheet-title">Top up a goal</h2></div>
          <button type="button" className="link-btn" onClick={onClose}>Close</button>
        </div>
        <div className="pay-amounts" role="group" aria-label="Amount">
          {CHIPS.map((n) => (
            <button key={n} type="button" className={`pay-chip${!custom && amount === n ? ' on' : ''}`} aria-pressed={!custom && amount === n} onClick={() => pickAmount(n)}>£{n}</button>
          ))}
          <label className={`pay-chip pay-custom${custom ? ' on' : ''}`}>
            <span aria-hidden="true">£</span>
            <input inputMode="decimal" aria-label="Other amount" placeholder="Other" value={custom} onChange={(e) => typed(e.target.value)} />
          </label>
        </div>
        {anyUnlinked && pickable.length > 1 && (
          <label className="pay-into">
            <span>Goals set to “All savings” go into</span>
            <select value={intoId} onChange={(e) => setIntoId(e.target.value)}>
              {pickable.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        )}
        <LiquidCheckout
          amount={amount}
          currency="GBP"
          locale="en-GB"
          merchant="Your savings"
          kicker="Add to"
          pickLabel="Goal"
          action="Add"
          layout="wallet"
          tone="light"
          cards={cards}
          resetAfter={0}
          doneText={`${gbp(amount)} saved`}
          note={goals.length > 1 ? 'Tap a card to pick the goal · records money you’ve moved' : 'Records money you’ve moved · nothing is charged'}
          onPay={add}
        />
      </div>
    </div>,
    document.body,
  );
}
