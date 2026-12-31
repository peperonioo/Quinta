// The answer: the key, the reason, its seven notes and the chords to try next.
import * as T from '../theory.js';
import { $, calm, paint } from './dom.js';
import { st, ui, cur, spot } from './state.js';
import { N, name, mode, keyName, speak, degree } from './words.js';

const TRIES = ['Am F C G', 'Dm7 G7 Cmaj7', 'A7 D7 E7'];
// One line is all a phone can spare. Away from Apple the typeface is wider: the sentence gets smaller, the neck stays.
export function fitReason() {
  const r = $('reason'); r.style.fontSize = r.style.whiteSpace = ''; if (!ui.ans || innerWidth >= 600) return;
  r.style.whiteSpace = 'nowrap'; const by = () => r.clientWidth / r.scrollWidth;
  if (by() < 1) r.style.fontSize = `${Math.max(12.5, Math.floor(parseFloat(getComputedStyle(r).fontSize) * by() * 10) / 10)}px`;
  if (r.scrollWidth > r.clientWidth) r.style.whiteSpace = '';
}
export function drawAnswer() {
  const s = speak(), c = cur();
  if ($('headline').innerHTML !== s.head) $('headline').innerHTML = s.head;
  paint($('reason'), s.why); $('caption').textContent = s.cap;
  // the same seven notes from the other home: always one tap away, and one tap back
  const flip = $('flip'); flip.hidden = !ui.ans || ui.ans.blues;
  if (!flip.hidden) { const other = keyName(ui.ans.k, !ui.ans.minor); flip.dataset.k = ui.ans.k; flip.dataset.m = +!ui.ans.minor; flip.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5h11M10.8 2.3 13.5 5l-2.7 2.7M13.5 11h-11M5.2 8.3 2.5 11l2.7 2.7"/></svg><span>See it from</span> ${other}`; flip.setAttribute('aria-label', `See it from ${other}`); }
  fitReason();
  const tone = c ? new Set(T.pcs(c)) : new Set();
  paint($('notes'), ui.ans ? T.scaleOver(c, ui.ans).sort((a, b) => T.pc(a.pc - ui.ans.tonic) - T.pc(b.pc - ui.ans.tonic)).map(n => {
    const was = n.bent && ui.ans.notes.find(o => o.letter === n.letter);
    return `<button type="button" data-act="note" data-m="${55 + T.pc(ui.ans.tonic - 7) + T.pc(n.pc - ui.ans.tonic)}" class="${n.pc === ui.ans.tonic ? 'home ' : ''}${tone.has(n.pc) ? 'in ' : ''}${n.bent ? 'bent ' : ''}${n.sure ? '' : 'open'}"><span>${N(n.name)}</span><small>${was ? `not ${N(was.name)}` : n.sure ? n.deg || degree(n) : `or ${n.alts.map(N).join(', ')}`}</small></button>`; }).join('') : '');

  const tie = ui.ans && T.tieBreak(ui.ans, st.chords);
  // Promise exactly what the next screen will say, by asking the same engine.
  // It goes in after the chord you are on, like a word where the cursor is.
  const at = spot(), upto = at ? st.chords.slice(0, at) : st.chords;       // before the first comes the last: it is a loop
  const leads = ch => { const a = T.read(st.chords.toSpliced(at, 0, ch), st.pin); return `${a.k === ui.ans.k && a.minor === ui.ans.minor ? 'stays in' : 'makes it'} ${N(a.tonicName)} ${mode(a.minor)}`; };
  const offer = (ch, why) => `<button type="button" data-act="add" data-root="${ch.root}" data-q="${ch.q}"><b class="glass${name(ch).length > 3 ? ' long' : ''}">${name(ch)}</b><span>${why}</span></button>`;
  $('next').className = !ui.ans ? 'tries' : tie ? 'tie' : 'flow';
  const was = [...$('next').querySelectorAll('b.glass')].map(b => b.textContent);
  paint($('next'), !ui.ans ? `<p>Or hear one of these</p><div>${TRIES.map(t => `<button type="button" class="glass" data-act="try" data-v="${t}">${t.split(' ').map(x => `<b>${name(T.parse(x), null)}</b>`).join('')}</button>`).join('')}</div>`
    : tie ? `<p>Which feels right?</p><div>${offer(tie.stay, leads(tie.stay))}${offer(tie.go, leads(tie.go))}</div>`
    : `<p>After ${name(upto.at(-1))}, try</p><div>${T.next(upto, ui.ans).map(n => offer(n, n.why)).join('')}</div>`);
  if (ui.ans && !calm.matches) $('next').querySelectorAll('b.glass').forEach((b, i) => { if (was[i] !== b.textContent) b.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); });
}
