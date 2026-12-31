// Quinta 3.0: one screen, one list of chords. That list is both the
// question ("what am I playing?") and the progression; there is nothing else to manage.
{
  const T = Theory, $ = id => document.getElementById(id), body = document.body;
  const STORE = 'quinta3', MAX = 24;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), DESK = matchMedia('(min-width: 1000px) and (min-height: 600px)');

  const st = Object.assign({ chords: [], sel: -1, pin: null, inst: 'guitar', latin: false, bpm: 92, triads: false, song: null }, load());
  let ans = null, playing = false, marks = null, undo = null, wrong = false, open = false;

  function load() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(st)); } catch {} }
  const HOME = 'https://peperonioo.github.io/Quinta/v3/';
  const safe = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const same = (a, b) => a && b && a.root === b.root && a.q === b.q && a.bass === b.bass;
  const copy = c => ({ ...c, ...(c.at ? { at: { ...c.at } } : {}) });
  const tick = ms => { try { navigator.vibrate?.(ms); } catch {} };

  // Everything is written again on each change, but onto what is already there: whatever stays keeps
  // its element. So colours glide instead of jumping, and the focus is never lost under a finger.
  function paint(el, html) {
    if (el.was === html) return;
    el.was = html; const next = el.cloneNode(false); next.innerHTML = html; morph(el, next);
  }
  function morph(a, b) {
    const old = [...a.childNodes], now = [...b.childNodes];
    now.forEach((n, i) => {
      const o = old[i];
      if (!o) a.append(n);
      else if (o.nodeName !== n.nodeName) o.replaceWith(n);
      else if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; }
      else {
        for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
        for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
        morph(o, n);
      }
    });
    old.slice(now.length).forEach(n => n.remove());
  }
  const put = (el, html) => { if (el.was !== html) el.innerHTML = el.was = html; };       // for what should flash when it changes

  // A short word right above what it is about. Gone by itself.
  let hush = 0;
  function tell(text, near) {
    const s = $('say'), b = near.getBoundingClientRect(); s.textContent = text; s.classList.add('on');
    s.style.left = Math.max(12, Math.min(b.left + 4, innerWidth - s.offsetWidth - 12)) + 'px'; s.style.top = b.top - s.offsetHeight - 8 + 'px';
    clearTimeout(hush); hush = setTimeout(quiet, 4500);
  }
  const quiet = () => $('say').classList.remove('on');

  /* ── words ── */
  const DO = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
  const N = name => (st.latin ? DO[name[0]] + name.slice(1) : name);
  const cur = () => st.chords[st.sel] || null;
  const name = (ch, a = ans) => N(T.rootName(ch, a)) + T.Q[ch.q].suf + (ch.bass === undefined ? '' : '/' + N(T.bassName(ch, a)));
  const mode = minor => (minor ? 'minor' : 'major');
  const keyName = (k, minor) => { const s = T.scaleFor(k, minor, false); return `${N(minor ? s[5].name : s[0].name)} ${mode(minor)}`; };
  const list = (a, last = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${last} ${a.at(-1)}`);
  const uniq = a => [...new Set(a)];
  const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
  const keyLink = o => `<button type="button" data-act="pin" data-k="${o.k}" data-m="${+o.minor}">${keyName(o.k, o.minor)}</button>`;

  function speak() {
    if (!ans) return { head: 'What are you playing?', why: 'Tap the chord under your fingers. You get the scale.', cap: '' };
    const chs = st.chords, c = cur(), over = c && T.modeOver(c, ans);
    const head = `<b>${N(ans.tonicName)}</b> ${ans.blues ? 'blues' : mode(ans.minor)}`;       // home wears its colour here too
    if (ans.blues) return { head, why: 'All sevenths, side by side on the circle.', cap: '' };

    const out = chs.map((ch, i) => ({ ch, r: ans.rel[i] })).filter(x => x.r.type !== 'in'), home = N(ans.tonicName) + (ans.minor ? 'm' : '');
    let why;
    if (!ans.certain) why = `${st.pin && st.pin.k === ans.k && st.pin.minor === ans.minor ? 'Your pick' : 'Most likely'}. ${list(ans.options.map(keyLink))} also fit${ans.options.length > 1 ? '' : 's'}.`;
    else if (!ans.fits) why = uniq(out.map(({ ch, r }) => {
      if (r.type === 'secondary') { const p = T.pc(T.posMaj(r.target) - ans.k), q = p === 0 || p === 1 || p === 11 ? 'maj' : 'min'; return `${name(ch)} pushes towards ${name({ root: r.target, q })}.`; }
      if (r.type === 'borrowed') return `${name(ch)} is borrowed from ${N(ans.tonicName)} ${mode(!ans.minor)}.`;
      if (r.type === 'harmonic') return `${name(ch)} is the pull back to ${home}.`;
      return `${name(ch)} belongs elsewhere: the key may be changing.`;
    })).slice(DESK.matches ? -2 : -1).join(' ');       // one line is all a phone can spare
    else why = out.length ? `${name(out[0].ch)} is the pull back to ${home}.` : 'The only fit.';

    let cap = '';
    const loose = ans.notes.filter(n => !n.sure), bent = c ? T.scaleOver(c, ans).filter(n => n.bent) : [];
    if (bent.length) cap = `While ${name(c)} sounds, ${list(bent.map(b => { const o = ans.notes.find(n => n.letter === b.letter); return o ? `play ${N(b.name)} where you had ${N(o.name)}` : `add ${N(b.name)}`; }))}.`;
    else if (loose.length) cap = `${list(loose.map(n => N(n.name)))} depend${loose.length > 1 ? '' : 's'} on your next chord. The other ${COUNT[7 - loose.length]} are safe.`;
    else if (over && c.root !== ans.tonic) {
      cap = `Soloing over ${name(c)}? That is ${N(T.rootName(c, ans))} ${over}.`;
      if (!DESK.matches && ans.certain && !out.length) why += `<span> Over ${name(c)}, play ${N(T.rootName(c, ans))} ${over}.</span>`;      // a phone has one line for both
    } else if (!DESK.matches && ans.certain && !out.length) why += `<span> Same notes as ${keyName(ans.k, !ans.minor)}.</span>`;
    return { head, why, cap };
  }

  /* ── the circle ── */
  const R = [488, 368, 246, 232], rad = d => (d - 90) * Math.PI / 180;
  const pt = (r, d) => `${(500 + r * Math.cos(rad(d))).toFixed(1)} ${(500 + r * Math.sin(rad(d))).toFixed(1)}`;
  const sector = (r0, r1, a, b) => `M${pt(r1, a)}A${r1} ${r1} 0 0 1 ${pt(r1, b)}L${pt(r0, b)}A${r0} ${r0} 0 0 0 ${pt(r0, a)}Z`;
  const deg = (len, r) => len / r * 180 / Math.PI;
  function soft(r0, r1, a, b, c = 14) {               // a sector with rounded corners
    c = Math.min(c, (b - a) * Math.PI / 180 * r0 / 2.2, (r1 - r0) / 2.2);
    const o = deg(c, r1), i = deg(c, r0);
    return `M${pt(r1, a + o)}A${r1} ${r1} 0 0 1 ${pt(r1, b - o)}Q${pt(r1, b)} ${pt(r1 - c, b)}L${pt(r0 + c, b)}Q${pt(r0, b)} ${pt(r0, b - i)}A${r0} ${r0} 0 0 0 ${pt(r0, a + i)}Q${pt(r0, a)} ${pt(r0 + c, a)}L${pt(r1 - c, a)}Q${pt(r1, a)} ${pt(r1, a + o)}Z`;
  }
  // The lens: six chords of a key, plus a tooth for the diminished one once the key is certain.
  function lensPath({ a, b, tooth, r }) {
    const r1 = R[0] - 3, rm = R[1] - 2, c = Math.max(2, Math.min(26, (b - a) * 1.2)), o = deg(c, r1), i = deg(c, r);
    if (tooth < 4 || r > rm - 30) return soft(r, r1, a, b, c);
    const e = b + tooth, m = deg(c, rm);
    return `M${pt(r1, a + o)}A${r1} ${r1} 0 0 1 ${pt(r1, b - o)}Q${pt(r1, b)} ${pt(r1 - c, b)}L${pt(rm + c * .6, b)}Q${pt(rm, b)} ${pt(rm, b + m * .6)}A${rm} ${rm} 0 0 1 ${pt(rm, e - m)}Q${pt(rm, e)} ${pt(rm - c, e)}L${pt(r + c, e)}Q${pt(r, e)} ${pt(r, e - i)}A${r} ${r} 0 0 0 ${pt(r, a + i)}Q${pt(r, a)} ${pt(r + c, a)}L${pt(r1 - c, a)}Q${pt(r1, a)} ${pt(r1, a + o)}Z`;
  }
  const range = [...Array(12).keys()], cells = [];

  function buildWheel() {
    const both = fn => [0, 1].map(ring => range.map(p => fn(ring, p)).join('')).join('');
    const lines = range.map(p => `<path d="M${pt(R[2], p * 30 - 15)}L${pt(R[0], p * 30 - 15)}"/>`).join('');
    $('wheel').innerHTML = `<defs>
        <linearGradient id="g-sheen" gradientUnits="userSpaceOnUse" x1="260" y1="20" x2="560" y2="760"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".42" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <linearGradient id="g-edge" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="880" y2="960"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".28" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".26"/><stop offset=".74" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient>
      </defs><g aria-hidden="true"><circle id="w-cold" cx="500" cy="500" r="497"/><circle id="w-warm" cx="500" cy="500" r="497"/><circle class="plate" cx="500" cy="500" r="498"/>
      <g class="lines">${lines}<circle cx="500" cy="500" r="${R[1]}"/></g>
      <g id="w-lens"><path class="shade"/><path class="body"/><path class="sheen"/><path class="bevel"/><path class="edge"/></g><g class="cuts">${lines}<circle cx="500" cy="500" r="${R[1]}"/></g>
      <g id="w-home"></g><g id="w-on"></g><g id="w-was"></g>
      <g id="w-names">${both((ring, p) => { const [x, y] = pt(ring ? 307 : 428, p * 30).split(' '); return `<g class="${ring ? 'm' : 'M'}" transform="translate(${x} ${y})"><g><text class="nm"></text><text class="nu" y="-25"></text></g></g>`; })}</g>
      <circle cx="500" cy="500" r="${R[2] - 3}" id="w-hub-plate"/></g>
      <g id="w-hub"></g>
      ${both((ring, p) => `<path class="hit" tabindex="0" role="button" data-act="cell" data-ring="${ring}" data-p="${p}" d="${sector(R[ring + 1], R[ring], p * 30 - 15, p * 30 + 15)}"/>`)}`;
    $('w-names').querySelectorAll(':scope > g').forEach((g, i) => cells.push({ ring: +(i > 11), p: i % 12, g, nm: g.querySelector('.nm'), nu: g.querySelector('.nu'), hit: $('wheel').querySelectorAll('.hit')[i] }));
  }

  // Each edge of the lens has its own spring: the leading one is quick, the other
  // trails behind, so the glass stretches as it travels and gathers itself on arrival.
  const lens = { a: 0, b: 0, tooth: 0, r: R[2] + 3 }, vel = { a: 0, b: 0, tooth: 0, r: 0 }, aim = { ...lens };
  let shown = false, lensRaf = 0, lensLast = 0, ahead = 'b';
  function paintLens() {
    const d = lensPath(lens);
    for (const e of $('w-lens').children) e.setAttribute('d', d);
  }
  function moveLens(now) {
    let dt = Math.min(.04, (now - lensLast) / 1000), rest = true; lensLast = now;
    for (let n = 4, h = dt / 4; n--;) for (const k in lens) {
      const [f, z] = k === 'tooth' ? [190, 19] : k === 'r' ? [170, 24] : k === ahead ? [210, 23] : [105, 17];
      vel[k] += ((aim[k] - lens[k]) * f - vel[k] * z) * h; lens[k] += vel[k] * h;
    }
    for (const k in lens) if (Math.abs(aim[k] - lens[k]) > .05 || Math.abs(vel[k]) > .4) rest = false;
    if (rest) Object.assign(lens, aim);
    paintLens();
    lensRaf = rest ? 0 : requestAnimationFrame(moveLens);
  }
  function aimLens() {
    $('wheel').classList.toggle('found', !!ans);
    if (!ans) { shown = false; return; }
    const mid = (aim.a + aim.b) / 2, jump = T.pc(ans.k - Math.round(mid / 30)), next = shown ? mid + (jump > 6 ? jump - 12 : jump) * 30 : ans.k * 30;
    ahead = next >= mid ? 'b' : 'a';
    if (!shown) { Object.assign(lens, { a: next - 12, b: next + 12, tooth: 0, r: ans.blues ? R[1] + 3 : R[2] + 3 }); for (const k in vel) vel[k] = 0; }
    Object.assign(aim, { a: next - 44.4, b: next + 44.4, tooth: toothOn() ? 30 : 0, r: ans.blues ? R[1] + 3 : R[2] + 3 });
    if (calm.matches) { Object.assign(lens, aim); paintLens(); } else if (!lensRaf) { lensLast = performance.now() - 16; lensRaf = requestAnimationFrame(moveLens); }
    shown = true;
  }
  const toothOn = () => ans && ans.certain && !ans.blues;
  const isTooth = (ring, p) => toothOn() && ring === 1 && p === T.pc(ans.k + 2);

  function drawWheel() {
    aimLens();
    const seat = ch => { const f = T.family(ch.q); return f === 'min' || f === 'dim' ? `1,${T.posMin(ch.root)}` : `0,${T.posMaj(ch.root)}`; };
    const c = cur(), now = c && seat(c), house = ans && (ans.minor ? `1,${T.posMin(ans.tonic)}` : `0,${T.posMaj(ans.tonic)}`);
    put($('w-was'), uniq(st.chords.map(seat)).filter(id => id !== now).map(id => { const [ring, p] = id.split(',').map(Number), r = R[ring] - 11, w = 9; return `<path class="${id === house ? 'home' : ''}" d="M${pt(r, p * 30 - w)}A${r} ${r} 0 0 1 ${pt(r, p * 30 + w)}"/>`; }).join(''));
    // The lit cell is the one in the logo: it stands one step out of the record.
    const block = (id, out, cls = '') => {
      const [ring, p] = id.split(',').map(Number), d = i => soft(R[ring + 1] - 3 + i, (ring ? R[1] + 3 : 500) + out - i, p * 30 - 15.4 + i * (ring ? .19 : .14), p * 30 + 15.4 - i * (ring ? .19 : .14), 20 - i);
      return `<path class="body ${cls}" d="${d(0)}"/><path class="sheen" d="${d(4)}"/><path class="shine" d="${d(6)}"/>`;
    };
    put($('w-home'), house && house !== now ? block(house, 0) : '');
    put($('w-on'), now ? block(now, now[0] === '0' ? 22 : 6, now === house ? 'home' : '') : '');
    const used = new Set(st.chords.map(seat));
    const inKey = (p, k) => { const d = T.pc(p - k); return d < 2 || d === 11; };
    cells.forEach(({ ring, p, g, nm, nu, hit }) => {
      const tooth = isTooth(ring, p), near = ans && !(ans.blues && ring) && (inKey(p, ans.k) || tooth), root = T.readNote((ring ? T.MIN : T.MAJ)[p]).pc;
      const ch = { root, q: tooth ? 'dim' : ring ? 'min' : 'maj' }, id = `${ring},${p}`, dimNow = id === now && c && T.family(c.q) === 'dim';
      const label = N(near ? T.rootName(ch, ans) : (ring ? T.MIN : T.MAJ)[p]) + (tooth || dimNow ? '°' : ring ? 'm' : '');
      nm.textContent = label; nu.textContent = near ? T.numeral(ch, ans) + (ans.blues ? '7' : '') : '';
      nm.style.fontSize = `${(ring ? 46 : 60) * Math.min(1, (st.latin ? (ring ? 2.5 : 2.2) : ring ? 3.4 : 2.6) / label.length)}px`;
      g.classList.toggle('near', !!near); g.classList.toggle('now', id === now); g.classList.toggle('house', id === house); g.classList.toggle('used', used.has(id));
      g.classList.toggle('maybe', !!ans && !near && ans.windows.some(k => inKey(p, k)));
      hit.setAttribute('aria-label', `${label.replace(/m$|°$/, '')} ${tooth ? 'diminished' : mode(ring)}`);
    });

    // The hub is a third ring: the chord in your hands, and round it every type it can be. The plain
    // one is at twelve and its opposite, major or minor, at six.
    const hub = $('w-hub');
    if (!c) { paint(hub, '<text class="ask" x="500" y="486">Tap your</text><text class="ask" x="500" y="540">chord</text>'); return; }
    const full = name(c), fam = T.family(c.q), row = [...(fam === 'min' || fam === 'dim' ? MINQ : MAJQ)], size = Math.max(28, 12.5 * unit); let free = 290;
    if (!row.some(([q]) => q === c.q)) row[row.length - 1] = [c.q, T.Q[c.q].suf];        // typed or marked, and not among the usual ones
    const types = row.map(([q, l], i) => {
      const a = i * 45, f = size * Math.min(1, 5 / l.length), w = f * (1 + l.length * .56), far = Math.min(186, 236 - w / 2 * Math.abs(Math.sin(a * Math.PI / 180))), [x, y] = pt(far, a).split(' ').map(Number), on = q === c.q;
      if (i % 4 === 2) free = Math.min(free, 2 * far - w - 30);                         // the name fits between three o'clock and nine
      return `<g class="type${on ? ' on' : ''}"><rect aria-hidden="true" x="${x - w / 2}" y="${y - f * .85}" width="${w}" height="${f * 1.7}" rx="${f * .85}"/><text aria-hidden="true" x="${x}" y="${y}" style="font-size:${f}px">${l}</text><path class="hit" tabindex="0" role="button" aria-pressed="${on}" aria-label="${N(T.rootName(c, ans))} ${l}" data-act="quality" data-q="${q}" d="${sector(120, R[3], a - 22.5, a + 22.5)}"/></g>`;
    });
    paint(hub, `<text class="big" x="500" y="506" style="font-size:180px">${full}</text>` + types.join(''));
    const big = hub.firstChild, wide = big.getComputedTextLength(); if (wide > free) big.style.fontSize = 180 * free / wide + 'px';
  }

  /* ── the answer ── */
  const MAJQ = [['maj', 'maj'], ['maj7', 'maj7'], ['7', '7'], ['add9', 'add9'], ['min', 'min'], ['sus4', 'sus4'], ['9', '9'], ['sus2', 'sus2']];
  const MINQ = [['min', 'min'], ['m6', 'm6'], ['m7', 'm7'], ['m7b5', 'm7♭5'], ['maj', 'maj'], ['dim', 'dim'], ['m9', 'm9'], ['m11', 'm11']];
  const TRIES = ['Am F C G', 'Dm7 G7 Cmaj7', 'A7 D7 E7'];
  // One line is all a phone can spare. Away from Apple the typeface is wider: the sentence gets smaller, the neck stays.
  function fitReason() {
    const r = $('reason'); r.style.fontSize = r.style.whiteSpace = ''; if (!ans || innerWidth >= 600) return;
    r.style.whiteSpace = 'nowrap'; const extra = r.querySelector('span'), by = () => r.clientWidth / r.scrollWidth;
    if (extra) { extra.hidden = false; extra.hidden = by() < .9; }
    if (by() < 1) r.style.fontSize = `${Math.max(12.5, Math.floor(parseFloat(getComputedStyle(r).fontSize) * by() * 10) / 10)}px`;
    if (r.scrollWidth > r.clientWidth) r.style.whiteSpace = '';
  }
  document.fonts?.addEventListener?.('loadingdone', () => { fitReason(); drawWheel(); measure(); });
  function drawAnswer() {
    const s = speak(), c = cur();
    if ($('headline').innerHTML !== s.head) $('headline').innerHTML = s.head;
    paint($('reason'), s.why); $('caption').textContent = s.cap;
    // the same seven notes from the other home: always one tap away, and one tap back
    const flip = $('flip'); flip.hidden = !ans || ans.blues;
    if (!flip.hidden) { const other = keyName(ans.k, !ans.minor); flip.dataset.k = ans.k; flip.dataset.m = +!ans.minor; flip.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5h11M10.8 2.3 13.5 5l-2.7 2.7M13.5 11h-11M5.2 8.3 2.5 11l2.7 2.7"/></svg><span>See it from</span> ${other}`; flip.setAttribute('aria-label', `See it from ${other}`); }
    fitReason();
    const tone = c ? new Set(T.pcs(c)) : new Set();
    paint($('notes'), ans ? T.scaleOver(c, ans).sort((a, b) => T.pc(a.pc - ans.tonic) - T.pc(b.pc - ans.tonic)).map(n => {
      const was = n.bent && ans.notes.find(o => o.letter === n.letter);
      return `<button type="button" data-act="note" data-m="${55 + T.pc(ans.tonic - 7) + T.pc(n.pc - ans.tonic)}" class="${n.pc === ans.tonic ? 'home ' : ''}${tone.has(n.pc) ? 'in ' : ''}${n.bent ? 'bent ' : ''}${n.sure ? '' : 'open'}"><span>${N(n.name)}</span><small>${was ? `not ${N(was.name)}` : n.sure ? n.deg || degree(n) : `or ${n.alts.map(N).join(', ')}`}</small></button>`; }).join('') : '');

    const tie = ans && T.tieBreak(ans, st.chords);
    // Promise exactly what the next screen will say, by asking the same engine.
    // It goes in after the chord you are on, like a word where the cursor is.
    const at = spot(), upto = at ? st.chords.slice(0, at) : st.chords;       // before the first comes the last: it is a loop
    const leads = ch => { const a = T.read(st.chords.toSpliced(at, 0, ch), st.pin); return `${a.k === ans.k && a.minor === ans.minor ? 'stays in' : 'makes it'} ${N(a.tonicName)} ${mode(a.minor)}`; };
    const offer = (ch, why) => `<button type="button" data-act="add" data-root="${ch.root}" data-q="${ch.q}"><b class="glass${name(ch).length > 3 ? ' long' : ''}">${name(ch)}</b><span>${why}</span></button>`;
    $('next').className = !ans ? 'tries' : tie ? 'tie' : 'flow';
    const was = [...$('next').querySelectorAll('b.glass')].map(b => b.textContent);
    paint($('next'), !ans ? `<p>Or hear one of these</p><div>${TRIES.map(t => `<button type="button" class="glass" data-act="try" data-v="${t}">${t.split(' ').map(x => `<b>${name(T.parse(x), null)}</b>`).join('')}</button>`).join('')}</div>`
      : tie ? `<p>Which feels right?</p><div>${offer(tie.stay, leads(tie.stay))}${offer(tie.go, leads(tie.go))}</div>`
      : `<p>After ${name(upto.at(-1))}, try</p><div>${T.next(upto, ans).map(n => offer(n, n.why)).join('')}</div>`);
    if (ans && !calm.matches) $('next').querySelectorAll('b.glass').forEach((b, i) => { if (was[i] !== b.textContent) b.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); });
  }
  function degree(n) { return ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'][T.pc(n.pc - ans.tonic)]; }

  /* ── the deck: progression, neck and keys ── */
  const CROSS = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2L2 10"/></svg>';
  function drawDeck() {
    const tiles = st.chords.map((ch, i) => { const n = name(ch), on = i === st.sel, num = T.numeral(ch, ans) + (ans.blues ? '7' : '');
      return `<li class="${on ? 'sel' : ''}"><button type="button" class="name" data-act="select" data-i="${i}" aria-current="${on}">${n}<small>${num}</small></button><button type="button" class="x" data-act="remove" data-i="${i}" aria-label="Remove ${n}"${on && !playing ? '' : ' tabindex="-1" aria-hidden="true"'}>${CROSS}</button><i></i></li>`; });
    if (undo && tiles.length) tiles.splice(undo.i, 0, '<li class="undo"><button type="button" class="name" data-act="undo">Undo</button></li>');
    paint($('chips'), tiles.join(''));
    const box = $('chips'), sel = box.querySelector('.sel');
    if (sel) box.scrollTo({ left: sel.offsetLeft - box.offsetLeft - (box.clientWidth - sel.offsetWidth) / 2, behavior: calm.matches || !body.classList.contains('ready') ? 'auto' : 'smooth' });
    $('typed').placeholder = st.chords.length ? `Type the next: ${st.latin ? 'Sol7' : 'G7'}` : `Type it: ${st.latin ? 'Lam Fa Do Sol' : 'Am F C G'}`;
    $('typed').parentNode.classList.toggle('bad', wrong); $('typed').setAttribute('aria-invalid', wrong);
    $('bpm').innerHTML = `${st.bpm} <small>bpm</small>`;
    $('clear').textContent = st.chords.length ? 'Clear' : undo ? 'Undo clear' : '';
    $('play').setAttribute('aria-label', playing ? 'Stop' : 'Play');
    body.classList.toggle('playing', playing);
  }

  const el = (tag, a) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
  const BASS = { 0: 'Root<span> position</span>', 1: '1st inv<span>ersion</span>', 2: '2nd inv<span>ersion</span>', 3: '3rd inv<span>ersion</span>', ninth: '9th<span> in the</span> bass' };
  function voicings(ch) {
    if (st.inst === 'guitar') {
      const three = st.triads ? Shapes.triads(ch) : [];
      return (three.length ? three : Shapes.voicings(ch).map(fr => ({ fr }))).map(v => ({ ...v, midis: Shapes.midis(v.fr) }));
    }
    // Everything stays between C3 and B4, so the phone keyboard never has to scroll or jump.
    const iv = T.Q[ch.q].iv, low = 48 + ch.root;
    if (ch.bass !== undefined) return [{ midis: [48 + ch.bass, ...T.pcs(ch).filter(p => p !== ch.bass).map(p => 48 + ch.bass + T.pc(p - ch.bass))].sort((a, b) => a - b) }];
    return [...Array(Math.min(iv.length, 4)).keys()].map(inv => {
      let m = iv.map((v, i) => low + v + (i < inv || (v < 4 && i > 2) ? 12 : 0)).sort((a, b) => a - b);
      if (m.at(-1) > 71 && m[0] >= 60) m = m.map(x => x - 12);
      return { midis: m.map(x => (x > 71 ? x - 12 : x)).sort((a, b) => a - b) };
    });
  }
  // Each chord remembers where you play it: one place for shapes, one for triads, one for the keys.
  const slot = () => (st.inst === 'piano' ? 'keys' : st.triads ? 'three' : 'shape');
  const placed = (ch, n) => { const i = ch.at?.[slot()] || 0; return ((i % n) + n) % n; };
  const voice = ch => { const v = voicings(ch); return v[placed(ch, v.length)] || null; };

  function look() {           // pitch class → how it should be drawn right now
    const m = new Map(), c = cur();
    if (!ans || marks) return m;
    T.scaleOver(c, ans).forEach(n => m.set(n.pc, { name: n.name, on: n.pc === ans.tonic ? 'home' : n.sure ? 'scale' : 'open' }));
    return m;
  }
  // Where the next chord goes: after the one you are on, or in the hole you have just made.
  const spot = () => (playing ? st.chords.length : undo && st.chords.length ? undo.i : st.sel + 1);
  const plain = p => T.MAJ[T.posMaj(p)];
  const word = (x, y, r, s, cls) => `<text x="${x.toFixed(1)}" y="${(y + .5).toFixed(1)}" class="${cls}" style="font-size:${Math.min(r * 1.06, r * 2.9 / Math.max(1.7, s.length)).toFixed(1)}px">${s}</text>`;
  const dot = (x, y, r, s, cls) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" class="${cls ? 'd ' + cls : 'none'}"/>${word(x, y, r, s, cls || 'none')}`;
  const high = () => $('light').offsetHeight;          // the whole screen, also where innerHeight falls short (see --sink)

  /* ── who gets which pixel ── */
  // On a phone the circle takes what the neck and its controls do not need, and what the circle cannot
  // use makes the strings wider. The heights here are the ones style.css gives each piece.
  const LAND = matchMedia('(max-height: 599.9px) and (min-width: 600px)');
  let gap = 25, grown = 25, nums = true, inner = 0, unit = 2.5;      // unit: how many of the circle's 1000 parts make a pixel
  function fit() {
    const H = high(), W = page.clientWidth, set = (k, v) => page.style.setProperty(k, v), px = (e, k) => parseFloat(getComputedStyle(e)[k]) || 0, between = (lo, x, hi) => Math.max(lo, Math.min(hi, x));
    if (DESK.matches) {
      gap = between(25, H * .027, 36); nums = true; inner = Math.min(W - 32, 1560) - 32 - 212; page.style.removeProperty('--w'); set('--neck', gap * 6 + 18 + 'px');
    } else {
      const rest = 18 + 56 + 52 + px(body, 'scrollPaddingBottom'), free = H - px(document.querySelector('main'), 'paddingTop') - 110 - rest - 4;
      if (LAND.matches) {
        const left = px(body, 'scrollPaddingLeft'), w = Math.min((H - 16) / 1.04, (W - left) * .43); set('--w', w + 'px');
        nums = free > 6 * 20 + 17; gap = between(17, (free - (nums ? 17 : 2)) / 6, 25); inner = W - left - w - 26 - px(body, 'scrollPaddingRight') - 24;
      } else {
        // 1.042: the lit cell stands out of the circle above, the blue disc below
        const room = free - 20, cap = Math.min(W - 20, 640), fits = room >= 246 * 1.042 + 104; nums = room >= 264 * 1.042 + 137;
        const edge = nums ? 17 : 2, w = fits ? between(246, (room - (nums ? 137 : 112)) / 1.042, cap) : Math.min(cap, (room + 44) / 1.042, Math.max(270, (H - 333) / 1.042));      // a very short phone: the neck waits under the sheet
        set('--w', w + 'px'); gap = between(fits ? 17 : 21, Math.floor((room - w * 1.042 - edge) / .6) / 10, 32); inner = Math.min(W, 860) - 24;
      }
    }
    grown = DESK.matches || LAND.matches ? gap : between(gap, (H - 440) / 6, 40);        // while you mark notes: a finger fits between two strings
    unit = 1000 / document.querySelector('.disc').offsetWidth; set('--unit', unit.toFixed(3));
  }

  function drawBoard() {
    const b = $('board'), W = inner, wide = W > 700, c = cur(), map = look(), step = marks ? grown : gap, H = step * 6 + 2 + (nums ? 15 : 0);
    if (W < 200) return;                    // not laid out yet
    const v = c && !marks ? voice(c) : null, spelled = c ? new Map(T.tones(c, ans).map(t => [t.pc, t.name])) : new Map();
    let s = '', taps = '';                 // what you see, and over it what you touch and hear described
    if (st.inst === 'guitar') {
      const frets = wide ? 15 : Math.max(12, ...(v ? v.fr : [])), nut = wide ? 48 : 29, top = step / 2 + 1, neck = step * 6 + 2;
      const ws = [...Array(frets).keys()].map(i => 2 ** (-i / (wide ? 22 : 60))), sum = ws.reduce((a, x) => a + x), x = [nut];
      ws.forEach(w => x.push(x.at(-1) + w / sum * (W - nut)));
      const mid = f => (f ? (x[f - 1] + x[f]) / 2 : nut / 2 - 2), y = str => top + (5 - str) * step, r = Math.min(step / 2 - 1.2, (x[frets] - x[frets - 1]) / 2 - 1.2, 16);
      s += el('rect', { x: nut, y: 0, width: W - nut, height: neck, rx: 5, class: 'wood' });
      [3, 5, 7, 9, 12, 15].filter(f => f <= frets).forEach(f => {
        (f === 12 ? [1.5, 4.5] : [3]).forEach(k => { s += el('circle', { cx: mid(f), cy: k * step + 1, r: wide ? 5 : 4, class: 'inlay' }); });
        if (nums) s += `<text class="fretno" x="${mid(f)}" y="${H - 5}">${f}</text>`;
      });
      for (let f = 1; f <= frets; f++) s += el('rect', { x: x[f] - 1, y: 0, width: 2, height: neck, class: 'fret' });
      s += el('rect', { x: nut - 5, y: 0, width: 5, height: neck, rx: 1.5, class: 'nut' });
      for (let str = 0; str < 6; str++) { const w = 2.6 - str * .34; s += el('rect', { x: 0, y: y(str) - w / 2, width: W, height: w, class: str < 3 ? 'string' : 'string plain', 'data-n': str }); }
      const low = v ? Math.min(...v.fr.filter(f => f !== null)) : 0, at = v ? v.fr.map((f, i) => (f === low ? i : -1)).filter(i => i >= 0) : [];
      s += low > 0 && at.length > 2 ? el('line', { x1: mid(low), x2: mid(low), y1: y(at[0]), y2: y(at.at(-1)), class: 'barre', 'stroke-width': r * .95 }) : '<line class="none"/>';
      const three = v && v.bass !== undefined;           // triads live on the thin strings: the rest steps back
      for (let str = 0; str < 6; str++) for (let f = 0; f <= frets; f++) {
        const m = Shapes.OPEN[str] + f, p = T.pc(m), n = map.get(p);
        if (marks && marks[str] === f) s += dot(mid(f), y(str), r, N(plain(p)), 'mark');
        else if (v && v.fr[str] === f) s += dot(mid(f), y(str), r, N(spelled.get(p) || plain(p)), `chord n${str}${p === ans.tonic ? ' home' : ''}`);
        else s += dot(mid(f), y(str), r - 1.2, n ? N(n.name) : '', n ? n.on + (three && str < 3 ? ' rest' : '') : '');
        taps += `<rect class="tap" tabindex="${marks ? 0 : -1}" role="button" aria-label="String ${6 - str}, fret ${f}" data-act="fret" data-s="${str}" data-f="${f}" x="${f ? x[f - 1] : 0}" y="${y(str) - step / 2}" width="${f ? x[f] - x[f - 1] : nut}" height="${step}"/>`;
      }
    } else {
      const from = wide ? 36 : 48, to = wide ? 83 : 71, white = [0, 2, 4, 5, 7, 9, 11], keys = [];
      for (let m = from; m <= to; m++) keys.push(m);
      const w = W / keys.filter(m => white.includes(m % 12)).length, on = new Set(v ? v.midis : []), dark = [];
      const key = (m, x, ww, h, isWhite) => {
        const p = T.pc(m), n = map.get(p), hit = marks ? marks.includes(m) : on.has(m), r = Math.min(ww / 2 - 1.5, wide ? 15 : 13), cy = h - r - 7, label = N(hit ? (!marks && spelled.get(p)) || plain(p) : n ? n.name : '');
        s += el('rect', { 'data-k': m, x: x + (isWhite ? .7 : 0), y: -8, width: ww - (isWhite ? 1.4 : 0), height: h + 8, rx: isWhite ? 6 : 4, class: `${isWhite ? 'key-w' : 'key-b'}${hit ? ' key-on' : ''}` });
        s += dot(x + ww / 2, cy, hit ? r * 1.1 : r - .5, label, hit ? 'onkey' : n ? `${n.on} ${isWhite ? 'ink' : 'pale'}` : '');
        taps += `<rect class="tap" tabindex="${marks ? 0 : -1}" role="button" aria-label="${N(plain(p))}" data-act="pkey" data-m="${m}" x="${x}" y="0" width="${ww}" height="${h}"/>`;
      };
      let i = 0;
      keys.forEach(m => { if (white.includes(m % 12)) key(m, i++ * w, w, H, true); else dark.push([m, i * w - w * .31]); });
      dark.forEach(([m, x]) => key(m, x, w * .62, H * .6, false));
    }
    b.setAttribute('viewBox', `0 0 ${W} ${H}`); b.style.width = W + 'px'; b.style.height = H + 'px';
    paint(b, `<g aria-hidden="true">${s}</g>${taps}`);
    b.setAttribute('aria-label', st.inst === 'guitar' ? 'Guitar neck' : 'Keyboard');

    document.querySelectorAll('[data-act=inst]').forEach(e => e.setAttribute('aria-pressed', e.dataset.v === st.inst));
    document.querySelector('.seg').classList.toggle('right', st.inst === 'piano');
    $('triads').hidden = !!marks || st.inst !== 'guitar'; $('triads').setAttribute('aria-pressed', st.triads);
    const total = c ? voicings(c).length : 0, idx = total ? placed(c, total) + 1 : 0;
    const chev = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
    const says = v && v.bass !== undefined ? BASS[v.bass] : `${st.inst === 'guitar' ? '<span>Shape </span>' : 'Voicing '}${idx} of ${total}`;
    paint($('voicing'), marks || total < 2 ? '' : `<button type="button" data-act="shape" data-d="-1" aria-label="Previous shape">${chev('M10 3L5 8l5 5')}</button><output>${says}</output><button type="button" data-act="shape" data-d="1" aria-label="Next shape">${chev('M6 3l5 5-5 5')}</button>`);
    if (marks) {
      const m = marked(), id = named(m);
      paint($('marking'), (id ? `<button type="button" class="use" data-act="use">Use ${name(id, null)}</button>` : `<span>${m.length > 1 ? 'No chord by that name yet.' : st.inst === 'guitar' ? 'Mark the notes you are holding.' : 'Mark the keys you are playing.'}</span>`) + '<button type="button" class="soft" data-act="unmark">Cancel</button>');
    } else paint($('marking'), '');
  }
  const named = m => { const id = T.identify(m)[0]; return id && { root: id.root, q: id.q, ...(id.bass === id.root || m.length < 3 ? {} : { bass: id.bass }) }; };

  // What you hear is what you see: each string shakes when its note comes in, the keys go down.
  function pluck(v, late = 0, soft = 1) {
    if (calm.matches || !v) return;
    const b = $('board'), go = (e, frames, o) => e?.animate(frames, { delay: Math.max(0, late), ...o });
    if (st.inst === 'piano') return v.midis.forEach(m => b.querySelectorAll(`[data-k="${m}"]`).forEach(e => go(e, [{ transform: 'translateY(0)' }, { transform: `translateY(${3 * soft}px)`, offset: .12 }, { transform: 'translateY(0)' }], { duration: 420, easing: 'ease-out' })));
    v.fr.map((f, n) => (f === null ? -1 : n)).filter(n => n >= 0).forEach((n, i) => {
      const w = (2.4 - n * .22) * soft, o = { delay: Math.max(0, late + i * 21) };
      go(b.querySelector(`[data-n="${n}"]`), [0, 1, -.8, .55, -.35, .18, 0].map(k => ({ transform: `translateY(${(k * w).toFixed(2)}px)` })), { ...o, duration: 380 });
      go(b.querySelector(`circle.n${n}`), [{ transform: 'scale(1)' }, { transform: `scale(${1 + .2 * soft})`, offset: .16 }, { transform: 'scale(1)' }], { ...o, duration: 340, easing: 'ease-out' });
    });
  }
  const marked = () => (st.inst === 'guitar' ? marks.map((f, s) => (f === null ? null : Shapes.OPEN[s] + f)).filter(n => n !== null) : [...marks]);

  /* ── songs: saved on this device, sent as a link that carries the chords ── */
  let songs = (() => { try { const a = JSON.parse(localStorage.getItem(STORE + ':songs')); return Array.isArray(a) ? a.filter(s => s && Array.isArray(s.chords) && s.chords.length && s.chords.every(c => T.Q[c.q] && c.root >= 0 && c.root < 12)).map((s, i) => ({ ...s, at: s.at || i + 1 })) : []; } catch { return []; } })();
  let naming = -1, gone = null, before = null, copied = -1;
  const store = () => { try { localStorage.setItem(STORE + ':songs', JSON.stringify(songs)); } catch {} };
  const names = (chs, pin) => { const a = T.read(chs, pin); return chs.map(c => name(c, a)).join(' '); };
  const now = () => ({ chords: st.chords.map(copy), pin: st.pin, bpm: st.bpm, inst: st.inst, triads: st.triads });
  const print = s => JSON.stringify([s.chords.map(c => [c.root, c.q, c.bass ?? '', c.frets || '', Object.entries(c.at || {}).filter(([, n]) => n).sort()]), s.pin && [s.pin.k, s.pin.minor], s.bpm || 92, s.inst || 'guitar', !!s.triads]);
  // The song on the table: the one opened or saved last, or one that is exactly the same.
  const mine = () => (st.chords.length ? songs.find(s => s.at === st.song) || songs.find(s => print(s) === print(now())) : null);
  const ICON = { pen: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2l3.2 3.2M4 16l.8-3.6 9-9a1.6 1.6 0 0 1 2.2 0l.6.6a1.6 1.6 0 0 1 0 2.2l-9 9L4 16Z"/></svg>', send: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 12.5V2.5M6.6 5.6 10 2.4l3.4 3.2M6 8.5H4.5v8.6h11V8.5H14"/></svg>', done: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4L16 6"/></svg>' };
  function drawSongs() {
    const on = mine(), changed = on && print(on) !== print(now());
    const row = (s, i) => (i === naming
      ? `<li><input id="naming" value="${safe(s.name)}" maxlength="60" name="title" aria-label="Title of the song" autocomplete="off" enterkeyhint="done"></li>`
      : `<li><button type="button" class="song" data-act="open" data-i="${i}"${s === on ? ' aria-current="true"' : ''}><b>${safe(s.name)}</b><small>${names(s.chords, s.pin)}</small></button>${s === on ? `<button type="button" class="tool" data-act="rename" data-i="${i}" aria-label="Rename ${safe(s.name)}">${ICON.pen}</button>` : ''}<button type="button" class="tool" data-act="send" data-i="${i}" aria-label="${copied === i ? 'Link copied' : `Share ${safe(s.name)}`}">${copied === i ? ICON.done : ICON.send}</button><button type="button" class="tool x" data-act="forget" data-i="${i}" aria-label="Delete ${safe(s.name)}">${CROSS}</button></li>`);
    const rows = songs.map(row);
    if (gone) rows.splice(gone.i, 0, `<li class="gone"><span>${safe(gone.song.name)} deleted</span><button type="button" data-act="unforget">Undo</button></li>`);
    $('songs').innerHTML = `<h3>Songs</h3>${changed ? `<button type="button" class="wide" data-act="update">Save changes to ${safe(on.name)}</button><button type="button" class="wide quiet" data-act="keep">Save as a new song</button>` : st.chords.length && !on ? '<button type="button" class="wide" data-act="keep">Save this one</button>' : ''}${before ? `<button type="button" class="wide quiet" data-act="back">Back to ${names(before.chords, before.pin)}</button>` : ''}`
      + (rows.length ? `<ul>${rows.join('')}</ul>` : st.chords.length ? '' : '<p>Nothing saved yet. Play something first.</p>');
    body.classList.toggle('naming', naming >= 0);          // the keyboard is up: the deck steps aside
    const box = $('naming');
    if (box) { box.focus({ preventScroll: true }); box.select(); }
  }
  function putOn(s) {                       // swap what is on the table, keeping a way back
    stop();
    const on = mine(); if (st.chords.length && print(now()) !== print({ ...now(), ...s }) && !(on && print(on) === print(now()))) before = { ...now(), song: st.song };
    Object.assign(st, { chords: s.chords.map(copy), pin: s.pin || null, sel: s.chords.length - 1, song: s.song || null });
    if (s.triads !== undefined) st.triads = s.triads;
    if (s.bpm) st.bpm = Math.min(200, Math.max(40, +s.bpm || 92)); if (s.inst) st.inst = s.inst;
    undo = null; marks = null; open = false; render();
  }
  const link = s => { const a = T.read(s.chords, s.pin); return `${HOME}#c=${s.chords.map(c => encodeURIComponent(T.chordName(c, a))).join(',')}&t=${s.bpm || 92}${s.pin && a.k === s.pin.k && a.minor === s.pin.minor ? `&k=${encodeURIComponent(a.tonicName + (a.minor ? 'm' : ''))}` : ''}`; };
  function fromLink() {
    const q = new URLSearchParams(location.hash.slice(1).replace(/\+/g, '%2B')), chs = (q.get('c') || '').split(',').slice(0, MAX).map(T.parse);
    if (!q.get('c') || chs.some(c => !c)) return false;
    history.replaceState(null, '', location.pathname + location.search);
    const key = q.get('k') && T.parse(q.get('k')), minor = key?.q === 'min';
    putOn({ chords: chs, bpm: q.get('t'), pin: key ? { k: minor ? T.posMin(key.root) : T.posMaj(key.root), minor } : null });
    return true;
  }
  const commit = () => { if (naming < 0) return; const v = $('naming').value.trim(), s = songs[naming]; naming = -1; if (v) s.name = v; store(); drawSongs(); };

  /* ── the sheet: on a phone the deck rests at a height and pulls up, like Maps ── */
  const deck = $('deck'), PEEK = [];
  let height = 0, typing = false;
  function measure() {
    body.classList.toggle('marking', !!marks);
    if (DESK.matches || typing) { deck.style.height = ''; return; }
    const edge = parseFloat(getComputedStyle(deck).paddingBottom), top = deck.getBoundingClientRect().top, bottom = q => deck.querySelector(q).getBoundingClientRect().bottom - top;
    const under = LAND.matches ? $('answer') : document.querySelector('main');
    if (!ans && !marks) { deck.style.height = ''; height = 0; return; }
    const room = high() - under.getBoundingClientRect().bottom + 1, all = Math.min(bottom('.more') + 6 + edge, high() - 56);
    const stops = (marks ? ['.tools'] : ['.tools', '#board', '.line']).map(q => bottom(q) + (q === '.tools' ? edge : q === '.line' ? 7 : edge + 6));
    PEEK[0] = marks ? stops[0] : stops.find(h => h <= room) || stops[2]; PEEK[1] = all;
    height = PEEK[+open]; deck.style.height = height + 'px';
  }
  function setOpen(v) {
    open = v; $('grab').setAttribute('aria-expanded', v); $('grab').setAttribute('aria-label', v ? 'Show less' : 'Show more');
    body.classList.toggle('sheet-open', v); measure();
  }
  // Typing on a phone: the field goes up to where the keyboard will end before iOS
  // looks for it. Otherwise iOS pushes the whole page up and the scale disappears.
  const vv = window.visualViewport, page = document.documentElement;
  let tall = 0, keys = 0, settled = false;
  function lift() {
    if (!typing) return;
    const shrunk = page.clientHeight < tall - 120, kb = Math.max(0, tall - vv.height - vv.offsetTop);
    if (kb > 120 && !shrunk) keys = kb;
    page.style.setProperty('--kb', (shrunk || (settled && kb < 120) ? 0 : keys || tall * .47) + 'px');
    if (vv.offsetTop || scrollY) scrollTo(0, 0);
  }
  function startTyping() {
    if (typing || DESK.matches || !vv) return;
    typing = true; settled = false; tall = page.clientHeight;
    deck.classList.add('pulling'); body.classList.add('typing'); measure(); lift(); deck.offsetHeight;
    setTimeout(() => { settled = true; lift(); }, 900);            // a real keyboard: nothing to dodge
  }
  function endTyping() { if (!typing) return; typing = false; body.classList.remove('typing'); deck.offsetHeight; deck.classList.remove('pulling'); measure(); resized(); }
  vv?.addEventListener('resize', lift); vv?.addEventListener('scroll', lift);

  let pull = null;
  deck.addEventListener('pointerdown', e => {
    if (DESK.matches || typing || body.classList.contains('empty') && !marks || !e.target.closest('#grab, .line') || e.target.closest('#play, .x')) return;
    pull = { y: e.clientY, x: e.clientX, h: height, id: e.pointerId, on: false, t: e.timeStamp, last: e.clientY, v: 0 };
  });
  addEventListener('pointermove', e => {
    if (!pull || e.pointerId !== pull.id) return;
    const dy = pull.y - e.clientY;
    if (!pull.on) { if (Math.abs(dy) < 7 || Math.abs(e.clientX - pull.x) > Math.abs(dy)) return; pull.on = true; deck.classList.add('pulling'); }
    pull.v = pull.v * .5 + (pull.last - e.clientY) / Math.max(1, e.timeStamp - pull.t) * .5; pull.last = e.clientY; pull.t = e.timeStamp;
    let h = pull.h + dy; const [lo, hi] = PEEK;
    if (h > hi) h = hi + (h - hi) * .18; if (h < lo) h = lo + (h - lo) * .25;
    deck.style.height = h + 'px';
  }, { passive: true });
  const drop = e => {
    if (!pull || e.pointerId !== pull.id) return;
    const p = pull; pull = null;
    if (!p.on) return;
    deck.classList.remove('pulling');
    const h = deck.offsetHeight; swallow = e.timeStamp; tick(6);
    setOpen(Math.abs(p.v) > .35 ? p.v > 0 : h > (PEEK[0] + PEEK[1]) / 2);
  };
  let swallow = -1e3;
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  $('grab').addEventListener('click', e => { if (e.timeStamp - swallow > 350) setOpen(!open); });

  function render() {
    ans = T.read(st.chords, st.pin);
    body.classList.toggle('empty', !ans); body.classList.toggle('latin', st.latin);
    if (!ans && !marks) open = false;
    drawWheel(); drawAnswer(); drawDeck(); drawBoard(); setOpen(open);
    if (ans) Light.aim(ans.k * 30); else Light.rest();
    save();
  }

  /* ── actions ── */
  function hear(ch) { if (playing) return; Sound.hush(); const v = voice(ch); if (v) { Sound.chord(st.inst, v.midis, undefined, 1.9); pluck(v); } Light.hit(); }
  function add(ch, again) {               // again: typed on purpose, so the same chord twice is two bars
    tick(8);
    if (!again && !playing && same(cur(), ch) && !ch.frets && !undo) return hear(cur());
    if (st.chords.length >= MAX) return tell(`${MAX} chords is as long as a song gets`, $('chips'));
    const at = spot();
    st.chords.splice(at, 0, ch); if (playing) cue = at; else st.sel = at; undo = null; marks = null;
    render(); hear(ch);
  }
  function type(chs) {                     // all of them at once, and only the last one sounds
    chs.slice(0, -1).forEach(c => { const at = spot(); st.chords.splice(at, 0, c); if (!playing) st.sel = at; undo = null; });
    add(chs.at(-1), true);
  }
  let fade = 0;
  function takeOut(i) {                    // the chord leaves a hole for a moment: fill it, or undo
    undo = { chords: [...st.chords], sel: st.sel, pin: st.pin, song: st.song, i };
    st.chords.splice(i, 1); if (st.sel >= i) st.sel = Math.max(st.sel - 1, 0);
    if (!st.chords.length) { st.sel = -1; st.pin = null; stop(); }
    const hole = undo; clearTimeout(fade); fade = setTimeout(() => { if (undo === hole && st.chords.length) { undo = null; render(); } }, 6000);
    render();
  }
  const A = {
    cell(d) { const ring = +d.ring, p = +d.p; add({ root: T.readNote((ring ? T.MIN : T.MAJ)[p]).pc, q: isTooth(ring, p) ? 'dim' : ring ? 'min' : 'maj' }); },
    add: d => add({ root: +d.root, q: d.q }),
    quality(d) { const c = cur(); delete c.frets; delete c.at; if (c.q === d.q) delete c.bass; c.q = d.q; undo = null; tick(8); render(); hear(c); },
    pin(d) { st.pin = { k: +d.k, minor: !!+d.m }; render(); },
    select(d) { undo = null; if (playing) { bar = cue = +d.i; clearTimeout(timer); Sound.hush(); when = Sound.now() + .05; return step(); } st.sel = +d.i; render(); hear(cur()); },
    remove: d => takeOut(+d.i),
    undo() { if (!undo) return; const { chords, sel, pin, song } = undo; Object.assign(st, { chords, sel, pin, song }); undo = null; render(); },
    clear() {
      if (!st.chords.length) return A.undo();
      undo = { chords: st.chords, sel: st.sel, pin: st.pin, song: st.song, i: 0 }; Object.assign(st, { chords: [], sel: -1, pin: null, song: null }); stop(); render();
    },
    try(d) { st.chords = d.v.split(' ').map(T.parse); st.sel = st.chords.length - 1; st.pin = null; st.song = null; undo = null; render(); play(); },
    note(d) { Sound.chord(st.inst, [+d.m], undefined, 1.2); },
    inst(d) { st.inst = d.v; if (marks) marks = blank(); tick(8); render(); if (cur() && !marks) hear(cur()); },
    triads() { st.triads = !st.triads; tick(8); drawBoard(); save(); if (cur()) hear(cur()); },
    shape(d) { const c = cur(); c.at = { ...c.at, [slot()]: placed(c, voicings(c).length) + +d.d }; drawBoard(); save(); hear(cur()); },
    mark() { stop(); marks = blank(); open = false; render(); },
    unmark() { marks = null; render(); },
    keep() { st.song = Date.now(); songs.unshift({ name: names(st.chords, st.pin).slice(0, 60), ...now(), at: st.song }); naming = 0; gone = null; before = null; store(); save(); drawSongs(); },
    update() { Object.assign(mine(), now()); store(); drawSongs(); },
    rename(d) { naming = +d.i; drawSongs(); },
    open(d) { const s = songs[+d.i]; gone = null; putOn({ ...s, song: s.at }); $('menu').hidePopover(); hear(cur()); },
    back() { const b = before; before = null; putOn(b); before = null; drawSongs(); },
    forget(d) { gone = { i: +d.i, song: songs[+d.i] }; songs.splice(+d.i, 1); store(); drawSongs(); },
    unforget() { songs.splice(gone.i, 0, gone.song); gone = null; store(); drawSongs(); },
    async send(d) {
      const i = +d.i, s = songs[i], url = link(s);
      try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: s.name, url });
        await navigator.clipboard.writeText(url);
        copied = i; drawSongs(); setTimeout(() => { copied = -1; if (naming < 0) drawSongs(); }, 1600);
      } catch {}                                                    // closed the share sheet
    },
    use() { const id = named(marked()); add({ ...id, ...(st.inst === 'guitar' ? { frets: [...marks] } : {}) }, true); if (marks) { marks = null; render(); } },
    fret(d) {
      const s = +d.s, f = +d.f;
      if (marks) { marks[s] = marks[s] === f ? null : f; drawBoard(); tick(6); }         // one note per string, like the real thing
      Sound.chord('guitar', [Shapes.OPEN[s] + f], undefined, 1.4); pluck({ fr: Array(6).fill(null).with(s, f) });
    },
    pkey(d) { const m = +d.m; if (marks) { marks = marks.includes(m) ? marks.filter(x => x !== m) : [...marks, m]; drawBoard(); } Sound.chord('piano', [m], undefined, 1.4); pluck({ midis: [m] }); },
    slower() { st.bpm = Math.max(40, st.bpm - 4); drawDeck(); save(); },
    faster() { st.bpm = Math.min(200, st.bpm + 4); drawDeck(); save(); },
    play() { playing ? stop() : play(); },
  };
  const blank = () => (st.inst === 'guitar' ? Array(6).fill(null) : []);

  /* ── playback: one bar per chord, in a loop ── */
  let timer = 0, bar = 0, when = 0, cue = -1;       // cue: the chord you were on. Playing does not move your place in the song.
  function play() {
    if (!st.chords.length) return;
    Sound.wake(); Sound.hush(); playing = true; undo = null; cue = st.sel;
    bar = st.sel === st.chords.length - 1 ? 0 : Math.max(0, st.sel);        // from the top, or from the chord you picked
    when = Sound.now() + .08; step(); drawDeck();
  }
  function step() {
    if (!playing || !st.chords.length) return stop();
    const i = bar % st.chords.length, ch = st.chords[i], beat = 60 / st.bpm;
    st.sel = i; render(); Light.hit();
    const v = voice(ch);
    if (v) { Sound.chord(st.inst, v.midis, when, beat * 1.9, .5); Sound.chord(st.inst, st.inst === 'guitar' ? v.midis.slice(-4) : v.midis, when + beat * 2, beat * 1.8, .3);
      const ms = (when - Sound.now()) * 1000; pluck(v, ms); pluck(st.inst === 'guitar' ? { fr: v.fr.map((f, n) => (v.fr.slice(n).filter(x => x !== null).length > 4 ? null : f)) } : v, ms + beat * 2000, .55); }
    // four marks on the chord, one per beat: you see the change coming
    $('chips').querySelector('.sel i')?.animate([0, 1, 2, 3].map(n => ({ clipPath: `inset(0 ${75 - n * 25}% 0 0)`, easing: 'step-end', opacity: 1 })).concat({ clipPath: 'inset(0)', opacity: 1 }).map((k, n) => ({ ...k, offset: n / 4 })), { duration: beat * 4000 });
    when += beat * 4; bar = i + 1;
    timer = setTimeout(step, Math.max(0, (when - Sound.now() - .06) * 1000));
  }
  function stop() {
    clearTimeout(timer); if (!playing) return;
    playing = false; Sound.hush(); document.getAnimations().forEach(a => a.effect?.target?.closest?.('#board, #chips') && !(a instanceof CSSTransition) && a.cancel());
    st.sel = Math.min(Math.max(cue, 0), st.chords.length - 1); render();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || e.timeStamp - swallow < 350) return;
    if (naming >= 0) commit();
    // A mouse leaves the focus on what it touched, and then Space and the letters would go there.
    if (e.detail && document.activeElement !== body && !document.activeElement?.matches('input')) document.activeElement.blur();
    Sound.wake(); Sound.load(st.inst); stayAwake(); quiet();
    A[b.dataset.act](b.dataset);
  });
  $('menu').addEventListener('beforetoggle', e => { if (e.newState === 'open') { gone = null; if (open) setOpen(false); drawSongs(); } else commit(); });
  $('menu').addEventListener('keydown', e => { if (e.target.id === 'naming' && e.key === 'Enter') { e.preventDefault(); commit(); } });
  $('menu').addEventListener('focusout', e => { if (e.target.id === 'naming') setTimeout(() => { if (document.activeElement?.id !== 'naming') commit(); }, 120); });

  /* ── hands on the instrument: keep the screen on for ten minutes after the last tap ── */
  let lock = null, nap = 0;
  async function stayAwake() {
    clearTimeout(nap); nap = setTimeout(() => { if (playing) stayAwake(); else { lock?.release(); lock = null; } }, 6e5);
    if (lock || !navigator.wakeLock) return;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {}
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); Sound.sleep(); } });
  Sound.onLost(stop);
  const typed = $('typed');
  // What a reload would lose, for install.js to ask before it brings in a new version.
  window.Quinta = { busy: () => !!(playing || marks || undo || gone || before || naming >= 0 || typed.value || $('menu').matches(':popover-open')) };
  // The field moves before it takes the focus, so the focus has to be given by hand: when the
  // finger lifts, which is the moment iOS accepts for opening the keyboard.
  let from = null;
  typed.addEventListener('touchstart', e => { from = e.touches[0]; }, { passive: true });
  typed.addEventListener('touchend', e => {
    const t = e.changedTouches[0];
    if (typing || DESK.matches || !from || Math.hypot(t.clientX - from.clientX, t.clientY - from.clientY) > 12) return;
    e.preventDefault(); startTyping(); typed.focus({ preventScroll: true });
  });
  typed.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== typed) endTyping(); }, 60));
  typed.addEventListener('input', () => { if (wrong) { wrong = false; typed.parentNode.classList.remove('bad'); typed.removeAttribute('aria-invalid'); } quiet(); });
  if ('switch' in HTMLInputElement.prototype) $('latin').classList.add('native');      // iOS draws its own, haptics included
  $('latin').checked = st.latin;
  $('latin').addEventListener('change', e => { st.latin = e.target.checked; render(); });
  document.addEventListener('keydown', e => {
    const inField = e.target === typed;
    if ((e.metaKey || e.ctrlKey) && e.key === 'z' && undo && !typed.value && e.target.id !== 'naming') { e.preventDefault(); return A.undo(); }
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.id === 'naming') return;
    if (inField && e.key === 'Enter') {
      const words = typed.value.split(/[\s,|]+/).filter(Boolean), chs = words.map(T.parse), odd = words.find((w, i) => !chs[i]);
      if (!words.length) return;
      if (odd) {                             // say which one, and leave it picked to type over
        wrong = true; drawDeck(); tell(`“${odd}” is not a chord I know`, typed.parentNode);
        const at = typed.value.indexOf(odd); typed.setSelectionRange(at, at + odd.length); return;
      }
      if (st.chords.length + chs.length > MAX) return tell(`That is ${st.chords.length + chs.length} chords. ${MAX} is as long as a song gets`, typed.parentNode);
      Sound.wake(); Sound.load(st.inst); typed.value = ''; open = false;       // down with the sheet: the answer is what you want to see
      type(chs); if (DESK.matches) typed.focus({ preventScroll: true }); else typed.blur();
      return;
    }
    if (inField && typed.value) return;
    if (e.key === 'Backspace' && st.chords.length && (inField || e.target === body)) { e.preventDefault(); takeOut(playing ? st.chords.length - 1 : st.sel); }
    else if (e.key === ' ' && (inField || e.target === body)) { e.preventDefault(); A.play(); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('svg [role=button]')) { e.preventDefault(); Sound.wake(); Sound.load(st.inst); A[e.target.dataset.act](e.target.dataset); }
    else if (e.key === 'ArrowRight' && st.sel < st.chords.length - 1 && !inField) A.select({ i: st.sel + 1 });
    else if (e.key === 'ArrowLeft' && st.sel > 0 && !inField) A.select({ i: st.sel - 1 });
    else if (/^[a-gA-GsSlLrRmM]$/.test(e.key) && e.target === body) { if (!DESK.matches && ans) setOpen(true); typed.focus({ preventScroll: true }); }
  });
  // Everything is drawn for the height there is, and that height changes: Safari's bars come and go, and on
  // a cold start they arrive after the first drawing without any resize event. So the screen itself is watched.
  let sized = 0, seen = '';
  function resized() {
    cancelAnimationFrame(sized);
    sized = requestAnimationFrame(() => {
      const size = `${page.clientWidth} ${high()} ${devicePixelRatio}`;
      if (size === seen || typing || document.activeElement?.matches('input:not([type=checkbox])')) return;
      seen = size; fit(); render(); Light.fit();
    });
  }
  addEventListener('resize', resized); new ResizeObserver(resized).observe($('light'));

  fit(); buildWheel(); if (!fromLink()) render(); Light.fit();
  addEventListener('hashchange', fromLink);
  requestAnimationFrame(() => body.classList.add('ready'));
  // The first tap must answer at once: sound engine and samples are made ready while nobody waits.
  (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => Sound.load(st.inst), { timeout: 1500 });
}
