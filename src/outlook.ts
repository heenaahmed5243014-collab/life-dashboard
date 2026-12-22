// Outlook mailbox on the Email card: connect once, then new mail is checked whenever you open the app
// (at most every 10 minutes while it's open). Claude adds what needs you and ticks off threads you've replied to.
import { useEffect, useState } from 'react';
import { supabase } from './backend';

const EVENT = 'ld:outlook';
const STATE_KEY = 'ld:outlook-state';
const LAST_KEY = 'ld:outlook-last';
const EVERY_MS = 10 * 60 * 1000;
export interface MailAccount { email: string; last_sync: string | null; reconnect?: boolean }
export interface MailStatus { connected: boolean; accounts?: MailAccount[]; email?: string; last_sync?: string | null; reconnect?: boolean; busy?: boolean; problem?: string }
let status: MailStatus = { connected: false };
const set = (s: MailStatus) => { status = s; dispatchEvent(new Event(EVENT)); };
const redirect = () => `${location.origin}/`;

async function call(body: Record<string, unknown>) {
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  const res = await fetch('/api/outlook', { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const out = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    if (out.error === 'outlook_not_configured') throw new Error('Outlook isn’t set up on the server yet (MS_CLIENT_ID and MS_CLIENT_SECRET in Vercel).');
    if (res.status === 404) throw new Error('Connecting Outlook works on the live app.');
    throw new Error(`Couldn’t reach Outlook${out.detail ? ` (${String(out.detail).slice(0, 100)})` : ''}.`);
  }
  return out;
}

/** Read whether a mailbox is connected (from your account). */
export async function loadMailStatus() {
  if (!supabase) return;
  const { data, error } = await supabase.from('mail_connections').select('email, last_sync').order('created_at');
  if (error) return; // update 19 not run
  const accounts = (data ?? []) as MailAccount[];
  set(accounts.length
    ? { connected: true, accounts, email: accounts.map((a) => a.email).join(' · '), last_sync: accounts.map((a) => a.last_sync ?? '').sort().pop() || null }
    : { connected: false, accounts: [] });
}

export async function connectOutlook() {
  const state = crypto.randomUUID();
  try { sessionStorage.setItem(STATE_KEY, state); } catch { /* ignore */ }
  const { url } = (await call({ action: 'start', redirect: redirect(), state })) as { url: string };
  location.assign(url);
}

/** Coming back from the Microsoft sign-in page: finish connecting. Returns true if it handled the address. */
export async function finishOutlookIfReturning(onDone: () => void): Promise<boolean> {
  const q = new URLSearchParams(location.search);
  const code = q.get('code'), state = q.get('state'), err = q.get('error');
  let expected: string | null = null;
  try { expected = sessionStorage.getItem(STATE_KEY); } catch { /* ignore */ }
  if ((!code && !err) || !state || state !== expected) return false;
  try { sessionStorage.removeItem(STATE_KEY); } catch { /* ignore */ }
  history.replaceState(null, '', location.pathname + '#/');
  if (err) { const why = (q.get('error_description') ?? err).split(/\r?\n/)[0].slice(0, 240); set({ ...status, problem: `Outlook wasn’t connected. Microsoft said: ${why}` }); return true; }
  set({ ...status, busy: true });
  try {
    const r = await call({ action: 'finish', code, redirect: redirect() });
    try { localStorage.setItem(LAST_KEY, String(Date.now())); } catch { /* ignore */ }
    set({ ...(r as unknown as MailStatus), busy: false });
    onDone();
  } catch (e) { set({ connected: false, problem: (e as Error).message }); }
  return true;
}

/** Check for new mail. `force` ignores the 10-minute gap (the Sync button). */
export async function syncMail(onChanged: () => void, force = false) {
  if (!status.connected || status.busy || !navigator.onLine) return;
  let last = 0;
  try { last = Number(localStorage.getItem(LAST_KEY) ?? 0); } catch { /* ignore */ }
  if (!force && Date.now() - last < EVERY_MS) return;
  try { localStorage.setItem(LAST_KEY, String(Date.now())); } catch { /* ignore */ }
  set({ ...status, busy: true, problem: undefined });
  try {
    const r = (await call({ action: 'sync' })) as unknown as MailStatus & { added?: number; updated?: number; closed?: number };
    set({ ...status, ...r, busy: false });
    if (r.added || r.updated || r.closed) onChanged();
    return r;
  } catch (e) { set({ ...status, busy: false, problem: (e as Error).message }); }
}

/** Disconnect one mailbox (by address), or all of them. */
export async function disconnectOutlook(email?: string) {
  const r = await call({ action: 'disconnect', ...(email ? { email } : {}) });
  set({ ...(r as unknown as MailStatus), busy: false });
}

export function useMailStatus(): MailStatus {
  const [s, setS] = useState(status);
  useEffect(() => { const f = () => setS(status); addEventListener(EVENT, f); return () => removeEventListener(EVENT, f); }, []);
  return s;
}

/* ---------- inbox clean-up ---------- */
export interface Sender { account: string; address: string; name: string; count: number; unread: number; latest: string; latestId: string; subject: string; bulk: boolean }
export const listSenders = () => call({ action: 'senders' }) as Promise<{ senders: Sender[]; reconnect: string[] }>;
export const unsubscribeSender = (s: Sender) => call({ action: 'unsubscribe', account: s.account, message: s.latestId }) as Promise<{ done?: boolean; open?: string; none?: boolean; reconnect?: boolean }>;
export const tidySender = (s: Sender, folder?: string) => call({ action: 'tidy', account: s.account, address: s.address, ...(folder ? { folder } : {}) }) as Promise<{ moved?: number; reconnect?: boolean }>;
export interface Mail { account: string; id: string; from: string; address: string; subject: string; preview: string; at: string; unread: boolean; bulk: boolean }
export const listEmails = () => call({ action: 'emails' }) as Promise<{ emails: Mail[]; reconnect: string[] }>;
export const moveEmail = (m: Mail, to: 'archive' | 'deleteditems' = 'archive') => call({ action: 'move', account: m.account, message: m.id, to }) as Promise<{ moved?: number; reconnect?: boolean }>;
export const unsubscribeEmail = (m: Mail) => call({ action: 'unsubscribe', account: m.account, message: m.id }) as Promise<{ done?: boolean; open?: string; none?: boolean; reconnect?: boolean }>;
