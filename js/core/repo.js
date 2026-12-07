// Açılışta (ve uygulama öne geldiğinde) gizli depodan içerik ve sonuçları çeker.
import { validateFile, validateLinks } from './validate.js';
import { mondayOf } from './dates.js';

const KEY = (path) => `file:${path}`;
const copy = (v) => JSON.parse(JSON.stringify(v));

export async function pullAll({ github, store }) {
  const warnings = [];
  // Çekim sürerken biten bir gönderim, eski depo kopyasıyla ezilmesin: başlangıçtaki yerel durumu not al.
  const before = {};
  for (const key of await store.keys('file:sonuclar/')) {
    const rec = await store.get(key);
    before[key] = `${rec?.sha}|${rec?.rev}|${rec?.dirty}`;
  }
  const changedLocally = (key, rec) => key in before && before[key] !== `${rec?.sha}|${rec?.rev}|${rec?.dirty}`;
  let tree;
  try {
    tree = await github.getTree();
  } catch (e) {
    warnings.push(e.kind === 'auth'
      ? 'Bağlantı izni geçersiz, Anıl\'a haber ver.'
      : 'Depoya ulaşılamadı; telefondaki son veriler gösteriliyor.');
    return { warnings, error: e.kind || 'other' };
  }

  const remoteContent = new Set();
  for (const { path, sha } of tree) {
    if (!path.endsWith('.json')) continue;
    const isContent = path.startsWith('icerik/');
    const isResult = path.startsWith('sonuclar/');
    if (!isContent && !isResult) continue;
    if (isContent) remoteContent.add(path);
    const local = await store.get(KEY(path));
    if (local && local.sha === sha) continue;
    if (isResult && local && (local.dirty || changedLocally(KEY(path), local))) continue;

    let data;
    try {
      data = await github.getBlobJSON(sha);
    } catch (e) {
      if (e && e.kind) {
        warnings.push('Depodan dosya alınamadı; telefondaki son veriler gösteriliyor.');
        return { warnings, error: e.kind };
      }
      warnings.push(`${path}: JSON okunamadı`);
      continue;
    }
    if (isContent) {
      const errs = validateFile(path, data);
      if (errs.length) {
        warnings.push(...errs.map((m) => `${path}: ${m}`));
        continue;
      }
    }
    const again = await store.get(KEY(path));
    if (isResult && again && (again.dirty || changedLocally(KEY(path), again))) continue;
    await store.set(KEY(path), { data, sha, dirty: false, rev: again?.rev ?? 0, updatedAt: new Date().toISOString() });
  }

  // Depodan kaldırılan içerik dosyaları telefondan da kalkar (sonuçlara dokunulmaz).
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
