// Quinta 3.0: the reasoning. Pure functions, no DOM.
// In: the chords you are playing. Out: which keys hold them, which notes are
// safe, and which chord would settle the doubt.
const LETTERS = 'CDEFGAB';
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const pc = n => ((n % 12) + 12) % 12;

// Names are derived from letter + pitch, never looked up (same rule as V6.46).
function spell(letter, pitch) {
  const l = ((letter % 7) + 7) % 7;
  let d = pc(pitch - NATURAL[l]);
  if (d > 6) d -= 12;
  return LETTERS[l] + (d > 0 ? '♯'.repeat(d) : '♭'.repeat(-d));
}
const simple = (letter, p) => { const n = spell(letter, p); return n.length < 3 ? n : [0, 1, -1].map(d => spell(letter + d, p)).sort((a, b) => a.length - b.length)[0]; };
function readNote(name) {
  const letter = LETTERS.indexOf(name[0]);
  let p = NATURAL[letter];
  for (const c of name.slice(1)) p += c === '♯' ? 1 : c === '♭' ? -1 : 0;
  return { letter, pc: pc(p) };
}

// Circle position 0 is C at twelve o'clock, clockwise by fifths.
const MAJ = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const MIN = ['A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'E♭', 'B♭', 'F', 'C', 'G', 'D'];
const posMaj = root => MAJ.findIndex(n => readNote(n).pc === pc(root));
const posMin = root => MIN.findIndex(n => readNote(n).pc === pc(root));
const keyOn = (root, mode) => { const m = posMaj(root); return pc(m + [0, 10, 8, 1, 11, 9, 7][mode]); };       // where on the circle its notes live

const Q = {
  maj:  { iv: [0, 4, 7], suf: '' },          min:  { iv: [0, 3, 7], suf: 'm' },
  dim:  { iv: [0, 3, 6], suf: '°' },         aug:  { iv: [0, 4, 8], suf: '+' },
  '7':  { iv: [0, 4, 7, 10], suf: '7' },     maj7: { iv: [0, 4, 7, 11], suf: 'maj7' },
  m7:   { iv: [0, 3, 7, 10], suf: 'm7' },    m7b5: { iv: [0, 3, 6, 10], suf: 'm7♭5' },
  dim7: { iv: [0, 3, 6, 9], suf: '°7' },     mM7:  { iv: [0, 3, 7, 11], suf: 'm(maj7)' },
  '6':  { iv: [0, 4, 7, 9], suf: '6' },      m6:   { iv: [0, 3, 7, 9], suf: 'm6' },
  '9':  { iv: [0, 4, 7, 10, 2], suf: '9' },  maj9: { iv: [0, 4, 7, 11, 2], suf: 'maj9' },
  m9:   { iv: [0, 3, 7, 10, 2], suf: 'm9' }, add9: { iv: [0, 4, 7, 2], suf: 'add9' },
  madd9:{ iv: [0, 3, 7, 2], suf: 'm(add9)' },'69': { iv: [0, 4, 7, 9, 2], suf: '6/9' },
  sus2: { iv: [0, 2, 7], suf: 'sus2' },      sus4: { iv: [0, 5, 7], suf: 'sus4' },
  '7sus4': { iv: [0, 5, 7, 10], suf: '7sus4' }, aug7: { iv: [0, 4, 8, 10], suf: '+7' },
  '7b9':{ iv: [0, 4, 7, 10, 1], suf: '7♭9' },'7#9':{ iv: [0, 4, 7, 10, 3], suf: '7♯9' },
  '13': { iv: [0, 4, 7, 10, 9], suf: '13' }, maj13:{ iv: [0, 4, 7, 11, 9], suf: 'maj13' },
  m11:  { iv: [0, 3, 7, 10, 5], suf: 'm11' },'9sus4':{ iv: [0, 5, 7, 10, 2], suf: '9sus4' },
  '7#11':{ iv: [0, 4, 7, 10, 6], suf: '7♯11' },'maj7#11':{ iv: [0, 4, 7, 11, 6], suf: 'maj7♯11' },
  '7b5':{ iv: [0, 4, 6, 10], suf: '7♭5' },   '5':  { iv: [0, 7], suf: '5' },
};
const DOM = new Set(['7', '9', '13', '7sus4', '9sus4', 'aug7', '7b5', '7b9', '7#9', '7#11']);
const family = q => {
  const iv = Q[q].iv;
  if (iv.includes(6) && iv.includes(3)) return 'dim';
  if (q === '7#9' || iv.includes(4)) return 'maj';
  return iv.includes(3) ? 'min' : 'open';       // sus and power chords take no side
};
const pcs = ch => Q[ch.q].iv.map(i => pc(ch.root + i));

// Letter distance of each interval, so a third is always written as a third.
const STEP = { 0: 0, 1: 1, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6 };
const stepOf = (q, i) => (q === 'dim7' && i === 9 ? 6 : q === '7#9' && i === 3 ? 1 : i === 6 && Q[q].iv.includes(7) ? 3 : STEP[i]);

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
function scale(k, from = MAJ[k]) {               // seven notes, from the major tonic
  const t = readNote(from);
  return MAJOR.map((iv, i) => ({ pc: pc(t.pc + iv), letter: (t.letter + i) % 7, name: spell(t.letter + i, t.pc + iv) }));
}
const SCALES = MAJ.map((_, k) => scale(k));
const SETS = SCALES.map(s => new Set(s.map(n => n.pc)));
// Seven notes, seven homes. A key is a place on the circle, k, and which of its notes is home, counted
// from the major one: 0 is major, 5 is minor, and the other five are the modes.
const MODES = ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian'];
const IONIAN = 0, DORIAN = 1, PHRYGIAN = 2, LYDIAN = 3, MIXOLYDIAN = 4, AEOLIAN = 5, LOCRIAN = 6;
const isMinor = mode => [DORIAN, PHRYGIAN, AEOLIAN, LOCRIAN].includes(mode);       // by its third
const modeOf = pin => pin.mode ?? (pin.minor ? AEOLIAN : IONIAN);                   // songs saved before there were modes say `minor`
const stepsOf = mode => MAJOR.map((_, i) => pc(MAJOR[(mode + i) % 7] - MAJOR[mode]));
// Six o'clock has two spellings. F♯ major reads better than G♭; E♭ minor better than D♯.
const FLAT6 = scale(6, 'G♭');
const scaleFor = (k, mode, flats) => (k === 6 && (flats || [PHRYGIAN, AEOLIAN, LOCRIAN].includes(mode)) ? FLAT6 : SCALES[k]);
const tonicOf = (k, mode) => SCALES[k][mode].pc;
// The notes that set a mode apart from plain major or minor on the same home: the C♯ of E dorian.
const colour = (k, mode, flats) => { const plain = stepsOf(isMinor(mode) ? AEOLIAN : IONIAN); return stepsOf(mode).map((s, i) => (s === plain[i] ? null : scaleFor(k, mode, flats)[(mode + i) % 7])).filter(Boolean); };

// How a chord belongs to a key: diatonic, or one of the three usual ways out.
function relate(ch, k, mode, chords) {
  const set = SETS[k], notes = pcs(ch), t = tonicOf(k, mode), fam = family(ch.q);
  if (notes.every(n => set.has(n))) return { type: 'in', fit: 1 };
  if (mode === AEOLIAN || mode === DORIAN) {
    const lead = pc(t + 11), ok = notes.every(n => set.has(n) || n === lead);
    // A bare major triad is only heard as V of a minor key once that minor chord is there.
    const clear = DOM.has(ch.q) || fam === 'dim' || !chords || chords.some(c => c.root === t && family(c.q) === 'min');
    if (ok && ((ch.root === pc(t + 7) && fam === 'maj') || (ch.root === lead && fam === 'dim')))
      return { type: 'harmonic', fit: mode === DORIAN ? .7 : clear ? .9 : .6 };
  }
  // Borrowed: from plain major or plain minor on the same home, whichever this key is not.
  const from = [isMinor(mode) ? AEOLIAN : IONIAN, isMinor(mode) ? IONIAN : AEOLIAN].filter(m => m !== mode).find(m => { const p = keyOn(t, m); return notes.every(n => SETS[p].has(n)); });
  const borrowed = from !== undefined;
  const target = pc(ch.root + 5);
  const sec = fam === 'maj' && target !== t && [posMaj(target), posMin(target)].some((p, i) => {
    const d = pc(p - k);
    return d === 0 || d === 1 || d === 11;
  });
  if (borrowed && !(sec && DOM.has(ch.q))) return { type: 'borrowed', fit: .5, from };
  if (sec) return { type: 'secondary', fit: .45, target };
  return { type: 'out', fit: 0 };
}

function findBlues(chords) {
  if (chords.length < 2 || !chords.every(c => c.q === '7' || c.q === '9')) return null;
  for (const t of [chords[0].root, chords[chords.length - 1].root]) {
    const rel = new Set(chords.map(c => pc(c.root - t)));
    if (rel.has(0) && rel.has(5) && [...rel].every(r => r === 0 || r === 5 || r === 7)) return t;
  }
  return null;
}

const isTonic = (ch, t, mode) => ch.root === t && (!DOM.has(ch.q) || mode === MIXOLYDIAN) &&       // on G mixolydian, G7 is home
  (family(ch.q) === (isMinor(mode) ? 'min' : 'maj') || family(ch.q) === 'open');

function rank(chords) {
  const out = [], several = new Set(chords.map(c => c.root)).size > 1, then = i => chords[(i + 1) % chords.length];       // it is a loop
  // C C7 F: that seventh only pushes to the next chord, it does not make F the key.
  const passing = i => i > 0 && DOM.has(chords[i].q) && chords[i - 1].root === chords[i].root && !DOM.has(chords[i - 1].q);
  for (let k = 0; k < 12; k++) for (const mode of [IONIAN, AEOLIAN, DORIAN, MIXOLYDIAN, LYDIAN, PHRYGIAN, LOCRIAN]) {
    const t = tonicOf(k, mode), here = m => chords.some(c => isTonic(c, tonicOf(k, m), m));
    const rel = chords.map((c, i) => {
      const r = relate(c, k, mode, chords), lands = r.type === 'secondary' && i < chords.length - 1 && then(i).root === r.target;
      return lands ? { ...r, fit: .8 } : r;
    });
    let score = rel.reduce((s, r) => s + r.fit, 0) / chords.length;
    const last = chords[chords.length - 1];
    if (here(mode)) score += .06;
    if (isTonic(last, t, mode)) score += .03;
    if (isTonic(chords[0], t, mode)) score += .10;
    chords.forEach((c, i) => {
      if (i && isTonic(c, t, mode) && chords[i - 1].root === pc(t + 7) && family(chords[i - 1].q) === 'maj' && !passing(i - 1)) score += .08;
    });
    if (chords.some((c, i) => c.root === pc(t + 7) && DOM.has(c.q) && !passing(i) && (then(i).root === t || !here(mode)))) score += .05;
    if (mode === IONIAN) score += .01;
    // A mode has to earn it: two chords at least, on its own home, and the darker and brighter ones only if
    // neither the major nor the minor chord of those notes is around to claim the place.
    if (mode !== IONIAN && mode !== AEOLIAN) score -= several && mode !== LOCRIAN && (mode === DORIAN || mode === MIXOLYDIAN || !here(IONIAN) && !here(AEOLIAN)) ? .085 : .25;
    out.push({ k, mode, score, rel, full: rel.every(r => r.fit >= .9) });
  }
  return out.sort((a, b) => b.score - a.score);
}

// The whole answer for a list of chords. `pin` is a key the player chose by hand.
function read(chords, pin) {
  if (!chords.length) return null;
  const blues = findBlues(chords);
  if (blues !== null) {
    const k = posMaj(blues), t = readNote(MAJ[k]);
    const notes = [[0, 0, '1'], [3, 2, '♭3'], [5, 3, '4'], [6, 4, '♭5'], [7, 4, '5'], [10, 6, '♭7']]
      .map(([iv, l, deg]) => ({ pc: pc(t.pc + iv), letter: (t.letter + l) % 7, name: spell(t.letter + l, t.pc + iv), deg, sure: true }));
    return { blues: true, k, mode: IONIAN, minor: false, scale: SCALES[k], tonic: t.pc, tonicName: MAJ[k], windows: [k], options: [], notes, rel: chords.map(() => ({ type: 'in', fit: 1 })), certain: true };
  }
  const all = rank(chords), full = all.filter(c => c.full);
  const pool = full.length ? full : all.slice(0, 1);
  let best = pool[0];
  if (pin) best = pool.find(c => c.k === pin.k && c.mode === modeOf(pin)) ||
    all.find(c => c.k === pin.k && c.mode === modeOf(pin) && (full.length ? full.some(f => f.k === c.k) : c.k === best.k)) || best;
  const windows = [...new Set(pool.map(c => c.k))];
  // Alternatives are named in the same mode as the bet, so like meets like.
  const options = windows.filter(k => k !== best.k)
    .map(k => pool.find(c => c.k === k && c.mode === best.mode) || pool.find(c => c.k === k)).map(({ k, mode }) => ({ k, mode }));
  const t = tonicOf(best.k, best.mode), minor = isMinor(best.mode);
  const flats = chords.some(c => c.flat), base = scaleFor(best.k, best.mode, flats), from = best.mode;
  const DEG = stepsOf(best.mode).map((s, i) => ['♭', '', '♯'][s - MAJOR[i] + 1] + (i + 1));
  const heard = new Set(chords.flatMap(pcs));
  const notes = base.map((_, i) => {
    const n = base[(from + i) % 7];
    const alts = [];
    windows.forEach(k => {
      if (SETS[k].has(n.pc)) return;
      const same = SCALES[k].find(x => x.letter === n.letter);
      if (same && !SETS[best.k].has(same.pc)) return alts.push(same.name);
      [1, -1].forEach(d => { const p = pc(n.pc + d); if (SETS[k].has(p) && !SETS[best.k].has(p)) alts.push(simple(n.letter, p)); });
    });
    return { ...n, deg: DEG[i], sure: heard.has(n.pc) || windows.every(k => SETS[k].has(n.pc)), alts: [...new Set(alts)] };
  });
  return {
    k: best.k, mode: best.mode, minor, flats, tonic: t, tonicName: base[from].name, scale: base,
    windows, options, notes, rel: best.rel, certain: windows.length === 1, fits: !!full.length,
    // the same notes heard from another home that could just as well be it
    also: all.filter(c => c.k === best.k && c.mode !== best.mode && c.mode !== IONIAN && c.mode !== AEOLIAN && best.score - c.score < .05).map(({ k, mode }) => ({ k, mode }))[0],
  };
}

// Root spelling follows the key you are in: ♭VII of C is B♭, never A♯.
function rootName(ch, ans) {
  const fam = family(ch.q);
  const fallback = fam === 'min' || fam === 'dim' ? MIN[posMin(ch.root)] : MAJ[posMaj(ch.root)];
  if (!ans) return fallback;
  const inKey = ans.scale.find(n => n.pc === ch.root);
  if (inKey) return inKey.name;
  if (ans.blues) return fallback;
  const r = relate(ch, ans.k, ans.mode), t = readNote(ans.tonicName);
  if (r.type === 'harmonic') return spell(t.letter + 6, ch.root);
  if (r.type === 'secondary') { const x = ans.scale.find(n => n.pc === r.target); return spell(x.letter + 4, ch.root); }
  if (r.type === 'borrowed') { const i = pc(ch.root - t.pc); return spell(t.letter + STEP[i === 8 ? 9 : i], ch.root); }
  return fallback;
}
// The note under a slash chord: C/E, D/F♯. Spelled as part of the chord, then of the key.
const bassName = (ch, ans) => (tones(ch, ans).find(t => t.pc === ch.bass) || ans?.scale.find(n => n.pc === ch.bass) || { name: (/♭/.test(rootName(ch, ans)) ? ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] : MAJ.map((_, i) => MAJ[(i * 7) % 12]))[ch.bass] }).name;
const chordName = (ch, ans) => rootName(ch, ans) + Q[ch.q].suf + (ch.bass === undefined ? '' : '/' + bassName(ch, ans));
function tones(ch, ans) {
  const r = readNote(rootName(ch, ans));
  return Q[ch.q].iv.map(i => ({ pc: pc(ch.root + i), letter: (r.letter + stepOf(ch.q, i)) % 7, name: spell(r.letter + stepOf(ch.q, i), ch.root + i) }));
}

// The scale to play over one chord: the key's, bent where the chord leaves it.
function scaleOver(ch, ans) {
  let notes = ans.notes.map(n => ({ ...n }));
  if (!ch || ans.blues) return notes;
  tones(ch, ans).forEach(t => {
    if (notes.some(n => n.pc === t.pc)) return;
    notes = notes.filter(n => n.letter !== t.letter);
    notes.push({ ...t, sure: true, bent: true, alts: [] });
  });
  return notes;
}

const NUM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
function numeral(ch, ans) {
  const t = readNote(ans.tonicName), r = readNote(rootName(ch, ans));
  const d = (r.letter - t.letter + 7) % 7;
  const ref = (ans.minor ? [0, 2, 3, 5, 7, 8, 10] : MAJOR)[d];
  let diff = pc(ch.root - t.pc - ref); if (diff > 6) diff -= 12;
  const f = family(ch.q), n = f === 'min' || f === 'dim' ? NUM[d].toLowerCase() : NUM[d];
  return (diff < 0 ? '♭' : diff > 0 ? '♯' : '') + n + (f === 'dim' ? '°' : '');
}

const modeOver = (ch, ans) => { const i = ans.scale.findIndex(n => n.pc === ch.root); return i < 0 ? null : MODES[i]; };

// Two chords on the same root, one from each contending key. Your ear decides.
function tieBreak(ans, chords) {
  if (ans.certain || ans.blues) return null;
  const b = ans.options[0].k, a = ans.k;
  const has = (k, root, q) => pcs({ root, q }).every(n => SETS[k].has(n));
  for (const root of ans.scale.map(n => n.pc)) for (const [x, y] of [['maj', 'min'], ['min', 'maj']]) {
    if (has(a, root, x) && !has(b, root, x) && has(b, root, y) && !has(a, root, y) && !chords.some(c => c.root === root))
      return { stay: { root, q: x }, go: { root, q: y }, to: ans.options[0] };
  }
  return null;
}

// Where each degree likes to go. [degree offset, quality, reason]
const NEXT_MAJ = {
  0: [[7, 'maj', 'opens it up'], [9, 'min', 'its sad side'], [5, 'maj', 'drifts away gently']],
  2: [[7, 'maj', 'the classic jazz move'], [5, 'maj', 'same colour, more light'], [0, 'maj', 'short way home']],
  4: [[9, 'min', 'falls a fifth'], [5, 'maj', 'up a half step'], [2, 'min', 'one step down']],
  5: [[7, 'maj', 'sets up the return'], [0, 'maj', 'soft landing at home'], [2, 'min', 'same colour, darker']],
  7: [[0, 'maj', 'comes home'], [9, 'min', 'fools the ear'], [5, 'maj', 'steps back, very rock']],
  9: [[5, 'maj', 'the pop move'], [2, 'min', 'falls a fifth'], [7, 'maj', 'sets up the return']],
  11: [[0, 'maj', 'resolves a half step up'], [9, 'min', 'dodges the landing'], [4, 'min', 'keeps falling']],
};
const NEXT_MIN = {
  0: [[8, 'maj', 'lets some light in'], [10, 'maj', 'one step down, very rock'], [5, 'min', 'goes darker']],
  2: [[7, 'maj', 'full tension'], [0, 'min', 'short way home'], [10, 'maj', 'the soft way out']],
  3: [[8, 'maj', 'falls a fifth'], [10, 'maj', 'one step down'], [5, 'min', 'goes darker']],
  5: [[7, 'maj', 'begs to go home'], [0, 'min', 'home without drama'], [10, 'maj', 'falls towards the light']],
  7: [[0, 'min', 'comes home'], [8, 'maj', 'fools the ear'], [5, 'min', 'steps back']],
  8: [[10, 'maj', 'climbs towards home'], [7, 'maj', 'closes it, flamenco style'], [3, 'maj', 'falls a fifth']],
  10: [[0, 'min', 'comes home'], [8, 'maj', 'keeps falling'], [3, 'maj', 'falls a fifth']],
};
// A mode lives between its home and the chords that carry its colour. The second is always the way out:
// the chord where the same notes would settle as plain major.
const MODAL = {
  [DORIAN]: [[5, 'maj', 'the bright four'], [10, 'maj', 'one step down, very rock'], [2, 'min', 'one step up']],
  [PHRYGIAN]: [[1, 'maj', 'half a step up, very flamenco'], [8, 'maj', 'lets some light in'], [10, 'min', 'one step down']],
  [LYDIAN]: [[2, 'maj', 'floats a step up'], [7, 'maj', 'opens it up'], [11, 'min', 'half a step down']],
  [MIXOLYDIAN]: [[10, 'maj', 'one step down, very rock'], [5, 'maj', 'drifts away gently'], [7, 'min', 'the soft five']],
  [LOCRIAN]: [[6, 'maj', 'as far as it gets'], [1, 'maj', 'half a step up'], [10, 'min', 'one step down']],
};
const RICH = /7|9|11|13|^m?6/, PLAIN = /add9|^69$/;
function next(chords, ans) {
  const row = moves(chords, ans);
  if (ans.blues || chords.filter(c => RICH.test(c.q) && !PLAIN.test(c.q)).length * 2 < chords.length) return row;
  // Somebody playing sevenths gets sevenths: major on its own home, dominant everywhere it pulls.
  const has = p => ans.scale.some(n => n.pc === pc(p));
  return row.map(n => ({ ...n, q: n.q === 'min' ? 'm7' : n.q === 'dim' ? 'm7b5' : (n.root !== pc(ans.tonic + 7) || ans.mode === LYDIAN) && has(n.root + 11) ? 'maj7' : '7' }));
}
function moves(chords, ans) {
  const last = chords[chords.length - 1], t = ans.tonic;
  if (ans.blues) {
    const d = pc(last.root - t), go = { 0: [5, 7], 5: [0, 7], 7: [5, 0] }[d];
    const say = { 0: 'comes home', 5: 'the four, a change of air', 7: 'the five, to turn it around' };
    return go.map(g => ({ root: pc(t + g), q: '7', why: say[g] }));
  }
  const r = relate(last, ans.k, ans.mode), home = ans.mode === LOCRIAN ? 'dim' : ans.minor ? 'min' : 'maj';
  if (r.type === 'secondary') {
    const q = posMaj(r.target), d = pc(q - ans.k), maj = d === 0 || d === 1 || d === 11;
    return [{ root: r.target, q: maj ? 'maj' : 'min', why: 'where it points' }, { root: t, q: home, why: 'comes home' }];
  }
  if (MODAL[ans.mode]) {
    const go = MODAL[ans.mode].filter(([d]) => pc(t + d) !== last.root), major = ans.scale[0].pc, stay = last.root === t ? [] : [[0, home, 'comes home']];
    // Dm7 G7 may be the whole groove or the run-up to Cmaj7: after that seventh, the landing goes first.
    const land = DOM.has(last.q) && last.root === pc(major + 7) && last.root !== t ? [[pc(major - t), 'maj', 'lands as plain major']] : [];
    return [...land, ...stay, ...go.filter(([d]) => !land.length || d !== land[0][0])].slice(0, 3).map(([d, q, why]) => ({ root: pc(t + d), q, why }));
  }
  const table = ans.minor ? NEXT_MIN : NEXT_MAJ;
  const row = table[pc(last.root - t)] || [[0, ans.minor ? 'min' : 'maj', 'comes home'], [7, 'maj', 'brings the tension back']];
  return row.map(([d, q, why]) => ({ root: pc(t + d), q, why }));
}

// "Am7", "f#m", "Bb", "lam", "Do#m7", "sib"
const LATIN = [['sol', 'G'], ['do', 'C'], ['re', 'D'], ['mi', 'E'], ['fa', 'F'], ['la', 'A'], ['si', 'B']];
const ALIAS = { '': 'maj', M: 'maj', maj: 'maj', mayor: 'maj', m: 'min', min: 'min', '-': 'min', menor: 'min', '°': 'dim', o: 'dim', dim: 'dim', '+': 'aug', aug: 'aug',
  major: 'maj', minor: 'min', ma: 'maj', mi: 'min', '2': 'add9', add2: 'add9', '11': '9sus4', '9sus4': '9sus4', '9sus': '9sus4', '13': '13', maj13: 'maj13', M13: 'maj13', m11: 'm11', min11: 'm11', '-11': 'm11',
  '7#11': '7#11', 'maj7#11': 'maj7#11', 'M7#11': 'maj7#11', '7b5': '7b5', '7#5': 'aug7', ma7: 'maj7', '△': 'maj7', '△7': 'maj7', mi7: 'm7', '-7b5': 'm7b5', min7b5: 'm7b5', mi7b5: 'm7b5',
  '7': '7', maj7: 'maj7', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', m7: 'm7', min7: 'm7', '-7': 'm7', m7b5: 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', '°7': 'dim7', dim7: 'dim7', o7: 'dim7',
  mmaj7: 'mM7', mM7: 'mM7', '6': '6', m6: 'm6', '9': '9', maj9: 'maj9', M9: 'maj9', m9: 'm9', add9: 'add9', madd9: 'madd9', '69': '69', '6/9': '69',
  sus: 'sus4', sus4: 'sus4', sus2: 'sus2', '7sus4': '7sus4', '7sus': '7sus4', aug7: 'aug7', '+7': 'aug7', '7b9': '7b9', '7#9': '7#9', '5': '5' };
function parse(text) {
  let s = text.trim().replace(/♯/g, '#').replace(/♭/g, 'b').replace(/\s+/g, '');
  if (!s) return null;
  const under = s.match(/^(.+)\/(do|re|mi|fa|sol|la|si|[a-h])(#|b)?$/i);       // C/E, Fa/La: the note in the bass
  if (under) {
    const ch = parse(under[1]), b = parse(under[2] + (under[3] || ''));
    return ch && b && ch.bass === undefined ? (b.root === ch.root ? ch : { ...ch, bass: b.root }) : null;
  }
  s = s.replace(/^[Hh](?!#|b)/, 'B');            // B in German and Nordic songbooks
  const low = s.toLowerCase();
  const tryRoot = (letter, rest) => {
    let p = NATURAL[LETTERS.indexOf(letter)];
    const m = rest.match(/^(#|b)/);
    if (m) { p += m[1] === '#' ? 1 : -1; rest = rest.slice(1); }
    rest = rest.replace(/[()]/g, '').replace(/^Maj/, 'maj').replace(/^(MI|Mi)(?=N|n|$)/, 'mi');
    const q = Object.hasOwn(ALIAS, rest) ? ALIAS[rest] : ALIAS[rest.toLowerCase()];
    return q ? { root: pc(p), q, ...(m && m[1] === 'b' ? { flat: true } : {}) } : null;
  };
  for (const [w, l] of LATIN) if (low.startsWith(w)) { const r = tryRoot(l, s.slice(w.length)); if (r) return r; }
  const l = s[0].toUpperCase();
  return LETTERS.includes(l) ? tryRoot(l, s.slice(1)) : null;
}

// Name a handful of fretted notes. Exact match on pitch classes; the bass breaks ties.
const NAMER = ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4', '7', 'maj7', 'm7', '6', 'm6', 'mM7', 'dim7', 'm7b5', 'add9', 'madd9', '7sus4', 'aug7', '9', 'maj9', 'm9', '69', '7b9', '7#9', '13', 'maj13', 'm11', '9sus4', '7#11', 'maj7#11', '7b5', '5'];
const SHELL = [['maj', [0, 4]], ['min', [0, 3]], ['7', [0, 4, 10]], ['maj7', [0, 4, 11]], ['m7', [0, 3, 10]], ['mM7', [0, 3, 11]], ['9', [0, 2, 4, 10]], ['m9', [0, 2, 3, 10]], ['maj9', [0, 2, 4, 11]], ['7#9', [0, 3, 4, 10]], ['13', [0, 4, 9, 10]], ['maj13', [0, 4, 9, 11]], ['m11', [0, 3, 5, 10]], ['maj7#11', [0, 4, 6, 11]]];
function identify(midis) {
  const set = new Set(midis.map(pc));
  if (set.size < 2) return [];
  const bass = pc(Math.min(...midis)), out = [];
  [...NAMER.map(q => [q, Q[q].iv]), ...SHELL].forEach(([q, iv], i) => {
    if (iv.length !== set.size) return;
    for (let r = 0; r < 12; r++) if (iv.every(x => set.has(pc(r + x)))) out.push({ root: r, q, bass, rank: (r === bass ? 0 : 100) + i });
  });
  return out.sort((a, b) => a.rank - b.rank);
}

export { pc, spell, readNote, MAJ, MIN, posMaj, posMin, keyOn, Q, DOM, family, pcs, SCALES, SETS, MODES, IONIAN, AEOLIAN, isMinor, modeOf, colour, tonicOf, relate, read, rootName, bassName, chordName, tones, scaleOver, scaleFor, numeral, modeOver, tieBreak, next, parse, identify };
