// node v3/test.mjs : drives the BUILT app (dist-v3) in Chrome, served the way GitHub Pages
// serves it: V1 at the root, V3 in /v3/, samples shared. CI runs this before publishing.
// One part only: node v3/test.mjs phone
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const asked = [];
function serve() {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/Quinta\//, '/'); if (p.endsWith('/')) p += 'index.html';
    asked.push(p);
    const f = path.join(root, p.startsWith('/v3/') ? p.replace('/v3/', '/dist-v3/') : p);
    fs.readFile(f, (e, b) => { if (s.next && !e && (s.half ? /^\/v3\/sw\.js$/ : /^\/v3\/(index\.html|sw\.js)$/).test(p)) b = String(b).replace(/3\.0\.0-[0-9a-f]{8}/g, s.next);          // as if a new version had been published
      r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : b); });
  });
  return new Promise(ok => s.listen(0, '127.0.0.1', () => ok(s)));
}
const at = s => `http://127.0.0.1:${s.address().port}/Quinta/`, srv = await serve(), BASE = at(srv), URL3 = BASE + 'v3/';
const browser = await chromium.launch({ headless: true, ...(process.env.PW_EXECUTABLE_PATH ? { executablePath: process.env.PW_EXECUTABLE_PATH } : { channel: 'chrome' }) });
let ok = 0; const failed = [];
const check = (who, what, pass, saw = '') => { if (pass) ok++; else { failed.push(`${who}: ${what} ${saw}`); console.log('  FAIL', who, '·', what, saw); } };

// waitForFunction takes any promise for a yes, so what has to be awaited is asked from here
const until = async (p, f, arg, ms = 25000) => { for (const end = Date.now() + ms; ;) { if (await p.evaluate(f, arg).catch(() => false)) return true; if (Date.now() > end) return false; await new Promise(r => setTimeout(r, 200)); } };
const stored = async want => { for (const [name, n] of Object.entries(want)) { const k = (await caches.keys()).find(x => x.startsWith(name) && (name === 'quinta3-sounds') === (x === 'quinta3-sounds')); if (!k || (await (await caches.open(k)).keys()).length < n) return false; } return true; };

async function open(w, h, { touch = false, state, songs, url = URL3, ctx } = {}) {
  const c = ctx || await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await c.newPage(); p.errs = []; p.away = [];
  p.on('pageerror', e => p.errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
  p.on('request', q => { if (/^https?:/.test(q.url()) && !q.url().startsWith(BASE)) p.away.push(q.url()); });
  if (state || songs) await p.addInitScript(([a, b]) => { if (sessionStorage.seen) return; sessionStorage.seen = 1; if (a) localStorage.setItem('quinta3', JSON.stringify(a)); if (b) localStorage.setItem('quinta3:songs', JSON.stringify(b)); }, [state, songs]);
  await p.goto(url); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(350);
  return p;
}
function hands(p, touch, who) {
  const at = async (x, y) => { touch ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); await p.waitForTimeout(90); };
  const tap = async s => {                 // a tap only counts if nothing covers the control
    await p.locator(s).first().waitFor({ timeout: 5000 }).catch(() => {}); const b = await p.locator(s).first().boundingBox(); if (!b) throw Error(`${who}: not on screen: ${s}`);
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    check(who, `nothing covers ${s}`, await p.evaluate(([x, y, s]) => { const e = document.elementFromPoint(x, y); return !!e && (!!e.closest(s) || !!document.querySelector(s)?.contains(e)); }, [x, y, s]));
    await at(x, y);
  };
  const cell = async (ring, pos) => { await at(...await p.evaluate(([r, k]) => { const b = document.getElementById('wheel').getBoundingClientRect(), R = r ? 307 : 428, a = (k * 30 - 90) * Math.PI / 180; return [b.left + (500 + R * Math.cos(a)) / 1000 * b.width, b.top + (500 + R * Math.sin(a)) / 1000 * b.width]; }, [ring, pos])); await p.waitForTimeout(620); };
  const text = s => p.locator(s).first().textContent(), bars = async () => (await p.locator('#chips .name').evaluateAll(e => e.map(x => x.firstChild.textContent))).join();
  const still = async () => { await p.waitForTimeout(120); await p.waitForFunction(() => !deck.getAnimations().some(a => a.playState === 'running'), null, { polling: 80 }); await p.waitForTimeout(80); };      // however slow the machine
  const isOpen = () => p.evaluate(() => document.body.classList.contains('sheet-open')), sheet = async want => { if (touch && await isOpen() !== want && await p.locator('#grab').isVisible()) { await tap('#grab'); await still(); } };
  const clear = async () => { await sheet(true); await tap('#clear'); await still(); };
  const type = async t => { await sheet(true); await p.locator('#typed').fill(t); await p.locator('#typed').press('Enter'); await still(); };
  return { at, tap, cell, text, bars, isOpen, sheet, clear, type };
}

async function flow(touch) {
  const who = touch ? 'phone' : 'desktop', p = await open(touch ? 390 : 1440, touch ? 844 : 820, { touch }), { tap, cell, text, bars, isOpen, sheet, clear, type } = hands(p, touch, who), is = (w, a, b) => check(who, w, a === b, `saw "${a}"`);
  await cell(1, 0); is('Am is A minor', await text('#headline'), 'A minor'); check(who, 'names the other keys', /E minor and D minor also fit/.test(await text('#reason'))); is('the hub shows the chord', await text('#w-hub .big'), 'Am');
  await tap('#next div button:nth-child(2)'); is('D settles it on G major', await text('#headline'), 'G major'); check(who, 'and it is the only one', /The only fit/.test(await text('#reason')));
  await cell(0, 1); is('third chord', await bars(), 'Am,D,G'); await tap('#w-hub [data-q="7"]'); is('the dial changes its type', await bars(), 'Am,D,G7');
  await tap('#chips .x'); is('the X removes it', await bars(), 'Am,D'); await cell(1, 3); is('the tooth of the lens is F♯°', await bars(), 'Am,D,F♯°'); await tap('#chips .x');
  await tap('#flip'); is('the relative key is one tap away', await text('#headline'), 'E minor'); await tap('#flip'); is('and one tap back', await text('#headline'), 'G major'); await tap('#flip');
  if (touch) {
    const h0 = await p.evaluate(() => deck.offsetHeight), g = await p.locator('#grab').boundingBox(), c = await p.context().newCDPSession(p), X = 195, Y = g.y + 11, send = (type, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: X, y }] });
    await send('touchStart', Y); for (let i = 1; i <= 8; i++) { await send('touchMove', Y - i * 18); await p.waitForTimeout(16); } await send('touchEnd'); await p.waitForTimeout(700);
    check(who, 'the sheet follows the finger up', await isOpen() && await p.evaluate(h => deck.offsetHeight > h + 30, h0)); await sheet(false); is('and comes back to its place', await p.evaluate(() => deck.offsetHeight), h0);
  }
  await clear(); is('clear', await bars(), ''); await type('lam fa#m7 Bb'); is('three chords at once, any language', await bars(), 'Am,F♯m7,B♭');
  await sheet(true); await p.locator('#typed').fill('xyz'); await p.locator('#typed').press('Enter'); check(who, 'nonsense is flagged and kept', await p.locator('.bad').count() === 1 && await p.locator('#typed').inputValue() === 'xyz'); await p.locator('#typed').fill('');
  await clear(); await tap('#find'); await p.waitForTimeout(600); for (const [s, f] of [[0, 1], [1, 3], [2, 3], [3, 2], [4, 1], [5, 1]]) await tap(`[data-act=fret][data-s="${s}"][data-f="${f}"]`);
  is('barre F by its notes', await text('.use'), 'Use F'); await tap('[data-act=fret][data-s="0"][data-f="3"]'); is('one note per string', await p.locator('#board circle.d').count(), 6); await tap('[data-act=fret][data-s="0"][data-f="1"]');
  await tap('.use'); await p.waitForTimeout(600); is('F goes in', await bars(), 'F'); await tap('[data-act=inst][data-v=piano]'); is('keyboard', await p.locator('[data-act=pkey]').count(), touch ? 24 : 48);
  await tap('[data-act=inst][data-v=guitar]'); await clear(); await type('Am C');                             // triads: three notes on the thin strings
  const held = () => p.evaluate(() => [...document.querySelectorAll('#board circle.chord')].map(c => { const b = c.getBoundingClientRect(), t = [...document.querySelectorAll('#board .tap')].find(t => { const r = t.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; return x > r.left && x < r.right && y > r.top && y < r.bottom; }); return 6 - t.dataset.s + ':' + t.dataset.f; }).sort().join(' ')), says = async () => (await p.locator('#voicing output').innerText()).slice(0, 7);
  await sheet(false); await tap('#triads'); is('C as a triad', await held(), '1:0 2:1 3:0'); is('names the inversion', await says(), '2nd inv'); await tap('[data-act=shape][data-d="1"]'); is('climbs the neck', await held(), '1:3 2:5 3:5'); check(who, 'root position', /^Root/.test(await says()));
  await tap('[data-act=shape][data-d="-1"]'); await tap('[data-act=shape][data-d="-1"]'); is('back past the first is the highest', await held(), '1:12 2:13 3:12'); await tap('#chips .name'); is('the next chord is a triad too', await held(), '1:0 2:1 3:2');
  await tap('[data-act=inst][data-v=piano]'); check(who, 'no triads button on the piano', !await p.locator('#triads').isVisible()); await tap('[data-act=inst][data-v=guitar]'); await p.reload(); await p.waitForTimeout(400); is('stays on after a return', await p.locator('#triads').getAttribute('aria-pressed'), 'true');
  await tap('#triads'); is('and back to whole chords', await p.locator('#board circle.chord').count(), 5); await tap('#chips li:nth-child(2) .name'); for (let i = 0; i < 3; i++) await tap('[data-act=shape][data-d="1"]'); is('a shape above fret 12 is drawn whole', await held(), '1:12 2:13 3:12 4:10');
  await clear(); await tap('#next div button:nth-child(3)'); is('blues', await text('#headline'), 'A blues'); const plays = () => p.evaluate(() => document.body.classList.contains('playing')); check(who, 'plays', await plays());
  await p.waitForTimeout(2900); is('moves to the second bar', await p.locator('#chips .sel .name').evaluate(e => e.firstChild.textContent), 'D7'); await tap('#play'); check(who, 'stops', !await plays());
  await tap('.round'); await p.waitForTimeout(150); await tap('#latin'); is('Do Re Mi', await bars(), 'La7,Re7,Mi7'); await p.keyboard.press('Escape'); await p.reload(); await p.waitForTimeout(300); is('remembers on return', await bars(), 'La7,Re7,Mi7');
  if (!touch) {
    await tap('.round'); await p.waitForTimeout(150); await tap('#latin'); await p.keyboard.press('Escape'); await clear(); await p.locator('h2').click(); await p.keyboard.type('Dm7'); await p.keyboard.press('Enter'); await p.keyboard.type('g7'); await p.keyboard.press('Enter'); is('just type', await bars(), 'Dm7,G7');
    await p.keyboard.press('Space'); check(who, 'space plays', await plays()); await p.keyboard.press('Space'); await p.keyboard.press('Backspace'); is('backspace removes', await bars(), 'Dm7');
  }
  check(who, 'no errors', !p.errs.length, p.errs.slice(0, 3).join(' | ')); check(who, 'nothing loaded from other sites', !p.away.length, p.away.join()); await p.context().close();
}

async function songs(touch) {
  const who = touch ? 'songs phone' : 'songs desktop', p = await open(touch ? 390 : 1440, touch ? 745 : 820, { touch }), { tap, text, bars, type, clear } = hands(p, touch, who), is = (w, a, b) => check(who, w, a === b, `saw "${a}"`);
  await p.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
  await type('Em C G D'); await tap('.round'); await tap('[data-act=keep]'); is('suggests a name', await p.locator('#naming').inputValue(), 'Em C G D');
  check(who, 'the deck makes room for the keyboard', !touch || !await p.locator('#deck').isVisible()); const evil = '<img src=x onerror=alert(1)> & "La buena"'; await p.locator('#naming').fill(evil); await p.keyboard.press('Enter'); is('the name is only text', await text('.song b'), evil); check(who, 'saved once', await p.locator('[data-act=keep]').count() === 0);
  await tap('[data-act=send]'); await p.waitForTimeout(100); const url = await p.evaluate(() => navigator.clipboard.readText()); is('copies a link', url, 'https://peperonioo.github.io/Quinta/v3/#c=Em,C,G,D&t=92');
  await p.keyboard.press('Escape'); await clear(); await type('Am F'); await tap('.round'); await tap('[data-act=open]'); await p.waitForTimeout(600); is('opens it', await bars(), 'Em,C,G,D');
  await tap('.round'); await tap('[data-act=back]'); await p.waitForTimeout(300); is('and there is a way back', await bars(), 'Am,F');
  await tap('[data-act=forget]'); is('deleted', await p.locator('.song').count(), 0); await tap('[data-act=unforget]'); is('undo', await p.locator('.song').count(), 1);
  await p.keyboard.press('Escape'); await p.reload(); await p.waitForTimeout(300); await tap('.round'); is('still there tomorrow', await text('.song b'), evil); await p.keyboard.press('Escape');
  await p.goto(URL3 + url.split('v3/')[1].replace('t=92', 't=120')); await p.waitForTimeout(500); is('a link opens the song', await bars(), 'Em,C,G,D'); check(who, 'with its tempo', /^120/.test(await text('#bpm'))); check(who, 'and a clean address', !p.url().includes('#c='), p.url());
  await p.goto(URL3 + '#c=Em,%3Cscript%3E'); await p.waitForTimeout(300); is('a broken link changes nothing', await bars(), 'Em,C,G,D');
  // every chord Quinta can name survives the trip through a link
  const lost = await p.evaluate(() => { const bad = []; for (const q in Theory.Q) for (let r = 0; r < 12; r++) { const c = Theory.parse(decodeURIComponent(encodeURIComponent(Theory.rootName({ root: r, q }, null) + Theory.Q[q].suf))); if (!c || c.root !== r || c.q !== q) bad.push(r + q); } return bad; });
  check(who, 'every chord survives a link', !lost.length, lost.join()); check(who, 'no errors', !p.errs.length, p.errs.join(' | ')); await p.context().close();
}

async function sizes() {
  const prog = { chords: [{ root: 4, q: 'min' }, { root: 0, q: 'maj' }, { root: 7, q: 'maj' }, { root: 2, q: 'maj' }], sel: 3 }, long = { chords: [{ root: 8, q: 'min' }], sel: 0, latin: true, triads: true };
  const jobs = [[1920, 1080], [1512, 830], [1440, 820], [1280, 720], [1024, 768], [1000, 620], [756, 830], [900, 950], [590, 800], [820, 1180, 1], [844, 390, 1], [440, 956, 1], [402, 874, 1], [402, 715, 1], [390, 664, 1], [375, 620, 1], [360, 640, 1]].flatMap(([w, h, touch]) => [null, prog, long].map(state => async () => {
    const who = `${w}×${h} ${state === long ? 'long names' : state ? 'playing' : 'start'}`, p = await open(w, h, { touch: !!touch, state });
    if (state === long) { await p.addStyleTag({ content: `:root { --ui: 'Quinta Signs', Verdana, 'DejaVu Sans' !important; }` }); await p.evaluate(() => dispatchEvent(new Event('resize'))); await p.waitForTimeout(700); }      // a typeface wider than Apple's, as on some Androids and on GitHub
    const r = await p.evaluate(() => {
      const box = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }, d = box('#deck'), over = [];
      for (const s of ['.disc', '#next', '#headline', '#notes']) { const b = box(s); if (b && b.height && b.bottom > d.top + 1 && b.right > d.left && b.left < d.right) over.push(s); if (b && (b.top < 0 || b.left < -1 || b.right > innerWidth + 1)) over.push(s + ' off screen'); }
      const b = box('#board'), n = document.querySelector('.disc').getBoundingClientRect(), t = box('#headline');
      if (t && innerWidth < 600 && t.bottom > n.top) over.push('title on circle');
      const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, f = box('#flip'), logo = document.querySelector('.brand');
      for (const s of ['#headline', '#reason', '#notes', '#caption', 'header .round', '.disc', '#deck']) { let b = box(s); if (s === '#headline' && b) { const r = document.createRange(); r.selectNodeContents(document.querySelector(s)); const x = r.getBoundingClientRect(); b = { left: x.left, right: x.right, top: b.top, bottom: b.bottom }; } if (hit(f, b)) over.push('relative key on ' + s); if (s === '#headline' && getComputedStyle(logo).visibility !== 'hidden' && hit(b, logo.getBoundingClientRect())) over.push('title on logo'); }
      if (f && (f.right > innerWidth || f.left < 0)) over.push('relative key off screen');
      const row = [...document.querySelectorAll('.line, .more > *, .tools > *')].filter(e => e.getClientRects().length && getComputedStyle(e.closest('.more') || e).visibility !== 'hidden' && !(innerWidth < 1000 && e.closest('.more'))), words = [...document.querySelectorAll('.tools :is(button, output)')].filter(e => e.scrollWidth > e.clientWidth + 1);
      row.forEach((a, i) => { const r = a.getBoundingClientRect(); if (r.right > d.right - 8 || r.left < d.left + 8) over.push((a.id || a.className) + ' out of the deck'); row.slice(i + 1).forEach(b => { if (hit(r, b.getBoundingClientRect())) over.push(`${a.id || a.className} on ${b.id || b.className}`); }); });
      words.forEach(e => over.push('words cut: ' + e.textContent)); const field = box('.more .field'); if (innerWidth >= 1000 && field && field.width < 110) over.push('no room to type: ' + Math.round(field.width));
      return { over, flip: !!f, lines: Math.round(document.querySelector('#reason').getBoundingClientRect().height / 19), side: document.documentElement.scrollWidth > innerWidth, neck: b ? b.bottom <= innerHeight + 1 : null, under: innerHeight - (document.querySelector('.field')?.getBoundingClientRect().bottom ?? 0), low: innerHeight - Math.max(...[...document.querySelectorAll('#board .d')].map(e => e.getBoundingClientRect().bottom)) };
    });
    check(who, 'nothing on top of anything', !r.over.length, r.over.join()); check(who, 'no sideways scroll', !r.side); check(who, 'relative key only with an answer', r.flip === !!state);
    if (state && !touch && w >= 1000) check(who, 'the Dock does not cover the last string', r.low >= 60, Math.round(r.low) + 'px');
    if (!state && !touch && w >= 600) check(who, 'the Dock does not cover the field', r.under >= 72, Math.round(r.under) + 'px');
    if (state && touch && w < 600) check(who, 'the sentence takes one line', r.lines === 1, r.lines);
    if (state && h >= 660) check(who, 'neck in view without pulling', r.neck === true);
    await p.context().close();
  }));
  await Promise.all(Array.from({ length: 9 }, async () => { while (jobs.length) await jobs.shift()(); }));      // nine windows at a time: GitHub's machine is small
}

async function typing() {                 // a keyboard is simulated by shrinking what can be seen
  const who = 'typing', p = await open(402, 715, { touch: true, state: { chords: [{ root: 9, q: 'min' }], sel: 0 } }), { tap, sheet, text } = hands(p, true, who);
  await sheet(true); await tap('#typed'); await p.waitForTimeout(80);
  const before = await p.evaluate(() => { const f = document.querySelector('.field').getBoundingClientRect(), n = document.getElementById('notes').getBoundingClientRect(); return { bottom: innerHeight - f.bottom, notes: n.bottom > 0 && n.bottom < f.top, focus: document.activeElement.id }; });
  check(who, 'the field waits above the keyboard', before.bottom > 715 * .4, before.bottom); check(who, 'the scale stays in view', before.notes); check(who, 'and has the focus', before.focus === 'typed', before.focus);
  await p.locator('#typed').fill('D'); await p.keyboard.press('Enter'); await p.waitForTimeout(700); check(who, 'and the sheet comes down', !await p.evaluate(() => document.body.classList.contains('sheet-open'))); check(who, 'after Enter all is back', await p.evaluate(() => !document.body.classList.contains('typing')) && await text('#headline') === 'G major'); await p.context().close();
}

async function sound() {
  const c = await browser.newContext({ viewport: { width: 1280, height: 720 } }); await c.addInitScript(() => { const go = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...a) { if (to === this.context.destination) { window.meter = this.context.createAnalyser(); meter.fftSize = 32768; go.call(this, meter); } return go.call(this, to, ...a); }; });
  const p = await open(1280, 720, { ctx: c }), who = 'sound'; await p.waitForTimeout(900);
  const r = await p.evaluate(async () => { const n = { piano: 0, guitar: 0 }, S = { piano: ['C2', 'Ds2', 'Fs2', 'A2', 'C3', 'Ds3', 'Fs3', 'A3', 'C4', 'Ds4', 'Fs4', 'A4', 'C5', 'Ds5', 'Fs5', 'A5', 'C6'], guitar: ['E2', 'Fs2', 'A2', 'B2', 'Cs3', 'D3', 'Fs3', 'G3', 'B3', 'Cs4', 'E4', 'Fs4', 'A4', 'B4', 'Cs5', 'D5', 'E5'] }; for (const i in S) for (const f of S[i]) if ((await fetch(`../samples/${i}/${f}.mp3`)).ok) n[i]++; return n; });
  check(who, 'every real sample is there', r.piano === 17 && r.guitar === 17, JSON.stringify(r)); check(who, 'guitar is loaded before the first tap', asked.some(a => a.includes('/samples/guitar/')));
  await p.mouse.click(5, 300); await p.locator('#typed').fill('E'); await p.locator('#typed').press('Enter'); await p.waitForTimeout(700);
  const peak = await p.evaluate(() => { const d = new Float32Array(32768); meter.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)); }); check(who, 'a full chord is heard and is not loud', peak > .05 && peak < .45, peak.toFixed(2)); await p.context().close();
}

async function offline() {                // on a server of its own, because it switches it off
  const net = await serve(), BASE = at(net), URL3 = BASE + 'v3/', who = 'offline', ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const v1 = await ctx.newPage(); await v1.goto(BASE); await v1.evaluate(() => navigator.serviceWorker.ready); await v1.waitForTimeout(500); await v1.goto(BASE); await v1.waitForTimeout(300);
  const names = () => v1.evaluate(() => caches.keys());
  check(who, 'V1 is installed first', (await names()).some(k => k.startsWith('efc-v')), (await names()).join());
  let p = await open(0, 0, { ctx, url: URL3 }); const files = JSON.parse((await (await fetch(URL3 + 'sw.js')).text()).match(/FILES = (\[[^\]]*\])/)[1]).length, all = { 'quinta3-3': files, 'quinta3-sounds': 34 };
  check(who, 'both instruments are kept', await until(p, stored, all));
  await p.evaluate(async () => { for (const k of await caches.keys()) if (k.startsWith('quinta3-')) await caches.delete(k); });          // what V1 does when it updates
  await p.reload();
  check(who, 'repairs itself after V1 wipes the caches', await until(p, stored, all), (await names()).join());
  await p.close(); net.closeAllConnections(); await new Promise(r => net.close(r));
  p = await ctx.newPage(); await p.goto(URL3); await p.waitForTimeout(500); const h = hands(p, false, who); await h.cell(1, 0);
  check(who, 'opens and answers without a network', await h.text('#headline') === 'A minor'); check(who, 'with its own typeface', await p.evaluate(() => document.fonts.check('20px "DM Serif Display"') && [...document.fonts].some(f => f.family.includes('Serif') && f.status === 'loaded')));
  check(who, 'and the real guitar', await p.evaluate(async () => (await fetch('../samples/guitar/A2.mp3')).ok));
  await v1.goto(BASE); await v1.waitForTimeout(400); check(who, 'V1 offline is still V1', await v1.evaluate(() => !document.getElementById('quinta-3') && !!window.EFC_DEV), await v1.title()); await ctx.close();
}

async function update() {                 // a new version arrives while the app is installed, on a server of its own
  const net = await serve(), URL3 = at(net) + 'v3/', who = 'update', ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await open(0, 0, { ctx, url: URL3 }), h = hands(p, true, who); let loads = 0; p.on('load', () => loads++);
  const version = () => p.evaluate(() => document.documentElement.dataset.version), showing = v => until(p, v => document.documentElement.dataset.version === v && document.body.classList.contains('ready'), v, 15000), ready = v => until(p, async v => (await caches.keys()).join() === 'quinta3-sounds,quinta3-' + v || (await caches.keys()).filter(k => k !== 'quinta3-sounds').join() === 'quinta3-' + v, v, 15000);
  const state = () => p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(), w = navigator.serviceWorker.controller; return JSON.stringify({ page: document.documentElement.dataset.version, installing: r?.installing?.state, waiting: r?.waiting?.state, active: r?.active?.state, controller: w?.state, kept: await caches.keys(), swapped: sessionStorage.quinta3, busy: Quinta.busy(), hidden: document.hidden }); });
  const look = away => p.evaluate(a => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => a }); document.dispatchEvent(new Event('visibilitychange')); }, away), back = async () => { await look(true); await look(false); };
  const first = await version(); await ready(first); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(400); check(who, 'the first visit does not reload', loads === 0, loads);
  await h.cell(1, 0); await p.waitForTimeout(300);
  net.next = '3.0.0-update01'; loads = 0; await p.reload(); check(who, 'opening the app once is enough', await showing(net.next), await state()); await p.waitForTimeout(1200);
  check(who, 'with one swap, not a loop', loads === 2, loads); check(who, 'and the same chords', await h.text('#headline') === 'A minor', await h.text('#headline'));
  await p.locator('#play').tap(); net.next = '3.0.0-update02'; await p.evaluate(async () => { (await navigator.serviceWorker.getRegistration()).update(); }); check(who, 'the next one downloads', await ready(net.next)); await p.waitForTimeout(600);
  check(who, 'but never while it plays', await version() === '3.0.0-update01' && await p.evaluate(() => document.body.classList.contains('playing')), await version());
  await back(); check(who, 'coming back to the app brings it in', await showing(net.next), await version()); check(who, 'chords still there', await h.text('#headline') === 'A minor');
  net.next = '3.0.0-update03'; await back(); check(who, 'an app left open finds it by itself', await showing(net.next), await version());
  net.next = '3.0.0-update04'; await p.evaluate(() => { document.getElementById('typed').value = 'Dm'; }); await back(); check(who, 'downloads behind the typing', await ready(net.next)); await p.waitForTimeout(600);
  check(who, 'half-typed chords are not thrown away', await version() === '3.0.0-update03' && await p.locator('#typed').inputValue() === 'Dm', await version());
  await p.evaluate(() => { document.getElementById('typed').value = ''; }); await back(); await showing('3.0.0-update04');
  net.next = '3.0.0-update05'; net.half = true; await back(); await p.waitForTimeout(1500); check(who, 'half a release is left alone', await version() === '3.0.0-update04' && await p.evaluate(async () => !await (await caches.open('quinta3-3.0.0-update05')).match('./')), await version());
  net.half = false; await back(); check(who, 'and taken once it is whole', await showing(net.next), await version());
  check(who, 'no errors', !p.errs.length, p.errs.join(' | ')); await ctx.close(); net.closeAllConnections(); net.close();
}

const start = Date.now(), run = async (n, f) => { try { await f(); } catch (e) { failed.push(`${n}: ${e.message}`); console.log('  FAIL', n, e.message.split('\n')[0]); } };
const parts = { desktop: () => flow(false), phone: () => flow(true), songs: () => songs(false), 'songs phone': () => songs(true), sizes, typing, sound, offline, update }, only = process.argv.slice(2);
const wanted = n => !only.length || only.includes(n);
await Promise.all(Object.entries(parts).filter(([n]) => n !== 'update' && wanted(n)).map(([n, f]) => run(n, f)));
if (wanted('update')) await run('update', update);          // alone: it is all about who arrives first, and a crowded machine would decide it
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]); srv.close(); console.log(`Quinta 3: ${ok} passed, ${failed.length} failed, ${Math.round((Date.now() - start) / 1000)} s`); process.exit(failed.length ? 1 : 0);
