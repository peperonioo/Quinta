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
    if (ch.frets) add(ch.frets);                      // the one you marked yourself goes first
    if (FIRST[ch.root + ':' + ch.q]) add(FIRST[ch.root + ':' + ch.q]);
    (MOVE[sig] || []).map(([a, off]) => place(a, off, ch.root))
      .sort((a, b) => Math.max(...a) - Math.max(...b)).forEach(add);
    return out;
  }
  const midis = fr => fr.map((f, s) => (f === X ? null : OPEN[s] + f)).filter(n => n !== null);
  return { OPEN, voicings, midis, MOVE };
})();
if (typeof module !== 'undefined') module.exports = Shapes;
