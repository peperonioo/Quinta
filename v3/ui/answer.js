// The answer: the key, the reason, its seven notes and the chords to try next.
import * as T from '../theory.js';
import { $, calm, paint, high } from './dom.js';
import { st, ui, cur, spot } from './state.js';
import { N, name, mode, isModal, keyName, colour, speak, degree } from './words.js';

const TRIES = ['Am F C G', 'Dm7 G7 Cmaj7', 'A7 D7 E7'];
// One line is all a phone can spare. Away from Apple the typeface is wider: the sentence gets smaller, the neck stays.
export function fitReason() {
  // The key stays on one line too, however long its name: F♯ mixolydian, next to the button on its right.
  const h = $('headline'), flip = $('flip'), row = h.parentNode, wide = getComputedStyle(row); h.style.fontSize = h.style.whiteSpace = '';
  if (ui.ans) {
    h.style.whiteSpace = 'nowrap'; const beside = wide.display === 'grid' && !flip.hidden ? flip.offsetWidth + parseFloat(wide.columnGap) : 0, room = row.clientWidth - parseFloat(wide.paddingRight) - beside, long = h.scrollWidth;
    if (long > room) h.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(h).fontSize) * room / long * 10) / 10}px`;
  }
  const r = $('reason'); r.style.fontSize = r.style.whiteSpace = ''; if (!ui.ans || innerWidth >= 600) return;
  r.style.whiteSpace = 'nowrap'; const by = () => r.clientWidth / r.scrollWidth;
  if (by() < 1) r.style.fontSize = `${Math.max(12.5, Math.floor(parseFloat(getComputedStyle(r).fontSize) * by() * 10) / 10)}px`;
  if (r.scrollWidth > r.clientWidth) r.style.whiteSpace = '';
}
export function drawAnswer() {
  const s = speak(), c = cur();
  paint($('headline'), s.head);
  paint($('reason'), s.why); $('caption').textContent = s.cap;
  // the same seven notes from the other home: always one tap away, and one tap back. A mode has its
  // major in the line below, and from there this brings the mode back.
  const flip = $('flip'); flip.hidden = !ui.ans || ui.ans.blues || isModal(ui.ans.mode);
  if (!flip.hidden) { const heard = T.read(st.chords), to = heard.k === ui.ans.k && isModal(heard.mode) ? heard.mode : ui.ans.minor ? T.IONIAN : T.AEOLIAN, other = keyName(ui.ans.k, to); flip.dataset.k = ui.ans.k; flip.dataset.m = to; flip.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5h11M10.8 2.3 13.5 5l-2.7 2.7M13.5 11h-11M5.2 8.3 2.5 11l2.7 2.7"/></svg><span>See it from</span> ${other}`; flip.setAttribute('aria-label', `See it from ${other}`); }
  fitReason();
  const tone = c ? new Set(T.pcs(c)) : new Set();
  paint($('notes'), ui.ans ? T.scaleOver(c, ui.ans).sort((a, b) => T.pc(a.pc - ui.ans.tonic) - T.pc(b.pc - ui.ans.tonic)).map(n => {
    const was = n.bent && ui.ans.notes.find(o => o.letter === n.letter);
    return `<button type="button" data-act="note" data-m="${55 + T.pc(ui.ans.tonic - 7) + T.pc(n.pc - ui.ans.tonic)}" class="${n.pc === ui.ans.tonic ? 'home ' : ''}${tone.has(n.pc) ? 'in ' : ''}${n.bent ? 'bent ' : ''}${n.sure ? '' : 'open'}"><span>${N(n.name)}</span><small>${was ? `not ${N(was.name)}` : n.sure ? n.deg || degree(n) : `or ${n.alts.map(N).join(', ')}`}</small></button>`; }).join('') : '');

  const tie = ui.ans && T.tieBreak(ui.ans, st.chords);
  // Promise exactly what the next screen will say, by asking the same engine.
  // It goes in after the chord you are on, like a word where the cursor is.
  const at = spot(), upto = at ? st.chords.slice(0, at) : st.chords;       // before the first comes the last: it is a loop
  const leads = ch => { const a = T.read(st.chords.toSpliced(at, 0, ch), st.pin); return `${a.k === ui.ans.k && a.mode === ui.ans.mode ? 'stays in' : 'makes it'} ${N(a.tonicName)} ${mode(a.mode)}`; };
  const offer = (ch, why) => `<button type="button" data-act="add" data-root="${ch.root}" data-q="${ch.q}"><b class="glass${name(ch).length > 3 ? ' long' : ''}">${name(ch)}</b><span>${why}</span></button>`;
  $('next').className = !ui.ans ? 'tries' : tie ? 'tie' : 'flow';
  const was = [...$('next').querySelectorAll('b.glass')].map(b => b.textContent);
  paint($('next'), !ui.ans ? `<p>Or hear one of these</p><div>${TRIES.map(t => `<button type="button" class="glass" data-act="try" data-v="${t}">${t.split(' ').map(x => `<b>${name(T.parse(x), null)}</b>`).join('')}</button>`).join('')}</div>`
    : tie ? `<p>Which feels right?</p><div>${offer(tie.stay, leads(tie.stay))}${offer(tie.go, leads(tie.go))}</div>`
    : `<p>After ${name(upto.at(-1))}, try</p><div>${T.next(upto, ui.ans).map(n => offer(n, n.why)).join('')}</div>`);
  if (ui.ans && !calm.matches) $('next').querySelectorAll('b.glass').forEach((b, i) => { if (was[i] !== b.textContent) b.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); });
}

// The seven homes of the same seven notes, in the order of the circle, from the brightest to the darkest.
export function drawHomes() {
  const box = $('homes'), at = $('headline').getBoundingClientRect(), { k, mode: now } = ui.ans;
  paint(box, `<p>Same seven notes, another home</p>` + [3, 0, 4, 1, 5, 2, 6].map(m => `<button type="button" data-act="pin" data-k="${k}" data-m="${m}"${m === now ? ' aria-current="true"' : ''}><b>${keyName(k, m)}</b><small>${colour(k, m)}</small></button>`).join(''));
  Object.assign(box.style, { left: `${Math.max(12, at.left - 14)}px`, top: `${at.bottom + 8}px`, maxHeight: `${high() - at.bottom - 24}px` });
}
