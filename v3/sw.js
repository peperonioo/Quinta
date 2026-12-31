// Quinta 3 offline. build.mjs fills in VERSION and FILES, so any change in the app is a
// new version: it downloads whole in the background, and the open page swaps itself
// for it when nobody is in the middle of anything (install.js).
const VERSION = '3.0.0-1f818e5e', FILES = ["./","manifest.webmanifest","fonts/dm-sans.woff2","fonts/dm-serif-display.woff2","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/icon.svg"];
const SHELL = 'quinta3-' + VERSION, SOUNDS = 'quinta3-sounds';

// V1 lives one folder up and, when it updates, empties every cache it does not know.
// So each visit checks that nothing is missing and fetches what is.
const heal = async () => {
  const c = await caches.open(SHELL);
  await Promise.all(FILES.map(async f => {
    if (await c.match(f)) return;
    const res = await fetch(new Request(f, { cache: 'reload' }));
    // While GitHub is publishing, the page can still be the old one. Kept under this version it would stay for good.
    if (!res.ok || (f === './' && !(await res.clone().text()).includes(VERSION))) throw Error('Not published yet: ' + f);
    await c.put(f, res);
  }));
};
self.addEventListener('install', e => e.waitUntil(heal().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('quinta3-') && k !== SHELL && k !== SOUNDS) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') {
    if (!url.href.startsWith(self.registration.scope)) return;
    e.waitUntil(heal().catch(() => {}));
    e.respondWith(caches.open(SHELL).then(c => c.match('./')).then(hit => hit || fetch(request)));
    return;
  }
  const sound = url.pathname.includes('/samples/');
  e.respondWith((async () => {
    const c = await caches.open(sound ? SOUNDS : SHELL), hit = await c.match(request, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(request);
    if (res.ok && res.status === 200) c.put(request, res.clone()).catch(() => {});
    return res;
  })());
});
