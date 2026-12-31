// Playback: one bar per chord, in a loop. And one chord by itself, when you touch it.
import * as Sound from '../sound.js';
import * as Light from '../light.js';
import { $ } from './dom.js';
import { st, ui, render } from './state.js';
import { voice, pluck } from './board.js';
import { drawDeck } from './deck.js';

export function hear(ch) { if (ui.playing) return; Sound.hush(); const v = voice(ch); if (v) { Sound.chord(st.inst, v.midis, undefined, 1.9); pluck(v); } Light.hit(); }

let timer = 0, bar = 0, when = 0, cue = -1;       // cue: the chord you were on. Playing does not move your place in the song.
export function play() {
  if (!st.chords.length) return;
  Sound.wake(); Sound.hush(); ui.playing = true; ui.undo = null; cue = st.sel;
  bar = st.sel === st.chords.length - 1 ? 0 : Math.max(0, st.sel);        // from the top, or from the chord you picked
  when = Sound.now() + .08; step(); drawDeck();
}
function step() {
  if (!ui.playing || !st.chords.length) return stop();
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
export function stop() {
  clearTimeout(timer); if (!ui.playing) return;
  ui.playing = false; Sound.hush(); document.getAnimations().forEach(a => a.effect?.target?.closest?.('#board, #chips') && !(a instanceof CSSTransition) && a.cancel());
  st.sel = Math.min(Math.max(cue, 0), st.chords.length - 1); render();
}
export const aimAt = i => { cue = i; };                   // added while it plays: that is where it will stop
export function jump(i) { bar = cue = i; clearTimeout(timer); Sound.hush(); when = Sound.now() + .05; step(); }
