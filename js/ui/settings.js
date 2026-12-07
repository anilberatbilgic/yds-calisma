// Ayarlar: tema (telefondan bağımsız), eşitleme durumu, hesap ve çıkış, sürüm.
import { h, mount } from './dom.js';
import { currentTheme, setTheme } from './theme.js';
import { iconEl } from './icons.js';

const SYNC_TEXT = {
  saved: () => 'Bütün kayıtlar gönderildi',
  pending: (n) => `${n} kayıt gönderilmeyi bekliyor`,
  offline: (n) => (n ? `Çevrimdışı · ${n} kayıt bekliyor` : 'Çevrimdışı'),
  auth_error: () => 'Oturum kapandı, tekrar giriş gerekiyor',
};

export function settingsScreen(app) {
  const theme = currentTheme();
  const status = app.sync?.status() || { state: 'saved', pending: 0 };
  let confirming = false;

  const themeBtn = (value, name, text) => h('button', {
    type: 'button',
    class: `segment ${theme === value ? 'secili' : ''}`,
    'aria-pressed': theme === value ? 'true' : 'false',
    onclick: () => { setTheme(value); settingsScreen(app); },
  }, iconEl(name), text);

  const logoutNote = h('p', { class: 'uyari kucuk', hidden: true });
  const logoutBtn = h('button', { type: 'button', class: 'dugme tehlike tam', onclick: () => {
    const pending = app.sync?.status().pending || 0;
    if (pending && !confirming) {
      confirming = true;
      logoutNote.hidden = false;
      logoutNote.textContent = `${pending} kayıt henüz gönderilmedi. Çıkarsan bu telefonda bekler; başka bir hesapla girilirse silinir. İnternete bağlanıp bekleyebilirsin.`;
      logoutBtn.lastChild.textContent = 'Yine de çık';
      return;
    }
    app.signOut();
  } }, iconEl('cikis'), h('span', {}, 'Çıkış yap'));

  mount(app.main,
    h('a', { class: 'geri', href: '#/bugun' }, '← Bugün'),
    h('section', { class: 'kart' },
      h('h2', {}, 'Görünüm'),
      h('div', { class: 'segmentler', role: 'group', 'aria-label': 'Tema' },
        themeBtn('acik', 'gunes', 'Açık'),
        themeBtn('koyu', 'ay', 'Koyu')),
      h('p', { class: 'soluk kucuk' }, 'Telefonun ayarından bağımsızdır; seçim bu telefonda saklanır.')),
    h('section', { class: 'kart' },
      h('h2', {}, 'Eşitleme'),
      h('p', { class: `durum-satir durum-${status.state}` }, SYNC_TEXT[status.state](status.pending)),
      h('p', { class: 'soluk kucuk' }, 'Kayıtlar önce telefona yazılır, internet olunca buluta gider.')),
    h('section', { class: 'kart' },
      h('h2', {}, 'Hesap'),
      h('dl', { class: 'bilgi' },
        h('dt', {}, 'E-posta'), h('dd', {}, app.profile?.email || '—'),
        app.profile?.ad ? [h('dt', {}, 'Ad'), h('dd', {}, app.profile.ad)] : null),
      logoutBtn,
      logoutNote),
    h('p', { class: 'soluk kucuk orta' }, `YDS Çalışma · sürüm ${app.version}`));
}
