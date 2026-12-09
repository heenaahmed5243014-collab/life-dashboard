// Connect Clue: Clue writes period days to Apple Health, and an iPhone Shortcut sends them here
// once a day. Uses the same private link code as steps. Also lists past periods.
import { useEffect, useState } from 'react';
import { useStore } from '../store';
import Header from '../components/Header';
import { useToast } from '../toast';
import { today, shortDate } from '../dates';
import { cycleInfo } from '../cycle';

const SB_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://your-project.supabase.co';
const SB_KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? 'your-publishable-key';

function Copy({ label, value }: { label: string; value: string }) {
  const toast = useToast();
  return (
    <div className="copy-row">
      <span className="eyebrow">{label}</span>
      <code className="copy-value">{value}</code>
      <button type="button" className="btn small"
        onClick={() => navigator.clipboard?.writeText(value).then(() => toast({ message: `${label} copied` }), () => toast({ message: 'Couldn’t copy. Press and hold the text instead.' }))}>
        Copy
      </button>
    </div>
  );
}

export default function CycleScreen() {
  const store = useStore();
  const [code, setCode] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const now = today();
  const c = cycleInfo(store.periods.map((p) => p.day), now);
  const fromHealth = store.periods.filter((p) => p.source === 'apple health').length;

  useEffect(() => {
    store.stepLink(false).then(setCode, () => setProblem('Couldn’t load your link code. Check your connection.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <Header title="Cycle from Clue" />
      <main className="page page-form steps-setup">
        <p className="sub">
          Clue doesn’t let other apps read its data directly, but it can write your period days into Apple Health. A Shortcut then sends them here once a day.
          {fromHealth ? ` ${fromHealth} period days have come in from Health so far.` : ''}
        </p>
        {!store.periodsReady && <p className="note warn-text">Your database needs update 20 first.</p>}
        {problem && <p className="note warn-text">{problem}</p>}

        {c.periods.length > 0 && (
          <section className="card stack">
            <div className="between"><span className="eyebrow">Recent periods</span><span className="count">avg cycle {c.cycleLen} days{c.measured ? '' : ' (guess)'}</span></div>
            <ul className="cycle-list">
              {[...c.periods].reverse().slice(0, 8).map((p, i, arr) => {
                const prev = arr[i + 1];
                return (
                  <li key={p.start}>
                    <span>{shortDate(p.start)}</span>
                    <span className="note">{p.days} day{p.days === 1 ? '' : 's'}{prev ? ` · ${Math.round((Date.parse(p.start) - Date.parse(prev.start)) / 864e5)}-day cycle` : ''}</span>
                  </li>
                );
              })}
            </ul>
            <p className="note">Estimates from your own dates, not medical advice.</p>
          </section>
        )}

        <section className="card stack">
          <span className="eyebrow">Step 1 · Let Clue write to Health</span>
          <ol className="steps-list">
            <li>Open <b>Clue</b> → your profile or <b>Settings</b> → <b>Apple Health</b> (it may be under <b>Connected apps</b> or <b>Integrations</b>). Turn it on and allow Clue to <b>write Menstruation</b>.</li>
            <li>Open the <b>Health</b> app → <b>Browse</b> → <b>Cycle Tracking</b>. Your Clue period days should show there. If they don’t, the Shortcut has nothing to send.</li>
          </ol>
        </section>

        <section className="card stack">
          <span className="eyebrow">You’ll paste these 3 things</span>
          <Copy label="Web address" value={`${SB_URL}/rest/v1/rpc/log_period`} />
          <Copy label="Key" value={SB_KEY} />
          {code ? <Copy label="Your link code" value={code} /> : !problem && <p className="note">Loading your link code…</p>}
          <p className="note">It’s the same link code as your steps. It can only save steps and period days.</p>
        </section>

        <section className="card stack">
          <span className="eyebrow">Step 2 · Make the “Send period” shortcut (about 5 minutes, once)</span>
          <ol className="steps-list">
            <li>Open <b>Shortcuts</b> → <b>+</b>. Call it <b>Send period</b>.</li>
            <li>Add <b>Find Health Samples</b>. Type: <b>Menstruation</b>. Tap <b>Add Filter</b> so it says <b>Start Date is in the last 12 months</b>. Leave Limit off.</li>
            <li>Add <b>Repeat with Each</b> (it uses the Health Samples). Inside it, add <b>Format Date</b>: choose <b>Repeat Item</b>, then Date Format <b>Custom</b> and type <b>yyyy-MM-dd</b>.</li>
            <li>After <b>End Repeat</b>, add <b>Combine Text</b> with <b>Repeat Results</b>, separated by <b>Comma</b>.</li>
            <li>Add <b>Get Contents of URL</b>. Paste the <b>web address</b>. Tap the arrow to show more:
              <ul>
                <li>Method: <b>POST</b></li>
                <li>Headers: <b>apikey</b> = paste the <b>key</b>, and <b>Content-Type</b> = <b>application/json</b></li>
                <li>Request Body: <b>JSON</b>. <b>Text</b> field <b>p_token</b> = paste <b>your link code</b>. <b>Text</b> field <b>p_days</b> = pick <b>Combined Text</b>.</li>
              </ul>
            </li>
            <li>Tap the shortcut once to test it. It should say something like “Saved 42 period days”. Come back here and pull down to refresh.</li>
          </ol>
          <span className="eyebrow">Step 3 · Run it every night</span>
          <ol className="steps-list">
            <li>Open your <b>10:30 pm</b> steps automation, add another <b>Run Shortcut</b> under the first one and pick <b>Send period</b>. Or make a new <b>Time of Day</b> automation with <b>Run Immediately</b>.</li>
          </ol>
          <p className="note">The first run asks to allow access to Menstruation in Health. Tap <b>Allow</b>. Days you delete in Clue disappear here on the next run. Days you tap in on the Cycle card are always kept.</p>
        </section>
      </main>
    </>
  );
}
