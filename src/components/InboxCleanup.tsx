// Clean up your inbox: who emails you most (newsletters first), with Unsubscribe, Archive all and Move to a folder.
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useToast } from '../toast';
import { connectOutlook, listSenders, tidySender, unsubscribeSender, useMailStatus, type Sender } from '../outlook';

const SIGN_IN = 'Sign in to that inbox again to allow tidying (⋯ menu, Sign in).';

export default function InboxCleanup() {
  const mail = useMailStatus();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Sender[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [needSignIn, setNeedSignIn] = useState<string[]>([]);
  const many = (mail.accounts?.length ?? 0) > 1;
  if (!mail.connected) return null;

  const load = async () => {
    setLoading(true);
    try { const r = await listSenders(); setList(r.senders); setNeedSignIn(r.reconnect); }
    catch (e) { toast({ message: (e as Error).message }); }
    setLoading(false);
  };
  const key = (s: Sender) => s.account + '|' + s.address;
  const drop = (s: Sender) => setList((l) => (l ?? []).filter((x) => key(x) !== key(s)));
  const run = async (s: Sender, what: 'unsub' | 'archive' | 'folder') => {
    let folder: string | undefined;
    if (what === 'folder') { folder = prompt(`Move every email from ${s.name} into which folder?`, 'Newsletters')?.trim(); if (!folder) return; }
    setBusy(key(s) + what);
    try {
      if (what === 'unsub') {
        const r = await unsubscribeSender(s);
        if (r.reconnect) toast({ message: SIGN_IN });
        else if (r.done) { toast({ message: `Unsubscribed from ${s.name}` }); }
        else if (r.open) { window.open(r.open, '_blank', 'noopener'); toast({ message: `Opened ${s.name}'s unsubscribe page` }); }
        else toast({ message: `${s.name} has no unsubscribe link. Try Archive all instead.` });
      } else {
        const r = await tidySender(s, folder);
        if (r.reconnect) toast({ message: SIGN_IN });
        else { toast({ message: `${r.moved ?? 0} email${r.moved === 1 ? '' : 's'} from ${s.name} moved to ${folder ?? 'Archive'}` }); drop(s); }
      }
    } catch (e) { toast({ message: (e as Error).message }); }
    setBusy(null);
  };

  return (
    <div className="cleanup">
      <button type="button" className="cleanup-head" aria-expanded={open} onClick={() => { const next = !open; setOpen(next); if (next && !list) void load(); }}>
        <span><b>🧹 Clean up inbox</b><small>Who emails you most, newsletters first. Unsubscribe or clear them in one tap.</small></span>
        <i aria-hidden="true">{open ? '−' : '+'}</i>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="cleanup-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            {needSignIn.length > 0 && (
              <p className="note cleanup-note">{needSignIn.join(' and ')} need{needSignIn.length === 1 ? 's' : ''} you to sign in again to allow tidying. <button type="button" className="link-btn" onClick={() => connectOutlook().catch((e) => toast({ message: (e as Error).message }))}>Sign in</button></p>
            )}
            {loading && <p className="note">Looking through the last 30 days…</p>}
            {!loading && list && !list.length && !needSignIn.length && <p className="note">Nothing to clear. Your inbox is tidy.</p>}
            {!loading && list && list.length > 0 && (
              <ul className="cleanup-list">
                <AnimatePresence initial={false}>
                  {list.map((s) => (
                    <motion.li key={key(s)} layout exit={{ opacity: 0, x: 40, height: 0 }} transition={{ duration: 0.25 }}>
                      <div className="cleanup-who">
                        <b>{s.name}</b>
                        <small>{s.count} email{s.count === 1 ? '' : 's'}{s.unread ? ` · ${s.unread} unread` : ''}{s.bulk ? ' · newsletter' : ''}{many ? ` · ${s.account}` : ''}</small>
                      </div>
                      <div className="cleanup-acts">
                        <button type="button" className="btn small" disabled={!!busy} onClick={() => run(s, 'unsub')}>{busy === key(s) + 'unsub' ? '…' : 'Unsubscribe'}</button>
                        <button type="button" className="btn small" disabled={!!busy} onClick={() => run(s, 'archive')}>{busy === key(s) + 'archive' ? '…' : 'Archive all'}</button>
                        <button type="button" className="btn small ghost" aria-label={`Move ${s.name}'s emails to a folder`} disabled={!!busy} onClick={() => run(s, 'folder')}>{busy === key(s) + 'folder' ? '…' : 'Move…'}</button>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
            {!loading && list && <button type="button" className="link-btn" onClick={load}>Refresh list</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
