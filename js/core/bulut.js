// Supabase veri istemcisi. Dosya modelini korur: her satır bir yol (icerik/... ya da sonuclar/...) ve onun JSON'u.
// fetch ve giriş (auth) dışarıdan verilir; testlerde sahteleri kullanılır.

export class BulutError extends Error {
  constructor(status, message) {
    super(message || `Bulut hatası (${status})`);
    this.name = 'BulutError';
    this.status = status;
    // Sunucu çökmesi, kota ve bağlantı yokluğu geçicidir: "çevrimdışı" gibi davranılır, girişten atılmaz.
    this.kind = status === 0 || status === 429 || status >= 500 ? 'network'
      : status === 401 || status === 403 ? 'auth'
      : 'other';
  }
}

// fetch'i zaman aşımıyla çağırır; bağlantı hatası ve zaman aşımı BulutError(0) olur.
export async function fetchWithTimeout(fetch, url, opts, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal, cache: 'no-store' });
  } catch (e) {
    throw new BulutError(0, e && e.message);
  } finally {
    clearTimeout(timer);
  }
}

const CHUNK = 40;
const tableOf = (path) => (path.startsWith('icerik/') ? 'icerik' : 'sonuc');

export function createBulut({ url, key, fetch, auth, timeoutMs = 15000 }) {
  async function request(path, { method = 'GET', headers = {}, body } = {}) {
    const token = await auth.accessToken();
    const res = await fetchWithTimeout(fetch, `${url}/rest/v1/${path}`, {
      method,
      body,
      headers: {
        apikey: key,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
    }, timeoutMs);
    if (!res.ok) throw new BulutError(res.status);
    return res.json();
  }

  return {
    async list() {
      const uid = await auth.userId();
      const [content, results] = await Promise.all([
        request('icerik?select=yol,surum'),
        request(`sonuc?select=yol,surum&kullanici=eq.${encodeURIComponent(uid)}`),
      ]);
      return [...content, ...results].map((r) => ({ path: r.yol, sha: r.surum }));
    },

    async readMany(paths) {
      const out = {};
      if (!paths.length) return out;
      const uid = await auth.userId();
      for (const table of ['icerik', 'sonuc']) {
        const mine = paths.filter((p) => tableOf(p) === table);
        for (let i = 0; i < mine.length; i += CHUNK) {
          const list = mine.slice(i, i + CHUNK).map((p) => `"${p}"`).join(',');
          const owner = table === 'sonuc' ? `&kullanici=eq.${encodeURIComponent(uid)}` : '';
          const rows = await request(`${table}?select=yol,veri${owner}&yol=in.(${encodeURIComponent(list)})`);
          for (const r of rows) out[r.yol] = r.veri;
        }
      }
      return out;
    },

    async write(path, data) {
      const uid = await auth.userId();
      const rows = await request('sonuc?on_conflict=kullanici,yol', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify([{ kullanici: uid, yol: path, veri: data }]),
      });
      return { sha: rows[0].surum };
    },
  };
}
