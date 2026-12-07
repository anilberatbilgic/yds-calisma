// Deneme listesi, telefonda cevap kâğıdı ve sonuç ekranı.
import { h, mount, fmtNumber } from './dom.js';
import { loadResult } from '../core/repo.js';
import { gradeExam, correctNeeded } from '../core/grading.js';
import { errorsFromExam, mergeErrors } from '../core/errors.js';
import { formatClock } from '../core/timer.js';
import { formatTR, todayISO } from '../core/dates.js';
import { fmtDuration } from './common.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const EXAM_SEC = 150 * 60;
const draftKey = (id) => `taslak:deneme:${id}`;

export function examListScreen(app) {
  const list = Object.values(app.content.denemeler).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  mount(app.main,
    h('h1', {}, 'Denemeler'),
    h('p', { class: 'soluk' }, 'Denemeyi kâğıttan ya da PDF\'ten çöz, cevaplarını buradaki cevap kâğıdına işaretle.'),
    list.length ? null : h('p', { class: 'soluk' }, 'Henüz deneme yok.'),
    ...list.map((d) => {
      const tries = app.attempts.deneme[d.id] || [];
      const last = tries[tries.length - 1];
      return h('a', { class: 'kart liste-kart', href: `#/deneme/${d.id}` },
        h('div', { class: 'satir ara' }, h('strong', {}, d.ad), last ? h('span', { class: 'etiket mono' }, `Puan ${fmtNumber(last.sonuc.score)}`) : null),
        h('span', { class: 'soluk' }, last ? `${tries.length} kez çözüldü · son: ${formatTR(todayISO(new Date(last.bitis)))}` : 'Henüz çözülmedi'));
    }));
}

export async function examScreen(app, { id }, query) {
  const deneme = app.content.denemeler[id];
  const back = query.gun ? `#/gun/${query.gun}` : '#/denemeler';
  if (!deneme) {
    mount(app.main, h('a', { class: 'geri', href: back }, '← Geri'), h('p', {}, 'Bu deneme bulunamadı.'));
    return;
  }
  app.busy = true;
  const draft = (await app.store.get(draftKey(id))) || { cevaplar: Array(80).fill(null), basladi: new Date().toISOString(), sayacBaslangic: null };
  const saveDraft = () => app.store.set(draftKey(id), draft);

  const counter = h('span', { class: 'mono' });
  const updateCounter = () => { counter.textContent = `${draft.cevaplar.filter(Boolean).length}/80 işaretlendi`; };
  const clock = h('span', { class: 'saat mono' });
  let iv = null;
  const tick = () => {
    const r = EXAM_SEC - Math.floor((Date.now() - draft.sayacBaslangic) / 1000);
    clock.textContent = formatClock(r);
    clock.classList.toggle('asim', r <= 0);
  };
  const startClock = () => {
    tick();
    iv = setInterval(tick, 1000);
    window.addEventListener('hashchange', () => clearInterval(iv), { once: true });
  };
  const clockArea = h('span');
  if (draft.sayacBaslangic) {
    clockArea.append(clock);
    startClock();
  } else {
    clockArea.append(h('button', { onclick: async () => {
      draft.sayacBaslangic = Date.now();
      await saveDraft();
      clockArea.replaceChildren(clock);
      startClock();
    } }, '150 dk sayacı başlat'));
  }

  const row = (i) => {
    const buttons = LETTERS.map((L) => h('button', {
      class: `isaret ${draft.cevaplar[i] === L ? 'secili' : ''}`,
      'aria-label': `${i + 1}${L}`,
      onclick: () => {
        draft.cevaplar[i] = draft.cevaplar[i] === L ? null : L;
        buttons.forEach((b, j) => b.classList.toggle('secili', draft.cevaplar[i] === LETTERS[j]));
        updateCounter();
        saveDraft();
      },
    }, L));
    return h('div', { class: 'cevap-satir' }, h('span', { class: 'mono no' }, String(i + 1)), ...buttons);
  };

  const footer = h('div', { class: 'kagit-alt satir ara' });
  const showFooter = () => mount(footer, counter, h('button', { class: 'ana', onclick: askFinish }, 'Bitir'));
  const askFinish = () => {
    const blanks = draft.cevaplar.filter((x) => !x).length;
    if (!blanks) return finish();
    mount(footer,
      h('span', {}, `${blanks} soru boş.`),
      h('div', { class: 'satir' },
        h('button', { onclick: showFooter }, 'Vazgeç'),
        h('button', { class: 'ana', onclick: finish }, 'Yine de bitir')));
  };

  const finish = async () => {
    app.busy = false;
    clearInterval(iv);
    const result = gradeExam(deneme, draft.cevaplar);
    const attempt = {
      baslangic: draft.basladi,
      bitis: new Date().toISOString(),
      sureSn: draft.sayacBaslangic ? Math.floor((Date.now() - draft.sayacBaslangic) / 1000) : null,
      cevaplar: draft.cevaplar,
      sonuc: { correct: result.correct, wrong: result.wrong, blank: result.blank, score: result.score, sections: result.sections },
    };
    const resPath = `sonuclar/denemeler/${id}.json`;
    const res = await loadResult(app.store, resPath, { cozumler: [] });
    res.cozumler.push(attempt);
    await app.save(resPath, res);
    const book = await loadResult(app.store, 'sonuclar/hatalar.json', { kayitlar: [] });
    book.kayitlar = mergeErrors(book.kayitlar, errorsFromExam(deneme, result, app.today()));
    await app.save('sonuclar/hatalar.json', book);
    await app.store.del(draftKey(id));
    await app.reloadAttempts();
    showExamResult(app, deneme, result, attempt, back);
  };

  updateCounter();
  showFooter();
  mount(app.main,
    h('a', { class: 'geri', href: back }, '← Geri'),
    h('section', { class: 'kart' },
      h('p', { class: 'mono soluk' }, 'CEVAP KÂĞIDI'),
      h('h1', {}, deneme.ad),
      h('p', { class: 'soluk' }, 'Bir şıkka dokun, kaldırmak için tekrar dokun. İşaretlerin telefonda saklanır; çıkıp geri gelebilirsin.'),
      h('div', { class: 'satir' }, clockArea)),
    h('section', { class: 'kart kagit' },
      ...deneme.bolumler.flatMap((b) => [
        h('p', { class: 'bolum-baslik mono' }, `${b.ad.toLocaleUpperCase('tr')} · ${b.ilk}–${b.son}`),
        ...Array.from({ length: b.son - b.ilk + 1 }, (_, k) => row(b.ilk - 1 + k)),
      ])),
    footer);
}

function showExamResult(app, deneme, result, attempt, back) {
  const need = correctNeeded(app.content.ayar.hedefPuan, result.correct);
  const wrong = result.items.filter((x) => !x.isCorrect);
  mount(app.main,
    h('section', { class: 'kart' },
      h('p', { class: 'mono soluk' }, 'DENEME SONUCU'),
      h('h1', {}, deneme.ad),
      h('p', { class: 'puan' }, `Puan ${fmtNumber(result.score)}`),
      h('p', { class: need ? 'uyari' : 'dogru' }, need ? `Hedef ${app.content.ayar.hedefPuan} için ${need} doğru daha` : `Hedef ${app.content.ayar.hedefPuan} puana ulaştın`),
      h('div', { class: 'skor' },
        h('div', {}, h('b', { class: 'dogru' }, String(result.correct)), h('span', {}, 'doğru')),
        h('div', {}, h('b', { class: 'yanlis' }, String(result.wrong)), h('span', {}, 'yanlış')),
        h('div', {}, h('b', {}, String(result.blank)), h('span', {}, 'boş'))),
      attempt.sureSn !== null ? h('p', { class: 'soluk' }, `Süre: ${fmtDuration(attempt.sureSn)}`) : null),
    h('section', { class: 'kart' },
      h('h2', {}, 'Bölümler'),
      h('table', { class: 'tablo' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Bölüm'), h('th', {}, 'D'), h('th', {}, 'Y'), h('th', {}, 'B'))),
        h('tbody', {}, ...result.sections.map((s) => h('tr', {},
          h('td', {}, s.ad, h('small', { class: 'soluk' }, ` ${s.ilk}–${s.son}`)),
          h('td', { class: 'dogru' }, String(s.correct)),
          h('td', { class: s.wrong ? 'yanlis' : '' }, String(s.wrong)),
          h('td', {}, String(s.blank))))))),
    wrong.length ? h('section', { class: 'kart' },
      h('h2', {}, 'Yanlış ve boşlar'),
      h('p', { class: 'soluk kucuk-yazi' }, 'Hepsi hata defterine eklendi.'),
      h('div', { class: 'yanlis-izgara mono' }, ...wrong.map((x) => h('span', {}, `${x.no}: ${x.given || '–'} → ${x.key}`)))) : null,
    h('a', { class: 'dugme', href: back }, back.startsWith('#/gun') ? '← Güne dön' : '← Denemeler'));
  window.scrollTo(0, 0);
}
