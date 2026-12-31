// Offline, updates and tidy-up. Only runs in the built app: build.mjs adds it.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // A new version shows itself when you open the app, or come back to it. Once you have touched
  // anything it waits for the next time: the chords are saved, but a reload would cut the sound.
  const mine = document.documentElement.dataset.version;
  let due = false, touched = false, worker = null;
  const swap = () => { if (due && !touched && !document.hidden && !Quinta.busy()) location.reload(); };
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { touched = true; }, true);
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.quinta3 && e.data.quinta3 !== mine) { due = true; swap(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; touched = false; swap(); worker?.update().catch(() => {}); });

  addEventListener('load', async () => { try {
    worker = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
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
