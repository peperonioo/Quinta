// node v3/test-theory.mjs — the reasoning and the guitar shapes, checked note by note.
import * as T from './theory.js'; import * as S from './shapes.js';
let bad = 0; const eq = (n, a, b) => { if (a !== b) { bad++; console.log(`FAIL ${n}: ${a} ≠ ${b}`); } };
const read = s => { const c = s.split(' ').map(T.parse); return [T.read(c), c]; };
const KEYS = { 'Am': 'A menor/3', 'C': 'C mayor/3', 'Am D': 'A menor/1', 'Am F C G': 'A menor/1', 'C G Am F': 'C mayor/1', 'Dm7 G7 Cmaj7': 'C mayor/1', 'Am G F E': 'A menor/1',
  'D C G': 'G mayor/1', 'G B C Cm': 'G mayor/1', 'Bm F# A E G D Em F#': 'B menor/1', 'Bm7b5 E7 Am7': 'A menor/1', 'Ebm Abm Bb7': 'E♭ menor/1', 'F#m D A E': 'F♯ menor/1', 'lam rem mi7': 'A menor/1', 'G7': 'C mayor/2' };
for (const [s, want] of Object.entries(KEYS)) { const [a] = read(s); eq(s, `${a.tonicName} ${a.minor ? 'menor' : 'mayor'}/${a.windows.length}`, want); }
eq('blues', read('A7 D7 E7')[0].blues, true);
eq('Am, sure notes = pentatonic', read('Am')[0].notes.filter(n => n.sure).map(n => n.name).join(' '), 'A C D E G');
{ const [a, c] = read('Am E'); eq('E over A minor bends G', T.scaleOver(c[1], a).map(n => n.name).sort().join(' '), 'A B C D E F G♯'); }
// Every key spells seven different letters, never more than one accidental.
T.SCALES.forEach((s, k) => { eq('letters ' + k, new Set(s.map(n => n.letter)).size, 7); s.forEach(n => n.name.length > 2 && eq('accidentals', n.name, '')); });
// Every note of the doubt question really separates the two keys.
for (let r = 0; r < 12; r++) for (const q of ['maj', 'min']) { const c = [{ root: r, q }], a = T.read(c), t = T.tieBreak(a, c);
  eq('tie exists', !!t, true); eq('stay settles', T.read([...c, t.stay]).windows.includes(a.k), true); eq('go leaves', T.read([...c, t.go]).windows.includes(a.k), false); }
// From any answer to its relative and back, chords outside the key included: same notes, other home.
const flips = [...Object.keys(KEYS), 'G A D F', 'C E7 Am', 'C Fm', 'G F# Bb', 'C#dim Eb', 'Cm F7 Bb D7']; for (let r = 0; r < 12; r++) for (const q in T.Q) flips.push([{ root: r, q }]);
for (const f of flips) { const c = typeof f === 'string' ? f.split(' ').map(T.parse) : f, a = T.read(c); if (a.blues) continue;
  const b = T.read(c, { k: a.k, minor: !a.minor }), back = T.read(c, { k: a.k, minor: a.minor }), id = typeof f === 'string' ? f : T.chordName(f[0]);
  eq(id + ' flips', `${b.k} ${b.minor}`, `${a.k} ${!a.minor}`); eq(id + ' flips back', `${back.k} ${back.minor}`, `${a.k} ${a.minor}`); eq(id + ' keeps its options', b.windows.length, a.windows.length); }
// Progressions everybody knows, and the home a musician would give them. A | where two are right.
const PLAIN = {
  'C G Am F': 'C', 'Am F C G': 'Am', 'G D Em C': 'G', 'Em C G D': 'Em', 'D A Bm G': 'D', 'C Am F G': 'C', 'C F G': 'C', 'A D E': 'A',
  'E A B7': 'E', 'G C D7': 'G', 'Dm7 G7 Cmaj7': 'C', 'Gm7 C7 Fmaj7': 'F', 'Bm7b5 E7 Am': 'Am', 'Dm7b5 G7 Cm': 'Cm', 'Cm7 F7 Bbmaj7 Ebmaj7 Am7b5 D7 Gm': 'Gm|Bb', 'Am G F E': 'Am',
  'Dm C Bb A': 'Dm', 'Am Dm E7': 'Am', 'Am E7 Am Dm': 'Am', 'Bm F# A E G D Em F#': 'Bm', 'Am C D F Am E': 'Am', 'Em Am B7': 'Em', 'G B C Cm': 'G', 'C E7 Am F': 'C|Am',
  'C A7 Dm G7': 'C', 'F Em7 A7 Dm': 'F|Dm', 'C C7 F Fm': 'C', 'A7 D7 E7': 'A blues', 'E7 A7 B7': 'E blues', 'Cm7 Fm7 G7': 'Cm', 'Am7 Dm7 E7': 'Am', 'F G Em Am': 'C|Am',
  'F G Am': 'C|Am', 'Fmaj7 G Am': 'C|Am', 'Cm Ab Eb Bb': 'Cm|Eb', 'F#m D A E': 'F#m|A', 'Dm Bb F C': 'Dm|F', 'Bb Gm Eb F': 'Bb', 'Ab Db Eb': 'Ab', 'F# B C#': 'F#',
  'Cm Fm G': 'Cm', 'Em D C B': 'Em', 'Am F E': 'Am', 'E F G F': 'E|C|Am', 'A5 D5 E5': 'A', 'E5 G5 A5': 'E|Em|G|D', 'Dmaj7 Gmaj7': 'D', 'Cmaj9 Am9 Dm9 G9': 'C',
  'Fm9 Bbm9': 'Fm', 'Am7 Em7': 'Am|Em|C|G', 'Fm Cm Db Eb': 'Fm|Ab', 'Gm Eb Bb F': 'Gm|Bb', 'Dsus4 A7sus4 Em7 G': 'Em|G|D|D mixolydian|E dorian', 'Caug F': 'F|C', 'Ebmaj7 Dm7 Gm7': 'Gm|Bb', 'E7#9 A7 D': 'D|E|A',
  'F C G': 'C|F', 'F C G Am': 'Am|C', 'F Am C G': 'C|Am', 'Dm G C': 'C', 'Dm G C Am': 'C|Am', 'G F C': 'C|G mixolydian', 'D C G': 'G|D mixolydian', 'F G C': 'C',
  'G C': 'G|C', 'Am G': 'Am', 'C G': 'C|G', 'Dm C': 'Dm', 'G7': 'C', 'C': 'C', 'Am': 'Am', 'Am7': 'Am',
  'Cmaj7': 'C', 'Bb F C': 'F|Bb|C mixolydian', 'Am Em F C': 'Am|C', 'C Em F G': 'C', 'Em Am D G': 'G|Em', 'F E Am': 'Am|F', 'G Am C D': 'G', 'Cadd9 G D': 'G|D|C',
  'Em7 G Dsus4 A7sus4': 'Em|G|E dorian', 'D Bm G A': 'D', 'Am7 D7 Gmaj7': 'G', 'C#m A E B': 'C#m|E', 'A E F#m D': 'A', 'Bb C Dm': 'Dm|F', 'C D Em': 'Em|G', 'Gm F Eb D': 'Gm',
  'Dm G G7 C': 'C', 'A7 G D': 'D', 'C C7 F Fm C': 'C', 'G G7 C Cm': 'G', 'C D7 G': 'G|C', 'Am B7 Em': 'Em', 'C E7 Am': 'Am|C', 'F A7 Dm': 'Dm|F',
  'Am D7 Dm7 G7 C': 'C|Am', 'E7 Am': 'Am', 'B7 Em Am': 'Em', 'Dm A7': 'Dm', 'Bm7 E7 Amaj7': 'A', 'D E7 A': 'A', 'G A D': 'D', 'Eb F Bb': 'Bb',
  'Dm Gm A7': 'Dm', 'Em B7 Em Am': 'Em', 'C Dm Em F': 'C', 'D F#m G A': 'D', 'A F#m D E': 'A', 'Fm Db Ab Eb': 'Fm|Ab', 'Bm G D A': 'Bm|D', 'Em D C D': 'Em',
  'Am G F G': 'Am', 'C F C G': 'C', 'E B C#m A': 'E', 'Cm Bb Ab G': 'Cm' };
const MODAL = {
  'Em7 A7': 'E dorian', 'Dm7 G7': 'D dorian', 'Am7 D7': 'A dorian', 'Am D': 'A dorian', 'A G D A': 'A mixolydian', 'E D A E': 'E mixolydian', 'C Bb F C': 'C mixolydian', 'Em F': 'E phrygian',
  'C D': 'C lydian', 'F G': 'F lydian', 'Am7 D9': 'A dorian', 'Gm7 C7': 'G dorian', 'Em A': 'E dorian', 'Fm Bb': 'F dorian', 'Dm7 Em7': 'D dorian', 'Am7 Bm7': 'A dorian',
  'Em G D A': 'E dorian', 'D C G D': 'D mixolydian', 'G F C G': 'G mixolydian', 'F G F G': 'F lydian', 'Dmaj7 E': 'D lydian', 'Cmaj7 D7': 'C lydian', 'Bb C': 'Bb lydian', 'Am Bb': 'A phrygian',
  'Dm G Dm G': 'D dorian', 'G F G F': 'G mixolydian', 'Em A B7': 'E dorian', 'D7 C G D7': 'D mixolydian', 'Dm Em F G': 'D dorian', 'Am C D Am': 'A dorian', 'Cm7 F9': 'C dorian', 'G7 F C G7': 'G mixolydian' };
const SIGN = ['', ' dorian', ' phrygian', ' lydian', ' mixolydian', 'm', ' locrian'], home = a => a.tonicName + (a.blues ? ' blues' : SIGN[a.mode]), signs = s => s.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');
for (const [s, want] of [...Object.entries(PLAIN), ...Object.entries(MODAL)]) { const got = home(read(s)[0]); if (!signs(want).split('|').includes(got)) eq(s, got, signs(want)); }
// The seven homes of the twelve sets of notes: the seven notes from each home, in order, spelled and
// numbered right; the colour is what sets it apart; what comes next never leaves the mode.
for (let k = 0; k < 12; k++) T.MODES.forEach((way, mode) => {
  const steps = [0, 2, 4, 5, 7, 9, 11], sc = T.scaleFor(k, mode), root = sc[mode].pc, q = mode === 6 ? 'dim' : T.isMinor(mode) ? 'min' : 'maj', c = [{ root, q }], a = T.read(c, { k, mode }), who = `${a.tonicName} ${way}`;
  eq(who + ' is where you asked', `${a.k} ${a.mode} ${a.tonic} ${a.minor}`, `${k} ${mode} ${root} ${T.isMinor(mode)}`); eq(who + ' found again by its name', T.keyOn(root, mode), k);
  eq(who + ' notes', new Set(sc.map(n => n.letter)).size, 7);
  a.notes.forEach(n => { const num = +n.deg.replace(/\D/g, ''), at = T.pc(steps[num - 1] + (n.deg[0] === '♭' ? -1 : n.deg[0] === '♯' ? 1 : 0)); if (T.pc(n.pc - root) !== at || (T.readNote(n.name).letter - T.readNote(a.tonicName).letter + 7) % 7 !== num - 1) eq(who + ' degree', n.name + n.deg, ''); });
  const plain = T.scaleFor(T.keyOn(root, T.isMinor(mode) ? 5 : 0), 0).map(n => n.pc); eq(who + ' colour', T.colour(k, mode).map(n => n.pc).sort().join(), sc.map(n => n.pc).filter(x => !plain.includes(x)).sort().join());
  if (mode !== 0 && mode !== 5) for (const from of a.notes) for (const kind of ['maj', 'min', 'm7', '7', 'maj7', 'dim']) { const ch = { root: from.pc, q: kind }; if (!T.pcs(ch).every(x => T.SETS[k].has(x))) continue; const b = T.read([...c, ch], { k, mode }), nx = T.next([...c, ch], b), ids = nx.map(n => n.root + n.q); if (nx.length !== 3 || new Set(ids).size !== 3 || nx.some(n => n.root === ch.root || !T.pcs(n).every(x => T.SETS[k].has(x)))) eq(who + ' next after ' + T.chordName(ch, b), nx.map(n => T.chordName(n, b)).join(' '), ''); }
});
// What people type: every spelling lands on the chord they mean, and what is not a chord is refused.
for (const [t, want] of Object.entries({ C11: 'C9sus4', C13: 'C13', Cm11: 'Cm11', 'C7#11': 'C7♯11', 'C7#5': 'C+7', Cma7: 'Cmaj7', Cmi7: 'Cm7', C2: 'Cadd9', Hm: 'Bm', H7: 'B7', 'C6/9': 'C6/9', 'C/E': 'C/E', 'D/F#': 'D/F♯', 'Cm/Eb': 'Cm/E♭', 'C/Bb': 'C/B♭', 'sol/si': 'G/B', 'Fa#m7/Mi': 'F♯m7/E', 'C/C': 'C', 'Ab/Gb': 'A♭/G♭' })) eq('typed ' + t, T.parse(t) && T.chordName(T.parse(t), null), want);
for (const t of ['Xyz', 'C/X', 'C/E/G', '/E', 'hello', 'Cxx', '%']) eq('refused ' + t, T.parse(t), null);
// Sevenths call for sevenths, triads for triads.
{ const go = s => { const [a, c] = read(s); return T.next(c, a).map(n => T.chordName(n, a)).join(' '); };
  eq('jazz stays jazz', go('Dm7 G7'), 'Cmaj7 Dm7 Em7'); eq('pop stays pop', go('C G Am'), 'F Dm G'); eq('add9 is still pop', go('Cadd9 G'), 'C Am F'); eq('dominant of a minor key', go('Am7 Fmaj7'), 'G7 E7 Cmaj7'); }
// Slash chords: the bass is the lowest note, the rest of the chord is all there, and a hand can hold it.
{ let n = 0; for (let root = 0; root < 12; root++) for (const q of ['maj', 'min', '7', 'm7', 'maj7']) for (let bass = 0; bass < 12; bass++) { if (bass === root) continue; const ch = { root, q, bass }, v = S.voicings(ch);
    v.forEach(fr => { const m = S.midis(fr), f = fr.filter(x => x); if (T.pc(Math.min(...m)) !== bass) return; n++; if (!m.map(T.pc).every(p => p === bass || T.pcs(ch).includes(p)) || Math.max(...f) - Math.min(...f) > 4) eq('slash shape', T.chordName(ch) + ' ' + fr.join(), ''); });
    if ((T.pcs(ch).includes(bass)) && T.pc(Math.min(...S.midis(v[0]))) !== bass) eq('inversion has its bass', T.chordName(ch), ''); }
  eq('slash shapes checked', n > 1000, true);
  for (const [t, want] of Object.entries({ 'C/E': '0,3,2,0,1,0', 'G/B': ',2,0,0,0,3', 'D/F#': '2,,0,2,3,2', 'Am/G': '3,0,2,2,1,0', 'C/G': '3,3,2,0,1,0', 'F/C': ',3,3,2,1,1' })) eq(t, S.voicings(T.parse(t))[0].join(), want); }
let shapes = 0;
for (let root = 0; root < 12; root++) for (const q of Object.keys(T.Q)) {
  const v = S.voicings({ root, q }), want = new Set(T.pcs({ root, q }));
  if (!v.length) { bad++; console.log('FAIL no shape', root, q); }
  v.forEach(fr => { shapes++; const m = S.midis(fr), got = new Set(m.map(T.pc)), f = fr.filter(x => x > 0);
    if (![...got].every(p => want.has(p)) || !got.has(root)) { bad++; console.log('FAIL shape', T.chordName({ root, q }), fr.join()); }
    if (f.length && Math.max(...f) - Math.min(...f) > 4) { bad++; console.log('FAIL stretch', T.chordName({ root, q }), fr.join()); }
    if (fr.some(x => x !== null && (x < 0 || x > 15))) { bad++; console.log('FAIL off the neck', fr.join()); }
    const id = T.identify(m)[0]; if (!id) { bad++; console.log('FAIL unnamed', T.chordName({ root, q }), fr.join()); } });
}
// Triads: three different notes of the chord on the thin strings, under one hand, every inversion of a plain one.
let threes = 0;
for (let root = 0; root < 12; root++) for (const q of Object.keys(T.Q)) {
  const v = S.triads({ root, q }), who = T.chordName({ root, q }) + ' triad', iv = T.Q[q].iv, say = (what, x) => { bad++; console.log('FAIL', who, what, x || ''); };
  if (q === '5') { if (v.length) say('should not exist'); continue; }
  if (v.length < (iv.length === 3 ? 3 : q === 'madd9' ? 1 : 2)) say('has few places', v.length);
  if (new Set(v.map(x => x.fr.join())).size !== v.length) say('repeats');
  if (iv.length === 3 && [0, 1, 2].some(i => !v.some(x => x.bass === i))) say('misses an inversion', v.map(x => x.bass).join());
  v.forEach(({ fr, bass }) => { threes++; const m = S.midis(fr), got = m.map(x => T.pc(x - root)), f = fr.slice(3);
    if (fr.slice(0, 3).some(x => x !== null) || m.length !== 3) say('off its strings', fr.join());
    if (new Set(got).size !== 3 || !got.every(x => iv.includes(x))) say('wrong notes', fr.join());
    if (iv.some(x => x === 3 || x === 4) && q !== 'm7b5' && !got.some(x => x === 3 || x === 4)) say('no third', fr.join());
    if (Math.max(...f) - Math.min(...f) > 3 || Math.max(...f) > 14) say('out of reach', fr.join());
    const low = T.pc(Math.min(...m) - root); if (bass === 'ninth' ? ![1, 2, 3].includes(low) : iv[bass] !== low) say('wrong name', `${bass} ${fr.join()}`); });
}
{ const f = q => S.triads({ root: 7, q }).map(x => x.fr.join()).join('|'); eq('G, G7, G6 and G9 all differ', new Set(['maj', '7', '6', '9'].map(f)).size, 4); }
console.log(`${threes} triads`);
console.log(`${shapes} shapes, ${bad} failures`); process.exit(bad ? 1 : 0);
