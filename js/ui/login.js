// Giriş ekranı: parola ile şifreli token çözülür.
import { h, mount } from './dom.js';
import { decryptToken, WrongPasswordError } from '../core/crypto.js';

export function showLogin(root, { encrypted, dev, onToken }) {
  if (!encrypted && !dev) {
    mount(root, h('section', { class: 'kart giris' },
      h('h1', {}, 'YDS Çalışma'),
      h('p', {}, 'Uygulama henüz kurulmadı. Anıl\'a haber ver.')));
    return;
  }
  const input = h('input', { type: 'password', id: 'parola', autocomplete: 'current-password', placeholder: 'Parola' });
  const msg = h('p', { class: 'hata', role: 'alert' });
  const button = h('button', { type: 'submit', class: 'ana' }, 'Giriş');
  const form = h('form', { class: 'kart giris', onsubmit: async (e) => {
    e.preventDefault();
    msg.textContent = '';
    button.disabled = true;
    button.textContent = 'Kontrol ediliyor…';
    try {
      const token = dev ? 'dev' : await decryptToken(encrypted, input.value);
      await onToken(token);
    } catch (err) {
      msg.textContent = err instanceof WrongPasswordError ? 'Parola yanlış' : 'Bir sorun oldu, tekrar dene.';
      button.disabled = false;
      button.textContent = 'Giriş';
    }
  } },
  h('h1', {}, 'YDS Çalışma'),
  h('p', { class: 'soluk' }, 'Parolayı yalnızca ilk açılışta soracağım.'),
  input, button, msg);
  mount(root, form);
  input.focus();
}
