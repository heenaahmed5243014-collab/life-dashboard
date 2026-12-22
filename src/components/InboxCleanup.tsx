// Sort your inbox one email at a time: swipe left to archive it, right to keep it.
// Newsletters get an Unsubscribe button on their card.
import { useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { useToast } from '../toast';
import { connectOutlook, listEmails, moveEmail, unsubscribeEmail, useMailStatus, type Mail } from '../outlook';

const KEPT = 'ld:cleanup-kept-mail';
const readKept = (): string[] => { try { return JSON.parse(localStorage.getItem(KEPT) ?? '[]'); } catch { return []; } };
const key = (m: Mail) => m.id;
const when = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? '' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); };

function Card({ s, top, many, onSwipe, onUnsub }: { s: Mail; top: boolean; many: boolean; onSwipe: (dir: 'left' | 'right') => void; onUnsub: () => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-14, 14]);
  const clear = useTransform(x, [-120, -30], [1, 0]);
  const keep = useTransform(x, [30, 120], [0, 1]);
  const fly = (dir: 'left' | 'right') => { animate(x, dir === 'left' ? -500 : 500, { duration: 0.3, ease: [0.4, 0, 0.2, 1] }); setTimeout(() => onSwipe(dir), 220); };
  return (
    <motion.div
      className="swipe-card mail"
      style={{ x, rotate, zIndex: top ? 2 : 1 }}
      initial={{ scale: top ? 1 : 0.95, y: top ? 0 : 10, opacity: 0 }}
      animate={{ scale: top ? 1 : 0.95, y: top ? 0 : 10, opacity: 1 }}
      drag={top ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={(_, i) => { if (i.offset.x < -110 || i.velocity.x < -600) fly('left'); else if (i.offset.x > 110 || i.velocity.x > 600) fly('right'); }}
    >
      <motion.span className="swipe-tag clear" style={{ opacity: clear }}>Archive</motion.span>
      <motion.span className="swipe-tag keep" style={{ opacity: keep }}>Keep</motion.span>
      <div className="swipe-from">
        <div className="swipe-initial" aria-hidden="true">{(s.from.trim()[0] ?? '?').toUpperCase()}</div>
        <div className="swipe-from-text">
          <b className="swipe-name">{s.unread && <i className="swipe-dot" aria-label="Unread" />}{s.from}</b>
          <small className="swipe-addr">{when(s.at)}{many ? ` · to ${s.account}` : ''}</small>
        </div>
      </div>
      <b className="swipe-mail-subject">{s.subject}</b>
      <p className="swipe-preview">{s.preview}</p>
      {top && (
        <div className="swipe-btns">
          <button type="button" className="swipe-btn no" aria-label="Archive this email" onClick={() => fly('left')}>✕</button>
          {s.bulk && <button type="button" className="swipe-unsub" onClick={onUnsub}>Unsubscribe</button>}
          <button type="button" className="swipe-btn yes" aria-label="Keep this email" onClick={() => fly('right')}>♥</button>
        </div>
      )}
    </motion.div>
  );
}

export default function InboxCleanup() {
  const mail = useMailStatus();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Mail[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [needSignIn, setNeedSignIn] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<{ name: string; url: string }[]>([]);
  const many = (mail.accounts?.length ?? 0) > 1;
  if (!mail.connected) return null;

  const load = async () => {
    setLoading(true);
    try {
      const r = await listEmails();
      const kept = new Set(readKept());
      setList(r.emails.filter((m) => !kept.has(key(m))));
      setNeedSignIn(r.reconnect);
    } catch (e) { toast({ message: (e as Error).message }); }
    setLoading(false);
  };

  const swipe = (m: Mail, dir: 'left' | 'right') => {
    setList((l) => (l ?? []).filter((x) => key(x) !== key(m)));
    if (dir === 'right') { try { localStorage.setItem(KEPT, JSON.stringify([...readKept(), key(m)].slice(-1000))); } catch { /* private mode */ } return; }
    moveEmail(m).then((r) => { if (r.reconnect) toast({ message: 'Sign in to that inbox again first (⋯ menu, Sign in).' }); })
      .catch((e) => toast({ message: (e as Error).message }));
  };
  const unsub = (m: Mail) => {
    unsubscribeEmail(m).then((u) => {
      if (u.reconnect) toast({ message: 'Sign in to that inbox again first (⋯ menu, Sign in).' });
      else if (u.done) toast({ message: `Unsubscribed from ${m.from}` });
      else if (u.open) { setConfirm((c) => [...c, { name: m.from, url: u.open! }]); toast({ message: `Finish unsubscribing from ${m.from} below` }); }
      else toast({ message: `${m.from} has no unsubscribe link` });
    }).catch((e) => toast({ message: (e as Error).message }));
  };

  const deck = (list ?? []).slice(0, 2);
  return (
    <div className="cleanup">
      <button type="button" className="cleanup-head" aria-expanded={open} onClick={() => { const next = !open; setOpen(next); if (next && !list) void load(); }}>
        <span><b>🧹 Clean up inbox</b><small>One email at a time: swipe left to archive, right to keep.</small></span>
        <i aria-hidden="true">{open ? '−' : '+'}</i>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="cleanup-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            {needSignIn.length > 0 && (
              <p className="note cleanup-note">Sign in again to {needSignIn.join(' and ')} to allow archiving. <button type="button" className="link-btn" onClick={() => connectOutlook().catch((e) => toast({ message: (e as Error).message }))}>Sign in</button></p>
            )}
            {loading && <p className="note">Loading your inbox…</p>}
            {!loading && list && (
              <div className="swipe-deck">
                {deck.length ? deck.slice().reverse().map((s) => <Card key={key(s)} s={s} top={s === deck[0]} many={many} onSwipe={(d) => swipe(s, d)} onUnsub={() => unsub(s)} />)
                  : <div className="swipe-done"><b>All done ✨</b><small>You’ve sorted every email.</small></div>}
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
