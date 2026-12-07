// Yerel deneme sunucusu: statik dosyalar + bellekte GitHub API taklidi.
// Kullanım: node tools/dev-server.mjs [port] [veri klasörü] → http://localhost:<port>/?dev=1
// Veri klasörü verilmezse tests/fixtures kullanılır (içinde icerik/ olmalı).
// Çevrimdışı taklidi: /__offline/on ve /__offline/off
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PORT = Number(process.argv[2] || 8080);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const FIXTURES = process.argv[3] ? path.resolve(process.argv[3]) : path.join(ROOT, 'tests/fixtures');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

const files = new Map(); // yol → { text, sha }
const shaOf = (t) => crypto.createHash('sha1').update(t).digest('hex');
function put(p, text) { files.set(p, { text, sha: shaOf(text) }); }
(function load(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) load(p);
    else put(path.relative(FIXTURES, p).split(path.sep).join('/'), fs.readFileSync(p, 'utf8'));
  }
})(FIXTURES);

let offline = false;
let stall = false; // API istekleri hiç yanıt almaz (yavaş/asılı ağ taklidi)
const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

function api(req, res, url) {
  if (offline) return req.socket.destroy();
  if (stall) return;
  const m = url.pathname.match(/^\/api\/repos\/[^/]+\/[^/]+\/(git\/trees\/[^/]+|git\/blobs\/([0-9a-f]+)|contents\/(.+))$/);
  if (!m) return send(res, 404, {});
  if (m[1].startsWith('git/trees/')) {
    return send(res, 200, { tree: [...files].map(([p, f]) => ({ path: p, type: 'blob', sha: f.sha })) });
  }
  if (m[2]) {
    const f = [...files.values()].find((x) => x.sha === m[2]);
    return f ? send(res, 200, { content: Buffer.from(f.text).toString('base64'), encoding: 'base64' }) : send(res, 404, {});
  }
  const p = decodeURIComponent(m[3]);
  if (req.method === 'GET') {
    const f = files.get(p);
    return f ? send(res, 200, { sha: f.sha }) : send(res, 404, {});
  }
  if (req.method === 'PUT') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const { content, sha } = JSON.parse(body);
      const cur = files.get(p);
      if ((cur && cur.sha !== sha) || (!cur && sha)) return send(res, 409, {});
      put(p, Buffer.from(content, 'base64').toString('utf8'));
      console.log('PUT', p);
      send(res, 200, { content: { sha: files.get(p).sha } });
    });
    return;
  }
  send(res, 405, {});
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/__offline/on') { offline = true; return send(res, 200, { offline }); }
  if (url.pathname === '/__offline/off') { offline = false; return send(res, 200, { offline }); }
  if (url.pathname === '/__stall/on') { stall = true; return send(res, 200, { stall }); }
  if (url.pathname === '/__stall/off') { stall = false; return send(res, 200, { stall }); }
  if (url.pathname === '/__files') return send(res, 200, Object.fromEntries([...files].map(([p, f]) => [p, JSON.parse(f.text)])));
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  let p = path.join(ROOT, decodeURIComponent(url.pathname));
  if (!p.startsWith(ROOT)) return send(res, 403, {});
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) return send(res, 404, {});
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(p).pipe(res);
}).listen(PORT, () => console.log(`http://localhost:${PORT}/?dev=1`));
