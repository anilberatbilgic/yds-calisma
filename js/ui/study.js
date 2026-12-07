// Çalış: denemeler ve soru tipine göre gruplanmış alıştırma setleri.
import { h, mount, fmtNumber } from './dom.js';
import { formatTR } from '../core/dates.js';
import { localDay } from '../core/stats.js';
import { EXERCISE_TYPES } from '../core/validate.js';
import { iconEl } from './icons.js';

export function studyScreen(app, _params, query = {}) {
  const sets = Object.values(app.content.alistirmalar).sort((a, b) => a.baslik.localeCompare(b.baslik, 'tr'));
  const denemeler = Object.values(app.content.denemeler).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  const present = EXERCISE_TYPES.filter((t) => sets.some((s) => s.tip === t.id));
  const filter = present.some((t) => t.id === query.tip) ? query.tip : '';

  const chip = (href, text, on) => h('a', { class: `cip ${on ? 'secili' : ''}`, href }, text);

  const setRow = (s) => {
    const list = app.attempts.alistirma[s.id] || [];
    const last = list[list.length - 1];
    const oran = last ? last.sonuc.correct / last.sonuc.total : null;
    return h('a', { class: 'liste-satir', href: `#/alistirma/${s.id}` },
      h('span', { class: 'liste-metin' },
        h('span', { class: 'liste-ad' }, s.baslik),
        h('span', { class: 'soluk kucuk' }, `${s.sorular.length} soru · ${Math.round(s.sureSn / 60)} dk${list.length > 1 ? ` · ${list.length} kez` : ''}`)),
      last ? h('span', { class: `rozet ${oran >= 0.8 ? 'iyi' : oran >= 0.6 ? 'orta' : 'zayif'}` }, `${last.sonuc.correct}/${last.sonuc.total}`) : h('span', { class: 'rozet yeni' }, 'Yeni'),
      h('span', { class: 'soluk' }, iconEl('ileri')));
  };

  const examRow = (d) => {
    const tries = app.attempts.deneme[d.id] || [];
    const last = tries[tries.length - 1];
    return h('a', { class: 'liste-satir', href: `#/deneme/${d.id}` },
      h('span', { class: 'liste-metin' },
        h('span', { class: 'liste-ad' }, d.ad),
        h('span', { class: 'soluk kucuk' }, last ? `${tries.length} kez · son ${formatTR(localDay(last.bitis))}` : '80 soru · 180 dk')),
      last ? h('span', { class: `rozet ${last.sonuc.score >= 90 ? 'iyi' : last.sonuc.score >= 75 ? 'orta' : 'zayif'}` }, fmtNumber(last.sonuc.score)) : h('span', { class: 'rozet yeni' }, 'Yeni'),
      h('span', { class: 'soluk' }, iconEl('ileri')));
  };

  const groups = (filter ? present.filter((t) => t.id === filter) : present).map((t) => {
    const mine = sets.filter((s) => s.tip === t.id);
    return h('section', { class: 'kart liste' },
      h('div', { class: 'ust-satir' }, h('h2', {}, t.label), h('span', { class: 'soluk kucuk' }, `${mine.length} set`)),
      ...mine.map(setRow));
  });

  mount(app.main,
    filter ? null : h('section', { class: 'kart liste' },
      h('div', { class: 'ust-satir' }, h('h2', {}, 'Denemeler'), h('span', { class: 'soluk kucuk' }, 'cevap kâğıdı')),
      denemeler.length ? denemeler.map(examRow) : h('p', { class: 'soluk' }, 'Henüz deneme yok.')),
    present.length > 1
      ? h('div', { class: 'cipler' }, chip('#/calis', 'Tümü', !filter), ...present.map((t) => chip(`#/calis?tip=${t.id}`, t.label, filter === t.id)))
      : null,
    groups.length ? groups : h('section', { class: 'kart' }, h('p', { class: 'soluk' }, 'Henüz alıştırma yok.')));
}
