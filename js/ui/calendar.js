// Takvim: aylık ızgara. Yeşil = tamamlandı, sarı çerçeve = yarım, mor = deneme günü, soluk = dinlenme.
// Bir güne dokununca altta özeti çıkar; oklar planın ayları arasında gezer.
import { h, mount } from './dom.js';
import { addMonths, clampMonth, formatTR, isValidISO, monthGrid, monthOf, monthTitleTR, shortTR } from '../core/dates.js';
import { dayOf, loadDayResults } from '../core/repo.js';
import { dayProgress } from '../core/progress.js';
import { dayStatus } from '../core/stats.js';
import { iconEl } from './icons.js';
import { DAY_TYPE_LABEL, donemOf, warningsBox } from './common.js';

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const STATUS_LABEL = { tamam: 'Tamamlandı', yarim: 'Yarım kaldı', bos: 'Başlanmadı', dinlenme: 'Dinlenme' };

function planDay(content, iso) {
  const gun = dayOf(content, iso);
  if (gun) return gun;
  if (iso === content.ayar.sinavTarihi) return { tarih: iso, tur: 'sinav', baslik: content.ayar.sinavAdi || 'Sınav', gorevler: [] };
  return null;
}

function link(ay, gun) {
  return `#/takvim?ay=${ay}${gun ? `&gun=${gun}` : ''}`;
}

export async function calendarScreen(app, _params, query = {}) {
  const { ayar } = app.content;
  const today = app.today();
  const first = monthOf(ayar.baslangic);
  const last = monthOf(ayar.sinavTarihi);
  const ay = clampMonth(query.ay || monthOf(today), first, last);
  const results = await loadDayResults(app.store);
  const inPlan = (iso) => iso >= ayar.baslangic && iso <= ayar.sinavTarihi;

  let secili = isValidISO(query.gun) && monthOf(query.gun) === ay && inPlan(query.gun) ? query.gun : null;
  if (!secili && monthOf(today) === ay && inPlan(today)) secili = today;

  const cell = (iso) => {
    if (!iso) return h('span', { class: 'gun bos-hucre', 'aria-hidden': 'true' });
    const no = String(Number(iso.slice(8)));
    if (!inPlan(iso)) return h('span', { class: 'gun disarida' }, h('span', { class: 'no' }, no));
    const gun = planDay(app.content, iso);
    const durum = gun?.tur === 'sinav' ? 'sinav' : dayStatus(gun, results[iso], app.attempts);
    const cls = ['gun', `durum-${durum}`, gun ? `tur-${gun.tur}` : '', iso === today ? 'bugun' : '', iso === secili ? 'secili' : ''].join(' ');
    return h('a', { class: cls, href: link(ay, iso), 'aria-label': `${formatTR(iso)}${STATUS_LABEL[durum] ? `, ${STATUS_LABEL[durum]}` : ''}`, 'aria-current': iso === secili ? 'date' : null },
      h('span', { class: 'no' }, no));
  };

  const summary = () => {
    if (!secili) return h('section', { class: 'kart gun-ozet' }, h('p', { class: 'soluk' }, 'Bir güne dokun, özeti burada görünsün.'));
    const gun = planDay(app.content, secili);
    const donem = donemOf(ayar, secili);
    if (!gun) {
      return h('section', { class: 'kart gun-ozet' },
        h('div', { class: 'ust-satir' }, h('strong', {}, formatTR(secili))),
        h('p', { class: 'soluk' }, 'Bu günün planı henüz eklenmedi.'));
    }
    const p = dayProgress(gun, results[secili], app.attempts);
    const dk = gun.gorevler.reduce((a, t) => a + (t.sureDk || 0), 0);
    const durum = gun.tur === 'sinav' ? 'sinav' : dayStatus(gun, results[secili], app.attempts);
    return h('section', { class: 'kart gun-ozet' },
      h('div', { class: 'ust-satir' },
        h('strong', {}, formatTR(secili)),
        h('span', { class: `rozet rozet-${gun.tur}` }, DAY_TYPE_LABEL[gun.tur])),
      h('h2', {}, gun.baslik),
      donem ? h('p', { class: 'soluk kucuk' }, donem.baslik) : null,
      p.total
        ? h('div', { class: 'ozet-satir' },
          h('span', { class: `durum-yazi durum-${durum}` }, `${p.done}/${p.total} görev`),
          h('span', { class: 'soluk' }, `${dk} dk`),
          h('div', { class: 'cubuk' }, h('span', { style: `width:${Math.round((100 * p.done) / p.total)}%` })))
        : null,
      gun.tur === 'sinav' ? null : h('a', { class: 'dugme ikincil tam', href: `#/gun/${secili}` }, 'Güne git', iconEl('ileri')));
  };

  const prev = addMonths(ay, -1);
  const next = addMonths(ay, 1);
  const arrow = (target, name, label) => (target < first || target > last
    ? h('span', { class: 'ok-dugme pasif', 'aria-hidden': 'true' }, iconEl(name))
    : h('a', { class: 'ok-dugme', href: link(target), 'aria-label': label }, iconEl(name)));

  mount(app.main,
    h('section', { class: 'kart takvim' },
      h('div', { class: 'ay-basligi' },
        arrow(prev, 'geri', 'Önceki ay'),
        h('h1', {}, monthTitleTR(ay)),
        arrow(next, 'ileri', 'Sonraki ay')),
      h('div', { class: 'izgara gun-adlari' }, ...WEEKDAYS.map((d) => h('span', {}, d))),
      ...monthGrid(ay).map((w) => h('div', { class: 'izgara' }, ...w.map(cell))),
      h('div', { class: 'lejant' },
        h('span', { class: 'l-tamam' }, 'Tamam'),
        h('span', { class: 'l-yarim' }, 'Yarım'),
        h('span', { class: 'l-deneme' }, 'Deneme'),
        h('span', { class: 'l-dinlenme' }, 'Dinlenme'),
        h('span', { class: 'l-bugun' }, 'Bugün'))),
    summary(),
    h('section', { class: 'kart' },
      h('h2', {}, 'Dönemler'),
      ...ayar.donemler.map((d) => h('div', { class: `donem ${today >= d.baslangic && today <= d.bitis ? 'simdiki' : ''}` },
        h('span', { class: 'soluk kucuk' }, `${shortTR(d.baslangic)} – ${shortTR(d.bitis)}`),
        h('strong', {}, d.baslik),
        d.aciklama ? h('p', { class: 'soluk' }, d.aciklama) : null))),
    warningsBox(app.warnings));
}
