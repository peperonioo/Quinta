// Who gets which pixel.
import * as Light from '../light.js';
import { $, page, body, high, DESK, LAND } from './dom.js';
import { ui, render } from './state.js';

// On a phone the circle takes what the neck and its controls do not need, and what the circle cannot
// use makes the strings wider. The heights here are the ones style.css gives each piece.
export const size = { gap: 25, grown: 25, nums: true, inner: 0, unit: 2.5 };      // between two strings · the same while marking · fret numbers fit · width of the neck · parts of the circle's 1000 in a pixel
export function fit() {
  const H = high(), W = page.clientWidth, set = (k, v) => page.style.setProperty(k, v), px = (e, k) => parseFloat(getComputedStyle(e)[k]) || 0, between = (lo, x, hi) => Math.max(lo, Math.min(hi, x));
  if (DESK.matches) {
    size.gap = between(25, H * .027, 36); size.nums = true; size.inner = Math.min(W - 32, 1560) - 32 - 212; page.style.removeProperty('--w'); set('--neck', size.gap * 6 + 18 + 'px');
  } else {
    const rest = 18 + 56 + 52 + px(body, 'scrollPaddingBottom'), free = H - px(document.querySelector('main'), 'paddingTop') - 102 - rest - 4;
    if (LAND.matches) {
      const left = px(body, 'scrollPaddingLeft'), w = Math.min((H - 16) / 1.04, (W - left) * .43); set('--w', w + 'px');
      size.nums = free > 6 * 20 + 17; size.gap = between(17, (free - (size.nums ? 17 : 2)) / 6, 25); size.inner = W - left - w - 26 - px(body, 'scrollPaddingRight') - 24;
    } else {
      // 1.042: the lit cell stands out of the circle above, the blue disc below
      const room = free - 20, cap = Math.min(W - 20, 640), fits = room >= 246 * 1.042 + 104; size.nums = room >= 264 * 1.042 + 137;
      const edge = size.nums ? 17 : 2, w = fits ? between(246, (room - (size.nums ? 137 : 112)) / 1.042, cap) : Math.min(cap, (room + 44) / 1.042, Math.max(270, (H - 333) / 1.042));      // a very short phone: the neck waits under the sheet
      set('--w', w + 'px'); size.gap = between(fits ? 17 : 21, Math.floor((room - w * 1.042 - edge) / .6) / 10, 32); size.inner = Math.min(W, 860) - 24;
    }
  }
  size.grown = DESK.matches || LAND.matches ? size.gap : between(size.gap, (H - 440) / 6, 40);        // while you mark notes: a finger fits between two strings
  size.unit = 1000 / document.querySelector('.disc').offsetWidth;
}

// Everything is drawn for the height there is, and that height changes: Safari's bars come and go, and on
// a cold start they arrive after the first drawing without any resize event. So the screen itself is watched.
let sized = 0, seen = '';
export function resized() {
  cancelAnimationFrame(sized);
  sized = requestAnimationFrame(() => {
    const now = `${page.clientWidth} ${high()} ${devicePixelRatio}`;
    if (now === seen || ui.typing || document.activeElement?.matches('input:not([type=checkbox])')) return;
    seen = now; fit(); render(); Light.fit();
  });
}
addEventListener('resize', resized); new ResizeObserver(resized).observe($('light'));
