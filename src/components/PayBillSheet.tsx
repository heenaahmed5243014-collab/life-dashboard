// "Pay" sheet for a bill on the Money screen, using the liquid-glass checkout.
// The card form is only for the look: what is typed there is never kept or sent anywhere, and
// no money moves. Paying marks the bill as paid for that due date by logging it in your spending.
import { createPortal } from 'react-dom';
import { LiquidCheckout, type LiquidWalletCard } from '@/components/ui/liquid-glass-checkout';
import { useStore } from '../store';
import { useToast } from '../toast';
import { shortDate, today, type Day } from '../dates';
import type { Bill } from '../types';

// Just names for where the money comes from: no card numbers are kept.
const WALLET: LiquidWalletCard[] = [
  { id: 'current', label: 'Current account', theme: 'sky', brand: 'DEBIT', last4: '••••', holder: 'Me', expiry: '' },
  { id: 'credit', label: 'Credit card', theme: 'deep', brand: 'CREDIT', last4: '••••', holder: 'Me', expiry: '' },
  { id: 'business', label: 'Business account', theme: 'glass', brand: 'MIHV', last4: '••••', holder: 'Made in Heaven', expiry: '' },
];

export const billPaidKey = (bill: Bill, day: Day) => `bill:${bill.id}:${day}`;

export default function PayBillSheet({ bill, day, onClose }: { bill: Bill; day: Day; onClose: () => void }) {
  const store = useStore();
  const toast = useToast();

  const pay = (details: { method: string; card?: LiquidWalletCard }) => {
    const from = details.card?.label ?? 'card'; // card details typed in the form are never kept or sent
    const added = store.addSpends([{
      day: today(),
      amount: bill.amount,
      category: 'bills',
      note: `${bill.name} (due ${shortDate(day)}) · ${from}`.slice(0, 120),
      source: 'manual',
      import_key: billPaidKey(bill, day),
    }]);
    if (!added.length) throw new Error('Already marked as paid.');
    window.setTimeout(() => {
      toast({ message: `${bill.name} marked as paid`, undo: () => added.forEach((s) => store.deleteSpend(s.id)) });
      onClose();
    }, 1800);
  };

  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet pay-sheet" role="dialog" aria-modal="true" aria-label={`Pay ${bill.name}`}>
        <div className="sheet-head"><div><span className="pay-kicker">Nimbus UI</span><h2 className="sheet-title">Liquid checkout</h2></div><button type="button" className="link-btn" onClick={onClose}>Close</button></div>
        <LiquidCheckout
          amount={bill.amount}
          currency="GBP"
          locale="en-GB"
          merchant={`${bill.name} · due ${day === today() ? 'today' : shortDate(day)}`}
          layout="form"
          tone="light"
          cards={WALLET}
          resetAfter={0}
          note="Nothing is charged or saved · this marks the bill paid"
          onPay={pay}
        />
      </div>
    </div>,
    document.body,
  );
}
