// node tools/serve.mjs [port] [--open] : plays the game at http://localhost:8090, visible to this computer only
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { exec } from 'child_process';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); let port = +(process.argv.find(a => /^\d+$/.test(a)) || 8090); const first = port, url = () => `http://localhost:${port}`;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const open = () => process.argv.includes('--open') && exec(`start "" "${url()}"`);
const server = http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, url()).pathname).slice(1) || 'index.html'; } catch (_) { p = '?'; }
  const f = path.join(ROOT, p), t = TYPE[path.extname(f)];
  if (!t || !f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': t, 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(r);
});
// The port may be held by a copy of the game that was left open. Reuse it if it is up to date, otherwise take the next port.
const current = () => fetch(url() + '/src/showcase.js', { signal: AbortSignal.timeout(1500) }).then(async r => r.ok && await r.text() === fs.readFileSync(path.join(ROOT, 'src/showcase.js'), 'utf8') && (await fetch(url() + '/sounds/boom_1.mp3', { method: 'HEAD' })).ok, () => false);
server.on('error', async e => {
  if (e.code !== 'EADDRINUSE' || port - first > 8) throw e;
  if (await current()) { console.log('Already running: ' + url()); return open(); }
  port++; server.listen(port, '127.0.0.1');
});
server.on('listening', () => { console.log('XZILLA: NEON HARBOR  ->  ' + url() + '\nClose this window to stop the game server.'); open(); });
server.listen(port, '127.0.0.1');
