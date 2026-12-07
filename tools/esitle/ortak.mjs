// GitHub işlerinin ortak yardımcıları: Supabase'e gizli anahtarla REST isteği.
// Yeni gizli anahtarlar (sb_secret_...) yalnızca apikey başlığıyla gider; eski JWT anahtarlar ayrıca Authorization ister.

export function keyHeaders(key) {
  return { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) };
}

export async function rest(fetch, url, key, pathAndQuery, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    method,
    headers: { ...keyHeaders(key), Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body,
  });
  if (!res.ok) throw new Error(`Supabase ${method} ${pathAndQuery.split('?')[0]} → ${res.status}: ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export function envOrExit() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    console.error('SUPABASE_URL ve SUPABASE_SECRET_KEY ortam değişkenleri gerekli.');
    process.exit(2);
  }
  return { url, key };
}
