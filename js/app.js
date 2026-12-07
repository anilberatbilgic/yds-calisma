// Açılış: giriş kontrolü → depo çekimi → yönlendirme.
import { OWNER, DATA_REPO, BRANCH, ENCRYPTED_TOKEN } from './config.js';
import { createStore, idbBackend } from './core/store.js';
import { createGitHub } from './core/github.js';
import { createSync } from './core/sync.js';
import { pullAll, loadContent, loadAttempts } from './core/repo.js';
import { todayISO } from './core/dates.js';
import { h, mount } from './ui/dom.js';
import { route, startRouter, dispatch, navigate, current } from './ui/router.js';
import { renderStatus, watchForUpdates } from './ui/status.js';
import { showLogin } from './ui/login.js';

const DEV = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('dev');
const main = document.getElementById('main');
const statusEl = document.getElementById('durum');
const nav = document.getElementById('alt-menu');
const store = createStore(idbBackend(DEV ? 'yds-calisma-dev' : 'yds-calisma'));

if (!DEV || new URLSearchParams(location.search).has('sw')) watchForUpdates(document.getElementById('guncelleme'));

const app = {
  store,
  main,
  sync: null,
  content: null,
  attempts: { alistirma: {}, deneme: {} },
  warnings: [],
  // Alıştırma çözülürken ya da cevap kâğıdı açıkken ekran arka planda yeniden çizilmez.
  busy: false,
  today: () => todayISO(),
  go: navigate,
  async save(path, data) {
    await app.sync.save(path, data);
  },
  async refresh() {
    const r = await pullAll({ github: app.github, store });
    app.warnings = r.warnings;
    if (r.error === 'auth') app.sync.reportAuthError();
    app.content = await loadContent(store);
    app.attempts = await loadAttempts(store);
  },
  async reloadAttempts() {
    app.attempts = await loadAttempts(store);
  },
};

function canRerender() {
  const el = document.activeElement;
  return !app.busy && !(el && ['TEXTAREA', 'INPUT'].includes(el.tagName));
}

window.addEventListener('hashchange', () => { app.busy = false; });

function noContent() {
  mount(main, h('section', { class: 'kart' },
    h('h2', {}, 'İçerik henüz yok'),
    h('p', { class: 'soluk' }, 'Plan yüklenince burada görünecek. İnternet bağlantını kontrol et.'),
    ...app.warnings.map((w) => h('p', { class: 'uyari' }, w))));
}

// Ekranlar: her biri (app, params, query) alır ve main'e çizer.
export const screens = {};
function guarded(name) {
  return (params, query) => {
    highlightNav();
    if (!app.content?.ayar) return noContent();
    const fn = screens[name];
    return fn ? fn(app, params, query) : noContent();
  };
}

function highlightNav() {
  const section = current().path.split('/')[1];
  const map = { gun: 'takvim', alistirma: 'alistirmalar', deneme: 'denemeler' };
  for (const a of nav.querySelectorAll('a')) a.classList.toggle('aktif', a.dataset.bolum === (map[section] || section));
}

route('/takvim', guarded('takvim'));
route('/gun/:tarih', guarded('gun'));
route('/alistirmalar', guarded('alistirmalar'));
route('/alistirma/:id', guarded('alistirma'));
route('/denemeler', guarded('denemeler'));
route('/deneme/:id', guarded('deneme'));
route('/hatalar', guarded('hatalar'));
route('/sozluk', guarded('sozluk'));

async function relogin() {
  app.sync?.stop();
  await store.del('token');
  location.reload();
}

async function boot() {
  const token = await store.get('token');
  if (!token) {
    nav.hidden = true;
    showLogin(main, { encrypted: ENCRYPTED_TOKEN, dev: DEV, onToken: async (t) => { await store.set('token', t); boot(); } });
    return;
  }
  nav.hidden = false;
  mount(main, h('p', { class: 'soluk yukleniyor' }, 'Yükleniyor…'));
  app.github = createGitHub({
    owner: OWNER, repo: DATA_REPO, branch: BRANCH, token,
    fetch: (...a) => fetch(...a),
    ...(DEV ? { apiBase: '/api' } : {}),
  });
  app.sync = createSync({ store, github: app.github });
  app.sync.onStatus((s) => renderStatus(statusEl, s, { onRelogin: relogin }));
  await app.sync.start();
  renderStatus(statusEl, app.sync.status(), { onRelogin: relogin });
  // Önce telefondaki verilerle aç; depo çekimi arkadan gelsin (ağ yavaşsa bekletmesin).
  app.content = await loadContent(store);
  app.attempts = await loadAttempts(store);
  if (app.content.ayar) {
    startRouter();
    app.sync.flush().then(() => app.refresh()).then(() => { if (canRerender()) dispatch(); });
  } else {
    await app.refresh();
    startRouter();
    app.sync.flush();
  }
  let pulling = false;
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || pulling) return;
    pulling = true;
    try {
      // Önce bekleyenleri gönder, sonra çek: çekim, yeni gönderilmiş bir kaydı eski kopyayla ezmesin.
      await app.sync.flush();
      await app.refresh();
      if (canRerender()) dispatch();
    } finally {
      pulling = false;
    }
  });
}

export function start() {
  boot();
}
