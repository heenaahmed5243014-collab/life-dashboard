// Clean up your inbox, one sender at a time: swipe left to unsubscribe and clear their emails,
// swipe right to keep them. Newsletters and the noisiest senders come first.
import { useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { useToast } from '../toast';
import { connectOutlook, listSenders, tidySender, unsubscribeSender, useMailStatus, type Sender } from '../outlook';

const KEPT = 'ld:cleanup-kept';
const readKept = (): string[] => { try { return JSON.parse(localStorage.getItem(KEPT) ?? '[]'); } catch { return []; } };
const key = (s: Sender) => s.account + '|' + s.address;

function Card({ s, top, many, onSwipe }: { s: Sender; top: boolean; many: boolean; onSwipe: (dir: 'left' | 'right') => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-14, 14]);
  const clear = useTransform(x, [-120, -30], [1, 0]);
  const keep = useTransform(x, [30, 120], [0, 1]);
  const fly = (dir: 'left' | 'right') => { animate(x, dir === 'left' ? -500 : 500, { duration: 0.3, ease: [0.4, 0, 0.2, 1] }); setTimeout(() => onSwipe(dir), 220); };
  return (
    <motion.div
      className="swipe-card"
      style={{ x, rotate, zIndex: top ? 2 : 1 }}
      initial={{ scale: top ? 1 : 0.95, y: top ? 0 : 10, opacity: 0 }}
      animate={{ scale: top ? 1 : 0.95, y: top ? 0 : 10, opacity: 1 }}
      drag={top ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={(_, i) => { if (i.offset.x < -110 || i.velocity.x < -600) fly('left'); else if (i.offset.x > 110 || i.velocity.x > 600) fly('right'); }}
    >
      <motion.span className="swipe-tag clear" style={{ opacity: clear }}>Unsubscribe</motion.span>
      <motion.span className="swipe-tag keep" style={{ opacity: keep }}>Keep</motion.span>
      <div className="swipe-initial" aria-hidden="true">{(s.name.trim()[0] ?? '?').toUpperCase()}</div>
      <b className="swipe-name">{s.name}</b>
      <small className="swipe-addr">{s.address}</small>
      <div className="swipe-count"><strong>{s.count}</strong> email{s.count === 1 ? '' : 's'} in 30 days{s.unread ? ` · ${s.unread} unread` : ''}</div>
      {s.subject && <p className="swipe-subject">“{s.subject}”</p>}
      {many && <small className="swipe-acct">to {s.account}</small>}
      {top && (
        <div className="swipe-btns">
          <button type="button" className="swipe-btn no" aria-label={`Unsubscribe from ${s.name} and clear their emails`} onClick={() => fly('left')}>✕</button>
          <button type="button" className="swipe-btn yes" aria-label={`Keep ${s.name}`} onClick={() => fly('right')}>♥</button>
        </div>
      )}
    </motion.div>
  );
}

export default function InboxCleanup() {
  const mail = useMailStatus();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Sender[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [needSignIn, setNeedSignIn] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<{ name: string; url: string }[]>([]);
  const many = (mail.accounts?.length ?? 0) > 1;
  if (!mail.connected) return null;

  const load = async () => {
    setLoading(true);
    try {
      const r = await listSenders();
      const kept = new Set(readKept());
      setList(r.senders.filter((s) => !kept.has(key(s))));
      setNeedSignIn(r.reconnect);
    } catch (e) { toast({ message: (e as Error).message }); }
    setLoading(false);
  };

  const swipe = (s: Sender, dir: 'left' | 'right') => {
    setList((l) => (l ?? []).filter((x) => key(x) !== key(s)));
    if (dir === 'right') { try { localStorage.setItem(KEPT, JSON.stringify([...readKept(), key(s)].slice(-500))); } catch { /* private mode */ } return; }
    void (async () => {
      try {
        const [u, t] = await Promise.all([unsubscribeSender(s), tidySender(s)]);
        if (u.reconnect || t.reconnect) { toast({ message: 'Sign in to that inbox again first (⋯ menu, Sign in).' }); return; }
        if (u.open) setConfirm((c) => [...c, { name: s.name, url: u.open! }]);
        toast({ message: `${s.name}: ${u.done ? 'unsubscribed' : u.open ? 'tap below to finish unsubscribing' : 'no unsubscribe link'}, ${t.moved ?? 0} cleared` });
      } catch (e) { toast({ message: (e as Error).message }); }
    })();
  };

  const deck = (list ?? []).slice(0, 2);
  return (
    <div className="cleanup">
      <button type="button" className="cleanup-head" aria-expanded={open} onClick={() => { const next = !open; setOpen(next); if (next && !list) void load(); }}>
        <span><b>🧹 Clean up inbox</b><small>Swipe left to unsubscribe, right to keep.</small></span>
        <i aria-hidden="true">{open ? '−' : '+'}</i>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="cleanup-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            {needSignIn.length > 0 && (
              <p className="note cleanup-note">Sign in again to {needSignIn.join(' and ')} to allow clearing. <button type="button" className="link-btn" onClick={() => connectOutlook().catch((e) => toast({ message: (e as Error).message }))}>Sign in</button></p>
            )}
            {loading && <p className="note">Looking through the last 30 days…</p>}
            {!loading && list && (
              <div className="swipe-deck">
                {deck.length ? deck.slice().reverse().map((s) => <Card key={key(s)} s={s} top={s === deck[0]} many={many} onSwipe={(d) => swipe(s, d)} />)
                  : <div className="swipe-done"><b>All done ✨</b><small>No more senders to sort.</small></div>}
              </div>
            )}
            {!loading && list && list.length > 0 && <small className="swipe-left">{list.length} to go</small>}
            {confirm.length > 0 && (
              <div className="swipe-confirm">
                <small>Finish unsubscribing on their page:</small>
                {confirm.map((c) => <a key={c.url} href={c.url} target="_blank" rel="noopener noreferrer" onClick={() => setConfirm((x) => x.filter((y) => y.url !== c.url))}>{c.name} →</a>)}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
