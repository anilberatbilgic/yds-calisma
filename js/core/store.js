// Anahtar-değer deposu. Değerler JSON kopyası olarak saklanır.
// Arka uç: memoryBackend (testler) ya da idbBackend (tarayıcı, IndexedDB).

const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export function memoryBackend() {
  const map = new Map();
  return {
    async get(k) { return map.get(k); },
    async set(k, v) { map.set(k, v); },
    async del(k) { map.delete(k); },
    async allKeys() { return [...map.keys()]; },
  };
}

export function idbBackend(dbName = 'yds-calisma') {
  const dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  async function run(mode, fn) {
    const db = await dbp;
    return new Promise((resolve, reject) => {
      const tx = db.transaction('kv', mode);
      const req = fn(tx.objectStore('kv'));
      tx.oncomplete = () => resolve(req && req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
  return {
    get: (k) => run('readonly', (s) => s.get(k)),
    set: (k, v) => run('readwrite', (s) => s.put(v, k)),
    del: (k) => run('readwrite', (s) => s.delete(k)),
    allKeys: () => run('readonly', (s) => s.getAllKeys()),
  };
}

export function createStore(backend) {
  return {
    async get(key) { return copy(await backend.get(key)); },
    async set(key, value) { await backend.set(key, copy(value)); },
    async del(key) { await backend.del(key); },
    async keys(prefix = '') {
      return (await backend.allKeys()).filter((k) => String(k).startsWith(prefix)).sort();
    },
  };
}
