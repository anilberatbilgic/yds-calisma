// Kullanım (GitHub işi): SUPABASE_URL=... SUPABASE_SECRET_KEY=... node tools/esitle/icerik-esitle.mjs <veri deposu klasörü>
// Veri deposundaki icerik/ dosyalarını Supabase'teki icerik tablosuna aktarır; depoda olmayan satırları siler.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rest, envOrExit } from './ortak.mjs';

function readContent(dir) {
  const rows = [];
  const root = path.join(dir, 'icerik');
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.json')) {
        const yol = path.relative(dir, p).split(path.sep).join('/');
        try {
          rows.push({ yol, veri: JSON.parse(fs.readFileSync(p, 'utf8')) });
        } catch (err) {
          throw new Error(`${yol}: JSON okunamadı (${err.message})`);
        }
      }
    }
  };
  walk(root);
  return rows;
}

export async function syncContent({ dir, url, key, fetch }) {
  // Önce hepsini oku: bozuk bir dosya varsa hiçbir şey yazılmaz.
  const rows = readContent(dir);
  if (rows.length) {
    await rest(fetch, url, key, 'icerik?on_conflict=yol', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    });
  }
  const keep = new Set(rows.map((r) => r.yol));
  const existing = await rest(fetch, url, key, 'icerik?select=yol');
  const stale = existing.map((r) => r.yol).filter((y) => !keep.has(y));
  if (stale.length) {
    const list = stale.map((y) => `"${y}"`).join(',');
    await rest(fetch, url, key, `icerik?yol=in.(${encodeURIComponent(list)})`, { method: 'DELETE' });
  }
  return { upserted: rows.length, deleted: stale.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(path.join(dir, 'icerik'))) {
    console.error('Kullanım: node tools/esitle/icerik-esitle.mjs <veri deposu klasörü>');
    process.exit(2);
  }
  const { url, key } = envOrExit();
  const r = await syncContent({ dir, url, key, fetch });
  console.log(`İçerik aktarıldı: ${r.upserted} dosya, ${r.deleted} eski satır silindi.`);
}
