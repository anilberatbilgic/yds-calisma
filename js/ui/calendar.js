// Takvim (ana ekran): başlangıçtan sınava kadar haftalar.
import { h, mount } from './dom.js';
import { daysBetween, weeksBetween } from '../core/dates.js';
import { dayOf } from '../core/repo.js';
import { dayProgress } from '../core/progress.js';
import { DAY_TYPE_LABEL, warningsBox } from './common.js';

const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

async function loadDayResults(store) {
  const out = {};
  for (const key of await store.keys('file:sonuclar/gunler/')) {
    out[key.slice('file:sonuclar/gunler/'.length, -5)] = (await store.get(key)).data;
  }
  return out;
}

function countdown(today, exam) {
  const n = daysBetween(today, exam);
  if (n > 0) return `Sınava ${n} gün`;
  if (n === 0) return 'Sınav bugün';
  return 'Sınav geçti';
}

export async function calendarScreen(app) {
  const { ayar } = app.content;
  const today = app.today();
  const results = await loadDayResults(app.store);
  const weeks = weeksBetween(ayar.baslangic, ayar.sinavTarihi);

  const cell = (iso, first) => {
    const outside = iso < ayar.baslangic || iso > ayar.sinavTarihi;
    let gun = dayOf(app.content, iso);
    if (!gun && iso === ayar.sinavTarihi) gun = { tur: 'sinav', baslik: 'SINAV', gorevler: [] };
    const [, m, d] = iso.split('-').map(Number);
    const p = gun ? dayProgress(gun, results[iso], app.attempts) : { done: 0, total: 0 };
    const cls = ['gun', gun ? `tur-${gun.tur}` : 'bos', iso === today ? 'bugun' : '', outside ? 'disarida' : ''].join(' ');
    return h('a', { class: cls, href: outside ? null : `#/gun/${iso}`, 'aria-label': iso },
      h('span', { class: 'no' }, String(d), d === 1 || first ? h('small', {}, ` ${MONTHS[m - 1]}`) : null),
      h('span', { class: 'baslik' }, gun ? gun.baslik : ''),
      p.total ? h('span', { class: 'cubuk' }, h('span', { style: `width:${Math.round((100 * p.done) / p.total)}%` })) : null);
  };

  mount(app.main,
    h('section', { class: 'kart' },
      h('div', { class: 'satir ara' },
        h('h1', {}, ayar.sinavAdi),
        h('span', { class: 'etiket vurgu' }, countdown(today, ayar.sinavTarihi))),
      h('p', { class: 'soluk' }, `Hedef: ${ayar.hedefPuan} puan`)),
    h('section', { class: 'kart takvim' },
      h('div', { class: 'izgara baslik-satiri' }, ...['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((d) => h('span', {}, d))),
      ...weeks.map((w, i) => h('div', { class: 'izgara' }, ...w.map((iso, j) => cell(iso, i === 0 && j === 0)))),
      h('div', { class: 'satir lejant' },
        ...['deneme', 'calisma', 'dinlenme', 'sinav'].map((t) => h('span', { class: `lejant-${t}` }, DAY_TYPE_LABEL[t])))),
    h('section', { class: 'kart' },
      h('h2', {}, 'Dönemler'),
      ...ayar.donemler.map((d) => h('div', { class: 'donem' },
        h('span', { class: 'mono soluk' }, `${d.baslangic} → ${d.bitis}`),
        h('strong', {}, d.baslik),
        d.aciklama ? h('p', { class: 'soluk' }, d.aciklama) : null))),
    warningsBox(app.warnings));

  app.main.querySelector('.bugun')?.scrollIntoView({ block: 'center' });
}
