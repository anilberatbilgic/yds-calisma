// Supabase girişi: e-posta ve şifreyle oturum açar, oturumu telefonda saklar, süresi dolmadan yeniler.
// Oturum: store 'oturum' → { access_token, refresh_token, expires_at (sn), user_id, rol, email, ad }
import { BulutError, fetchWithTimeout } from './bulut.js';

const KEY = 'oturum';
const MARGIN_S = 60;

export function createAuth({ url, key, fetch, store, now = () => Date.now(), timeoutMs = 15000 }) {
  let refreshing = null;

  async function call(path, { method = 'POST', body, token } = {}) {
    const res = await fetchWithTimeout(fetch, `${url}${path}`, {
      method,
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        apikey: key,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }, timeoutMs);
    if (!res.ok) throw new BulutError(res.status);
    return res.json();
  }

  const expiresAt = (tok) => tok.expires_at ?? Math.floor(now() / 1000) + tok.expires_in;

  async function refresh(session) {
    let tok;
    try {
      tok = await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: session.refresh_token } });
    } catch (e) {
      // Geçersiz ya da kullanılmış yenileme anahtarı: oturum kapanmıştır, yeniden giriş gerekir.
      if (e.status === 400 || e.status === 401) throw new BulutError(401, 'Oturum kapandı');
      throw e;
    }
    const next = { ...session, access_token: tok.access_token, refresh_token: tok.refresh_token, expires_at: expiresAt(tok) };
    await store.set(KEY, next);
    return next.access_token;
  }

  return {
    async signIn(email, password) {
      const tok = await call('/auth/v1/token?grant_type=password', { body: { email, password } });
      const rows = await call(`/rest/v1/profil?select=rol,ad&id=eq.${encodeURIComponent(tok.user.id)}`, { method: 'GET', token: tok.access_token });
      if (!rows.length) throw new BulutError(403, 'Bu hesap uygulamaya tanımlı değil');
      const session = {
        access_token: tok.access_token,
        refresh_token: tok.refresh_token,
        expires_at: expiresAt(tok),
        user_id: tok.user.id,
        rol: rows[0].rol,
        email: tok.user.email ?? String(email).trim().toLowerCase(),
        ad: rows[0].ad ?? null,
      };
      await store.set(KEY, session);
      return { userId: session.user_id, rol: session.rol };
    },

    async signOut() {
      await store.del(KEY);
    },

    async hasSession() {
      return !!(await store.get(KEY));
    },

    async userId() {
      return (await store.get(KEY))?.user_id ?? null;
    },

    async rol() {
      return (await store.get(KEY))?.rol ?? null;
    },

    async profile() {
      const s = await store.get(KEY);
      if (!s) return null;
      return { userId: s.user_id, email: s.email ?? null, ad: s.ad ?? null, rol: s.rol };
    },

    // Eski sürümde açılmış oturumlarda e-posta ve ad yok: bir kez sorup oturuma yazar. Ağ yoksa sessizce vazgeçer.
    async completeProfile() {
      const s = await store.get(KEY);
      if (!s || (s.email !== undefined && s.ad !== undefined)) return false;
      try {
        const token = await this.accessToken();
        const user = await call('/auth/v1/user', { method: 'GET', token });
        const rows = await call(`/rest/v1/profil?select=rol,ad&id=eq.${encodeURIComponent(s.user_id)}`, { method: 'GET', token });
        const now = (await store.get(KEY)) || s;
        await store.set(KEY, { ...now, email: user.email ?? null, ad: rows[0]?.ad ?? null });
        return true;
      } catch {
        return false;
      }
    },

    async accessToken() {
      const session = await store.get(KEY);
      if (!session) throw new BulutError(401, 'Oturum yok');
      if (session.expires_at - MARGIN_S > now() / 1000) return session.access_token;
      // Aynı anda gelen istekler tek bir yenilemeyi bekler (yenileme anahtarı bir kez kullanılabilir).
      if (!refreshing) refreshing = refresh(session).finally(() => { refreshing = null; });
      return refreshing;
    },
  };
}
