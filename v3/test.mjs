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
// Sound goes nowhere, but its clock runs: a computer whose speakers are stuck would stop it.
const browser = await chromium.launch({ headless: true, args: ['--disable-audio-output'], ...(process.env.PW_EXECUTABLE_PATH ? { executablePath: process.env.PW_EXECUTABLE_PATH } : { channel: 'chrome' }) });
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
  if (process.env.SLOW) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });       // SLOW=6 here is about what GitHub's machines are
  await p.goto(url); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(350);
  return p;
}
function hands(p, touch, who) {
  const at = async (x, y) => { touch ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); await p.waitForTimeout(90); };
  const tap = async s => {                 // a tap only counts if nothing covers the control
    await p.locator(s).first().waitFor({ timeout: 5000 }).catch(() => {}); await p.locator(s).first().evaluate(async e => {       // and once it has stopped moving, in frames really drawn: on a slow machine a scroll starts late
      const at = () => { const r = e.getBoundingClientRect(); return `${r.x} ${r.y} ${r.width}`; }, frame = () => new Promise(requestAnimationFrame);
      for (let was = '', same = 0, end = performance.now() + 3000; same < 4 && performance.now() < end;) { await frame(); const now = at(); same = now === was ? same + 1 : 0; was = now; }
    }).catch(() => {}); let b = null; for (let n = 0; !b && n < 5; n++) { if (n) await p.waitForTimeout(80); b = await p.locator(s).first().boundingBox(); }       // a list being redrawn has no place for an instant
    if (!b) throw Error(`${who}: not on screen: ${s}`);
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    check(who, `nothing covers ${s}`, await p.evaluate(([x, y, s]) => { const e = document.elementFromPoint(x, y); return !!e && (!!e.closest(s) || !!document.querySelector(s)?.contains(e)); }, [x, y, s]));
    await at(x, y);
    const odd = await p.evaluate(() => document.body.innerText.match(/undefined|NaN|\[object|\b(ui|st)\.\w+/)?.[0]); if (odd) check(who, `after ${s} every text is for people`, false, odd);
  };
  const cell = async (ring, pos) => { await at(...await p.evaluate(([r, k]) => { const b = document.getElementById('wheel').getBoundingClientRect(), R = r ? 307 : 428, a = (k * 30 - 90) * Math.PI / 180; return [b.left + (500 + R * Math.cos(a)) / 1000 * b.width, b.top + (500 + R * Math.sin(a)) / 1000 * b.width]; }, [ring, pos])); await p.waitForTimeout(620); };
  const text = s => p.locator(s).first().textContent(), bars = async () => (await p.locator('#chips li:not(.undo) .name').evaluateAll(e => e.map(x => x.firstChild.textContent))).join();
  const still = async () => { await p.waitForTimeout(120); await p.waitForFunction(() => !deck.getAnimations().some(a => a.playState === 'running'), null, { polling: 80 }); await p.waitForTimeout(80); };      // however slow the machine
  const isOpen = () => p.evaluate(() => document.body.classList.contains('sheet-open')), sheet = async want => { if (touch && await p.evaluate(() => document.activeElement.id === 'typed')) { await p.locator('#typed').blur(); await still(); }        // puts the keyboard away first
    if (touch && await isOpen() !== want && await p.locator('#grab').isVisible()) { await tap('#grab'); await still(); } };
  const clear = async () => { await sheet(true); await tap('#clear'); await still(); };
  const type = async t => { await sheet(true); await p.locator('#typed').fill(t); await p.locator('#typed').press('Enter'); await still(); };
  return { at, tap, cell, text, bars, isOpen, sheet, clear, type };
}

// The list under the key: seven homes for the same notes, by finger, mouse or keyboard.
async function homes(who, p, tap, text) {
  const is = (w, a, b) => check(who, w, a === b, `saw "${a}"`), was = await text('#headline'), shown = () => p.locator('#homes').isVisible();
  await tap('#headline button'); await p.waitForTimeout(300); is('seven homes, in the order of the circle', (await p.locator('#homes b').allTextContents()).join(), 'C lydian,G major,D mixolydian,A dorian,E minor,B phrygian,F♯ locrian');
  is('each with the note that gives it away', (await p.locator('#homes small').allTextContents()).join(), 'major with F♯,,major with C,minor with F♯,,minor with C,minor with G and C'); is('the one you are on is marked', await text('#homes [aria-current] b'), was);
  const b = await p.evaluate(() => { const r = homes.getBoundingClientRect(), last = homes.lastElementChild.getBoundingClientRect(); return { inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top >= document.getElementById('headline').getBoundingClientRect().bottom - 1, tall: last.height, cut: [...homes.querySelectorAll('button')].some(e => e.scrollWidth > e.clientWidth) }; });
  check(who, 'the list fits on the screen', b.inside && !b.cut, JSON.stringify(b)); check(who, 'each home is a finger tall', b.tall >= 44, b.tall);
  await tap('#homes button:nth-of-type(6)'); is('a tap moves home', await text('#headline'), 'B phrygian'); check(who, 'and closes the list', !await shown());
  await p.locator('#headline button').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(200); await p.keyboard.press('Tab'); for (let i = 0; i < 3; i++) await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); is('the keyboard gets there too', await text('#headline'), 'A dorian');
  await tap('#headline button'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); check(who, 'Escape closes it', !await shown());
}
async function flow(touch) {
  const who = touch ? 'phone' : 'desktop', p = await open(touch ? 390 : 1440, touch ? 844 : 820, { touch }), { tap, cell, text, bars, isOpen, sheet, clear, type } = hands(p, touch, who), is = (w, a, b) => check(who, w, a === b, `saw "${a}"`);
  await cell(1, 0); is('Am is A minor', await text('#headline'), 'A minor'); check(who, 'names the other keys', /E minor and D minor also fit/.test(await text('#reason'))); is('the hub shows the chord', await text('#w-hub .big'), 'Am');
  await tap('#next div button:nth-child(2)'); is('D makes it A dorian', await text('#headline'), 'A dorian'); is('and says why', await text('#reason'), 'F♯ makes it dorian. Same notes as G major.'); check(who, 'the major is in the sentence, not in a button', !await p.locator('#flip').isVisible());
  await tap('#reason button'); is('one tap to its major', await text('#headline'), 'G major'); check(who, 'and it is the only one', /The only fit/.test(await text('#reason'))); await tap('#flip'); is('and one tap back to the mode', await text('#headline'), 'A dorian'); await homes(who, p, tap, text);
  await clear(); await type('Db Cb Gb Db'); is('typed with flats, said with flats', await text('#headline') + ' / ' + await text('#reason'), 'D♭ mixolydian / C♭ makes it mixolydian. Same notes as G♭ major.'); await sheet(false); await tap('#headline button'); is('in the list too', (await p.locator('#homes b').allTextContents()).join(), 'C♭ lydian,G♭ major,D♭ mixolydian,A♭ dorian,E♭ minor,B♭ phrygian,F locrian'); await p.keyboard.press('Escape'); await clear(); await type('Am D'); await sheet(false);
  await cell(0, 1); is('third chord', await bars(), 'Am,D,G'); await tap('#w-hub [data-q="7"]'); is('the dial changes its type', await bars(), 'Am,D,G7');
  await tap('#chips .sel .x'); is('the X removes it', await bars(), 'Am,D'); await cell(1, 3); is('the tooth of the lens is F♯°', await bars(), 'Am,D,F♯°'); await tap('#chips .sel .x');
  await tap('#headline button'); await tap('#homes button:nth-of-type(5)'); is('E minor from the list', await text('#headline'), 'E minor');
  if (touch) {
    const h0 = await p.evaluate(() => deck.offsetHeight), g = await p.locator('#grab').boundingBox(), c = await p.context().newCDPSession(p), X = 195, Y = g.y + 11, send = (type, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: X, y }] });
    await send('touchStart', Y); for (let i = 1; i <= 8; i++) { await send('touchMove', Y - i * 18); await p.waitForTimeout(16); } await send('touchEnd'); await p.waitForTimeout(700);
    check(who, 'the sheet follows the finger up', await isOpen() && await p.evaluate(h => deck.offsetHeight > h + 30, h0)); await sheet(false); is('and comes back to its place', await p.evaluate(() => deck.offsetHeight), h0);
  }
  await clear(); is('clear', await bars(), ''); await type('lam fa#m7 Bb'); is('three chords at once, any language', await bars(), 'Am,F♯m7,B♭');
  await sheet(true); await p.locator('#typed').fill('xyz'); await p.locator('#typed').press('Enter'); check(who, 'nonsense is flagged and kept', await p.locator('.bad').count() === 1 && await p.locator('#typed').inputValue() === 'xyz'); is('and named', await text('#say.on'), '“xyz” is not a chord I know'); is('for screen readers too', await p.locator('#typed').getAttribute('aria-invalid'), 'true'); await p.locator('#typed').fill('');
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

// Everything the audit of December 2026 found broken, one check each.
async function audit(touch) {
  const who = touch ? 'audit phone' : 'audit desktop', p = await open(touch ? 402 : 1280, touch ? 714 : 720, { touch }), { tap, cell, text, bars, sheet, clear, type } = hands(p, touch, who), is = (w, a, b) => check(who, w, a === b, `saw "${a}"`);
  const chosen = () => p.evaluate(() => [...document.querySelectorAll('#chips li:not(.undo)')].findIndex(e => e.classList.contains('sel'))), chip = n => tap(`#chips li:nth-child(${n}) .name`), plays = () => p.evaluate(() => document.body.classList.contains('playing'));
  const frets = () => p.evaluate(() => { const ys = [...document.querySelectorAll('.string')].map(e => e.getBoundingClientRect()).map(b => b.y + b.height / 2); return ys.map((y, s) => { const c = [...document.querySelectorAll('#board circle.chord')].map(e => e.getBoundingClientRect()).find(b => Math.abs(b.y + b.height / 2 - y) < 3); if (!c) return 'x'; const x = c.x + c.width / 2; return [...document.querySelectorAll(`.tap[data-s="${s}"]`)].find(t => { const r = t.getBoundingClientRect(); return x > r.left && x < r.right; }).dataset.f; }).join(' '); });
  await type('C C F G'); is('the same chord twice is two bars', await bars(), 'C,C,F,G'); await tap('#play'); await p.waitForTimeout(200); is('a song just written plays from the top', await chosen(), 0); await tap('#chips li:nth-child(3) .name'); is('a chord touched while it plays is played', await chosen(), 2); check(who, 'without stopping', await plays()); await tap('#play'); check(who, 'stops', !await plays()); await chip(4); await tap('#play'); await p.waitForTimeout(200); await tap('#play'); is('and playing does not move your place', await chosen(), 3);
  await chip(3); await tap('#play'); await p.waitForTimeout(200); is('from the chord you picked if you pick one', await chosen(), 2); await tap('#play');
  await sheet(false); await chip(1); await cell(1, 0); is('a new chord goes after the one you are on', await bars(), 'C,Am,C,F,G'); is('and suggestions talk about it', (await text('#next p')), 'After Am, try');
  await tap('#chips .sel .x'); await cell(1, 11); is('remove and tap: replaced in its place', await bars(), 'C,Dm,C,F,G'); await tap('#chips .sel .x'); is('removed', await bars(), 'C,C,F,G'); await tap('#chips .undo'); is('undo puts it back where it was', await bars(), 'C,Dm,C,F,G');
  await tap('#w-hub [data-q="maj"]'); is('minor to major without starting again', await bars(), 'C,D,C,F,G');
  await clear(); await type('Am C'); await sheet(false); const first = await frets(); await tap('[data-act=shape][data-d="1"]'); const second = await frets(); check(who, 'another shape', first !== second, second); await chip(1); await chip(2); is('each chord remembers its shape', await frets(), second);
  await tap('#play'); await p.waitForTimeout(150); await tap('#play'); await chip(2); is('also after playing', await frets(), second);
  await clear(); await type('C/E'); is('a chord with its own bass', await bars(), 'C/E'); is('is played with that bass', await frets(), '0 3 2 0 1 0'); await clear();
  await tap('#find'); await p.waitForTimeout(600); for (const [s, f] of [[0, 3], [1, 2], [2, 0], [3, 0], [4, 0], [5, 3]]) await tap(`[data-act=fret][data-s="${s}"][data-f="${f}"]`); await tap('[data-act=fret][data-s="0"][data-f="3"]'); is('the bass you mark is the bass you get', await text('.use'), 'Use G/B'); await tap('.use'); await p.waitForTimeout(500); is('in the song too', await bars(), 'G/B');
  await clear(); await sheet(false); await tap('#find'); await p.waitForTimeout(500); await tap('[data-act=inst][data-v=piano]'); is('marking on the keys says so', await text('#marking span'), 'Mark the keys you are playing.'); await tap('[data-act=inst][data-v=guitar]'); await tap('[data-act=unmark]');
  const big = () => p.evaluate(() => Math.round(document.querySelector('.big').getBoundingClientRect().width)); await p.emulateMedia({ reducedMotion: 'reduce' }); await type('Famaj7'); const wide = await big(); await clear(); await sheet(true); await tap('#clear'); await p.waitForTimeout(80); is('the chord in the middle is measured right with reduced motion', await big(), wide); await p.emulateMedia({ reducedMotion: 'no-preference' });
  await clear(); await type('Caug'); is('a type that is not on the ring joins it', await text('.type.on text'), '+'); is('always eight', await p.locator('.type').count(), 8);
  await clear(); await type('C'); await tap('#reason button'); check(who, 'your pick is yours', /^Your pick/.test(await text('#reason'))); const ms = await p.locator('#notes button').evaluateAll(e => e.map(x => +x.dataset.m)); check(who, 'the scale climbs', ms.every((m, i) => !i || m > ms[i - 1]), ms.join());
  await clear(); await type('Dm7 G7'); is('sevenths are answered with sevenths', await p.locator('#next b').first().textContent(), 'Cmaj7'); await clear(); await type(Array(24).fill('C').join(' ')); is('twenty-four fit', (await bars()).split(',').length, 24); await sheet(false); await cell(1, 0); check(who, 'and one more is told', /24 chords/.test(await text('#say.on')));
  const tones = await p.evaluate(async () => { const kept = document.querySelector('#chips .sel .name'); kept.focus(); kept.click(); return document.activeElement === kept; }); check(who, 'the focus survives a redraw', tones);
  if (!touch) {
    await clear(); await p.locator('h2').click(); await cell(0, 0); await p.keyboard.press('Space'); check(who, 'space plays after a click on the circle', await plays()); await p.keyboard.press('Space'); await p.keyboard.type('F'); await p.keyboard.press('Enter'); is('letters go to the field after a click', await bars(), 'C,F');
    await p.locator('#headline button').click(); await p.keyboard.press('Escape'); await p.keyboard.press(' '); check(who, 'after a look at the list, Space plays', await p.evaluate(() => document.body.classList.contains('playing'))); await p.keyboard.press(' '); await p.locator('#chips li:last-child .name').click(); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Backspace'); is('backspace takes the chord you are on', await bars(), 'F'); await p.keyboard.press('ControlOrMeta+z'); is('and ⌘Z brings it back', await bars(), 'C,F');
  }
  check(who, 'no errors', !p.errs.length, p.errs.slice(0, 3).join(' | ')); await p.context().close();
}

// iPhones and Androids as they are held: with the notch above and the home bar below.
async function phones() {
  const jobs = [[402, 714, 0, 0], [402, 874, 62, 34], [440, 796, 0, 0], [440, 956, 62, 34], [390, 664, 0, 0], [390, 844, 47, 34], [375, 667, 20, 0], [375, 812, 50, 34], [360, 640, 0, 0], [412, 915, 30, 16], [820, 1180, 24, 20], [874, 402, 0, 20, 62]].flatMap(([w, h, t, b, l = 0]) => ['guitar', 'piano'].map(inst => async () => {
    const who = `${w}×${h} ${t}/${b} ${inst}`, p = await open(w, h, { touch: true, state: { chords: [{ root: 9, q: 'm7' }, { root: 2, q: '7' }, { root: 0, q: 'maj7' }], sel: 2, inst } });
    await (await p.context().newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: t, bottom: b, left: l, right: l } }); await p.reload(); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const B = s => document.querySelector(s).getBoundingClientRect(), lit = B('#w-on .body'), disc = B('.disc'), px = (s, by) => parseFloat(getComputedStyle(document.querySelector(s)).fontSize) * by;
      return { tools: B('.tools').bottom <= innerHeight && B('.tools').bottom <= B('#deck').bottom, board: B('#board').bottom <= B('.tools').top + 1, under: innerWidth > innerHeight || disc.bottom <= B('#deck').top + 1, covered: [...document.querySelectorAll('#notes span')].filter(e => { const q = e.getBoundingClientRect(); return q.bottom > lit.top + 3 && q.right > lit.left && q.left < lit.right; }).length, line: B('#reason').height < 26, type: px('.type text', disc.width / 1000), dots: [...document.querySelectorAll('#notes button')].filter(e => getComputedStyle(e, '::after').transform === 'none').length, named: [...document.querySelectorAll('#board text:not(.fretno)')].filter(e => e.textContent && !e.matches('.chord, .onkey')).length, few: new Set([...document.querySelectorAll('#board text:is(.chord, .onkey)')].map(e => e.textContent)).size, side: document.documentElement.scrollWidth <= innerWidth }; });
    // The space is shared out with the heights written in style.css. If a piece stops measuring what it says there, this is where it shows.
    const adds = await p.evaluate(() => { const css = getComputedStyle(document.body), out = s => { const e = document.querySelector(s), c = getComputedStyle(e); return e.offsetHeight + parseFloat(c.marginTop) + parseFloat(c.marginBottom); }, tall = innerHeight > innerWidth;
      const real = parseFloat(getComputedStyle(document.querySelector('main')).paddingTop) + out('#answer') + (tall ? out('#next') : 0) + out('#grab') + out('.line') + out('.tools') + parseFloat(getComputedStyle(deck).paddingBottom) + 4;
      return { real, said: parseFloat(css.getPropertyValue('--fixed')), neck: board.getBoundingClientRect().width - parseFloat(css.getPropertyValue('--board')), room: deck.clientWidth - 24 - board.getBoundingClientRect().width }; });
    check(who, 'the pieces add up to what the styles say', Math.abs(adds.real - adds.said) < 1 && Math.abs(adds.neck) < 1 && Math.abs(adds.room) < 1, JSON.stringify(adds));
    check(who, 'no button is cut by the edge of the deck', await p.evaluate(() => { const end = board.getBoundingClientRect().right + 1, all = [...document.querySelectorAll('.tools button, .tools output')].filter(e => e.getClientRects().length); return all.every(e => e.getBoundingClientRect().right <= end && e.scrollWidth <= e.clientWidth + 1); }));
    check(who, 'neck and its controls in view without pulling', r.tools && r.board, JSON.stringify(r)); check(who, 'the circle stays off the deck', r.under); check(who, 'the lit chord covers no note', !r.covered, r.covered); check(who, 'a red dot over each note of the chord', r.dots === 4, r.dots); check(who, 'one line under the key', r.line); check(who, 'the types can be read', r.type >= 11.9, r.type.toFixed(1)); check(who, 'only the notes of the chord are named on the instrument', !r.named && r.few > 2, `${r.named} ${r.few}`); check(who, 'no sideways scroll', r.side); await p.context().close();
  }));
  jobs.push(async () => {                  // Safari on a cold start: the bars arrive after the first drawing, and no resize event comes with them
    const c = await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await c.addInitScript(() => { const add = window.addEventListener; window.addEventListener = function (t, ...a) { if (t !== 'resize') add.call(this, t, ...a); }; });
    const p = await open(402, 874, { ctx: c, state: { chords: [{ root: 0, q: 'maj' }], sel: 0 } }); await p.setViewportSize({ width: 402, height: 714 }); await p.waitForTimeout(900);
    check('phones', 'the screen shrinks without saying so and all fits', await p.evaluate(() => document.querySelector('.disc').getBoundingClientRect().bottom <= deck.getBoundingClientRect().top + 1 && document.querySelector('.tools').getBoundingClientRect().bottom <= innerHeight)); await c.close();
  });
  jobs.push(async () => {                  // an app just installed: the first time, the notch is not there until a moment later, and nobody says so
    const c = await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await c.addInitScript(() => { const add = window.addEventListener; window.addEventListener = function (t, ...a) { if (t !== 'resize') add.call(this, t, ...a); }; });
    const p = await open(402, 874, { ctx: c }), { cell } = hands(p, true, 'phones'); await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34, left: 0, right: 0 } }); await p.waitForTimeout(500); await cell(1, 0); await p.waitForTimeout(500);
    check('phones', 'the notch turns up late and all fits', await p.evaluate(() => document.querySelector('.disc').getBoundingClientRect().bottom <= deck.getBoundingClientRect().top + 1 && document.querySelector('.tools').getBoundingClientRect().bottom <= innerHeight)); await c.close();
  });
  await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()(); }));
}

async function songs(touch) {
  const who = touch ? 'songs phone' : 'songs desktop', p = await open(touch ? 390 : 1440, touch ? 745 : 820, { touch }), { tap, text, bars, type, clear } = hands(p, touch, who), is = (w, a, b) => check(who, w, a === b, `saw "${a}"`);
  await p.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
  await type('Em C G D'); await tap('.round'); await tap('[data-act=keep]'); is('suggests a name', await p.locator('#naming').inputValue(), 'Em C G D');
  check(who, 'the deck makes room for the keyboard', !touch || !await p.locator('#deck').isVisible()); const evil = '<img src=x onerror=alert(1)> & "La buena"'; await p.locator('#naming').fill(evil); await p.keyboard.press('Enter'); is('the name is only text', await text('.song b'), evil); check(who, 'saved once', await p.locator('[data-act=keep]').count() === 0);
  await tap('[data-act=send]'); await p.waitForTimeout(100); const url = await p.evaluate(() => navigator.clipboard.readText()); is('copies a link', url, 'https://peperonioo.github.io/Quinta/v3/#c=Em,C,G,D&t=92');
  await p.keyboard.press('Escape'); await type('Em'); await tap('.round'); check(who, 'a change can be saved on top', /^Save changes to/.test(await text('[data-act=update]'))); await tap('[data-act=update]'); is('without a second copy', await p.locator('.song').count(), 1); is('with the new chord', await text('.song small'), 'Em C G D Em'); await p.keyboard.press('Escape'); await tap('#chips .sel .x'); await tap('.round'); await tap('[data-act=update]');
  await tap('[data-act=rename]'); await p.locator('#naming').fill('Verse'); await p.keyboard.press('Enter'); is('renamed', await text('.song b'), 'Verse'); await tap('[data-act=rename]'); await p.locator('#naming').fill(evil); await p.keyboard.press('Enter');
  await p.keyboard.press('Escape'); await clear(); await type('Am F'); await tap('.round'); await tap('[data-act=open]'); await p.waitForTimeout(600); is('opens it', await bars(), 'Em,C,G,D');
  await tap('.round'); await tap('[data-act=back]'); await p.waitForTimeout(300); is('and there is a way back', await bars(), 'Am,F');
  await tap('[data-act=forget]'); is('deleted', await p.locator('.song').count(), 0); await tap('[data-act=unforget]'); is('undo', await p.locator('.song').count(), 1);
  await p.keyboard.press('Escape'); await p.reload(); await p.waitForTimeout(300); await tap('.round'); is('still there tomorrow', await text('.song b'), evil); await p.keyboard.press('Escape');
  await p.goto(URL3 + url.split('v3/')[1].replace('t=92', 't=120')); await p.waitForTimeout(500); is('a link opens the song', await bars(), 'Em,C,G,D'); check(who, 'with its tempo', /^120/.test(await text('#bpm'))); check(who, 'and a clean address', !p.url().includes('#c='), p.url());
  await p.goto(URL3 + '#c=Am,F,C,G&t=92&k=C'); await p.waitForTimeout(300); is('a link carries the key you chose', await text('#headline'), 'C major'); await p.goto(URL3 + '#c=Em7,A7&t=92&k=F%23%20phrygian'); await p.waitForTimeout(300); is('or a mode', await text('#headline'), 'F♯ phrygian'); await p.goto(URL3 + '#c=Em,C,G,D&t=120'); await p.waitForTimeout(300);
  await p.goto(URL3 + '#c=Em,%3Cscript%3E'); await p.waitForTimeout(300); is('a broken link changes nothing', await bars(), 'Em,C,G,D');
  // every chord Quinta can name survives the trip through a link
  const lost = await p.evaluate(() => { const bad = []; for (const q in Quinta.theory.Q) for (let r = 0; r < 12; r++) { const c = Quinta.theory.parse(decodeURIComponent(encodeURIComponent(Quinta.theory.rootName({ root: r, q }, null) + Quinta.theory.Q[q].suf))); if (!c || c.root !== r || c.q !== q) bad.push(r + q); } return bad; });
  check(who, 'every chord survives a link', !lost.length, lost.join()); check(who, 'no errors', !p.errs.length, p.errs.join(' | ')); await p.context().close();
}

async function sizes() {
  const prog = { chords: [{ root: 4, q: 'min' }, { root: 0, q: 'maj' }, { root: 7, q: 'maj' }, { root: 2, q: 'maj' }], sel: 3 }, long = { chords: [{ root: 8, q: 'min' }], sel: 0, latin: true, triads: true }, mode = { chords: [6, 4, 11, 6].map(root => ({ root, q: 'maj' })), sel: 0, latin: true }, many = { chords: [9, 5, 0, 7, 9, 5, 0, 7, 4, 2, 7, 0].map(root => ({ root, q: 'maj7' })), sel: 11 };
  const jobs = [[1920, 1080], [1512, 830], [1440, 820], [1280, 720], [1024, 768], [1000, 620], [756, 830], [900, 950], [590, 800], [820, 1180, 1], [844, 390, 1], [440, 956, 1], [402, 874, 1], [402, 715, 1], [390, 664, 1], [375, 620, 1], [360, 640, 1]].flatMap(([w, h, touch]) => [null, prog, long, mode, ...(w >= 1000 ? [many] : [])].map(state => async () => {
    const who = `${w}×${h} ${state === long ? 'long names' : state === mode ? 'a mode' : state === many ? 'twelve chords' : state ? 'playing' : 'start'}`, p = await open(w, h, { touch: !!touch, state });
    if (state === long || state === mode) { await p.addStyleTag({ content: `:root { --ui: 'Quinta Signs', Verdana, 'DejaVu Sans' !important; }` }); await p.evaluate(() => dispatchEvent(new Event('resize'))); await p.waitForTimeout(700); }      // a typeface wider than Apple's, as on some Androids and on GitHub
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
      words.forEach(e => over.push('words cut: ' + e.textContent)); const field = box('.more .field'); if (innerWidth >= 1000 && field && field.width < 148) over.push('no room to type: ' + Math.round(field.width));
      return { over, all: ['.tempo', '#find', '#clear', '#triads'].every(s => box(s)), flip: !!f, lines: Math.round(document.querySelector('#reason').getBoundingClientRect().height / 19), side: document.documentElement.scrollWidth > innerWidth, neck: b ? b.bottom <= innerHeight + 1 : null, under: innerHeight - (document.querySelector('.field')?.getBoundingClientRect().bottom ?? 0), low: innerHeight - Math.max(...[...document.querySelectorAll('#board .d')].map(e => e.getBoundingClientRect().bottom)) };
    });
    check(who, 'nothing on top of anything', !r.over.length, r.over.join()); check(who, 'no sideways scroll', !r.side); check(who, 'relative key only with an answer, and not in a mode', r.flip === (!!state && state !== mode));
    if (state) check(who, 'the key takes one line, all of it', await p.evaluate(() => { const h = document.getElementById('headline'), r = document.createRange(); r.selectNodeContents(h); const b = r.getBoundingClientRect(), round = document.querySelector('header .round').getBoundingClientRect(); return h.scrollWidth <= h.clientWidth + 1 && b.height < parseFloat(getComputedStyle(h).fontSize) * 1.7 && !(b.right > round.left && b.bottom > round.top && b.top < round.bottom); }));
    if (state && w >= 1000) check(who, 'tempo and find by notes are there', r.all);
    if (state && !touch && w >= 1000) check(who, 'the Dock does not cover the last string', r.low >= 58, Math.round(r.low) + 'px');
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
  await p.locator('#typed').fill('D'); await p.keyboard.press('Enter'); await p.waitForTimeout(700); check(who, 'and the sheet comes down', !await p.evaluate(() => document.body.classList.contains('sheet-open'))); check(who, 'after Enter all is back', await p.evaluate(() => !document.body.classList.contains('typing')) && await text('#headline') === 'A dorian'); await p.context().close();
}

// A phone that gives no sound (a call, a broken output) still has to say what you are playing.
async function deaf() {
  for (const how of ['no web audio', 'no way to start it']) {
    const c = await browser.newContext({ viewport: { width: 402, height: 714 }, hasTouch: true, isMobile: true });
    await c.addInitScript(h => { window.AudioContext = window.webkitAudioContext = h === 'no web audio' ? undefined : function () { throw new DOMException('no output', 'InvalidStateError'); }; }, how);
    const who = `sound · ${how}`, p = await open(402, 714, { touch: true, ctx: c }), { tap, cell, bars, type } = hands(p, true, who);
    await cell(1, 0); check(who, 'a tap on the circle answers', await bars() === 'Am', await bars()); check(who, 'with its key', /A\s*minor/.test(await p.locator('#answer').innerText()));
    await type('F C G'); check(who, 'typing too', await bars() === 'Am,F,C,G', await bars());
    await tap('#play'); await p.waitForTimeout(400); check(who, 'the loop runs', await p.evaluate(() => document.body.classList.contains('playing'))); await tap('#play'); check(who, 'and stops', !await p.evaluate(() => document.body.classList.contains('playing')));
    check(who, 'without errors', !p.errs.length, p.errs.join(' ; ')); await c.close();
  }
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
const parts = { desktop: () => flow(false), phone: () => flow(true), audit: () => audit(false), 'audit phone': () => audit(true), phones, songs: () => songs(false), 'songs phone': () => songs(true), sizes, typing, sound: async () => { await sound(); await deaf(); }, offline, update }, only = process.argv.slice(2);
const wanted = n => !only.length || only.includes(n);
const LAST = ['sizes', 'phones', 'update'];               // these fill the machine by themselves
await Promise.all(Object.entries(parts).filter(([n]) => !LAST.includes(n) && wanted(n)).map(([n, f]) => run(n, f)));
for (const n of ['sizes', 'phones']) if (wanted(n)) await run(n, parts[n]);
if (wanted('update')) await run('update', update);          // alone: it is all about who arrives first, and a crowded machine would decide it
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]); srv.close(); console.log(`Quinta 3: ${ok} passed, ${failed.length} failed, ${Math.round((Date.now() - start) / 1000)} s`); process.exit(failed.length ? 1 : 0);
