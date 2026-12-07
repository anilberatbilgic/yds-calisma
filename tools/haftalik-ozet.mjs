// Kullanım: node tools/haftalik-ozet.mjs <veri deposu klasörü> [haftanın pazartesisi]
// Gizli depodaki icerik/ ve sonuclar/ klasörlerini okuyup haftalık planlama için bir özet (JSON) yazdırır.
// Hafta verilmezse bugünün (İstanbul saati) içinde bulunduğu hafta özetlenir.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { addDays, mondayOf, todayISO } from '../js/core/dates.js';
import { isTaskDone } from '../js/core/progress.js';
import { EXERCISE_TYPES } from '../js/core/validate.js';

// Bir tip zayıf sayılır: en az bu kadar soru çözülmüşse ve doğruluk eşiğin altındaysa ya da hedef süre aşılıyorsa.
const MIN_SORU = 4;
const DOGRULUK_ESIGI = 0.75;
const SURE_PAYI = 1.15;

const dayOf = (isoTime) => todayISO(new Date(isoTime));
const round1 = (x) => Math.round(x * 10) / 10;

export function summarize(files, { hafta }) {
  const pazar = addDays(hafta, 6);
  const pencereBas = addDays(hafta, -14);
  const sets = {};
  const denemeler = {};
  const attempts = { alistirma: {}, deneme: {} };
  const gunSonuc = {};
  let sonucVar = false;
  for (const [p, d] of Object.entries(files)) {
    if (p.startsWith('icerik/alistirmalar/')) sets[d.id] = d;
    else if (p.startsWith('icerik/denemeler/')) denemeler[d.id] = d;
    else if (p.startsWith('sonuclar/')) {
      sonucVar = true;
      const id = path.posix.basename(p, '.json');
      if (p.startsWith('sonuclar/alistirmalar/')) attempts.alistirma[id] = d.cozumler || [];
      else if (p.startsWith('sonuclar/denemeler/')) attempts.deneme[id] = d.cozumler || [];
      else if (p.startsWith('sonuclar/gunler/')) gunSonuc[id] = d;
    }
  }

  // Görev tamamlama ve gün notları (yalnızca bu hafta)
  const plan = files[`icerik/haftalar/${hafta}.json`];
  const gorevler = { yapilan: 0, toplam: 0 };
  for (const g of plan?.gunler || []) for (const t of g.gorevler) {
    gorevler.toplam += 1;
    if (isTaskDone(t, gunSonuc[g.tarih], attempts)) gorevler.yapilan += 1;
  }
  const gunNotlari = Object.entries(gunSonuc)
    .filter(([tarih, r]) => tarih >= hafta && tarih <= pazar && r.not?.trim())
    .map(([tarih, r]) => ({ tarih, not: r.not.trim() }))
    .sort((a, b) => a.tarih.localeCompare(b.tarih));

  // Soru tipi istatistikleri (son üç hafta)
  const byType = {};
  for (const [id, list] of Object.entries(attempts.alistirma)) {
    const s = sets[id];
    if (!s) continue;
    for (const a of list) {
      const gun = dayOf(a.bitis);
      if (gun < pencereBas || gun > pazar) continue;
      const t = (byType[s.tip] ||= { soru: 0, dogru: 0, sure: 0, hedef: 0 });
      t.soru += a.sonuc.total;
      t.dogru += a.sonuc.correct;
      t.sure += a.toplamSn;
      t.hedef += (s.sureSn / s.sorular.length) * a.sonuc.total;
    }
  }
  const tipler = EXERCISE_TYPES.filter((x) => byType[x.id]).map((x) => {
    const t = byType[x.id];
    return {
      tip: x.id,
      ad: x.label,
      soru: t.soru,
      dogru: t.dogru,
      oran: round1((t.dogru / t.soru) * 100) / 100,
      ortSn: round1(t.sure / t.soru),
      hedefSn: round1(t.hedef / t.soru),
    };
  });
  const zayifTipler = tipler
    .filter((t) => t.soru >= MIN_SORU && (t.dogru / t.soru < DOGRULUK_ESIGI || t.ortSn > t.hedefSn * SURE_PAYI))
    .map((t) => t.tip);

  // Deneme sonuçları ve hiç çözülmemiş denemeler
  const denemeSonuclari = [];
  for (const [id, list] of Object.entries(attempts.deneme)) {
    for (const a of list) denemeSonuclari.push({ id, ad: denemeler[id]?.ad ?? id, tarih: dayOf(a.bitis), sonuc: a.sonuc });
  }
  const cozulmemisDenemeler = Object.keys(denemeler).filter((id) => !(attempts.deneme[id] || []).length).sort();

  // Yeni set kimlikleri için sıradaki numara (tip-NN)
  const sonrakiNo = {};
  for (const { id: tip } of EXERCISE_TYPES) {
    const nums = Object.keys(sets)
      .map((id) => id.match(new RegExp(`^${tip}-(\\d+)$`)))
      .filter(Boolean)
      .map((m) => Number(m[1]));
    sonrakiNo[tip] = nums.length ? Math.max(...nums) + 1 : 1;
  }

  const kelimeler = new Set();
  for (const [p, d] of Object.entries(files)) {
    if (p.startsWith('icerik/sozluk/')) for (const k of d.kelimeler || []) kelimeler.add(k.kelime.trim().toLowerCase());
  }
  for (const k of files['sonuclar/sozluk.json']?.eklenen || []) kelimeler.add(k.kelime.trim().toLowerCase());

  return {
    hafta,
    sonucVar,
    gorevler,
    gunNotlari,
    tipler,
    zayifTipler,
    denemeSonuclari,
    cozulmemisDenemeler,
    acikHata: (files['sonuclar/hatalar.json']?.kayitlar || []).filter((k) => !k.ogrendim).length,
    sonrakiNo,
    kullanilmisKelimeler: [...kelimeler],
  };
}

function readRepo(dir) {
  const files = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.json')) files[path.relative(dir, p).split(path.sep).join('/')] = JSON.parse(fs.readFileSync(p, 'utf8'));
    }
  };
  for (const top of ['icerik', 'sonuclar']) if (fs.existsSync(path.join(dir, top))) walk(path.join(dir, top));
  return files;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [dir, hafta] = process.argv.slice(2);
  if (!dir || !fs.existsSync(path.join(dir, 'icerik'))) {
    console.error('Kullanım: node tools/haftalik-ozet.mjs <veri deposu klasörü> [haftanın pazartesisi]');
    process.exit(2);
  }
  console.log(JSON.stringify(summarize(readRepo(dir), { hafta: hafta || mondayOf(todayISO()) }), null, 2));
}
