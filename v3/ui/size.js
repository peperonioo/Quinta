// Who gets which pixel.
import * as Light from '../light.js';
import { $, page, body, high, DESK, LAND } from './dom.js';
import { ui, render } from './state.js';

// On a phone the circle takes what the neck and its controls do not need, and what the circle cannot use
// makes the strings wider. What everything else measures is written in style.css, and read from there.
export const size = { gap: 25, grown: 25, nums: true, inner: 0, unit: 2.5 };      // between two strings · the same while marking · fret numbers fit · width of the neck · parts of the circle's 1000 in a pixel
export const neck = (gap, nums = size.nums) => gap * 6 + 2 + (nums ? 15 : 0);       // its height
const strings = (height, nums = size.nums) => (height - neck(0, nums)) / 6;          // and back

export function fit() {
  const css = getComputedStyle(body), read = k => parseFloat(css.getPropertyValue(k)), set = (k, v) => page.style.setProperty(k, v + 'px'), between = (lo, x, hi) => Math.max(lo, Math.min(hi, x));
  const H = high(), W = page.clientWidth;
  if (DESK.matches) {
    size.gap = between(25, H * .027, 36); size.nums = true;
    page.style.removeProperty('--w'); set('--neck', neck(size.gap) + 1);
  } else if (LAND.matches) {
    const free = H - read('--fixed');
    set('--w', Math.min((H - 16) / 1.04, (W - parseFloat(css.scrollPaddingLeft)) * .43));
    size.nums = free > neck(20, true); size.gap = between(17, strings(free), 25);
  } else {
    const room = H - read('--fixed'), tall = 1 + read('--over') + read('--under'), cap = Math.min(W - 20, 640);
    const fits = room >= 246 * tall + neck(17, false); size.nums = room >= 264 * tall + neck(20, true);
    const w = fits ? between(246, (room - (size.nums ? neck(20) : neck(18))) / tall, cap)
      : Math.min(cap, (room + 44) / tall, Math.max(270, (room - 63) / tall));        // a very short phone: the neck waits under the sheet
    set('--w', w); size.gap = between(fits ? 17 : 21, Math.floor(strings(room - w * tall) * 10) / 10, 32);
  }
  size.inner = read('--board');
  size.grown = DESK.matches || LAND.matches ? size.gap : between(size.gap, (H - 440) / 6, 40);        // while you mark notes: a finger fits between two strings
  size.unit = 1000 / document.querySelector('.disc').offsetWidth;
}

// Everything is drawn for the height there is, and that height changes: Safari's bars come and go, and on
// a cold start they arrive after the first drawing without any resize event. So the screen itself is watched,
// and `main` too, which starts under the notch: the first time it opens, an installed app says there is none.
let sized = 0, seen = '';
export function resized() {
  cancelAnimationFrame(sized);
  sized = requestAnimationFrame(() => {
    const now = `${page.clientWidth} ${high()} ${devicePixelRatio} ${getComputedStyle(body).getPropertyValue('--fixed')}`;
    if (now === seen || ui.typing || document.activeElement?.matches('input:not([type=checkbox])')) return;
    seen = now; fit(); render(); Light.fit();
  });
}
addEventListener('resize', resized); { const eye = new ResizeObserver(resized); eye.observe($('light')); eye.observe(document.querySelector('main'), { box: 'border-box' }); }
