// Kayıt durumu rozeti ve "Güncelleme hazır" bandı.
import { h, mount } from './dom.js';

const TEXT = {
  saved: () => 'Kaydedildi',
  pending: (n) => `${n} kayıt gönderilmeyi bekliyor`,
  offline: (n) => (n ? `Çevrimdışı · ${n} kayıt bekliyor` : 'Çevrimdışı'),
  auth_error: () => 'Bağlantı izni geçersiz, Anıl\'a haber ver',
};

export function renderStatus(el, status, { onRelogin }) {
  el.className = `durum durum-${status.state}`;
  if (status.state === 'auth_error') {
    mount(el, h('span', {}, TEXT.auth_error()), ' ', h('button', { class: 'kucuk', onclick: onRelogin }, 'Parolayı yeniden gir'));
  } else {
    mount(el, TEXT[status.state](status.pending));
  }
}

export function watchForUpdates(bannerEl) {
  if (!('serviceWorker' in navigator)) return;
  // İlk kurulumda (sayfa henüz bir service worker'a bağlı değilken) yenileme yapma: kullanıcı parola yazıyor olabilir.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !hadController) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const show = (worker) => {
      mount(bannerEl, 'Güncelleme hazır · ', h('button', { onclick: () => worker.postMessage('SKIP_WAITING') }, 'Yenile'));
      bannerEl.hidden = false;
    };
    if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) show(w);
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => {});
}
