// On a phone the deck rests at a height and pulls up, like Maps, and steps aside for the keyboard.
import { $, body, page, high, tick, DESK, LAND } from './dom.js';
import { ui } from './state.js';
import { resized } from './size.js';

const deck = $('deck'), PEEK = [];
let height = 0;
export function measure() {
  body.classList.toggle('marking', !!ui.marks);
  if (DESK.matches || ui.typing) { deck.style.height = ''; return; }
  const edge = parseFloat(getComputedStyle(deck).paddingBottom), top = deck.getBoundingClientRect().top, bottom = q => deck.querySelector(q).getBoundingClientRect().bottom - top;
  const under = LAND.matches ? $('answer') : document.querySelector('main');
  if (!ui.ans && !ui.marks) { deck.style.height = ''; height = 0; return; }
  const room = high() - under.getBoundingClientRect().bottom + 1, all = Math.min(bottom('.more') + 6 + edge, high() - 56);
  const stops = (ui.marks ? ['.tools'] : ['.tools', '#board', '.line']).map(q => bottom(q) + (q === '.tools' ? edge : q === '.line' ? 7 : edge + 6));
  PEEK[0] = ui.marks ? stops[0] : stops.find(h => h <= room) || stops[2]; PEEK[1] = all;
  height = PEEK[+ui.open]; deck.style.height = height + 'px';
}
export function setOpen(v) {
  ui.open = v; $('grab').setAttribute('aria-expanded', v); $('grab').setAttribute('aria-label', v ? 'Show less' : 'Show more');
  body.classList.toggle('sheet-open', v); measure();
}
// Typing on a phone: the field goes up to where the keyboard will end before iOS
// looks for it. Otherwise iOS pushes the whole page up and the scale disappears.
const vv = window.visualViewport;
// Until iOS 27, an app on the Home Screen is told the height of the keyboard without the bar iOS floats over
// it, and the field ended up under that bar. `stretch` came with that same iOS.
const BAR = navigator.standalone && !CSS.supports('width', 'stretch') ? 55 : 0;
let tall = 0, keys = 0, settled = false;
function lift() {
  if (!ui.typing) return;
  const shrunk = page.clientHeight < tall - 120, kb = Math.max(0, tall - vv.height - vv.offsetTop);
  if (kb > 120 && !shrunk) keys = kb + BAR;
  page.style.setProperty('--kb', (shrunk || (settled && kb < 120) ? 0 : keys || tall * .47) + 'px');
  if (vv.offsetTop || scrollY) scrollTo(0, 0);
}
export function startTyping() {
  if (ui.typing || DESK.matches || !vv) return;
  ui.typing = true; settled = false; tall = page.clientHeight;
  deck.classList.add('pulling'); body.classList.add('typing'); measure(); lift(); deck.offsetHeight;
  setTimeout(() => { settled = true; lift(); }, 900);            // a real keyboard: nothing to dodge
}
export function endTyping() { if (!ui.typing) return; ui.typing = false; body.classList.remove('typing'); deck.offsetHeight; deck.classList.remove('pulling'); measure(); resized(); }
vv?.addEventListener('resize', lift); vv?.addEventListener('scroll', lift);

let pull = null;
deck.addEventListener('pointerdown', e => {
  if (DESK.matches || ui.typing || body.classList.contains('empty') && !ui.marks || !e.target.closest('#grab, .line') || e.target.closest('#play, .x')) return;
  pull = { y: e.clientY, x: e.clientX, h: height, id: e.pointerId, on: false, t: e.timeStamp, last: e.clientY, v: 0 };
});
addEventListener('pointermove', e => {
  if (!pull || e.pointerId !== pull.id) return;
  const dy = pull.y - e.clientY;
  if (!pull.on) { if (Math.abs(dy) < 7 || Math.abs(e.clientX - pull.x) > Math.abs(dy)) return; pull.on = true; deck.classList.add('pulling'); }
  pull.v = pull.v * .5 + (pull.last - e.clientY) / Math.max(1, e.timeStamp - pull.t) * .5; pull.last = e.clientY; pull.t = e.timeStamp;
  let h = pull.h + dy; const [lo, hi] = PEEK;
  if (h > hi) h = hi + (h - hi) * .18; if (h < lo) h = lo + (h - lo) * .25;
  deck.style.height = h + 'px';
}, { passive: true });
const drop = e => {
  if (!pull || e.pointerId !== pull.id) return;
  const p = pull; pull = null;
  if (!p.on) return;
  deck.classList.remove('pulling');
  const h = deck.offsetHeight; swallow = e.timeStamp; tick(6);
  setOpen(Math.abs(p.v) > .35 ? p.v > 0 : h > (PEEK[0] + PEEK[1]) / 2);
};
let swallow = -1e3;
export const justPulled = e => e.timeStamp - swallow < 350;       // the finger that let go of the sheet is not a tap
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
$('grab').addEventListener('click', e => { if (!justPulled(e)) setOpen(!ui.open); });
