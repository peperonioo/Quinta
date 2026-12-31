// Everything the app says, in the names the player uses.
import * as T from '../theory.js';
import { DESK } from './dom.js';
import { st, ui, cur } from './state.js';

const DO = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
export const N = name => (st.latin ? DO[name[0]] + name.slice(1) : name);
export const name = (ch, a = ui.ans) => N(T.rootName(ch, a)) + T.Q[ch.q].suf + (ch.bass === undefined ? '' : '/' + N(T.bassName(ch, a)));
export const mode = m => (m === T.IONIAN ? 'major' : m === T.AEOLIAN ? 'minor' : T.MODES[m]);
export const isModal = m => m !== T.IONIAN && m !== T.AEOLIAN;
export const keyName = (k, m) => `${N(T.scaleFor(k, m, ui.ans?.flats)[m].name)} ${mode(m)}`;
const list = (a, last = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${last} ${a.at(-1)}`);
export const uniq = a => [...new Set(a)];
const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const keyLink = o => `<button type="button" data-act="pin" data-k="${o.k}" data-m="${o.mode}">${keyName(o.k, o.mode)}</button>`;
// The note that gives a mode away: minor with C♯ is E dorian.
export const colour = (k, m) => (isModal(m) ? `${T.isMinor(m) ? 'minor' : 'major'} with ${list(T.colour(k, m, ui.ans?.flats).map(n => N(n.name)))}` : '');

export function speak() {
  if (!ui.ans) return { head: 'What are you playing?', why: 'Tap the chord under your fingers. You get the scale.', cap: '' };
  const chs = st.chords, c = cur(), over = c && T.modeOver(c, ui.ans);
  const { k, mode: m } = ui.ans, title = `<b>${N(ui.ans.tonicName)}</b> ${ui.ans.blues ? 'blues' : mode(m)}`;       // home wears its colour here too
  if (ui.ans.blues) return { head: title, why: 'All sevenths, side by side on the circle.', cap: '' };
  const head = `<button type="button" popovertarget="homes">${title}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6 8 10.5 12.5 6"/></svg></button>`;

  const out = chs.map((ch, i) => ({ ch, r: ui.ans.rel[i] })).filter(x => x.r.type !== 'in'), home = N(ui.ans.tonicName) + (ui.ans.minor ? 'm' : ''), give = T.colour(k, m, ui.ans.flats).map(n => N(n.name));
  let why;
  if (!ui.ans.certain) why = `${st.pin && st.pin.k === k && T.modeOf(st.pin) === m ? 'Your pick' : 'Most likely'}. ${list(ui.ans.options.map(keyLink))} also fit${ui.ans.options.length > 1 ? '' : 's'}.`;
  else if (!ui.ans.fits) why = uniq(out.map(({ ch, r }) => {
    if (r.type === 'secondary') { const p = T.pc(T.posMaj(r.target) - k), q = p === 0 || p === 1 || p === 11 ? 'maj' : 'min'; return `${name(ch)} pushes towards ${name({ root: r.target, q })}.`; }
    if (r.type === 'borrowed') return `${name(ch)} is borrowed from ${N(ui.ans.tonicName)} ${mode(r.from)}.`;
    if (r.type === 'harmonic') return `${name(ch)} is the pull back to ${home}.`;
    return `${name(ch)} belongs elsewhere: the key may be changing.`;
  })).slice(DESK.matches ? -2 : -1).join(' ');       // one line is all a phone can spare
  else if (out.length) why = `${name(out[0].ch)} is the pull back to ${home}.`;
  else if (isModal(m)) why = `${list(give)} make${give.length > 1 ? '' : 's'} it ${mode(m)}. Same notes as ${keyLink({ k, mode: T.IONIAN })}.`;
  else why = `The only fit.${ui.ans.also && !st.pin ? ` Or ${keyLink(ui.ans.also)}, if ${keyName(k, ui.ans.also.mode).split(' ')[0]} is home.` : ''}`;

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
