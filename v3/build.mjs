// node v3/build.mjs  →  dist-v3/ : one HTML file, plus fonts, icons, manifest and worker.
// Separate from build.js on purpose: building V3 can never touch V1 or V2.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '../dist-v3'), read = f => fs.readFileSync(path.join(here, f), 'utf8');
const NUMBER = '3.0.0';

fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
for (const d of ['fonts', 'icons', 'start']) fs.cpSync(path.join(here, d), path.join(out, d), { recursive: true, filter: f => !f.endsWith('.md') });
fs.copyFileSync(path.join(here, 'manifest.webmanifest'), path.join(out, 'manifest.webmanifest'));

let html = read('index.html');
const css = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">\n?/g)], js = [...html.matchAll(/<script src="([^"]+)"><\/script>\n?/g)];
const min = (code, loader) => esbuild.transformSync(code, { loader, minify: loader === 'css', minifyWhitespace: true, minifySyntax: true, charset: 'utf8', legalComments: 'none', target: loader === 'js' ? 'es2022' : undefined }).code;
const style = `<style>${min(css.map(m => read(m[1])).join('\n'), 'css')}</style>`, script = `<script id="quinta-3">${min([...js.map(m => m[1]), 'install.js'].map(read).join('\n'), 'js')}</script>`;
css.forEach((m, i) => { html = html.replace(m[0], () => (i ? '' : style + '\n')); }); js.forEach((m, i) => { html = html.replace(m[0], () => (i ? '' : script + '\n')); });
if (/(href|src)="(?!data:|manifest|icons|fonts|start)[^"]+"/.test(html)) throw Error('Something is still loaded from outside the page');

const files = ['manifest.webmanifest', ...['fonts', 'icons'].flatMap(d => fs.readdirSync(path.join(out, d)).map(f => `${d}/${f}`))];
const hash = crypto.createHash('sha256'); [html, read('sw.js'), ...files.map(f => fs.readFileSync(path.join(out, f)))].forEach(x => hash.update(x));
const version = `${NUMBER}-${hash.digest('hex').slice(0, 8)}`;
html = html.replace('<html lang="en">', `<html lang="en" data-version="${version}">`);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'sw.js'), read('sw.js').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(['./', ...files])));
console.log(`dist-v3  ${version}  ${Math.round(Buffer.byteLength(html) / 1024)} KB`);
