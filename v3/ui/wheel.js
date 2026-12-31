// The circle of fifths: twelve keys, the piece of glass over yours, and the chord in your hands in the middle.
import * as T from '../theory.js';
import { $, calm, paint, put } from './dom.js';
import { st, ui, cur } from './state.js';
import { N, name, mode, uniq } from './words.js';
import { size } from './size.js';

// The types round the hub, for a major and for a minor chord.
const MAJQ = [['maj', 'maj'], ['maj7', 'maj7'], ['7', '7'], ['add9', 'add9'], ['min', 'min'], ['sus4', 'sus4'], ['9', '9'], ['sus2', 'sus2']];
const MINQ = [['min', 'min'], ['m6', 'm6'], ['m7', 'm7'], ['m7b5', 'm7♭5'], ['maj', 'maj'], ['dim', 'dim'], ['m9', 'm9'], ['m11', 'm11']];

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

export function buildWheel() {
  const both = fn => [0, 1].map(ring => range.map(p => fn(ring, p)).join('')).join('');
  const lines = range.map(p => `<path d="M${pt(R[2], p * 30 - 15)}L${pt(R[0], p * 30 - 15)}"/>`).join('');
  $('wheel').innerHTML = `<defs>
      <linearGradient id="g-sheen" gradientUnits="userSpaceOnUse" x1="260" y1="20" x2="560" y2="760"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".42" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="g-edge" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="880" y2="960"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".28" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".26"/><stop offset=".74" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient>
    </defs><g aria-hidden="true"><circle id="w-cold" cx="500" cy="500" r="497"/><circle id="w-warm" cx="500" cy="500" r="497"/><circle class="plate" cx="500" cy="500" r="498"/>
    <g class="lines">${lines}<circle cx="500" cy="500" r="${R[1]}"/></g>
    <g id="w-lens"><path class="shade"/><path class="body"/><path class="sheen"/><path class="bevel"/><path class="edge"/></g><g class="cuts">${lines}<circle cx="500" cy="500" r="${R[1]}"/></g>
    <g id="w-home"></g><g id="w-on"></g><g id="w-was"></g>
    <g id="w-names">${both((ring, p) => { const [x, y] = pt(ring ? 307 : 428, p * 30).split(' '); return `<g class="${ring ? 'm' : 'M'}" transform="translate(${x} ${y})"><g><text class="nm"></text></g></g>`; })}</g>
    <circle cx="500" cy="500" r="${R[2] - 3}" id="w-hub-plate"/></g>
    <g id="w-hub"></g>
    ${both((ring, p) => `<path class="hit" tabindex="0" role="button" data-act="cell" data-ring="${ring}" data-p="${p}" d="${sector(R[ring + 1], R[ring], p * 30 - 15, p * 30 + 15)}"/>`)}`;
  $('w-names').querySelectorAll(':scope > g').forEach((g, i) => cells.push({ ring: +(i > 11), p: i % 12, g, nm: g.querySelector('.nm'), hit: $('wheel').querySelectorAll('.hit')[i] }));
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
  $('wheel').classList.toggle('found', !!ui.ans);
  if (!ui.ans) { shown = false; return; }
  const mid = (aim.a + aim.b) / 2, jump = T.pc(ui.ans.k - Math.round(mid / 30)), next = shown ? mid + (jump > 6 ? jump - 12 : jump) * 30 : ui.ans.k * 30;
  ahead = next >= mid ? 'b' : 'a';
  if (!shown) { Object.assign(lens, { a: next - 12, b: next + 12, tooth: 0, r: ui.ans.blues ? R[1] + 3 : R[2] + 3 }); for (const k in vel) vel[k] = 0; }
  Object.assign(aim, { a: next - 44.4, b: next + 44.4, tooth: toothOn() ? 30 : 0, r: ui.ans.blues ? R[1] + 3 : R[2] + 3 });
  if (calm.matches) { Object.assign(lens, aim); paintLens(); } else if (!lensRaf) { lensLast = performance.now() - 16; lensRaf = requestAnimationFrame(moveLens); }
  shown = true;
}
const toothOn = () => ui.ans && ui.ans.certain && !ui.ans.blues;
export const isTooth = (ring, p) => toothOn() && ring === 1 && p === T.pc(ui.ans.k + 2);

export function drawWheel() {
  aimLens();
  const seat = ch => { const f = T.family(ch.q); return f === 'min' || f === 'dim' ? `1,${T.posMin(ch.root)}` : `0,${T.posMaj(ch.root)}`; };
  const c = cur(), now = c && seat(c), house = ui.ans && (ui.ans.minor ? `1,${T.posMin(ui.ans.tonic)}` : `0,${T.posMaj(ui.ans.tonic)}`);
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
  cells.forEach(({ ring, p, g, nm, hit }) => {
    const tooth = isTooth(ring, p), near = ui.ans && !(ui.ans.blues && ring) && (inKey(p, ui.ans.k) || tooth), root = T.readNote((ring ? T.MIN : T.MAJ)[p]).pc;
    const ch = { root, q: tooth ? 'dim' : ring ? 'min' : 'maj' }, id = `${ring},${p}`, dimNow = id === now && c && T.family(c.q) === 'dim';
    const label = N(near ? T.rootName(ch, ui.ans) : (ring ? T.MIN : T.MAJ)[p]) + (tooth || dimNow ? '°' : ring ? 'm' : '');
    nm.textContent = label;
    nm.style.fontSize = `${(ring ? 46 : 60) * Math.min(1, (st.latin ? (ring ? 2.5 : 2.2) : ring ? 3.4 : 2.6) / label.length)}px`;
    g.classList.toggle('near', !!near); g.classList.toggle('now', id === now); g.classList.toggle('house', id === house); g.classList.toggle('used', used.has(id));
    g.classList.toggle('maybe', !!ui.ans && !near && ui.ans.windows.some(k => inKey(p, k)));
    hit.setAttribute('aria-label', `${label.replace(/m$|°$/, '')} ${tooth ? 'diminished' : ring ? 'minor' : 'major'}`);
  });

  // The hub is a third ring: the chord in your hands, and round it every type it can be. The plain
  // one is at twelve and its opposite, major or minor, at six.
  const hub = $('w-hub');
  if (!c) { paint(hub, '<text class="ask" x="500" y="486">Tap your</text><text class="ask" x="500" y="540">chord</text>'); return; }
  const full = name(c), fam = T.family(c.q), row = [...(fam === 'min' || fam === 'dim' ? MINQ : MAJQ)], type = Math.max(28, 12.5 * size.unit); let free = 290;
  if (!row.some(([q]) => q === c.q)) row[row.length - 1] = [c.q, T.Q[c.q].suf];        // typed or marked, and not among the usual ones
  const types = row.map(([q, l], i) => {
    const a = i * 45, f = type * Math.min(1, 5 / l.length), w = f * (1 + l.length * .56), far = Math.min(186, 236 - w / 2 * Math.abs(Math.sin(a * Math.PI / 180))), [x, y] = pt(far, a).split(' ').map(Number), on = q === c.q;
    if (i % 4 === 2) free = Math.min(free, 2 * far - w - 30);                         // the name fits between three o'clock and nine
    return `<g class="type${on ? ' on' : ''}"><text aria-hidden="true" x="${x}" y="${y}" style="font-size:${f}px">${l}</text><path class="hit" tabindex="0" role="button" aria-pressed="${on}" aria-label="${N(T.rootName(c, ui.ans))} ${l}" data-act="quality" data-q="${q}" d="${sector(120, R[3], a - 22.5, a + 22.5)}"/></g>`;
  });
  paint(hub, `<text class="big" x="500" y="506" style="font-size:180px">${full}</text>` + types.join(''));
  const big = hub.firstChild, wide = big.getComputedTextLength(); if (wide > free) big.style.fontSize = 180 * free / wide + 'px';
}
