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
const id = simctl('create', 'Quinta test', ios.supportedDeviceTypes.find(d => d.name === model).identifier, ios.identifier), start = Date.now();
console.log(`${model}, iOS ${ios.version}`);
let code = 1;
try {
  simctl('boot', id); simctl('bootstatus', id, '-b');
  code = await new Promise(ok => {
    const x = spawn('xcodebuild', ['test', '-project', path.join(here, 'iphone/Quinta.xcodeproj'), '-scheme', 'Quinta', '-destination', `id=${id}`, '-derivedDataPath', path.join(work, 'dd'), '-resultBundlePath', path.join(work, 'r.xcresult')],
      { env: { ...process.env, TEST_RUNNER_QUINTA: `http://127.0.0.1:${srv.address().port}/Quinta/v3/` } });
    let log = ''; const say = d => { log += d; for (const l of String(d).split('\n')) if (process.env.LOUD || /^(ok|FAIL)\b|error:|^\*\* /.test(l)) console.log('  ' + l.slice(0, 400)); };
    x.stdout.on('data', say); x.stderr.on('data', say); x.on('close', c => { fs.writeFileSync(path.join(photos, 'log.txt'), log); ok(c); });
  });
} finally {
  if (process.env.KEEP) console.log('the iPhone stays:', id); else { try { simctl('shutdown', id); } catch {} simctl('delete', id); }
  fs.rmSync(work, { recursive: true, force: true }); srv.closeAllConnections(); srv.close();
}
console.log(`iPhone: ${code ? 'failed' : 'passed'}, ${Math.round((Date.now() - start) / 1000)} s`); process.exit(code);
