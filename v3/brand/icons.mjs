// PNG versions of the icon, drawn by Chrome from the SVG that make.py writes.
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), svg = n => fs.readFileSync(path.join(here, n), 'utf8');
const b = await chromium.launch(process.env.PW_EXECUTABLE_PATH ? { executablePath: process.env.PW_EXECUTABLE_PATH } : { channel: 'chrome' });
for (const [src, out, s] of [['icon.svg', '../icons/icon-192.png', 192], ['icon.svg', '../icons/icon-512.png', 512], ['icon.svg', '../icons/apple-touch-icon.png', 180], ['icon-maskable.svg', '../icons/icon-maskable-512.png', 512], ['icon.svg', 'app-store-1024.png', 1024]]) {
  const p = await b.newPage({ viewport: { width: s, height: s } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${svg(src)}`);
  await p.screenshot({ path: path.join(here, out) }); await p.close();
}
// Start-up screens: without them an installed iPhone app opens with a white flash.
// width, height, density of every iPhone since the XR
const PHONES = [[402, 874, 3], [440, 956, 3], [420, 912, 3], [393, 852, 3], [430, 932, 3], [390, 844, 3], [428, 926, 3], [375, 812, 3], [414, 896, 3], [414, 896, 2], [375, 667, 2]];
fs.mkdirSync(path.join(here, '../start'), { recursive: true });
let links = '';
for (const [w, h, d] of PHONES) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: d }), f = `start/${w}x${h}@${d}.png`;
  await p.setContent(`<style>body{margin:0;height:100vh;display:grid;place-items:center;background:#131010}svg{width:92px}</style>${svg('mark.svg')}`);
  await p.screenshot({ path: path.join(here, '..', f) }); await p.close();
  links += `<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)" href="${f}">\n`;
}
const page = path.join(here, '../index.html'), html = fs.readFileSync(page, 'utf8');
fs.writeFileSync(page, html.replace(/(<link rel="apple-touch-startup-image"[^\n]*\n)+|(?=<link rel="preload")/, links));
await b.close();
