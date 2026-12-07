// Alıştırma listesi, çözme ekranı ve sonuç ekranı.
import { h, mount } from './dom.js';
import { loadResult } from '../core/repo.js';
import { gradeExercise } from '../core/grading.js';
import { errorsFromExercise, mergeErrors } from '../core/errors.js';
import { createTimer, formatClock } from '../core/timer.js';
import { renderRichText } from '../core/richtext.js';
import { EXERCISE_TYPES } from '../core/validate.js';
import { fmtDuration } from './common.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const typeLabel = (id) => EXERCISE_TYPES.find((t) => t.id === id)?.label || id;

export function exerciseListScreen(app, _params, query) {
  const sets = Object.values(app.content.alistirmalar).sort((a, b) => a.baslik.localeCompare(b.baslik, 'tr'));
  const present = EXERCISE_TYPES.filter((t) => sets.some((s) => s.tip === t.id));
  const filter = query.tip || '';
  const shown = filter ? sets.filter((s) => s.tip === filter) : sets;
  mount(app.main,
    h('h1', {}, 'Alıştırmalar'),
    h('div', { class: 'satir suzgec' },
      h('a', { class: `etiket ${filter ? '' : 'vurgu'}`, href: '#/alistirmalar' }, 'Tümü'),
      ...present.map((t) => h('a', { class: `etiket ${filter === t.id ? 'vurgu' : ''}`, href: `#/alistirmalar?tip=${t.id}` }, t.label))),
    shown.length ? null : h('p', { class: 'soluk' }, 'Henüz alıştırma yok.'),
    ...shown.map((s) => {
      const list = app.attempts.alistirma[s.id] || [];
      const last = list[list.length - 1];
      return h('a', { class: 'kart liste-kart', href: `#/alistirma/${s.id}` },
        h('div', { class: 'satir ara' }, h('strong', {}, s.baslik), last ? h('span', { class: 'etiket mono' }, `Son: ${last.sonuc.correct}/${last.sonuc.total}`) : null),
        h('span', { class: 'soluk' }, `${typeLabel(s.tip)} · ${s.sorular.length} soru · ${Math.round(s.sureSn / 60)} dk`));
    }));
}

export function exerciseScreen(app, { id }, query) {
  const set = app.content.alistirmalar[id];
  const back = query.gun ? `#/gun/${query.gun}` : '#/alistirmalar';
  if (!set) {
    mount(app.main, h('a', { class: 'geri', href: back }, '← Geri'), h('p', {}, 'Bu alıştırma bulunamadı.'));
    return;
  }
  mount(app.main,
    h('a', { class: 'geri', href: back }, '← Geri'),
    h('section', { class: 'kart' },
      h('p', { class: 'mono soluk' }, `ALIŞTIRMA · ${typeLabel(set.tip).toLocaleUpperCase('tr')}`),
      h('h1', {}, set.baslik),
      h('p', { class: 'soluk' }, `${set.sorular.length} soru · ${formatClock(set.sureSn)} dakika. Süre bitince sayaç kırmızıya döner ama set kesilmez.`),
      h('button', { class: 'ana', onclick: () => solve(app, set, back) }, 'Başla')));
}

function solve(app, set, back) {
  app.busy = true;
  let confirming = false;
  const timer = createTimer({ limitSec: set.sureSn });
  const startedAt = new Date().toISOString();
  const answers = {};
  const passages = Object.fromEntries((set.pasajlar || []).map((p) => [p.id, p.metin]));
  let idx = 0;
  const clock = h('span', { class: 'saat mono' });
  const tick = () => {
    const r = timer.remaining();
    clock.textContent = formatClock(r);
    clock.classList.toggle('asim', r <= 0);
  };
  const iv = setInterval(tick, 1000);
  window.addEventListener('hashchange', () => clearInterval(iv), { once: true });

  const blanks = () => set.sorular.filter((q) => !answers[q.id]).length;
  const askFinish = () => {
    if (blanks() && !confirming) {
      confirming = true;
      render();
      return;
    }
    finish();
  };

  const finish = async () => {
    app.busy = false;
    clearInterval(iv);
    timer.switchQuestion(null);
    const cevaplar = Object.fromEntries(set.sorular.map((q) => [q.id, answers[q.id] ?? null]));
    const grade = gradeExercise(set, cevaplar);
    const attempt = {
      baslangic: startedAt,
      bitis: new Date().toISOString(),
      toplamSn: timer.elapsed(),
      asimSn: timer.overtime(),
      cevaplar,
      sureler: timer.perQuestion(),
      sonuc: { correct: grade.correct, wrong: grade.wrong, blank: grade.blank, total: grade.total },
    };
    const resPath = `sonuclar/alistirmalar/${set.id}.json`;
    const res = await loadResult(app.store, resPath, { cozumler: [] });
    res.cozumler.push(attempt);
    await app.save(resPath, res);
    const book = await loadResult(app.store, 'sonuclar/hatalar.json', { kayitlar: [] });
    book.kayitlar = mergeErrors(book.kayitlar, errorsFromExercise(set, grade, app.today()));
    await app.save('sonuclar/hatalar.json', book);
    await app.reloadAttempts();
    showResult(app, set, grade, attempt, back);
  };

  const render = () => {
    const q = set.sorular[idx];
    timer.switchQuestion(q.id);
    tick();
    mount(app.main,
      h('section', { class: 'cozum-ust' },
        h('div', { class: 'satir ara' },
          h('span', {}, h('strong', {}, set.baslik), h('span', { class: 'soluk mono' }, `  Soru ${idx + 1} / ${set.sorular.length}`)),
          h('div', { class: 'satir' }, clock, h('button', { onclick: askFinish }, 'Bitir'))),
        confirming ? h('div', { class: 'onay satir' },
          h('span', {}, `${blanks()} soru boş.`),
          h('button', { class: 'ana', onclick: finish }, 'Yine de bitir'),
          h('button', { onclick: () => { confirming = false; render(); } }, 'Vazgeç')) : null,
        h('div', { class: 'satir numaralar' }, ...set.sorular.map((x, i) => h('button', {
          class: `no-dugme ${answers[x.id] ? 'dolu' : ''} ${i === idx ? 'aktif' : ''}`,
          onclick: () => { idx = i; render(); },
        }, String(i + 1))))),
      h('section', { class: 'kart soru' },
        q.pasaj ? h('div', { class: 'pasaj zengin', html: renderRichText(passages[q.pasaj]) }) : null,
        h('div', { class: 'soru-metin zengin', html: renderRichText(q.metin) }),
        h('div', { class: 'siklar' }, ...q.siklar.map((s, i) => {
          const L = LETTERS[i];
          return h('button', {
            class: `sik ${answers[q.id] === L ? 'secili' : ''}`,
            onclick: () => { answers[q.id] = answers[q.id] === L ? null : L; render(); },
          }, h('span', { class: 'harf' }, L), h('span', {}, s));
        })),
        h('div', { class: 'satir ara alt-dugmeler' },
          h('button', { disabled: idx === 0, onclick: () => { idx -= 1; render(); } }, '← Geri'),
          idx < set.sorular.length - 1
            ? h('button', { class: 'ana', onclick: () => { idx += 1; render(); } }, 'İleri →')
            : h('button', { class: 'ana', onclick: askFinish }, 'Bitir'))));
  };
  render();
}

function showResult(app, set, grade, attempt, back) {
  const passages = Object.fromEntries((set.pasajlar || []).map((p) => [p.id, p.metin]));
  const optionText = (q, L) => (L ? `${L}) ${q.siklar[LETTERS.indexOf(L)]}` : 'Boş');
  const wrong = grade.items.filter((x) => !x.isCorrect);
  mount(app.main,
    h('section', { class: 'kart' },
      h('p', { class: 'mono soluk' }, 'SONUÇ'),
      h('h1', {}, set.baslik),
      h('div', { class: 'skor' },
        h('div', {}, h('b', { class: 'dogru' }, String(grade.correct)), h('span', {}, 'doğru')),
        h('div', {}, h('b', { class: 'yanlis' }, String(grade.wrong)), h('span', {}, 'yanlış')),
        h('div', {}, h('b', {}, String(grade.blank)), h('span', {}, 'boş'))),
      h('p', { class: 'soluk' }, `Süre: ${fmtDuration(attempt.toplamSn)}${attempt.asimSn ? ` · süre ${fmtDuration(attempt.asimSn)} aşıldı` : ''}`),
      h('p', { class: 'soluk kucuk-yazi' }, wrong.length ? 'Yanlış ve boş sorular hata defterine eklendi.' : 'Hepsi doğru.')),
    ...wrong.map((x) => {
      const q = set.sorular.find((s) => s.id === x.qid);
      const no = set.sorular.indexOf(q) + 1;
      return h('section', { class: 'kart' },
        h('p', { class: 'mono soluk' }, `SORU ${no}`),
        q.pasaj ? h('details', {}, h('summary', { class: 'soluk' }, 'Metni göster'), h('div', { class: 'pasaj zengin', html: renderRichText(passages[q.pasaj]) })) : null,
        h('div', { class: 'zengin', html: renderRichText(q.metin) }),
        h('p', { class: 'yanlis' }, `Senin cevabın: ${optionText(q, x.given)}`),
        h('p', { class: 'dogru' }, `Doğru: ${optionText(q, x.key)}`),
        q.aciklama ? h('div', { class: 'zengin soluk', html: renderRichText(q.aciklama) }) : null);
    }),
    h('div', { class: 'satir ara' },
      h('a', { class: 'dugme', href: back }, back.startsWith('#/gun') ? '← Güne dön' : '← Alıştırmalar'),
      h('button', { onclick: () => solve(app, set, back) }, 'Tekrar çöz')));
  window.scrollTo(0, 0);
}
