// Quinta 3.0: one screen, one list of chords. That list is both the question ("what am I playing?") and
// the progression; there is nothing else to manage. Here: what each touch does. The rest is in ui/.
import * as T from './theory.js';
import * as Shapes from './shapes.js';
import * as Sound from './sound.js';
import * as Light from './light.js';
import { $, body, tell, quiet, tick, DESK } from './ui/dom.js';
import { st, ui, cur, same, spot, save, render, onChange, MAX } from './ui/state.js';
import { fit } from './ui/size.js';
import { buildWheel, drawWheel, isTooth } from './ui/wheel.js';
import { drawAnswer, drawHomes, fitReason } from './ui/answer.js';
import { drawDeck } from './ui/deck.js';
import { drawBoard, voicings, slot, placed, pluck, named, marked, blank } from './ui/board.js';
import { measure, setOpen, startTyping, endTyping, justPulled } from './ui/sheet.js';
import { actions as songs, drawSongs, fromLink, commit, isNaming, undecided, forgive } from './ui/songs.js';
import { hear, play, stop, jump, aimAt } from './ui/play.js';

onChange(() => {
  ui.ans = T.read(st.chords, st.pin);
  body.classList.toggle('empty', !ui.ans); body.classList.toggle('latin', st.latin);
  if (!ui.ans && !ui.marks) ui.open = false;
  drawWheel(); drawAnswer(); drawDeck(); drawBoard(); setOpen(ui.open);
  if (ui.ans) Light.aim(ui.ans.k * 30); else Light.rest();
  save();
});

/* ── actions ── */
function add(ch, again) {               // again: typed on purpose, so the same chord twice is two bars
  tick(8);
  if (!again && !ui.playing && same(cur(), ch) && !ch.frets && !ui.undo) return hear(cur());
  if (st.chords.length >= MAX) return tell(`${MAX} chords is as long as a song gets`, $('chips'));
  const at = spot();
  st.chords.splice(at, 0, ch); if (ui.playing) aimAt(at); else st.sel = at; ui.undo = null; ui.marks = null;
  render(); hear(ch);
}
function type(chs) {                     // all of them at once, and only the last one sounds
  chs.slice(0, -1).forEach(c => { const at = spot(); st.chords.splice(at, 0, c); if (!ui.playing) st.sel = at; ui.undo = null; });
  add(chs.at(-1), true);
}
let fade = 0;
function takeOut(i) {                    // the chord leaves a hole for a moment: fill it, or undo
  ui.undo = { chords: [...st.chords], sel: st.sel, pin: st.pin, song: st.song, i };
  st.chords.splice(i, 1); if (st.sel >= i) st.sel = Math.max(st.sel - 1, 0);
  if (!st.chords.length) { st.sel = -1; st.pin = null; stop(); }
  const hole = ui.undo; clearTimeout(fade); fade = setTimeout(() => { if (ui.undo === hole && st.chords.length) { ui.undo = null; render(); } }, 6000);
  render();
}
const A = {
  cell(d) { const ring = +d.ring, p = +d.p; add({ root: T.readNote((ring ? T.MIN : T.MAJ)[p]).pc, q: isTooth(ring, p) ? 'dim' : ring ? 'min' : 'maj' }); },
  add: d => add({ root: +d.root, q: d.q }),
  quality(d) { const c = cur(); delete c.frets; delete c.at; if (c.q === d.q) delete c.bass; c.q = d.q; ui.undo = null; tick(8); render(); hear(c); },
  pin(d) { st.pin = { k: +d.k, mode: +d.m }; $('homes').hidePopover(); render(); },
  select(d) { ui.undo = null; if (ui.playing) return jump(+d.i); st.sel = +d.i; render(); hear(cur()); },
  remove: d => takeOut(+d.i),
  undo() { if (!ui.undo) return; const { chords, sel, pin, song } = ui.undo; Object.assign(st, { chords, sel, pin, song }); ui.undo = null; render(); },
  clear() {
    if (!st.chords.length) return A.undo();
    ui.undo = { chords: st.chords, sel: st.sel, pin: st.pin, song: st.song, i: 0 }; Object.assign(st, { chords: [], sel: -1, pin: null, song: null }); stop(); render();
  },
  try(d) { st.chords = d.v.split(' ').map(T.parse); st.sel = st.chords.length - 1; st.pin = null; st.song = null; ui.undo = null; render(); play(); },
  note(d) { Sound.chord(st.inst, [+d.m], undefined, 1.2); },
  inst(d) { st.inst = d.v; if (ui.marks) ui.marks = blank(); tick(8); render(); if (cur() && !ui.marks) hear(cur()); },
  triads() { st.triads = !st.triads; tick(8); drawBoard(); save(); if (cur()) hear(cur()); },
  shape(d) { const c = cur(); c.at = { ...c.at, [slot()]: placed(c, voicings(c).length) + +d.d }; drawBoard(); save(); hear(cur()); },
  mark() { stop(); ui.marks = blank(); ui.open = false; render(); },
  unmark() { ui.marks = null; render(); },
  use() { const id = named(marked()); add({ ...id, ...(st.inst === 'guitar' ? { frets: [...ui.marks] } : {}) }, true); if (ui.marks) { ui.marks = null; render(); } },
  fret(d) {
    const s = +d.s, f = +d.f;
    if (ui.marks) { ui.marks[s] = ui.marks[s] === f ? null : f; drawBoard(); tick(6); }         // one note per string, like the real thing
    Sound.chord('guitar', [Shapes.OPEN[s] + f], undefined, 1.4); pluck({ fr: Array(6).fill(null).with(s, f) });
  },
  pkey(d) { const m = +d.m; if (ui.marks) { ui.marks = ui.marks.includes(m) ? ui.marks.filter(x => x !== m) : [...ui.marks, m]; drawBoard(); } Sound.chord('piano', [m], undefined, 1.4); pluck({ midis: [m] }); },
  slower() { st.bpm = Math.max(40, st.bpm - 4); drawDeck(); save(); },
  faster() { st.bpm = Math.min(200, st.bpm + 4); drawDeck(); save(); },
  ...songs,
  play() { ui.playing ? stop() : play(); },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act], [popovertarget]'); if (!b || justPulled(e)) return;
  if (isNaming()) commit();
  // A mouse leaves the focus on what it touched, and then Space and the letters would go there.
  if (e.detail && document.activeElement !== body && !document.activeElement?.matches('input')) document.activeElement.blur();
  if (!b.dataset.act) return;
  Sound.wake(); Sound.load(st.inst); stayAwake(); quiet();
  A[b.dataset.act](b.dataset);
});
$('menu').addEventListener('beforetoggle', e => { if (e.newState === 'open') { forgive(); if (ui.open) setOpen(false); drawSongs(); } else commit(); });
$('homes').addEventListener('beforetoggle', e => { if (e.newState === 'open') { if (ui.open) setOpen(false); drawHomes(); } });
$('menu').addEventListener('keydown', e => { if (e.target.id === 'naming' && e.key === 'Enter') { e.preventDefault(); commit(); } });
$('menu').addEventListener('focusout', e => { if (e.target.id === 'naming') setTimeout(() => { if (document.activeElement?.id !== 'naming') commit(); }, 120); });

/* ── hands on the instrument: keep the screen on for ten minutes after the last tap ── */
let lock = null, nap = 0;
async function stayAwake() {
  clearTimeout(nap); nap = setTimeout(() => { if (ui.playing) stayAwake(); else { lock?.release(); lock = null; } }, 6e5);
  if (lock || !navigator.wakeLock) return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); Sound.sleep(); } });
Sound.onLost(stop);
const typed = $('typed');
// What a reload would lose, for install.js to ask before it brings in a new version.
export const busy = () => !!(ui.playing || ui.marks || ui.undo || undecided() || isNaming() || typed.value || document.querySelector(':popover-open'));
window.Quinta = { theory: T, busy };                       // for the tests and the console
// The field moves before it takes the focus, so the focus has to be given by hand: when the
// finger lifts, which is the moment iOS accepts for opening the keyboard.
let from = null;
typed.addEventListener('touchstart', e => { from = e.touches[0]; }, { passive: true });
typed.addEventListener('touchend', e => {
  const t = e.changedTouches[0];
  if (ui.typing || DESK.matches || !from || Math.hypot(t.clientX - from.clientX, t.clientY - from.clientY) > 12) return;
  e.preventDefault(); startTyping(); typed.focus({ preventScroll: true });
});
typed.addEventListener('focus', () => { if (matchMedia('(pointer: coarse)').matches) startTyping(); });       // VoiceOver gives the focus without a touch
typed.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== typed) endTyping(); }, 60));
typed.addEventListener('input', () => { if (ui.wrong) { ui.wrong = false; typed.parentNode.classList.remove('bad'); typed.removeAttribute('aria-invalid'); } quiet(); });
if ('switch' in HTMLInputElement.prototype) $('latin').classList.add('native');      // iOS draws its own, haptics included
$('latin').checked = st.latin;
$('latin').addEventListener('change', e => { st.latin = e.target.checked; render(); });
document.addEventListener('keydown', e => {
  const inField = e.target === typed;
  if ((e.metaKey || e.ctrlKey) && e.key === 'z' && ui.undo && !typed.value && e.target.id !== 'naming') { e.preventDefault(); return A.undo(); }
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.id === 'naming') return;
  if (inField && e.key === 'Enter') {
    const words = typed.value.split(/[\s,|]+/).filter(Boolean), chs = words.map(T.parse), odd = words.find((w, i) => !chs[i]);
    if (!words.length) return;
    if (odd) {                             // say which one, and leave it picked to type over
      ui.wrong = true; drawDeck(); tell(`“${odd}” is not a chord I know`, typed.parentNode);
      const at = typed.value.indexOf(odd); typed.setSelectionRange(at, at + odd.length); return;
    }
    if (st.chords.length + chs.length > MAX) return tell(`That is ${st.chords.length + chs.length} chords. ${MAX} is as long as a song gets`, typed.parentNode);
    Sound.wake(); Sound.load(st.inst); typed.value = ''; ui.open = false;       // down with the sheet: the answer is what you want to see
    type(chs); if (DESK.matches) typed.focus({ preventScroll: true }); else typed.blur();
    return;
  }
  if (inField && typed.value) return;
  if (e.key === 'Backspace' && st.chords.length && (inField || e.target === body)) { e.preventDefault(); takeOut(ui.playing ? st.chords.length - 1 : st.sel); }
  else if (e.key === ' ' && (inField || e.target === body)) { e.preventDefault(); A.play(); }
  else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('svg [role=button]')) { e.preventDefault(); Sound.wake(); Sound.load(st.inst); A[e.target.dataset.act](e.target.dataset); }
  else if (e.key === 'ArrowRight' && st.sel < st.chords.length - 1 && !inField) A.select({ i: st.sel + 1 });
  else if (e.key === 'ArrowLeft' && st.sel > 0 && !inField) A.select({ i: st.sel - 1 });
  else if (/^[a-gA-GsSlLrRmM]$/.test(e.key) && e.target === body) { if (!DESK.matches && ui.ans) setOpen(true); typed.focus({ preventScroll: true }); }
});

/* ── start ── */
document.fonts?.addEventListener?.('loadingdone', () => { fitReason(); drawWheel(); measure(); });
fit(); buildWheel(); if (!fromLink()) render(); Light.fit();
addEventListener('hashchange', fromLink);
requestAnimationFrame(() => body.classList.add('ready'));
// The first tap must answer at once: sound engine and samples are made ready while nobody waits.
(window.requestIdleCallback || (f => setTimeout(f, 300)))(() => Sound.load(st.inst), { timeout: 1500 });
