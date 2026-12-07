// Hata defteri: alıştırma ve denemelerden düşen yanlış/boş sorular.
import { h, mount } from './dom.js';
import { loadResult } from '../core/repo.js';
import { renderRichText } from '../core/richtext.js';
import { EXERCISE_TYPES } from '../core/validate.js';
import { formatTR } from '../core/dates.js';

const BOOK = 'sonuclar/hatalar.json';
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const tipLabel = (e) => (e.kaynak === 'alistirma' ? EXERCISE_TYPES.find((t) => t.id === e.tip)?.label || e.tip : e.tip);
// Alıştırma tipi ile deneme bölümü aynı adı taşıyabilir (ör. "Kelime"); süzgeçte ayrı tutulur.
const filterKey = (e) => `${e.kaynak}:${e.tip}`;
const filterLabel = (e) => (e.kaynak === 'deneme' ? `Deneme · ${e.tip}` : tipLabel(e));

export async function errorBookScreen(app, _params, query) {
  const book = await loadResult(app.store, BOOK, { kayitlar: [] });
  const filter = query.tip || '';
  const showLearned = query.ogrendim === '1';
  const qs = (over) => {
    const p = new URLSearchParams({ ...(filter ? { tip: filter } : {}), ...(showLearned ? { ogrendim: '1' } : {}), ...over });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `#/hatalar${s ? `?${s}` : ''}`;
  };
  const save = () => app.save(BOOK, book);

  const tips = [...new Set(book.kayitlar.map(filterKey))];
  const shown = book.kayitlar
    .filter((e) => (showLearned || !e.ogrendim) && (!filter || filterKey(e) === filter))
    .sort((a, b) => b.tarih.localeCompare(a.tarih) || String(a.soru).localeCompare(String(b.soru), 'tr', { numeric: true }));

  const entryCard = (e) => {
    let body;
    if (e.kaynak === 'alistirma') {
      const set = app.content.alistirmalar[e.refId];
      const q = set?.sorular.find((s) => s.id === e.soru);
      const opt = (L) => (L ? `${L}) ${q ? q.siklar[LETTERS.indexOf(L)] : ''}` : 'Boş');
      const passage = q?.pasaj ? set.pasajlar.find((p) => p.id === q.pasaj)?.metin : null;
      body = [
        q ? null : h('p', { class: 'soluk' }, 'Soru metni artık yok.'),
        passage ? h('details', {}, h('summary', { class: 'soluk' }, 'Metni göster'), h('div', { class: 'pasaj zengin', html: renderRichText(passage) })) : null,
        q ? h('div', { class: 'zengin', html: renderRichText(q.metin) }) : null,
        h('p', { class: 'yanlis' }, `Senin cevabın: ${opt(e.verilen)}`),
        h('p', { class: 'dogru' }, `Doğru: ${opt(e.dogru)}`),
        q?.aciklama ? h('div', { class: 'zengin soluk', html: renderRichText(q.aciklama) }) : null,
      ];
    } else {
      body = [h('p', {}, `Soru ${e.soru} · `, h('span', { class: 'yanlis' }, `Senin cevabın: ${e.verilen || 'Boş'}`), ' → ', h('span', { class: 'dogru' }, `Doğru: ${e.dogru}`))];
    }
    const source = e.kaynak === 'alistirma' ? app.content.alistirmalar[e.refId]?.baslik : app.content.denemeler[e.refId]?.ad;
    const note = h('textarea', { class: 'not-alani', placeholder: 'Not ekle…', oninput: (ev) => { e.not = ev.target.value; save(); } });
    note.value = e.not || '';
    return h('section', { class: `kart hata-kart ${e.ogrendim ? 'ogrenildi' : ''}` },
      h('div', { class: 'satir ara' },
        h('span', { class: 'mono soluk' }, `${source || e.refId} · ${tipLabel(e)}`),
        h('span', { class: 'mono soluk' }, formatTR(e.tarih).split(' ').slice(0, 2).join(' '))),
      ...body,
      note,
      h('div', { class: 'satir', style: 'margin-top:8px' },
        h('button', { class: 'kucuk', onclick: async () => {
          const y = window.scrollY;
          e.ogrendim = !e.ogrendim;
          await save();
          await errorBookScreen(app, {}, query);
          window.scrollTo(0, y);
        } }, e.ogrendim ? 'Geri al' : 'Öğrendim')));
  };

  const learnedCount = book.kayitlar.filter((e) => e.ogrendim).length;
  mount(app.main,
    h('a', { class: 'geri', href: '#/ilerleme' }, '← İlerleme'),
    h('div', { class: 'satir suzgec' },
      h('a', { class: `etiket ${filter ? '' : 'vurgu'}`, href: qs({ tip: '' }) }, 'Tümü'),
      ...tips.map((t) => {
        const e = book.kayitlar.find((x) => filterKey(x) === t);
        return h('a', { class: `etiket ${filter === t ? 'vurgu' : ''}`, href: qs({ tip: t }) }, filterLabel(e));
      })),
    h('label', { class: 'satir soluk anahtar' },
      h('input', { type: 'checkbox', checked: showLearned, onchange: (ev) => app.go(qs({ ogrendim: ev.target.checked ? '1' : '' })) }),
      `Öğrendiklerimi göster (${learnedCount})`),
    shown.length ? null : h('p', { class: 'soluk' }, book.kayitlar.length ? 'Bu süzgeçte hata yok.' : 'Henüz hata yok. Alıştırma ve deneme çözdükçe yanlışların burada toplanacak.'),
    ...shown.map(entryCard));
}
