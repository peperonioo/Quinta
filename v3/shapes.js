// Guitar voicings. Movable shapes and open chords carried over from V6 (guitar-shapes.js),
// keyed by interval set, so a shape can never show a note the chord does not have.
const Shapes = (() => {
  const OPEN = [40, 45, 50, 55, 59, 64];            // E A D G B e, as MIDI
  const X = null, ANCHOR = { E: 4, A: 9, D: 2 };
  const MOVE = {
    '0,4,7':      [['E', [0,2,2,1,0,0]], ['A', [X,0,2,2,2,0]], ['D', [X,X,0,2,3,2]]],
    '0,4,7,11':   [['E', [0,2,1,1,0,0]], ['A', [X,0,2,1,2,0]], ['D', [X,X,0,2,2,2]]],
    '0,4,7,10':   [['E', [0,2,0,1,0,0]], ['A', [X,0,2,0,2,0]], ['D', [X,X,0,2,1,2]]],
    '0,4,7,9':    [['E', [0,2,2,1,2,0]], ['A', [X,0,2,2,2,2]], ['D', [X,X,0,2,0,2]]],
    '0,2,4,7':    [['E', [0,2,2,1,0,2]], ['A', [X,0,-1,-3,0,-3]]],
    '0,2,7':      [['A', [X,0,2,2,0,0]], ['D', [X,X,0,2,3,0]]],
    '0,5,7':      [['E', [0,2,2,2,0,0]], ['A', [X,0,2,2,3,0]], ['D', [X,X,0,2,3,3]]],
    '0,5,7,10':   [['E', [0,2,0,2,0,0]], ['A', [X,0,2,0,3,0]]],
    '0,2,4,7,10': [['A', [X,0,-1,0,0,0]], ['E', [0,2,0,1,0,2]]],
    '0,2,4,7,11': [['A', [X,0,-1,1,0,X]]],
    '0,4,8':      [['A', [X,0,-1,-2,-2,-3]], ['E', [0,3,2,1,1,0]]],
    '0,7':        [['E', [0,2,2,X,X,X]], ['A', [X,0,2,2,X,X]]],
    '0,3,7':      [['E', [0,2,2,0,0,0]], ['A', [X,0,2,2,1,0]], ['D', [X,X,0,2,3,1]]],
    '0,3,7,10':   [['E', [0,2,0,0,0,0]], ['A', [X,0,2,0,1,0]], ['D', [X,X,0,2,1,1]]],
    '0,3,7,11':   [['A', [X,0,2,1,1,0]], ['E', [0,2,1,0,0,0]]],
    '0,2,3,7,10': [['E', [0,2,0,0,0,2]], ['A', [X,0,-2,0,0,X]]],
    '0,3,7,9':    [['A', [X,0,2,2,1,2]], ['E', [0,2,2,0,2,0]], ['D', [X,X,0,2,0,1]]],
    '0,2,3,7':    [['E', [0,2,2,0,0,2]]],
    '0,3,6':      [['A', [X,0,1,2,1,X]], ['D', [X,X,0,1,3,1]]],
    '0,3,6,10':   [['A', [X,0,1,0,1,X]], ['D', [X,X,0,1,1,1]]],
    '0,3,6,9':    [['A', [X,0,1,-1,1,X]], ['D', [X,X,0,1,0,1]]],
    '0,4,8,10':   [['A', [X,0,X,0,2,1]]],
    '0,1,4,7,10': [['A', [X,0,-1,0,-1,0]]],
    '0,3,4,7,10': [['A', [X,0,-1,0,1,X]]],
    '0,2,4,7,9':  [['A', [X,0,-1,-1,0,0]]],
    '0,4,7,9,10': [['E', [0,X,0,1,2,X]], ['A', [X,0,2,0,2,2]]],
    '0,4,7,9,11': [['E', [0,X,1,1,2,X]]],
    '0,3,5,7,10': [['E', [0,X,0,0,-2,X]], ['A', [X,0,0,0,1,0]]],
    '0,2,5,7,10': [['A', [X,0,0,0,0,0]], ['E', [0,X,0,-1,-2,X]]],
    '0,4,6,7,10': [['A', [X,0,1,0,2,X]]],
    '0,4,6,7,11': [['A', [X,0,1,1,2,X]]],
    '0,4,6,10':   [['A', [X,0,1,0,2,X]]],
  };
  // The versions everybody plays first.
  const FIRST = {
    '0:maj': [X,3,2,0,1,0], '9:maj': [X,0,2,2,2,0], '7:maj': [3,2,0,0,0,3], '4:maj': [0,2,2,1,0,0], '2:maj': [X,X,0,2,3,2],
    '9:min': [X,0,2,2,1,0], '4:min': [0,2,2,0,0,0], '2:min': [X,X,0,2,3,1],
    '0:7': [X,3,2,3,1,0], '7:7': [3,2,0,0,0,1], '11:7': [X,2,1,2,0,2],
    '0:maj7': [X,3,2,0,0,0], '7:maj7': [3,2,0,0,0,2], '5:maj7': [X,X,3,2,1,0], '0:add9': [X,3,2,0,3,0],
  };
  function place(anchor, off, root) {
    let r = Theory.pc(root - ANCHOR[anchor]);
    const low = Math.min(...off.filter(o => o !== X));
    while (r + low < 0) r += 12;
    const fr = off.map(o => (o === X ? X : r + o));
    return Math.max(...fr.filter(f => f !== X)) > 14 && r + low >= 12 ? fr.map(f => (f === X ? X : f - 12)) : fr;
  }
  function voicings(ch) {
    const sig = [...Theory.Q[ch.q].iv].sort((a, b) => a - b).join(','), seen = new Set(), out = [];
    const add = fr => { const id = fr.join(); if (!seen.has(id) && Math.max(...fr) <= 15) { seen.add(id); out.push(fr); } };
    if (FIRST[ch.root + ':' + ch.q]) add(FIRST[ch.root + ':' + ch.q]);
    (MOVE[sig] || []).map(([a, off]) => place(a, off, ch.root))
      .sort((a, b) => Math.max(...a) - Math.max(...b)).forEach(add);
    const own = ch.frets ? [ch.frets] : [], rest = a => [...own, ...a.filter(fr => fr.join() !== own[0]?.join())];       // the one you marked yourself goes first
    if (ch.bass === undefined) return rest(out);
    const low = out.map(fr => under(fr, ch.bass)).filter(Boolean).filter((fr, i, a) => a.findIndex(x => x.join() === fr.join()) === i);
    return rest(low.length ? low : out);
  }
  // A slash chord: the same shape with another note under it, if one hand can still hold it all.
  function under(fr, bass) {
    const kinds = f => new Set(midis(f).map(Theory.pc)), want = kinds(fr); let best = null;
    for (let s = 0; s < 4; s++) for (let f = 0; f <= 15; f++) {
      if (Theory.pc(OPEN[s] + f) !== bass) continue;
      const out = fr.map((x, i) => (i < s ? X : i === s ? f : x)), held = out.filter(x => x), got = kinds(out);
      if (out.filter(x => x !== X).length < 4 || held.length && Math.max(...held) - Math.min(...held) > 4 || [...want].some(p => !got.has(p)) || Math.min(...midis(out)) !== OPEN[s] + f) continue;
      const cost = out.filter((x, i) => x !== fr[i]).length * 2 + (held.length ? Math.max(...held) - Math.min(...held) : 0) * 1.5 - out.filter(x => x !== X).length;
      if (!best || cost < best.cost) best = { cost, out };
    }
    return best?.out;
  }
  // Triads: three notes on the three thin strings, climbing the neck by inversions, as in V6.
  // A bigger chord keeps the notes that name it (root, third and its colour; ninths go without
  // root), so G7, G6 and G never look alike. Where the colour sits right beside the root few
  // hands reach both, so there is a second way: the fifth instead of the root (Em over Cmaj7).
  const CORE = { '7': [0,4,10], maj7: [0,4,11, 4,7,11], m7: [0,3,10, 3,7,10], m7b5: [0,6,10], dim7: [0,3,9], mM7: [0,3,11, 3,7,11], '6': [0,4,9], m6: [0,3,9], '9': [4,10,2], maj9: [4,11,2], m9: [3,10,2],
    add9: [0,4,2, 4,7,2], madd9: [0,3,2, 3,7,2], '69': [4,9,2], '7sus4': [0,5,10], aug7: [4,8,10], '7b9': [4,10,1], '7#9': [4,10,3],
    '13': [4,10,9], maj13: [4,11,9], m11: [3,10,5], '9sus4': [5,10,2], '7#11': [4,10,6], 'maj7#11': [4,11,6], '7b5': [4,6,10] };
  const TOP = 14;                                   // the neck on a phone still fits this many frets
  function triads(ch) {
    const iv = Theory.Q[ch.q].iv, core = CORE[ch.q] || iv, out = [];
    for (let i = 0; i + 3 <= core.length; i += 3) { // a power chord has no third, so no triad
      const set = core.slice(i, i + 3), step = (s, f) => Theory.pc(OPEN[s] + f - ch.root);
      const on = s => [...Array(TOP + 1).keys()].filter(f => set.includes(step(s, f)));
      for (const g of on(3)) for (const b of on(4)) for (const e of on(5)) {
        const low = step(3, g);
        if (new Set([low, step(4, b), step(5, e)]).size < 3 || Math.max(g, b, e) - Math.min(g, b, e) > 3) continue;
        out.push({ fr: [X, X, X, g, b, e], at: Math.min(g, b, e) + (g + b + e) / 100, bass: iv.indexOf(low) > 2 && low < 4 ? 'ninth' : iv.indexOf(low) });
      }
    }
    out.sort((a, b) => a.at - b.at);
    return out.slice(0, 4);
  }
  const midis = fr => fr.map((f, s) => (f === X ? null : OPEN[s] + f)).filter(n => n !== null);
  return { OPEN, voicings, triads, midis, MOVE };
})();
if (typeof module !== 'undefined') module.exports = Shapes;
