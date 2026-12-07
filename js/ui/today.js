// Bugün (ana ekran): sınava kalan gün, günün görevleri, sıradaki iş, seri ve son 14 günün doğruluğu.
import { h, mount } from './dom.js';
import { daysBetween, formatTR } from '../core/dates.js';
import { dayOf, loadDayResults, loadResult } from '../core/repo.js';
import { isTaskDone, dayProgress, latestResultLabel } from '../core/progress.js';
import { accuracy, nextTask, streak } from '../core/stats.js';
import { iconEl } from './icons.js';
import { DAY_TYPE_LABEL, donemOf, warningsBox } from './common.js';

function taskHref(task, tarih) {
  return task.baglanti ? `#/${task.baglanti.tur}/${task.baglanti.id}?gun=${tarih}` : `#/gun/${tarih}`;
}

export async function todayScreen(app) {
  const { ayar } = app.content;
  const today = app.today();
  const gun = dayOf(app.content, today);
  const path = `sonuclar/gunler/${today}.json`;
  const result = await loadResult(app.store, path, { tamamlanan: [], not: '', guncellendi: null });
  const dayResults = { ...(await loadDayResults(app.store)), [today]: result };
  const ad = app.profile?.ad || null;

  const kalan = daysBetween(today, ayar.sinavTarihi);
  const toplamGun = Math.max(1, daysBetween(ayar.baslangic, ayar.sinavTarihi));
  const gecen = Math.min(1, Math.max(0, daysBetween(ayar.baslangic, today) / toplamGun));
  const donem = donemOf(ayar, today);
  const seri = streak({ content: app.content, dayResults, attempts: app.attempts, today });
  const dog = accuracy({ attempts: app.attempts, today, days: 14 });

  const toggle = async (task) => {
    const done = result.tamamlanan.includes(task.id);
    result.tamamlanan = result.tamamlanan.filter((id) => id !== task.id);
    if (!done) result.tamamlanan.push(task.id);
    result.guncellendi = new Date().toISOString();
    await app.save(path, result);
    todayScreen(app);
  };

  const hero = h('section', { class: 'kahraman' },
    h('div', { class: 'satir ara' },
      h('span', { class: 'kucuk' }, formatTR(today)),
      h('a', { class: 'ikon-dugme', href: '#/ayarlar', 'aria-label': 'Ayarlar' }, iconEl('ayarlar'))),
    h('p', { class: 'selam' }, ad ? `Merhaba ${ad}` : 'Merhaba'),
    h('div', { class: 'geri-sayim' },
      kalan > 0
        ? [h('strong', {}, String(kalan)), h('span', {}, ' gün kaldı')]
        : h('strong', {}, kalan === 0 ? 'Sınav bugün' : 'Sınav geçti')),
    h('div', { class: 'cubuk acik' }, h('span', { style: `width:${Math.round(gecen * 100)}%` })),
    h('p', { class: 'kucuk' }, `${ayar.sinavAdi || 'YDS'} · ${formatTR(ayar.sinavTarihi)}${donem ? ` · ${donem.baslik}` : ''}`));

  const stats = h('section', { class: 'sayilar' },
    h('div', { class: 'kart sayi' },
      h('span', { class: 'sayi-ikon turuncu' }, iconEl('ates')),
      h('strong', {}, String(seri)),
      h('span', { class: 'soluk kucuk' }, seri === 1 ? 'günlük seri' : 'günlük seri')),
    h('div', { class: 'kart sayi' },
      h('span', { class: 'sayi-ikon yesil' }, iconEl('hedef')),
      h('strong', {}, dog.toplam ? `%${Math.round((100 * dog.dogru) / dog.toplam)}` : '—'),
      h('span', { class: 'soluk kucuk' }, dog.toplam ? `son 14 gün · ${dog.toplam} soru` : 'son 14 gün')));

  let plan;
  if (today < ayar.baslangic) {
    plan = h('section', { class: 'kart' }, h('h2', {}, 'Plan henüz başlamadı'), h('p', { class: 'soluk' }, `İlk gün: ${formatTR(ayar.baslangic)}`));
  } else if (!gun) {
    plan = h('section', { class: 'kart' }, h('h2', {}, 'Bugün için plan yok'), h('p', { class: 'soluk' }, 'Bu haftanın planı eklenince burada görünecek.'));
  } else if (gun.tur === 'dinlenme' || !gun.gorevler.length) {
    plan = h('section', { class: 'kart' },
      h('div', { class: 'ust-satir' }, h('h2', {}, gun.baslik), h('span', { class: `rozet rozet-${gun.tur}` }, DAY_TYPE_LABEL[gun.tur])),
      h('p', { class: 'soluk' }, gun.aciklama || 'Bugün dinlen; yarın devam.'));
  } else {
    const p = dayProgress(gun, result, app.attempts);
    const sira = nextTask(gun, result, app.attempts);
    plan = h('section', { class: 'kart' },
      h('div', { class: 'ust-satir' },
        h('h2', {}, 'Bugünün planı'),
        h('span', { class: `rozet rozet-${gun.tur}` }, `${p.done}/${p.total}`)),
      h('p', { class: 'soluk' }, gun.baslik),
      h('ul', { class: 'gorev-listesi' }, ...gun.gorevler.map((task) => {
        const done = isTaskDone(task, result, app.attempts);
        const viaAttempt = done && !result.tamamlanan.includes(task.id);
        const label = latestResultLabel(task, app.attempts);
        const mark = viaAttempt
          ? h('span', { class: 'tik bitti', 'aria-label': 'Yapıldı' }, iconEl('onay'))
          : h('button', { type: 'button', class: `tik ${done ? 'bitti' : ''}`, 'aria-label': done ? `${task.baslik}: işareti kaldır` : `${task.baslik}: yapıldı olarak işaretle`, 'aria-pressed': done ? 'true' : 'false', onclick: () => toggle(task) }, iconEl(done ? 'onay' : 'daire'));
        return h('li', { class: `gorev-satir ${done ? 'bitti' : ''}` },
          mark,
          h('a', { class: 'gorev-metin', href: taskHref(task, today) },
            h('span', { class: 'gorev-ad' }, task.baslik),
            h('span', { class: 'soluk kucuk' }, label ? `${task.sureDk} dk · ${label}` : `${task.sureDk} dk`)),
          h('span', { class: 'soluk' }, iconEl('ileri')));
      })),
      sira
        ? h('a', { class: 'dugme ana tam', href: taskHref(sira, today) }, `Sıradaki: ${sira.baslik}`, iconEl('ileri'))
        : h('p', { class: 'basari' }, iconEl('onay'), ' Bugünün görevleri bitti. Eline sağlık.'),
      h('a', { class: 'dugme ikincil tam', href: `#/gun/${today}` }, 'Günün ayrıntısı ve not'));
  }

  mount(app.main, hero, stats, plan, warningsBox(app.warnings));
}
