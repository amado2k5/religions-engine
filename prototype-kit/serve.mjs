#!/usr/bin/env node
// Serves a built prototype on this Mac. No dependency, no request to any other host.
//   node prototype/serve.mjs            -> the port in prototype/port.txt
//   node prototype/serve.mjs --away     -> the search index answers 503, to show the state "service away"
//   PICTURES=/a/folder PORT=5000 node prototype/serve.mjs   -> another picture folder, another port
//   node prototype/serve.mjs --slow     -> every answer waits 600 ms, pictures 2 s
// A copy of this file stands in each museum, so that a museum can be opened without the engine.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs';
import { dirname, join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, 'site');
const port = Number(process.env.PORT || (existsSync(join(here, 'port.txt')) ? readFileSync(join(here, 'port.txt'), 'utf8').trim() : 4100));
const away = process.argv.includes('--away');
const slow = process.argv.includes('--slow');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.vtt': 'text/vtt; charset=utf-8' };
// Pictures are not in git. They are read from the folder that prototype/pictures.json names, if it is there.
let pictures = null;
try { const p = JSON.parse(readFileSync(join(here, 'pictures.json'), 'utf8')); pictures = process.env.PICTURES || p.folder; } catch { /* no list: no pictures */ }

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  const send = () => {
    if (away && path.endsWith('search-index.json')) { res.writeHead(503, { 'content-type': 'text/plain' }); return res.end('away'); }
    let file = join(root, path);
    if (path.startsWith('/pictures/') && pictures) file = join(pictures, path.slice('/pictures/'.length));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(root) && !(pictures && file.startsWith(pictures))) { res.writeHead(403); return res.end(); }
    if (!existsSync(file)) {
      const nf = join(root, '404.html');
      res.writeHead(404, { 'content-type': TYPES['.html'] });
      return res.end(existsSync(nf) ? readFileSync(nf) : 'Not found');
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(res);
  };
  if (slow) setTimeout(send, /\.(jpe?g|png|webp|avif)$/i.test(path) ? 2000 : 600); else send();
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/` + (away ? '  (search is away)' : '') + (slow ? '  (slow)' : '')));
