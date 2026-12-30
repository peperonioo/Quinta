// node v3/test.cjs — the reasoning and the guitar shapes, checked note by note.
const T = globalThis.Theory = require('./theory.js'), S = require('./shapes.js');
let bad = 0; const eq = (n, a, b) => { if (a !== b) { bad++; console.log(`FAIL ${n}: ${a} ≠ ${b}`); } };
const read = s => { const c = s.split(' ').map(T.parse); return [T.read(c), c]; };
const KEYS = { 'Am': 'A menor/3', 'C': 'C mayor/3', 'Am D': 'G mayor/1', 'Am F C G': 'A menor/1', 'C G Am F': 'C mayor/1', 'Dm7 G7 Cmaj7': 'C mayor/1', 'Am G F E': 'A menor/1',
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
console.log(`${shapes} shapes, ${bad} failures`); process.exit(bad ? 1 : 0);
