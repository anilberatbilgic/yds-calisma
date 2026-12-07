// Giriş ekranı: e-posta ve şifre. Oturum telefonda kalır; şifre bir daha sorulmaz.
import { h, mount } from './dom.js';

export function loginErrorText(err) {
  if (err?.kind === 'network') return 'İnternet bağlantısı yok. Bağlanınca tekrar dene.';
  if (err?.status === 400) return 'E-posta ya da şifre yanlış.';
  if (err?.kind === 'auth') return 'Bu hesap uygulamaya tanımlı değil, Anıl\'a haber ver.';
  return 'Bir sorun oldu, tekrar dene.';
}

export function showLogin(root, { onSubmit, onDone }) {
  const email = h('input', { type: 'email', id: 'eposta', autocomplete: 'username', inputmode: 'email', autocapitalize: 'none', placeholder: 'E-posta', required: true });
  const password = h('input', { type: 'password', id: 'sifre', autocomplete: 'current-password', placeholder: 'Şifre', required: true });
  const msg = h('p', { class: 'hata', role: 'alert' });
  const button = h('button', { type: 'submit', class: 'ana' }, 'Giriş');
  const form = h('form', { class: 'kart giris', onsubmit: async (e) => {
    e.preventDefault();
    msg.textContent = '';
    button.disabled = true;
    button.textContent = 'Giriş yapılıyor…';
    try {
      await onSubmit(email.value.trim(), password.value);
    } catch (err) {
      msg.textContent = loginErrorText(err);
      button.disabled = false;
      button.textContent = 'Giriş';
      return;
    }
    await onDone();
  } },
  h('h1', {}, 'YDS Çalışma'),
  h('p', { class: 'soluk' }, 'E-posta ve şifreni yalnızca ilk açılışta soracağım.'),
  email, password, button, msg);
  mount(root, form);
  email.focus();
}
