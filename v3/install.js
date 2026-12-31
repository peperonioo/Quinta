// Offline, updates and tidy-up. Only runs in the built app: build.mjs adds it.
import * as Sound from './sound.js';
import { busy } from './app.js';

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // A new version shows itself when you open the app, or come back to it. Once you have touched
  // anything it waits for the next time: the chords are saved, but a reload would cut the sound.
  const mine = document.documentElement.dataset.version;
  let due = '', touched = false, worker = null;
  const swap = () => {
    if (!due || touched || document.hidden || busy()) return;
    try { if (sessionStorage.quinta3 === due) return; sessionStorage.quinta3 = due; } catch { return; }          // once per version: never a loop
    location.reload();
  };
  // The worker keeps one copy of the app, so its name says which version is in charge. Reading it
  // beats asking the worker: a question at the wrong moment keeps the old one from stepping down.
  const look = async () => {
    const w = navigator.serviceWorker.controller;
    if (w && w.state !== 'activated') { w.addEventListener('statechange', look, { once: true }); return; }      // still clearing the old copy away
    const kept = (await caches.keys()).filter(k => /^quinta3-\d/.test(k));
    if (kept.length === 1 && kept[0] !== 'quinta3-' + mine) { due = kept[0]; swap(); }
  };
  // By hand, because left alone the browser puts this off for as long as sounds are downloading.
  // And a sound asked for just as the old worker steps down wakes it again, with the new one left
  // waiting behind it: a word to the new one settles it.
  const ask = () => {
    look();
    worker?.update().then(() => { for (const ms of [1000, 3000, 8000]) setTimeout(() => worker.waiting?.postMessage('go'), ms); }).catch(() => {});
  };
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { touched = true; }, true);
  navigator.serviceWorker.addEventListener('controllerchange', look);
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; touched = false; ask(); });

  addEventListener('load', async () => { try {
    worker = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    ask();
    await navigator.serviceWorker.ready;
    // Both instruments stay on the phone, for the rehearsal room without signal.
    if (!navigator.connection?.saveData) setTimeout(() => { Sound.keep('guitar'); Sound.keep('piano'); }, 4000);
    // On the very first visit V1's worker may still be the one serving this folder, and it
    // files whatever page it serves as its own offline copy. Give V1 its page back.
    for (const k of await caches.keys()) {
      if (!k.startsWith('efc-v')) continue;
      const c = await caches.open(k), own = new URL('../index.html', location.href).href, kept = await c.match(own);
      if (kept && (await kept.text()).includes('id="quinta-3"')) { const r = await fetch(own, { cache: 'reload' }); if (r.ok) await c.put(own, r); }
    }
  } catch {} });
}
