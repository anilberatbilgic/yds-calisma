// İlerleme: soru tiplerine göre doğruluk ve hız, deneme puanları (hedef çizgisiyle), haftalık tamamlama, hata defteri.
import { h, mount, fmtNumber } from './dom.js';
import { shortTR } from '../core/dates.js';
import { loadDayResults, loadResult } from '../core/repo.js';
import { accuracy, examSeries, streak, typeStats, weeklyCompletion } from '../core/stats.js';
import { barChart, columnChart, lineChart } from './charts.js';
import { iconEl } from './icons.js';

const pct = (a, b) => Math.round((100 * a) / b);

function chartCard(title, sub, svg, empty, extra) {
  return h('section', { class: 'kart grafik-kart' },
    h('h2', {}, title),
    sub ? h('p', { class: 'soluk kucuk' }, sub) : null,
    svg ? h('div', { class: 'grafik-kutu', html: svg }) : h('p', { class: 'bos-durum' }, empty),
    extra || null);
}

export async function progressScreen(app) {
  const today = app.today();
  const { ayar } = app.content;
  const dayResults = await loadDayResults(app.store);
  const book = await loadResult(app.store, 'sonuclar/hatalar.json', { kayitlar: [] });
  const acik = book.kayitlar.filter((k) => !k.ogrendim).length;

  const seri = streak({ content: app.content, dayResults, attempts: app.attempts, today });
  const dog = accuracy({ attempts: app.attempts, today, days: 14 });
  const tipler = typeStats({ sets: app.content.alistirmalar, attempts: app.attempts });
  const toplamSoru = tipler.reduce((a, t) => a + t.soru, 0);
  const denemeler = examSeries({ denemeler: app.content.denemeler, attempts: app.attempts });
  const haftalar = weeklyCompletion({ content: app.content, dayResults, attempts: app.attempts, today }).slice(-16);
  const hedef = ayar.hedefPuan || 90;

  const tile = (name, value, text) => h('div', { class: 'kart sayi' },
    h('span', { class: 'sayi-ikon' }, iconEl(name)), h('strong', {}, value), h('span', { class: 'soluk kucuk' }, text));

  const dogruluk = barChart({
    label: 'Soru tiplerine göre doğruluk',
    items: tipler.map((t) => ({ label: `${t.ad} · ${t.soru} soru`, value: pct(t.dogru, t.soru), max: 100, text: `%${pct(t.dogru, t.soru)}` })),
  });
  const hiz = barChart({
    label: 'Soru başına ortalama süre ve hedef',
    items: tipler.map((t) => ({ label: t.ad, value: t.ortSn, max: Math.max(t.ortSn, t.hedefSn) * 1.2, ref: t.hedefSn, text: `${fmtNumber(Math.round(t.ortSn))} sn` })),
  });
  const puanlar = denemeler.map((d) => d.puan);
  const deneme = lineChart({
    label: `Deneme puanları, hedef ${hedef}`,
    points: denemeler.map((d) => ({ label: shortTR(d.tarih), value: d.puan })),
    min: Math.max(0, Math.min(50, Math.floor(Math.min(...puanlar, hedef) / 10) * 10)),
    max: 100,
    ref: hedef,
  });
  const haftalik = columnChart({
    label: 'Haftalık görev tamamlama',
    items: haftalar.map((w) => ({ label: shortTR(w.hafta), value: pct(w.yapilan, w.toplam), text: `%${pct(w.yapilan, w.toplam)}` })),
    max: 100,
    unit: '%',
  });
  const denemeListesi = denemeler.length
    ? h('ul', { class: 'mini-tablo' }, ...denemeler.slice(-5).reverse().map((d) => h('li', {},
      h('span', {}, d.ad), h('span', { class: 'soluk' }, shortTR(d.tarih)), h('strong', {}, fmtNumber(d.puan)))))
    : null;

  mount(app.main,
    h('section', { class: 'sayilar uclu' },
      tile('ates', String(seri), 'günlük seri'),
      tile('hedef', dog.toplam ? `%${pct(dog.dogru, dog.toplam)}` : '—', 'son 14 gün'),
      tile('calis', String(toplamSoru), 'çözülen soru')),
    chartCard('Soru tiplerine göre doğruluk', 'Bütün alıştırmalar', dogruluk, 'Alıştırma çözdükçe burada görünecek.'),
    chartCard('Soru başına süre', 'Çizgi: hedef süre', hiz, 'Alıştırma çözdükçe burada görünecek.'),
    chartCard('Deneme puanları', `Yatay çizgi: hedef ${hedef}`, deneme, 'İlk denemeni çözünce burada görünecek.', denemeListesi),
    chartCard('Haftalık tamamlama', 'Görevlerin yüzde kaçı yapıldı', haftalik, 'İlk hafta bitince burada görünecek.'),
    h('a', { class: 'kart liste-satir hata-baglanti', href: '#/hatalar' },
      h('span', { class: 'sayi-ikon kirmizi' }, iconEl('hata')),
      h('span', { class: 'liste-metin' }, h('span', { class: 'liste-ad' }, 'Hata defteri'), h('span', { class: 'soluk kucuk' }, acik ? `${acik} açık hata` : 'Açık hata yok')),
      h('span', { class: 'soluk' }, iconEl('ileri'))));
}
