// node v3/test-iphone.mjs : the BUILT app (dist-v3) on a real iPhone system, in the simulator that comes with Xcode.
// Safari first, then installed on the Home Screen: that is where the phone does things no desktop browser imitates.
// It makes its own iPhone and deletes it at the end. Photos of every step stay in iphone-photos/
// (KEEP=1 leaves the iPhone there, to look around).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url'; import { execFileSync, spawn } from 'node:child_process';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), photos = path.join(root, 'iphone-photos', process.env.PHOTOS || ''), work = fs.mkdtempSync(path.join(os.tmpdir(), 'quinta-iphone-'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
fs.cpSync(path.join(root, 'dist-v3'), path.join(work, 'v3'), { recursive: true });        // its own copy: a build halfway through changes nothing
fs.rmSync(photos, { recursive: true, force: true }); fs.mkdirSync(photos, { recursive: true });

// The same folders as GitHub Pages. The test can ask it to go dark, to see what the phone does without signal.
let dark = false;
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/Quinta\//, '/');
  if (p.startsWith('/__photo/')) { const parts = []; q.on('data', d => parts.push(d)).on('end', () => { fs.writeFileSync(path.join(photos, path.basename(p) + '.png'), Buffer.concat(parts)); r.end(); }); return; }
  if (p === '/__dark' || p === '/__light') { dark = p === '/__dark'; return r.end(); }
  if (dark) return q.socket.destroy();
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(p.startsWith('/v3/') ? work : root, p);
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : b); });
});
await new Promise(ok => srv.listen(+process.env.PORT || 0, '127.0.0.1', ok));

const simctl = (...a) => execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8' }).trim();
const { runtimes } = JSON.parse(simctl('list', 'runtimes', '-j')), ios = runtimes.filter(r => r.isAvailable && r.platform === 'iOS').sort((a, b) => a.version.localeCompare(b.version, undefined, { numeric: true })).at(-1);
const model = process.env.IPHONE || ios.supportedDeviceTypes.map(d => d.name).filter(n => /^iPhone \d+$/.test(n)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
const xcode = (what, where, env = {}) => new Promise(ok => {
  const x = spawn('xcodebuild', [what, '-project', path.join(here, 'iphone/Quinta.xcodeproj'), '-scheme', 'Quinta', '-destination', where, '-derivedDataPath', path.join(work, 'dd'), ...(what === 'build-for-testing' ? [] : ['-resultBundlePath', path.join(work, 'r.xcresult')])], { env: { ...process.env, ...env } });
  let log = ''; const say = d => { log += d; for (const l of String(d).split('\n')) if (process.env.LOUD || /^(ok|FAIL)\b|error:|^\*\* /.test(l)) console.log('  ' + l.slice(0, 400)); };
  x.stdout.on('data', say); x.stderr.on('data', say); x.on('close', c => { fs.writeFileSync(path.join(photos, what + '.txt'), log); ok(c); });
});
// A new iPhone spends its first minutes putting itself in order, and on a small machine it answers nobody meanwhile.
const busy = async ms => { const sum = () => os.cpus().reduce((a, c) => { for (const k in c.times) a[k === 'idle' ? 0 : 1] += c.times[k]; return a; }, [0, 0]), a = sum(); await new Promise(r => setTimeout(r, ms)); const b = sum(); return (b[1] - a[1]) / (b[0] - a[0] + b[1] - a[1]); };
const settled = async () => { const from = Date.now(); for (let calm = 0; calm < 3 && Date.now() - from < 360000;) calm = await busy(4000) < .5 ? calm + 1 : 0; console.log(`settled after ${Math.round((Date.now() - from) / 1000)} s`); };

if (await xcode('build-for-testing', 'generic/platform=iOS Simulator')) { console.log('iPhone: the test does not build'); process.exit(1); }        // before there is a phone, so they do not fight for the machine
const id = simctl('create', 'Quinta test', ios.supportedDeviceTypes.find(d => d.name === model).identifier, ios.identifier), start = Date.now();
console.log(`${model}, iOS ${ios.version}`);
let code = 1;
try {
  simctl('boot', id); simctl('bootstatus', id, '-b');
  await settled();
  code = await xcode('test-without-building', `id=${id}`, { TEST_RUNNER_QUINTA: `http://127.0.0.1:${srv.address().port}/Quinta/v3/` });
} finally {
  if (process.env.KEEP) console.log('the iPhone stays:', id); else { try { simctl('shutdown', id); } catch {} simctl('delete', id); }
  fs.rmSync(work, { recursive: true, force: true }); srv.closeAllConnections(); srv.close();
}
console.log(`iPhone: ${code ? 'failed' : 'passed'}, ${Math.round((Date.now() - start) / 1000)} s`); process.exit(code);
