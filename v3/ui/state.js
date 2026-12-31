// What the app knows. `st` is kept on the device; `ui` lasts as long as the page is open.
export const STORE = 'quinta3', MAX = 24;

export const st = Object.assign({ chords: [], sel: -1, pin: null, inst: 'guitar', latin: false, bpm: 92, triads: false, song: null }, load());
export const ui = { ans: null, playing: false, marks: null, undo: null, wrong: false, open: false, typing: false };       // the answer · the loop is on · notes being marked · what Undo brings back · a word that is no chord · the sheet is up · the keyboard is up

function load() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } }
export function save() { try { localStorage.setItem(STORE, JSON.stringify(st)); } catch {} }

export const same = (a, b) => a && b && a.root === b.root && a.q === b.q && a.bass === b.bass;
export const copy = c => ({ ...c, ...(c.at ? { at: { ...c.at } } : {}) });
export const cur = () => st.chords[st.sel] || null;
// Where the next chord goes: after the one you are on, or in the hole you have just made.
export const spot = () => (ui.playing ? st.chords.length : ui.undo && st.chords.length ? ui.undo.i : st.sel + 1);

// Whoever changes something asks for a new drawing here; app.js says what drawing is.
let draw = () => {};
export const onChange = fn => { draw = fn; };
export const render = () => draw();
