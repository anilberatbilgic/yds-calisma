// Kullanım (GitHub işi): SUPABASE_URL=... SUPABASE_SECRET_KEY=... node tools/esitle/sonuc-yedek.mjs <veri deposu klasörü>
// Öğrencinin Supabase'teki sonuçlarını veri deposunun sonuclar/ klasörüne dosya olarak yazar (yedek ve pazar görevi için).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rest, envOrExit } from './ortak.mjs';

const SAFE = /^sonuclar\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.json$/;

export async function exportResults({ dir, url, key, fetch }) {
  const students = await rest(fetch, url, key, 'profil?select=id&rol=eq.ogrenci');
  if (!students.length) return { written: 0 };
  const id = students[0].id;
  const rows = await rest(fetch, url, key, `sonuc?select=yol,veri&kullanici=eq.${encodeURIComponent(id)}`);
  // Yazmadan önce bütün yolları denetle: klasör dışına çıkan bir yol varsa hiçbir şey yazılmaz.
  for (const r of rows) {
    if (!SAFE.test(r.yol) || r.yol.split('/').includes('..')) throw new Error(`güvensiz yol: ${r.yol}`);
  }
  for (const r of rows) {
    const file = path.join(dir, r.yol);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(r.veri, null, 2)}\n`);
  }
  return { written: rows.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) {
    console.error('Kullanım: node tools/esitle/sonuc-yedek.mjs <veri deposu klasörü>');
    process.exit(2);
  }
  const { url, key } = envOrExit();
  const r = await exportResults({ dir, url, key, fetch });
  console.log(`Yedeklenen sonuç dosyası: ${r.written}`);
}
