// Sözlük: haftalık kelimeler + kendi eklediklerin.
import { h, mount } from './dom.js';
import { loadResult } from '../core/repo.js';
import { mergeDictionary, searchWords, norm } from '../core/dictionary.js';
import { canSpeak, speak } from './speech.js';
import { iconEl } from './icons.js';

const DICT = 'sonuclar/sozluk.json';

export async function dictionaryScreen(app) {
  const user = await loadResult(app.store, DICT, { eklenen: [], biliyorum: [] });
  let hideKnown = false;
  const save = () => app.save(DICT, user);
  const listEl = h('div', { class: 'kelime-listesi' });
  const search = h('input', { type: 'search', placeholder: 'Kelime ya da anlam ara', oninput: () => renderList() });

  const setKnown = (w, known) => {
    user.biliyorum = user.biliyorum.filter((k) => norm(k) !== norm(w.kelime));
    if (known) user.biliyorum.push(w.kelime);
    save();
    renderList();
  };

  function renderList() {
    const all = mergeDictionary(app.content.sozluk, user);
    const list = searchWords(all, search.value).filter((w) => !hideKnown || !w.biliyorum);
    mount(listEl,
      h('p', { class: 'soluk kucuk-yazi' }, `${list.length} kelime · ${all.filter((w) => w.biliyorum).length} tanesini biliyorsun`),
      ...list.map((w) => h('div', { class: `kelime ${w.biliyorum ? 'bilinen' : ''}` },
        h('div', { class: 'kelime-govde' },
          h('div', { class: 'satir' },
            h('strong', {}, w.kelime),
            canSpeak() ? h('button', { type: 'button', class: 'ses-dugme', 'aria-label': `${w.kelime} sesli oku`, onclick: () => speak(w.kelime) }, iconEl('ses')) : null,
            w.kaynak === 'ben' ? h('span', { class: 'etiket' }, 'benim') : null),
          h('div', {}, w.anlam),
          w.ornek ? h('div', { class: 'soluk ornek' }, w.ornek,
            canSpeak() ? h('button', { type: 'button', class: 'ses-dugme kucuk', 'aria-label': 'Örnek cümleyi sesli oku', onclick: () => speak(w.ornek) }, iconEl('ses')) : null) : null),
        h('label', { class: 'bil' },
          h('input', { type: 'checkbox', checked: w.biliyorum, 'aria-label': `${w.kelime} biliyorum`, onchange: (e) => setKnown(w, e.target.checked) }),
          h('span', { class: 'kucuk-yazi soluk' }, 'biliyorum')))));
  }

  const fKelime = h('input', { placeholder: 'Kelime', required: true });
  const fAnlam = h('input', { placeholder: 'Anlamı', required: true });
  const fOrnek = h('input', { placeholder: 'Örnek cümle (isteğe bağlı)' });
  const msg = h('p', { class: 'hata' });
  const form = h('form', { class: 'kart ekle-formu', onsubmit: (e) => {
    e.preventDefault();
    const kelime = fKelime.value.trim();
    const anlam = fAnlam.value.trim();
    if (!kelime || !anlam) return;
    if (mergeDictionary(app.content.sozluk, user).some((w) => norm(w.kelime) === norm(kelime))) {
      msg.textContent = 'Bu kelime sözlükte zaten var.';
      return;
    }
    user.eklenen.push({ kelime, anlam, ornek: fOrnek.value.trim(), eklendi: app.today() });
    save();
    fKelime.value = ''; fAnlam.value = ''; fOrnek.value = ''; msg.textContent = '';
    renderList();
  } },
  h('h3', {}, 'Kelime ekle'), fKelime, fAnlam, fOrnek, h('button', { type: 'submit', class: 'ana' }, 'Ekle'), msg);

  mount(app.main,
    search,
    h('label', { class: 'satir soluk anahtar' },
      h('input', { type: 'checkbox', onchange: (e) => { hideKnown = e.target.checked; renderList(); } }),
      'Bildiklerimi gizle'),
    listEl,
    form);
  renderList();
}
