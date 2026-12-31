// Everything the app says, in the names the player uses.
import * as T from '../theory.js';
import { DESK } from './dom.js';
import { st, ui, cur } from './state.js';

const DO = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
export const N = name => (st.latin ? DO[name[0]] + name.slice(1) : name);
export const name = (ch, a = ui.ans) => N(T.rootName(ch, a)) + T.Q[ch.q].suf + (ch.bass === undefined ? '' : '/' + N(T.bassName(ch, a)));
export const mode = minor => (minor ? 'minor' : 'major');
export const keyName = (k, minor) => { const s = T.scaleFor(k, minor, false); return `${N(minor ? s[5].name : s[0].name)} ${mode(minor)}`; };
const list = (a, last = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${last} ${a.at(-1)}`);
export const uniq = a => [...new Set(a)];
const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const keyLink = o => `<button type="button" data-act="pin" data-k="${o.k}" data-m="${+o.minor}">${keyName(o.k, o.minor)}</button>`;

export function speak() {
  if (!ui.ans) return { head: 'What are you playing?', why: 'Tap the chord under your fingers. You get the scale.', cap: '' };
  const chs = st.chords, c = cur(), over = c && T.modeOver(c, ui.ans);
  const head = `<b>${N(ui.ans.tonicName)}</b> ${ui.ans.blues ? 'blues' : mode(ui.ans.minor)}`;       // home wears its colour here too
  if (ui.ans.blues) return { head, why: 'All sevenths, side by side on the circle.', cap: '' };

  const out = chs.map((ch, i) => ({ ch, r: ui.ans.rel[i] })).filter(x => x.r.type !== 'in'), home = N(ui.ans.tonicName) + (ui.ans.minor ? 'm' : '');
  let why;
  if (!ui.ans.certain) why = `${st.pin && st.pin.k === ui.ans.k && st.pin.minor === ui.ans.minor ? 'Your pick' : 'Most likely'}. ${list(ui.ans.options.map(keyLink))} also fit${ui.ans.options.length > 1 ? '' : 's'}.`;
  else if (!ui.ans.fits) why = uniq(out.map(({ ch, r }) => {
    if (r.type === 'secondary') { const p = T.pc(T.posMaj(r.target) - ui.ans.k), q = p === 0 || p === 1 || p === 11 ? 'maj' : 'min'; return `${name(ch)} pushes towards ${name({ root: r.target, q })}.`; }
    if (r.type === 'borrowed') return `${name(ch)} is borrowed from ${N(ui.ans.tonicName)} ${mode(!ui.ans.minor)}.`;
    if (r.type === 'harmonic') return `${name(ch)} is the pull back to ${home}.`;
    return `${name(ch)} belongs elsewhere: the key may be changing.`;
  })).slice(DESK.matches ? -2 : -1).join(' ');       // one line is all a phone can spare
  else why = out.length ? `${name(out[0].ch)} is the pull back to ${home}.` : 'The only fit.';

  let cap = '';
  const loose = ui.ans.notes.filter(n => !n.sure), bent = c ? T.scaleOver(c, ui.ans).filter(n => n.bent) : [];
  if (bent.length) cap = `While ${name(c)} sounds, ${list(bent.map(b => { const o = ui.ans.notes.find(n => n.letter === b.letter); return o ? `play ${N(b.name)} where you had ${N(o.name)}` : `add ${N(b.name)}`; }))}.`;
  else if (loose.length) cap = `${list(loose.map(n => N(n.name)))} depend${loose.length > 1 ? '' : 's'} on your next chord. The other ${COUNT[7 - loose.length]} are safe.`;
  else if (over && c.root !== ui.ans.tonic) {
    cap = `Soloing over ${name(c)}? That is ${N(T.rootName(c, ui.ans))} ${over}.`;
  }
  return { head, why, cap };
}
export function degree(n) { return ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'][T.pc(n.pc - ui.ans.tonic)]; }
export const names = (chs, pin) => { const a = T.read(chs, pin); return chs.map(c => name(c, a)).join(' '); };
