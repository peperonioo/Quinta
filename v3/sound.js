// Real piano and nylon guitar (the samples V6 already ships), with a soft synth
// underneath for the first second and for file:// where fetch is not allowed.
const ROOT = /\/v3\//.test(location.pathname) ? '../samples/' : 'samples/';
const SETS = {
  piano: ['C2','Ds2','Fs2','A2','C3','Ds3','Fs3','A3','C4','Ds4','Fs4','A4','C5','Ds5','Fs5','A5','C6'],
  guitar: ['E2','Fs2','A2','B2','Cs3','D3','Fs3','G3','B3','Cs4','E4','Fs4','A4','B4','Cs5','D5','E5'],
};
const SEMI = { C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11 };
const midi = n => 12 * (+n.slice(-1) + 1) + SEMI[n.slice(0, -1)];
const bank = { piano: null, guitar: null };
const VOLUME = .5;                 // the whole app, 6 dB down
let ctx, out, tag, lost, live = new Set();

// Built while the page is idle, so the first tap only has to switch it on. A phone that cannot give any
// sound right now still has to answer: the chord and its scale come first, and the next tap tries again.
function ready() { if (!ctx) try { build(); } catch { ctx = null; } }
function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const soft = ctx.createDynamicsCompressor();
  soft.threshold.value = -16; soft.ratio.value = 3;
  out = ctx.createGain(); out.gain.value = .8;
  let end = ctx.destination;
  // iPhone: the ring/silent switch mutes web audio unless the page says it plays
  // music. Older ones have no way to say so, and need the sound to go through <audio>.
  if (!navigator.audioSession && /iP(hone|od|ad)/.test(navigator.userAgent) && ctx.createMediaStreamDestination) {
    end = ctx.createMediaStreamDestination();
    tag = document.createElement('audio'); tag.srcObject = end.stream; tag.setAttribute('playsinline', '');
  }
  // After the compressor, which makes up for anything turned down before it.
  const master = ctx.createGain(); master.gain.value = VOLUME;
  out.connect(soft).connect(master).connect(end);
  ctx.addEventListener('statechange', () => { if (ctx.state === 'interrupted') lost?.(); });      // a phone call
}
function wake() {
  ready();
  if (!ctx || ctx.state === 'running') return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ctx.resume().catch(() => {}); tag?.play().catch(() => {});
}
// Coming back from another app, iPhones say "running" and stay mute. Going to sleep
// on the way out makes the next tap wake it up for real.
function sleep() { if (ctx?.state === 'running') ctx.suspend(); }
const url = (inst, n) => `${ROOT}${inst}/${n}.mp3`;
function load(inst) {
  if (bank[inst] || location.protocol === 'file:') return;
  ready(); if (!ctx) return;
  const b = bank[inst] = {};
  let missed = 0;
  SETS[inst].forEach(n => fetch(url(inst, n)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
    .then(a => ctx.decodeAudioData(a)).then(buf => { b[midi(n)] = buf; }).catch(() => { if (++missed === SETS[inst].length) bank[inst] = null; }));      // no signal: try again on the next tap
}
const keep = inst => SETS[inst].forEach(n => fetch(url(inst, n)).catch(() => {}));      // only to have it offline
function note(inst, m, at, dur, vol) {
  const g = ctx.createGain(), b = bank[inst] || {};
  let near = null;
  for (const k in b) if (near === null || Math.abs(k - m) < Math.abs(near - m)) near = +k;
  let src;
  if (near !== null && Math.abs(near - m) <= 5) {
    src = ctx.createBufferSource(); src.buffer = b[near]; src.playbackRate.value = 2 ** ((m - near) / 12);
    g.gain.setValueAtTime(vol, at);
    src.connect(g);
  } else {
    src = ctx.createOscillator(); src.type = 'triangle'; src.frequency.value = 440 * 2 ** ((m - 69) / 12);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * .4, at + .012);
    g.gain.exponentialRampToValueAtTime(vol * .1, at + Math.min(1.2, dur));
    src.connect(lp).connect(g);
  }
  g.gain.setTargetAtTime(0, at + dur, .12);
  g.connect(out); src.start(at); src.stop(at + dur + .8);
  const v = { src, g }; live.add(v); src.onended = () => live.delete(v);
}
function chord(inst, midis, at, dur, vol = .5) {
  wake(); load(inst); if (!ctx) return;
  const t = at ?? ctx.currentTime + .01, gap = inst === 'guitar' ? .021 : .004;
  midis.forEach((m, i) => note(inst, m, t + i * gap, dur, vol * (inst === 'guitar' ? .95 : 1.13)));       // the piano was recorded much softer
}
function hush() {
  if (!ctx) return;
  live.forEach(v => { v.g.gain.cancelScheduledValues(ctx.currentTime); v.g.gain.setTargetAtTime(0, ctx.currentTime, .04); try { v.src.stop(ctx.currentTime + .25); } catch {} });
}
const now = () => ctx ? ctx.currentTime : performance.now() / 1000, onLost = fn => { lost = fn; };

export { ready, wake, sleep, load, keep, chord, hush, now, onLost };
