// The page: how it is asked for, how it is written, and what the device can do.
export const $ = id => document.getElementById(id), body = document.body, page = document.documentElement;
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const DESK = matchMedia('(min-width: 1000px) and (min-height: 600px)'), LAND = matchMedia('(max-height: 599.9px) and (min-width: 600px)');       // the same three layouts as in style.css
export const high = () => $('light').offsetHeight;          // the whole screen, also where innerHeight falls short (see --sink)
export const safe = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const tick = ms => { try { navigator.vibrate?.(ms); } catch {} };
export const CROSS = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2L2 10"/></svg>';

// Everything is written again on each change, but onto what is already there: whatever stays keeps
// its element. So colours glide instead of jumping, and the focus is never lost under a finger.
export function paint(el, html) {
  if (el.was === html) return;
  el.was = html; const next = el.cloneNode(false); next.innerHTML = html; morph(el, next);
}
function morph(a, b) {
  const old = [...a.childNodes], now = [...b.childNodes];
  now.forEach((n, i) => {
    const o = old[i];
    if (!o) a.append(n);
    else if (o.nodeName !== n.nodeName) o.replaceWith(n);
    else if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; }
    else {
      for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
      for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
      morph(o, n);
    }
  });
  old.slice(now.length).forEach(n => n.remove());
}
export const put = (el, html) => { if (el.was !== html) el.innerHTML = el.was = html; };       // for what should flash when it changes

// A short word right above what it is about. Gone by itself.
let hush = 0;
export function tell(text, near) {
  const s = $('say'), b = near.getBoundingClientRect(); s.textContent = text; s.classList.add('on');
  s.style.left = Math.max(12, Math.min(b.left + 4, innerWidth - s.offsetWidth - 12)) + 'px'; s.style.top = b.top - s.offsetHeight - 8 + 'px';
  clearTimeout(hush); hush = setTimeout(quiet, 4500);
}
export const quiet = () => $('say').classList.remove('on');
