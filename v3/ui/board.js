// The neck and the keys: where your fingers go, drawn to be touched.
import * as T from '../theory.js';
import * as Shapes from '../shapes.js';
import { $, calm, paint } from './dom.js';
import { st, ui, cur } from './state.js';
import { N, name } from './words.js';
import { size } from './size.js';

const el = (tag, a) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
const BASS = { 0: 'Root<span> position</span>', 1: '1st inv<span>ersion</span>', 2: '2nd inv<span>ersion</span>', 3: '3rd inv<span>ersion</span>', ninth: '9th<span> in the</span> bass' };
export function voicings(ch) {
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
export const slot = () => (st.inst === 'piano' ? 'keys' : st.triads ? 'three' : 'shape');
export const placed = (ch, n) => { const i = ch.at?.[slot()] || 0; return ((i % n) + n) % n; };
export const voice = ch => { const v = voicings(ch); return v[placed(ch, v.length)] || null; };

const small = (on, r) => r * (on === 'home' ? .56 : .42);       // the scale is a trail of dots; its names are at the top
function look() {           // pitch class → how it should be drawn right now
  const m = new Map(), c = cur();
  if (!ui.ans || ui.marks) return m;
  T.scaleOver(c, ui.ans).forEach(n => m.set(n.pc, { on: n.pc === ui.ans.tonic ? 'home' : n.sure ? 'scale' : 'open' }));
  return m;
}
const plain = p => T.MAJ[T.posMaj(p)];
const word = (x, y, r, s, cls) => `<text x="${x.toFixed(1)}" y="${(y + .5).toFixed(1)}" class="${cls}" style="font-size:${Math.min(r * 1.22, r * 2.9 / Math.max(1.7, s.length)).toFixed(1)}px">${s}</text>`;
const dot = (x, y, r, s, cls) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" class="${cls ? 'd ' + cls : 'none'}"/>${word(x, y, r, s, cls || 'none')}`;

export function drawBoard() {
  const { gap, grown, nums, inner: W } = size, b = $('board'), wide = W > 700, c = cur(), map = look(), step = ui.marks ? grown : gap, H = step * 6 + 2 + (nums ? 15 : 0);
  if (W < 200) return;                    // not laid out yet
  const v = c && !ui.marks ? voice(c) : null, spelled = c ? new Map(T.tones(c, ui.ans).map(t => [t.pc, t.name])) : new Map();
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
      if (ui.marks && ui.marks[str] === f) s += dot(mid(f), y(str), r, N(plain(p)), 'mark');
      else if (v && v.fr[str] === f) s += dot(mid(f), y(str), r, N(spelled.get(p) || plain(p)), `chord n${str}${p === ui.ans.tonic ? ' home' : ''}`);
      else s += dot(mid(f), y(str), n ? small(n.on, r) : 1, '', n ? n.on + (three && str < 3 ? ' rest' : '') : '');
      taps += `<rect class="tap" tabindex="${ui.marks ? 0 : -1}" role="button" aria-label="String ${6 - str}, fret ${f}" data-act="fret" data-s="${str}" data-f="${f}" x="${f ? x[f - 1] : 0}" y="${y(str) - step / 2}" width="${f ? x[f] - x[f - 1] : nut}" height="${step}"/>`;
    }
  } else {
    const from = wide ? 36 : 48, to = wide ? 83 : 71, white = [0, 2, 4, 5, 7, 9, 11], keys = [];
    for (let m = from; m <= to; m++) keys.push(m);
    const w = W / keys.filter(m => white.includes(m % 12)).length, on = new Set(v ? v.midis : []), dark = [];
    const key = (m, x, ww, h, isWhite) => {
      const p = T.pc(m), n = map.get(p), hit = ui.marks ? ui.marks.includes(m) : on.has(m), r = Math.min(ww / 2 - 1.5, wide ? 15 : 13), cy = h - r - 7, label = hit ? N((!ui.marks && spelled.get(p)) || plain(p)) : '';
      s += el('rect', { 'data-k': m, x: x + (isWhite ? .7 : 0), y: -8, width: ww - (isWhite ? 1.4 : 0), height: h + 8, rx: isWhite ? 6 : 4, class: `${isWhite ? 'key-w' : 'key-b'}${hit ? ' key-on' : ''}` });
      s += dot(x + ww / 2, cy, hit ? r * 1.1 : n ? small(n.on, r) : 1, label, hit ? 'onkey' : n ? `${n.on} ${isWhite ? 'ink' : 'pale'}` : '');
      taps += `<rect class="tap" tabindex="${ui.marks ? 0 : -1}" role="button" aria-label="${N(plain(p))}" data-act="pkey" data-m="${m}" x="${x}" y="0" width="${ww}" height="${h}"/>`;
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
  $('triads').hidden = !!ui.marks || st.inst !== 'guitar'; $('triads').setAttribute('aria-pressed', st.triads);
  const total = c ? voicings(c).length : 0, idx = total ? placed(c, total) + 1 : 0;
  const chev = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
  const says = v && v.bass !== undefined ? BASS[v.bass] : `${st.inst === 'guitar' ? '<span>Shape </span>' : 'Voicing '}${idx} of ${total}`;
  paint($('voicing'), ui.marks || total < 2 ? '' : `<button type="button" data-act="shape" data-d="-1" aria-label="Previous shape">${chev('M10 3L5 8l5 5')}</button><output>${says}</output><button type="button" data-act="shape" data-d="1" aria-label="Next shape">${chev('M6 3l5 5-5 5')}</button>`);
  if (ui.marks) {
    const m = marked(), id = named(m);
    paint($('marking'), (id ? `<button type="button" class="use" data-act="use">Use ${name(id, null)}</button>` : `<span>${m.length > 1 ? 'No chord by that name yet.' : st.inst === 'guitar' ? 'Mark the notes you are holding.' : 'Mark the keys you are playing.'}</span>`) + '<button type="button" class="soft" data-act="unmark">Cancel</button>');
  } else paint($('marking'), '');
}
export const named = m => { const id = T.identify(m)[0]; return id && { root: id.root, q: id.q, ...(id.bass === id.root || m.length < 3 ? {} : { bass: id.bass }) }; };

// What you hear is what you see: each string shakes when its note comes in, the keys go down.
export function pluck(v, late = 0, soft = 1) {
  if (calm.matches || !v) return;
  const b = $('board'), go = (e, frames, o) => e?.animate(frames, { delay: Math.max(0, late), ...o });
  if (st.inst === 'piano') return v.midis.forEach(m => b.querySelectorAll(`[data-k="${m}"]`).forEach(e => go(e, [{ transform: 'translateY(0)' }, { transform: `translateY(${3 * soft}px)`, offset: .12 }, { transform: 'translateY(0)' }], { duration: 420, easing: 'ease-out' })));
  v.fr.map((f, n) => (f === null ? -1 : n)).filter(n => n >= 0).forEach((n, i) => {
    const w = (2.4 - n * .22) * soft, o = { delay: Math.max(0, late + i * 21) };
    go(b.querySelector(`[data-n="${n}"]`), [0, 1, -.8, .55, -.35, .18, 0].map(k => ({ transform: `translateY(${(k * w).toFixed(2)}px)` })), { ...o, duration: 380 });
    go(b.querySelector(`circle.n${n}`), [{ transform: 'scale(1)' }, { transform: `scale(${1 + .2 * soft})`, offset: .16 }, { transform: 'scale(1)' }], { ...o, duration: 340, easing: 'ease-out' });
  });
}
export const marked = () => (st.inst === 'guitar' ? ui.marks.map((f, s) => (f === null ? null : Shapes.OPEN[s] + f)).filter(n => n !== null) : [...ui.marks]);

export const blank = () => (st.inst === 'guitar' ? Array(6).fill(null) : []);
