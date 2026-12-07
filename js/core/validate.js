// İçerik dosyalarının biçim kontrolü. Uygulama ve tools/validate-content.mjs ortak kullanır.
// Her fonksiyon Türkçe hata mesajlarından oluşan bir dizi döndürür; boş dizi = geçerli.
import { isValidISO, mondayOf, addDays } from './dates.js';

export const EXERCISE_TYPES = [
  { id: 'kelime', label: 'Kelime' },
  { id: 'dilbilgisi', label: 'Dilbilgisi' },
  { id: 'cloze', label: 'Cloze test' },
  { id: 'cumle-tamamlama', label: 'Cümle tamamlama' },
  { id: 'ceviri', label: 'Çeviri' },
  { id: 'okuma', label: 'Okuma' },
  { id: 'diyalog', label: 'Diyalog tamamlama' },
  { id: 'yakin-anlam', label: 'Anlamca en yakın cümle' },
  { id: 'paragraf-tamamlama', label: 'Paragraf tamamlama' },
  { id: 'ilgisiz-cumle', label: 'Anlam bütünlüğünü bozan cümle' },
];
const TYPE_IDS = new Set(EXERCISE_TYPES.map((t) => t.id));
const DAY_TYPES = new Set(['calisma', 'deneme', 'dinlenme', 'sinav']);
const LETTERS = new Set(['A', 'B', 'C', 'D', 'E']);

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isStr = (x) => typeof x === 'string';
const isNonEmpty = (x) => isStr(x) && x.trim() !== '';
const isPosInt = (x) => Number.isInteger(x) && x > 0;
const baseName = (p) => p.split('/').pop().replace(/\.json$/, '');
// Kimlikler adres çubuğunda kullanıldığı için yalnızca harf, rakam, - ve _ içerebilir.
const isSafeId = (x) => typeof x === 'string' && /^[A-Za-z0-9_-]+$/.test(x);

function validateAyar(d) {
  const e = [];
  if (!isNonEmpty(d.sinavAdi)) e.push('sinavAdi boş olamaz');
  if (!isValidISO(d.sinavTarihi)) e.push('sinavTarihi geçerli bir tarih değil');
  if (!isValidISO(d.baslangic)) e.push('baslangic geçerli bir tarih değil');
  if (isValidISO(d.baslangic) && isValidISO(d.sinavTarihi) && d.baslangic > d.sinavTarihi) e.push('baslangic sinavTarihi\'nden sonra olamaz');
  if (typeof d.hedefPuan !== 'number') e.push('hedefPuan sayı olmalı');
  if (!Array.isArray(d.donemler)) e.push('donemler bir liste olmalı');
  else d.donemler.forEach((x, i) => {
    if (!isObj(x)) return e.push(`donemler[${i}] nesne olmalı`);
    if (!isValidISO(x.baslangic) || !isValidISO(x.bitis)) e.push(`donemler[${i}] tarihleri geçersiz`);
    if (!isNonEmpty(x.baslik)) e.push(`donemler[${i}].baslik boş olamaz`);
  });
  return e;
}

function validateHafta(p, d) {
  const e = [];
  const name = baseName(p);
  if (!isValidISO(name) || mondayOf(name) !== name) e.push(`dosya adı haftanın pazartesisi olmalı (${name})`);
  if (d.hafta !== name) e.push(`hafta alanı dosya adıyla aynı olmalı (${d.hafta})`);
  if (!Array.isArray(d.gunler)) return [...e, 'gunler bir liste olmalı'];
  const end = isValidISO(name) ? addDays(name, 6) : null;
  const seenDays = new Set();
  d.gunler.forEach((g, i) => {
    const at = `gunler[${i}]`;
    if (!isObj(g)) return e.push(`${at} nesne olmalı`);
    if (!isValidISO(g.tarih)) e.push(`${at}.tarih geçersiz`);
    else if (end && (g.tarih < name || g.tarih > end)) e.push(`${at}.tarih (${g.tarih}) bu haftanın dışında`);
    if (seenDays.has(g.tarih)) e.push(`${at}.tarih iki kez yazılmış`);
    seenDays.add(g.tarih);
    if (!DAY_TYPES.has(g.tur)) e.push(`${at}.tur geçersiz (${g.tur})`);
    if (!isNonEmpty(g.baslik)) e.push(`${at}.baslik boş olamaz`);
    if (!Array.isArray(g.gorevler)) return e.push(`${at}.gorevler bir liste olmalı`);
    const ids = new Set();
    g.gorevler.forEach((t, j) => {
      const tat = `${at}.gorevler[${j}]`;
      if (!isObj(t)) return e.push(`${tat} nesne olmalı`);
      if (!isSafeId(t.id)) e.push(`${tat}.id geçersiz kimlik (yalnızca harf, rakam, - ve _)`);
      else if (ids.has(t.id)) e.push(`${tat}.id (${t.id}) aynı günde iki kez kullanılmış`);
      ids.add(t.id);
      if (!isNonEmpty(t.baslik)) e.push(`${tat}.baslik boş olamaz`);
      if (!Number.isInteger(t.sureDk) || t.sureDk < 0) e.push(`${tat}.sureDk sıfır ya da pozitif tam sayı olmalı`);
      if (t.baglanti !== undefined) {
        if (!isObj(t.baglanti) || !['alistirma', 'deneme'].includes(t.baglanti.tur) || !isSafeId(t.baglanti.id)) {
          e.push(`${tat}.baglanti geçersiz`);
        }
      }
    });
  });
  return e;
}

function validateAlistirma(p, d) {
  const e = [];
  if (!isSafeId(d.id)) e.push('id geçersiz kimlik (yalnızca harf, rakam, - ve _)');
  if (d.id !== baseName(p)) e.push(`id dosya adıyla aynı olmalı (${d.id})`);
  if (!isNonEmpty(d.baslik)) e.push('baslik boş olamaz');
  if (!TYPE_IDS.has(d.tip)) e.push(`tip geçersiz (${d.tip})`);
  if (!isPosInt(d.sureSn)) e.push('sureSn pozitif tam sayı olmalı');
  const passages = new Set();
  if (d.pasajlar !== undefined) {
    if (!Array.isArray(d.pasajlar)) e.push('pasajlar bir liste olmalı');
    else d.pasajlar.forEach((x, i) => {
      if (!isObj(x) || !isSafeId(x.id) || !isNonEmpty(x.metin)) e.push(`pasajlar[${i}] geçerli kimlik ve metin içermeli`);
      else passages.add(x.id);
    });
  }
  if (!Array.isArray(d.sorular) || d.sorular.length === 0) return [...e, 'sorular boş olmayan bir liste olmalı'];
  const ids = new Set();
  d.sorular.forEach((q, i) => {
    const at = `sorular[${i}]`;
    if (!isObj(q)) return e.push(`${at} nesne olmalı`);
    if (!isSafeId(q.id)) e.push(`${at}.id geçersiz kimlik (yalnızca harf, rakam, - ve _)`);
    else if (ids.has(q.id)) e.push(`${at}.id (${q.id}) iki kez kullanılmış`);
    ids.add(q.id);
    if (q.pasaj !== undefined && !passages.has(q.pasaj)) e.push(`${at}.pasaj (${q.pasaj}) bulunamadı`);
    if (!isNonEmpty(q.metin)) e.push(`${at}.metin boş olamaz`);
    if (!Array.isArray(q.siklar) || q.siklar.length !== 5 || !q.siklar.every(isNonEmpty)) e.push(`${at}.siklar 5 dolu şık olmalı`);
    if (!LETTERS.has(q.dogru)) e.push(`${at}.dogru A-E harflerinden biri olmalı`);
  });
  return e;
}

function validateDeneme(p, d) {
  const e = [];
  if (!isSafeId(d.id)) e.push('id geçersiz kimlik (yalnızca harf, rakam, - ve _)');
  if (d.id !== baseName(p)) e.push(`id dosya adıyla aynı olmalı (${d.id})`);
  if (!isNonEmpty(d.ad)) e.push('ad boş olamaz');
  if (!isStr(d.anahtar) || !/^[A-E]{80}$/.test(d.anahtar)) e.push('anahtar A-E harflerinden oluşan 80 karakter olmalı');
  if (!Array.isArray(d.bolumler) || d.bolumler.length === 0) return [...e, 'bolumler boş olmayan bir liste olmalı'];
  let next = 1;
  for (const [i, b] of d.bolumler.entries()) {
    if (!isObj(b) || !isNonEmpty(b.ad) || !Number.isInteger(b.ilk) || !Number.isInteger(b.son) || b.ilk > b.son) {
      e.push(`bolumler[${i}] geçersiz`);
      return e;
    }
    if (b.ilk !== next) {
      e.push(`bolumler[${i}] ${next}. sorudan başlamalı (boşluk ya da çakışma var)`);
      return e;
    }
    next = b.son + 1;
  }
  if (next !== 81) e.push('bolumler 1-80 arasını tamamen kaplamalı');
  return e;
}

function validateSozluk(p, d) {
  const e = [];
  if (d.hafta !== baseName(p)) e.push('hafta alanı dosya adıyla aynı olmalı');
  if (!Array.isArray(d.kelimeler)) return [...e, 'kelimeler bir liste olmalı'];
  d.kelimeler.forEach((k, i) => {
    if (!isObj(k) || !isNonEmpty(k.kelime) || !isNonEmpty(k.anlam)) e.push(`kelimeler[${i}] kelime ve anlam içermeli`);
  });
  return e;
}

export function validateFile(path, data) {
  if (!isObj(data)) return ['dosya bir JSON nesnesi olmalı'];
  if (path === 'icerik/ayar.json') return validateAyar(data);
  if (/^icerik\/haftalar\/[^/]+\.json$/.test(path)) return validateHafta(path, data);
  if (/^icerik\/alistirmalar\/[^/]+\.json$/.test(path)) return validateAlistirma(path, data);
  if (/^icerik\/denemeler\/[^/]+\.json$/.test(path)) return validateDeneme(path, data);
  if (/^icerik\/sozluk\/[^/]+\.json$/.test(path)) return validateSozluk(path, data);
  return [`tanınmayan içerik yolu: ${path}`];
}

export function validateLinks(files) {
  const exists = { alistirma: new Set(), deneme: new Set() };
  for (const [p, d] of Object.entries(files)) {
    if (p.startsWith('icerik/alistirmalar/')) exists.alistirma.add(d.id);
    if (p.startsWith('icerik/denemeler/')) exists.deneme.add(d.id);
  }
  const e = [];
  for (const [p, d] of Object.entries(files)) {
    if (!p.startsWith('icerik/haftalar/') || !Array.isArray(d.gunler)) continue;
    for (const g of d.gunler) for (const t of g.gorevler || []) {
      if (t.baglanti && exists[t.baglanti.tur] && !exists[t.baglanti.tur].has(t.baglanti.id)) {
        e.push(`${p}: ${g.tarih} günündeki "${t.id}" görevi olmayan ${t.baglanti.tur} kimliğine bağlı: ${t.baglanti.id}`);
      }
    }
  }
  return e;
}
