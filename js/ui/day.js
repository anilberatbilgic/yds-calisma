// Gün ekranı: görevler, tikler, günün notu.
import { h, mount } from './dom.js';
import { addDays, formatTR } from '../core/dates.js';
import { dayOf, loadResult } from '../core/repo.js';
import { isTaskDone, dayProgress, latestResultLabel } from '../core/progress.js';
import { renderRichText } from '../core/richtext.js';
import { DAY_TYPE_LABEL, donemOf } from './common.js';

export async function dayScreen(app, { tarih }) {
  const { ayar } = app.content;
  const gun = dayOf(app.content, tarih);
  const path = `sonuclar/gunler/${tarih}.json`;
  const result = await loadResult(app.store, path, { tamamlanan: [], not: '', guncellendi: null });
  const donem = donemOf(ayar, tarih);

  const save = () => {
    result.guncellendi = new Date().toISOString();
    return app.save(path, result);
  };

  const toggle = async (task, checked) => {
    result.tamamlanan = result.tamamlanan.filter((id) => id !== task.id);
    if (checked) result.tamamlanan.push(task.id);
    await save();
    dayScreen(app, { tarih });
  };

  const taskRow = (task) => {
    const done = isTaskDone(task, result, app.attempts);
    const viaAttempt = done && !result.tamamlanan.includes(task.id);
    const label = latestResultLabel(task, app.attempts);
    const open = task.baglanti
      ? h('a', { class: 'ac', href: `#/${task.baglanti.tur}/${task.baglanti.id}?gun=${tarih}` }, task.baglanti.tur === 'deneme' ? 'Cevap kâğıdını aç →' : 'Alıştırmayı aç →')
      : null;
    return h('li', { class: `gorev ${done ? 'bitti' : ''}` },
      h('input', { type: 'checkbox', checked: done, disabled: viaAttempt, 'aria-label': task.baslik, onchange: (e) => toggle(task, e.target.checked) }),
      h('div', { class: 'gorev-govde' },
        h('div', { class: 'satir ara' }, h('strong', { class: 'gorev-baslik' }, task.baslik), h('span', { class: 'mono soluk' }, `${task.sureDk} dk`)),
        task.aciklama ? h('div', { class: 'soluk zengin', html: renderRichText(task.aciklama) }) : null,
        h('div', { class: 'satir' }, label ? h('span', { class: 'etiket mono' }, label) : null, open)));
  };

  const header = [
    h('div', { class: 'satir ara' },
      h('span', { class: 'mono soluk' }, formatTR(tarih).toLocaleUpperCase('tr')),
      h('div', { class: 'satir' },
        gun ? h('span', { class: `etiket vurgu tur-etiket-${gun.tur}` }, DAY_TYPE_LABEL[gun.tur]) : null,
        donem ? h('span', { class: 'etiket' }, donem.baslik) : null)),
  ];

  let body;
  if (gun) {
    const p = dayProgress(gun, result, app.attempts);
    const minutes = gun.gorevler.reduce((a, t) => a + t.sureDk, 0);
    body = [
      h('h1', {}, gun.baslik),
      gun.aciklama ? h('div', { class: 'zengin', html: renderRichText(gun.aciklama) }) : null,
      gun.gorevler.length ? h('p', { class: 'mono soluk' }, `Odaklı çalışma ≈ ${minutes} dk, molalar hariç   ${p.done}/${p.total} görev tamam`) : null,
      gun.gorevler.length ? h('ul', { class: 'gorevler' }, ...gun.gorevler.map(taskRow)) : null,
    ];
  } else {
    body = [h('h1', {}, tarih === ayar.sinavTarihi ? 'Sınav günü' : 'Plan henüz yok'),
      h('p', { class: 'soluk' }, 'Bu günün planı henüz gönderilmedi. Not yazabilirsin.')];
  }

  const note = h('textarea', {
    id: 'gunun-notu',
    placeholder: 'Zorlandığın yerler, yetişmeyen görevler, puan kaybettiğin soru tipleri. Planı bu notlara göre ayarlayacağız.',
    oninput: (e) => { result.not = e.target.value; save(); },
  });
  note.value = result.not || '';

  const prev = addDays(tarih, -1);
  const next = addDays(tarih, 1);
  mount(app.main,
    h('a', { href: `#/takvim?ay=${tarih.slice(0, 7)}&gun=${tarih}`, class: 'geri' }, '← Takvim'),
    h('section', { class: 'kart gun-kart' },
      ...header,
      ...body,
      h('h3', { class: 'mono soluk not-baslik' }, 'GÜNÜN NOTU'),
      note,
      h('p', { class: 'soluk kucuk-yazi' }, 'Yazdıkların kendiliğinden kaydedilir.'),
      h('div', { class: 'satir ara gezinme' },
        prev >= ayar.baslangic ? h('a', { class: 'dugme', href: `#/gun/${prev}` }, `← ${formatTR(prev).split(' ').slice(0, 2).join(' ')}`) : h('span'),
        next <= ayar.sinavTarihi ? h('a', { class: 'dugme', href: `#/gun/${next}` }, `${formatTR(next).split(' ').slice(0, 2).join(' ')} →`) : h('span'))));
  window.scrollTo(0, 0);
}
