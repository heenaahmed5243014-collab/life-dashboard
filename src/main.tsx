import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { installLayout } from './layout';
import { installPickerHelper } from './pickers';

installPickerHelper();
installLayout();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Keep the app itself on the phone so it opens with no signal (live site only).
// Tapping the morning debrief notification opens the debrief.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    if ((e.data as { type?: string })?.type === 'open-debrief') dispatchEvent(new Event('ld:open-debrief'));
  });
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline opening just won't be available */
    });
  });
}

// Pick up a new version without the user having to force-quit the app: when it opens or comes
// back to the front, look at the live page, and if it loads a different build, reload once.
if (import.meta.env.PROD) {
  const current = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')?.getAttribute('src') ?? '';
  const check = async () => {
    if (!current || !navigator.onLine) return;
    try {
      const html = await (await fetch('/', { cache: 'no-store' })).text();
      const live = /\/assets\/index-[\w-]+\.js/.exec(html)?.[0];
      if (!live || current.endsWith(live)) return;
      if (sessionStorage.getItem('ld:reloaded-for') === live) return; // never loop
      sessionStorage.setItem('ld:reloaded-for', live);
      location.reload();
    } catch { /* offline or blocked: try again next time */ }
  };
  addEventListener('load', () => void check());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check(); });
}
