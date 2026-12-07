// Kayıt durumu rozeti ve sessiz güncelleme.
import { h, mount } from './dom.js';

const TEXT = {
  saved: () => 'Kaydedildi',
  pending: (n) => `${n} kayıt gönderilmeyi bekliyor`,
  offline: (n) => (n ? `Çevrimdışı · ${n} kayıt bekliyor` : 'Çevrimdışı'),
  auth_error: () => 'Oturum kapandı',
};

export function renderStatus(el, status, { onRelogin }) {
  el.className = `durum durum-${status.state}`;
  if (status.state === 'auth_error') {
    mount(el, h('span', {}, TEXT.auth_error()), ' ', h('button', { class: 'kucuk', onclick: onRelogin }, 'Tekrar giriş'));
  } else {
    mount(el, TEXT[status.state](status.pending));
  }
}

// Sessiz güncelleme: "Yenile" bandı yok. Yeni sürüm hazır olunca uygulama arka plana alındığında ya da
// açılışın ilk saniyelerinde devreye girer; alıştırma ya da deneme açıkken (busy) asla.
export const STARTUP_MS = 3000;

export function shouldApplyUpdate({ hasWaiting, busy, hidden, sinceStartMs }) {
  if (!hasWaiting || busy) return false;
  return hidden || sinceStartMs < STARTUP_MS;
}

export function watchForUpdates({ isBusy = () => false } = {}) {
  if (!('serviceWorker' in navigator)) return;
  const started = performance.now();
  // İlk kurulumda (sayfa henüz bir service worker'a bağlı değilken) yenileme yapma: kullanıcı giriş yapıyor olabilir.
  const hadController = !!navigator.serviceWorker.controller;
  let waiting = null;
  let reloading = false;

  const reloadWhenFree = () => {
    if (reloading) return;
    if (isBusy()) return; // bir sonraki arka plana alınışta tekrar denenir
    reloading = true;
    location.reload();
  };
  let activated = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    activated = true;
    reloadWhenFree();
  });

  const tryApply = () => {
    const ok = shouldApplyUpdate({
      hasWaiting: !!waiting,
      busy: isBusy(),
      hidden: document.visibilityState === 'hidden',
      sinceStartMs: performance.now() - started,
    });
    if (!ok) return;
    waiting.postMessage('SKIP_WAITING');
    waiting = null;
  };

  navigator.serviceWorker.register('./sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) {
      waiting = reg.waiting;
      tryApply();
    }
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) {
          waiting = w;
          tryApply();
        }
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (activated) reloadWhenFree();
        else tryApply();
      } else {
        reg.update().catch(() => {});
      }
    });
  }).catch(() => {});
}
