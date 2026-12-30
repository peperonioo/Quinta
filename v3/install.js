// Offline and tidy-up. Only runs in the built app: build.mjs adds it.
if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', async () => {
  try {
    await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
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
  } catch {}
});
