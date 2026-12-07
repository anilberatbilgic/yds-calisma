// Kullanım: node tools/validate-content.mjs <icerik klasörü>
// Gizli depoya göndermeden önce içerik dosyalarını kontrol eder.
import fs from 'node:fs';
import path from 'node:path';
import { validateFile, validateLinks } from '../js/core/validate.js';

const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) {
  console.error('Kullanım: node tools/validate-content.mjs <icerik klasörü>');
  process.exit(2);
}
const files = {};
const errors = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.json')) {
      const rel = 'icerik/' + path.relative(dir, p).split(path.sep).join('/');
      try {
        files[rel] = JSON.parse(fs.readFileSync(p, 'utf8'));
      } catch (err) {
        errors.push(`${rel}: JSON okunamadı (${err.message})`);
      }
    }
  }
};
walk(dir);
for (const [p, d] of Object.entries(files)) for (const m of validateFile(p, d)) errors.push(`${p}: ${m}`);
errors.push(...validateLinks(files));
if (errors.length) {
  for (const m of errors) console.log(m);
  process.exit(1);
}
console.log(`Tamam: ${Object.keys(files).length} dosya`);
