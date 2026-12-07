// İstatistikler: takvim renkleri, seri, doğruluk, soru tipi ve deneme özetleri, haftalık tamamlama.
// Saf fonksiyonlar; ekranlar ve haftalık özet aracı aynı hesapları kullanır.
import { addDays, mondayOf, todayISO } from './dates.js';
import { isTaskDone } from './progress.js';
import { EXERCISE_TYPES } from './validate.js';

const round1 = (x) => Math.round(x * 10) / 10;

export function localDay(isoTime) {
  return todayISO(new Date(isoTime));
}

function planDay(content, iso) {
  return content?.haftalar?.[mondayOf(iso)]?.gunler?.find((g) => g.tarih === iso) ?? null;
}

export function dayStatus(gun, dayResult, attempts) {
  if (!gun) return 'yok';
  if (gun.tur === 'dinlenme') return 'dinlenme';
  const total = gun.gorevler.length;
  const done = gun.gorevler.filter((t) => isTaskDone(t, dayResult, attempts)).length;
  if (total > 0 && done === total) return 'tamam';
  return done > 0 ? 'yarim' : 'bos';
}

export function nextTask(gun, dayResult, attempts) {
  if (!gun) return null;
  return gun.gorevler.find((t) => !isTaskDone(t, dayResult, attempts)) ?? null;
}

// En az bir görevin yapıldığı ardışık günler. Dinlenme günleri, planda olmayan günler ve
// henüz el sürülmemiş bugün zinciri bozmaz; planlı ama hiçbir şey yapılmamış geçmiş gün bozar.
export function streak({ content, dayResults, attempts, today }) {
  const start = content?.ayar?.baslangic ?? addDays(today, -400);
  let n = 0;
  for (let d = today; d >= start; d = addDays(d, -1)) {
    const s = dayStatus(planDay(content, d), dayResults?.[d], attempts);
    if (s === 'tamam' || s === 'yarim') n += 1;
    else if (s === 'bos' && d !== today) break;
  }
  return n;
}

function eachAttempt(attempts, fn) {
  for (const tur of ['alistirma', 'deneme']) {
    for (const [id, list] of Object.entries(attempts?.[tur] || {})) for (const a of list || []) fn(tur, id, a);
  }
}

// Son `days` gün (bugün dahil) içindeki alıştırma ve deneme cevaplarının doğruluğu.
export function accuracy({ attempts, today, days = 14 }) {
  const from = addDays(today, -(days - 1));
  let dogru = 0;
  let toplam = 0;
  eachAttempt(attempts, (tur, id, a) => {
    const d = localDay(a.bitis);
    if (d < from || d > today) return;
    const s = a.sonuc;
    dogru += s.correct;
    toplam += tur === 'deneme' ? s.correct + s.wrong + s.blank : s.total;
  });
  return { dogru, toplam };
}

// Soru tipine göre: çözülen soru, doğru, oran, soru başına ortalama ve hedef süre (sn). `from`/`to` verilmezse sınırsız.
export function typeStats({ sets, attempts, from, to }) {
  const byType = {};
  for (const [id, list] of Object.entries(attempts?.alistirma || {})) {
    const s = sets[id];
    if (!s) continue;
    for (const a of list || []) {
      const d = localDay(a.bitis);
      if ((from && d < from) || (to && d > to)) continue;
      const x = (byType[s.tip] ||= { soru: 0, dogru: 0, sure: 0, hedef: 0 });
      x.soru += a.sonuc.total;
      x.dogru += a.sonuc.correct;
      x.sure += a.toplamSn;
      x.hedef += (s.sureSn / s.sorular.length) * a.sonuc.total;
    }
  }
  return EXERCISE_TYPES.filter((x) => byType[x.id]?.soru).map((x) => {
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
}

export function examSeries({ denemeler, attempts }) {
  const out = [];
  for (const [id, list] of Object.entries(attempts?.deneme || {})) {
    for (const a of list || []) out.push({ id, ad: denemeler?.[id]?.ad ?? id, tarih: localDay(a.bitis), puan: a.sonuc.score, bitis: a.bitis });
  }
  out.sort((a, b) => a.bitis.localeCompare(b.bitis));
  return out.map(({ bitis, ...rest }) => rest);
}

// Her plan haftası için bugüne kadarki günlerin görevlerinden kaçı yapıldı. Gelecek haftalar yok.
export function weeklyCompletion({ content, dayResults, attempts, today }) {
  const out = [];
  for (const hafta of Object.keys(content?.haftalar || {}).sort()) {
    if (hafta > today) continue;
    let yapilan = 0;
    let toplam = 0;
    for (const g of content.haftalar[hafta].gunler || []) {
      if (g.tarih > today) continue;
      for (const t of g.gorevler) {
        toplam += 1;
        if (isTaskDone(t, dayResults?.[g.tarih], attempts)) yapilan += 1;
      }
    }
    if (toplam) out.push({ hafta, yapilan, toplam });
  }
  return out;
}
