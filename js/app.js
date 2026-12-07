// Açılış: giriş kontrolü → buluttan çekim → yönlendirme.
import { SUPABASE_URL, SUPABASE_KEY, APP_VERSION } from './config.js';
import { createStore, idbBackend } from './core/store.js';
import { createAuth } from './core/auth.js';
import { createBulut } from './core/bulut.js';
import { migrateLegacy, claimDevice } from './core/migrate.js';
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
// Yerel denemede (tools/dev-server.mjs) Supabase taklidi aynı sunucuda /sb altında çalışır.
const API = DEV ? `${location.origin}/sb` : SUPABASE_URL;
const net = (...a) => fetch(...a);
const auth = createAuth({ url: API, key: SUPABASE_KEY, fetch: net, store });

const app = {
  store,
  main,
  auth,
  remote: null,
  sync: null,
  content: null,
  attempts: { alistirma: {}, deneme: {} },
  warnings: [],
  profile: null,
  version: APP_VERSION,
  signOut: () => relogin(),
  // Alıştırma çözülürken ya da cevap kâğıdı açıkken ekran arka planda yeniden çizilmez.
  busy: false,
  today: () => todayISO(),
  go: navigate,
  async save(path, data) {
    await app.sync.save(path, data);
  },
  async refresh() {
    const r = await pullAll({ remote: app.remote, store });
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

if (!DEV || new URLSearchParams(location.search).has('sw')) watchForUpdates({ isBusy: () => app.busy });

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

// Alt menüde hangi sekmenin yanacağı ve üst şeritteki başlık.
const SECTION = { gun: 'takvim', alistirma: 'calis', deneme: 'calis', hatalar: 'ilerleme', ayarlar: 'bugun' };
const TITLE = { bugun: 'YDS Çalışma', takvim: 'Takvim', gun: 'Takvim', calis: 'Çalış', alistirma: 'Çalış', deneme: 'Deneme', ilerleme: 'İlerleme', hatalar: 'Hata defteri', sozluk: 'Sözlük', ayarlar: 'Ayarlar' };
const titleEl = document.getElementById('baslik');

function highlightNav() {
  const section = current().path.split('/')[1];
  for (const a of nav.querySelectorAll('a')) a.classList.toggle('aktif', a.dataset.bolum === (SECTION[section] || section));
  titleEl.textContent = TITLE[section] || 'YDS Çalışma';
}

route('/bugun', guarded('bugun'));
route('/takvim', guarded('takvim'));
route('/gun/:tarih', guarded('gun'));
route('/calis', guarded('calis'));
route('/alistirma/:id', guarded('alistirma'));
route('/deneme/:id', guarded('deneme'));
route('/ilerleme', guarded('ilerleme'));
route('/hatalar', guarded('hatalar'));
route('/sozluk', guarded('sozluk'));
route('/ayarlar', guarded('ayarlar'));
// Eski adresler (önceki sürümden kalan yer imleri) yeni ekrana gider.
route('/alistirmalar', () => navigate('#/calis'));
route('/denemeler', () => navigate('#/calis'));

// Yalnızca oturum silinir; telefonda bekleyen (gönderilmemiş) sonuçlar yerinde kalır.
async function relogin() {
  app.sync?.stop();
  await auth.signOut();
  location.reload();
}

async function boot() {
  await migrateLegacy(store);
  if (!(await auth.hasSession())) {
    nav.hidden = true;
    showLogin(main, { onSubmit: (email, password) => auth.signIn(email, password), onDone: boot });
    return;
  }
  nav.hidden = false;
  mount(main, h('p', { class: 'soluk yukleniyor' }, 'Yükleniyor…'));
  await claimDevice(store, await auth.userId());
  app.profile = await auth.profile();
  auth.completeProfile().then(async (ok) => { if (ok) app.profile = await auth.profile(); });
  app.remote = createBulut({ url: API, key: SUPABASE_KEY, fetch: net, auth });
  app.sync = createSync({ store, remote: app.remote });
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
