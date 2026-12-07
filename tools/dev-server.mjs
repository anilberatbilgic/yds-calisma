// Yerel deneme sunucusu: statik dosyalar + /sb altında bellekte Supabase taklidi.
// Kullanım: node tools/dev-server.mjs [port] [veri klasörü] → http://localhost:<port>/?dev=1
// Veri klasörü verilmezse tests/fixtures kullanılır (içinde icerik/ olmalı).
// Giriş: herhangi bir e-posta (yönetici için yonetici@dev), şifre "dev".
// Taklitler: /__offline/on|off (bağlantı kopar), /__stall/on|off (yanıt gelmez),
//            /__expire (sonraki istekte erişim anahtarı geçersiz sayılır), /__files (bulut içeriğinin dökümü).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PORT = Number(process.argv[2] || 8080);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = process.argv[3] ? path.resolve(process.argv[3]) : path.join(ROOT, 'tests/fixtures');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

const md5 = (v) => crypto.createHash('md5').update(JSON.stringify(v)).digest('hex');
const icerik = new Map(); // yol → veri
const sonuc = new Map(); // `${kullanici}|${yol}` → veri
const PROFIL = { 'U-OGR': 'ogrenci', 'U-YON': 'yonetici' };
const AD = { 'U-OGR': 'Deneme', 'U-YON': 'Yönetici' };
const EPOSTA = { 'U-OGR': 'ogr@dev', 'U-YON': 'yonetici@dev' };
(function load(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) load(p);
    else if (e.name.endsWith('.json')) {
      const rel = path.relative(DATA, p).split(path.sep).join('/');
      if (rel.startsWith('icerik/')) icerik.set(rel, JSON.parse(fs.readFileSync(p, 'utf8')));
    }
  }
})(path.join(DATA, 'icerik'));

let offline = false;
let stall = false;
let tokenSeq = 0;
const tokens = new Map(); // erişim anahtarı → kullanıcı
const refresh = new Map(); // yenileme anahtarı → kullanıcı
let expireNext = false;

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve) => {
  let b = '';
  req.on('data', (c) => { b += c; });
  req.on('end', () => resolve(b ? JSON.parse(b) : null));
});
function issue(user) {
  const n = ++tokenSeq;
  tokens.set(`A${n}`, user);
  refresh.set(`R${n}`, user);
  return { access_token: `A${n}`, refresh_token: `R${n}`, expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: user, email: EPOSTA[user] } };
}
const inList = (q) => {
  const m = q.get('yol')?.match(/^in\.\((.*)\)$/);
  return m ? m[1].split(',').map((s) => s.replace(/^"|"$/g, '')) : null;
};

async function sb(req, res, url) {
  if (offline) return req.socket.destroy();
  if (stall) return;
  const p = url.pathname.slice(3); // "/sb" sonrası
  const q = url.searchParams;
  if (p === '/auth/v1/token') {
    const body = await readBody(req);
    if (q.get('grant_type') === 'password') {
      if (body.password !== 'dev') return send(res, 400, { error_code: 'invalid_credentials' });
      return send(res, 200, issue(body.email === 'yonetici@dev' ? 'U-YON' : 'U-OGR'));
    }
    const user = refresh.get(body.refresh_token);
    if (!user) return send(res, 400, { error_code: 'refresh_token_not_found' });
    refresh.delete(body.refresh_token);
    return send(res, 200, issue(user));
  }
  const user = tokens.get((req.headers.authorization || '').replace(/^Bearer /, ''));
  if (!user || expireNext) {
    expireNext = false;
    return send(res, 401, { message: 'JWT expired' });
  }
  if (p === '/rest/v1/profil') {
    const id = q.get('id')?.replace(/^eq\./, '');
    return send(res, 200, id === user && PROFIL[user] ? [{ rol: PROFIL[user], ad: AD[user] }] : []);
  }
  if (p === '/auth/v1/user') return send(res, 200, { id: user, email: EPOSTA[user] });
  if (p === '/rest/v1/icerik') {
    const want = inList(q);
    const rows = [...icerik].filter(([yol]) => !want || want.includes(yol));
    return send(res, 200, rows.map(([yol, veri]) => (q.get('select').includes('veri') ? { yol, veri } : { yol, surum: md5(veri) })));
  }
  if (p === '/rest/v1/sonuc') {
    if (req.method === 'POST') {
      const [row] = await readBody(req);
      if (row.kullanici !== user) return send(res, 403, {});
      sonuc.set(`${user}|${row.yol}`, row.veri);
      console.log('YAZ', row.yol);
      return send(res, 201, [{ surum: md5(row.veri) }]);
    }
    const want = inList(q);
    const rows = [...sonuc].map(([k, veri]) => ({ k: k.split('|'), veri }))
      .filter(({ k }) => k[0] === user && (!want || want.includes(k[1])));
    return send(res, 200, rows.map(({ k, veri }) => (q.get('select').includes('veri') ? { yol: k[1], veri } : { yol: k[1], surum: md5(veri) })));
  }
  send(res, 404, {});
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/__offline/on') { offline = true; return send(res, 200, { offline }); }
  if (url.pathname === '/__offline/off') { offline = false; return send(res, 200, { offline }); }
  if (url.pathname === '/__stall/on') { stall = true; return send(res, 200, { stall }); }
  if (url.pathname === '/__stall/off') { stall = false; return send(res, 200, { stall }); }
  if (url.pathname === '/__expire') { expireNext = true; return send(res, 200, { expireNext }); }
  if (url.pathname === '/__files') {
    return send(res, 200, { icerik: Object.fromEntries(icerik), sonuc: Object.fromEntries(sonuc) });
  }
  if (url.pathname.startsWith('/sb/')) return sb(req, res, url);
  let p = path.join(ROOT, decodeURIComponent(url.pathname));
  if (!p.startsWith(ROOT)) return send(res, 403, {});
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) return send(res, 404, {});
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(p).pipe(res);
}).listen(PORT, () => console.log(`http://localhost:${PORT}/?dev=1`));
