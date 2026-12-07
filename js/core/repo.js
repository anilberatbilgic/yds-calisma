// Açılışta (ve uygulama öne geldiğinde) buluttan (Supabase) içerik ve sonuçları çeker.
import { validateFile, validateLinks } from './validate.js';
import { mondayOf } from './dates.js';

const KEY = (path) => `file:${path}`;
const copy = (v) => JSON.parse(JSON.stringify(v));

export async function pullAll({ remote, store }) {
  const warnings = [];
  // Çekim sürerken biten bir gönderim, eski bulut kopyasıyla ezilmesin: başlangıçtaki yerel durumu not al.
  const before = {};
  for (const key of await store.keys('file:sonuclar/')) {
    const rec = await store.get(key);
    before[key] = `${rec?.sha}|${rec?.rev}|${rec?.dirty}`;
  }
  const changedLocally = (key, rec) => key in before && before[key] !== `${rec?.sha}|${rec?.rev}|${rec?.dirty}`;
  const failed = (e) => {
    warnings.push(e.kind === 'auth'
      ? 'Oturum kapandı; tekrar giriş yap.'
      : 'Sunucuya ulaşılamadı; telefondaki son veriler gösteriliyor.');
    return { warnings, error: e.kind || 'other' };
  };

  let list;
  try {
    list = await remote.list();
  } catch (e) {
    return failed(e);
  }

  const remoteContent = new Set();
  const need = [];
  const shaOf = {};
  for (const { path, sha } of list) {
    if (!path.endsWith('.json')) continue;
    const isContent = path.startsWith('icerik/');
    const isResult = path.startsWith('sonuclar/');
    if (!isContent && !isResult) continue;
    if (isContent) remoteContent.add(path);
    const local = await store.get(KEY(path));
    if (local && local.sha === sha) continue;
    if (isResult && local && (local.dirty || changedLocally(KEY(path), local))) continue;
    need.push(path);
    shaOf[path] = sha;
  }

  let rows = {};
  if (need.length) {
    try {
      rows = await remote.readMany(need);
    } catch (e) {
      return failed(e);
    }
  }

  for (const path of need) {
    const data = rows[path];
    if (data === undefined) continue; // listeyle okuma arasında silinmiş
    const isResult = path.startsWith('sonuclar/');
    if (!isResult) {
      const errs = validateFile(path, data);
      if (errs.length) {
        warnings.push(...errs.map((m) => `${path}: ${m}`));
        continue;
      }
    }
    const again = await store.get(KEY(path));
    if (isResult && again && (again.dirty || changedLocally(KEY(path), again))) continue;
    await store.set(KEY(path), { data, sha: shaOf[path], dirty: false, rev: again?.rev ?? 0, updatedAt: new Date().toISOString() });
  }

  // Buluttan kaldırılan içerik telefondan da kalkar (sonuçlara dokunulmaz).
  for (const key of await store.keys('file:icerik/')) {
    if (!remoteContent.has(key.slice(5))) await store.del(key);
  }

  const files = {};
  for (const key of await store.keys('file:icerik/')) files[key.slice(5)] = (await store.get(key)).data;
  warnings.push(...validateLinks(files));
  return { warnings };
}

export async function loadContent(store) {
  const content = { ayar: null, haftalar: {}, alistirmalar: {}, denemeler: {}, sozluk: [] };
  const weeks = [];
  for (const key of await store.keys('file:icerik/')) {
    const path = key.slice(5);
    const { data } = await store.get(key);
    if (path === 'icerik/ayar.json') content.ayar = data;
    else if (path.startsWith('icerik/haftalar/')) content.haftalar[data.hafta] = data;
    else if (path.startsWith('icerik/alistirmalar/')) content.alistirmalar[data.id] = data;
    else if (path.startsWith('icerik/denemeler/')) content.denemeler[data.id] = data;
    else if (path.startsWith('icerik/sozluk/')) weeks.push(data);
  }
  weeks.sort((a, b) => a.hafta.localeCompare(b.hafta));
  for (const w of weeks) content.sozluk.push(...w.kelimeler);
  return content;
}

export async function loadResult(store, path, fallback) {
  const rec = await store.get(KEY(path));
  return rec ? rec.data : copy(fallback);
}

export async function loadAttempts(store) {
  const out = { alistirma: {}, deneme: {} };
  for (const [prefix, bucket] of [['file:sonuclar/alistirmalar/', out.alistirma], ['file:sonuclar/denemeler/', out.deneme]]) {
    for (const key of await store.keys(prefix)) {
      const id = key.slice(prefix.length).replace(/\.json$/, '');
      const rec = await store.get(key);
      bucket[id] = rec?.data?.cozumler || [];
    }
  }
  return out;
}

export function dayOf(content, iso) {
  const week = content.haftalar[mondayOf(iso)];
  return week?.gunler.find((g) => g.tarih === iso) ?? null;
}

// Günlerin sonuçları: { 'YYYY-MM-DD': { tamamlanan, not, guncellendi } }
export async function loadDayResults(store) {
  const out = {};
  const prefix = 'file:sonuclar/gunler/';
  for (const key of await store.keys(prefix)) out[key.slice(prefix.length, -5)] = (await store.get(key)).data;
  return out;
}
