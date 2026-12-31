// Songs: saved on this device, sent as a link that carries the chords.
import * as T from '../theory.js';
import { $, body, safe, CROSS } from './dom.js';
import { st, ui, cur, copy, save, render, STORE, MAX } from './state.js';
import { name, names } from './words.js';
import { stop, hear } from './play.js';

const HOME = 'https://peperonioo.github.io/Quinta/v3/';
let songs = (() => { try { const a = JSON.parse(localStorage.getItem(STORE + ':songs')); return Array.isArray(a) ? a.filter(s => s && Array.isArray(s.chords) && s.chords.length && s.chords.every(c => T.Q[c.q] && c.root >= 0 && c.root < 12)).map((s, i) => ({ ...s, at: s.at || i + 1 })) : []; } catch { return []; } })();
let naming = -1, gone = null, before = null, copied = -1;
const store = () => { try { localStorage.setItem(STORE + ':songs', JSON.stringify(songs)); } catch {} };
const now = () => ({ chords: st.chords.map(copy), pin: st.pin, bpm: st.bpm, inst: st.inst, triads: st.triads });
const print = s => JSON.stringify([s.chords.map(c => [c.root, c.q, c.bass ?? '', c.frets || '', Object.entries(c.at || {}).filter(([, n]) => n).sort()]), s.pin && [s.pin.k, T.modeOf(s.pin)], s.bpm || 92, s.inst || 'guitar', !!s.triads]);
// The song on the table: the one opened or saved last, or one that is exactly the same.
const mine = () => (st.chords.length ? songs.find(s => s.at === st.song) || songs.find(s => print(s) === print(now())) : null);
const ICON = { pen: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2l3.2 3.2M4 16l.8-3.6 9-9a1.6 1.6 0 0 1 2.2 0l.6.6a1.6 1.6 0 0 1 0 2.2l-9 9L4 16Z"/></svg>', send: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 12.5V2.5M6.6 5.6 10 2.4l3.4 3.2M6 8.5H4.5v8.6h11V8.5H14"/></svg>', done: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4L16 6"/></svg>' };
export function drawSongs() {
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
  ui.undo = null; ui.marks = null; ui.open = false; render();
}
const link = s => { const a = T.read(s.chords, s.pin); return `${HOME}#c=${s.chords.map(c => encodeURIComponent(T.chordName(c, a))).join(',')}&t=${s.bpm || 92}${s.pin && a.k === s.pin.k && a.mode === T.modeOf(s.pin) ? `&k=${encodeURIComponent(a.tonicName + ({ [T.IONIAN]: '', [T.AEOLIAN]: 'm' }[a.mode] ?? ` ${T.MODES[a.mode]}`))}` : ''}`; };
export function fromLink() {
  const q = new URLSearchParams(location.hash.slice(1).replace(/\+/g, '%2B')), chs = (q.get('c') || '').split(',').slice(0, MAX).map(T.parse);
  if (!q.get('c') || chs.some(c => !c)) return false;
  history.replaceState(null, '', location.pathname + location.search);
  const [home, way] = (q.get('k') || '').split(' '), key = home && T.parse(home), mode = Math.max(T.MODES.indexOf(way), key?.q === 'min' ? T.AEOLIAN : T.IONIAN);       // C, Am or E dorian
  putOn({ chords: chs, bpm: q.get('t'), pin: key ? { k: T.keyOn(key.root, mode), mode } : null });
  return true;
}
export const commit = () => { if (naming < 0) return; const v = $('naming').value.trim(), s = songs[naming]; naming = -1; if (v) s.name = v; store(); drawSongs(); };
export const isNaming = () => naming >= 0;
export const undecided = () => !!(gone || before);       // something a reload would lose
export const forgive = () => { gone = null; };

export const actions = {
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
};
