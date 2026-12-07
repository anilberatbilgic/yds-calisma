// Gönderim sırası. Her kayıt önce yerele (dirty: true) yazılır, sonra sırayla GitHub'a gönderilir.
// Yerel kayıt: file:<yol> → { data, sha, dirty, rev, updatedAt }

const KEY = (path) => `file:${path}`;

export function createSync({ store, github, debounceMs = 3000, now = () => new Date() }) {
  const dirty = new Set();
  const listeners = new Set();
  let state = 'saved';
  let timer = null;
  let interval = null;
  let running = null;
  let rerun = false;
  const cleanups = [];

  // Kayıt değişikliklerini sıraya sokar (okuma-yazma araya girmesin).
  let chain = Promise.resolve();
  function locked(fn) {
    const p = chain.then(fn);
    chain = p.catch(() => {});
    return p;
  }

  function status() {
    return { state, pending: dirty.size };
  }
  let last = JSON.stringify(status());
  function emit() {
    const s = status();
    const j = JSON.stringify(s);
    if (j === last) return;
    last = j;
    for (const cb of listeners) cb(s);
  }
  function setState(s) {
    state = s;
    emit();
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => { flush(); }, debounceMs);
  }

  async function save(path, data) {
    await locked(async () => {
      const rec = (await store.get(KEY(path))) || { sha: null, rev: 0 };
      rec.data = data;
      rec.dirty = true;
      rec.rev = (rec.rev || 0) + 1;
      rec.updatedAt = now().toISOString();
      await store.set(KEY(path), rec);
    });
    dirty.add(path);
    if (state === 'saved') state = 'pending';
    emit();
    schedule();
  }

  async function sendOne(path) {
    const rec = await store.get(KEY(path));
    if (!rec || !rec.dirty) {
      dirty.delete(path);
      return;
    }
    const sentRev = rec.rev;
    const message = `kayıt: ${path}`;
    let sha = rec.sha ?? (await github.getFileSha(path));
    let result;
    try {
      result = await github.putJSON(path, rec.data, sha, message);
    } catch (e) {
      if (e.kind !== 'conflict') throw e;
      sha = await github.getFileSha(path);
      result = await github.putJSON(path, rec.data, sha, message);
    }
    await locked(async () => {
      const cur = await store.get(KEY(path));
      cur.sha = result.sha;
      if (cur.rev === sentRev) cur.dirty = false;
      await store.set(KEY(path), cur);
      if (!cur.dirty) dirty.delete(path);
      else rerun = true;
    });
  }

  async function flushOnce() {
    let ok = true;
    for (const path of [...dirty]) {
      try {
        await sendOne(path);
      } catch (e) {
        if (e.kind === 'network' || e.kind === 'auth') {
          setState(e.kind === 'network' ? 'offline' : 'auth_error');
          return false;
        }
        // Tek bir dosyadaki sorun diğerlerini bekletmesin.
        ok = false;
        setState('pending');
      }
    }
    return ok;
  }

  function flush() {
    if (running) {
      rerun = true;
      return running;
    }
    running = (async () => {
      let ok = true;
      do {
        rerun = false;
        ok = await flushOnce();
      } while (ok && rerun);
      if (ok) setState(dirty.size === 0 ? 'saved' : 'pending');
    })().finally(() => { running = null; });
    return running;
  }

  async function start() {
    for (const key of await store.keys('file:')) {
      const rec = await store.get(key);
      if (rec && rec.dirty) dirty.add(key.slice(5));
    }
    if (dirty.size) state = 'pending';
    emit();
    const win = globalThis.window;
    const doc = globalThis.document;
    if (win && doc) {
      const onOnline = () => flush();
      // Öne gelince ve arka plana giderken (uygulama kapatılmadan önce) bekleyenleri gönder.
      const onVisibility = () => { if (dirty.size) flush(); };
      win.addEventListener('online', onOnline);
      win.addEventListener('pagehide', onVisibility);
      doc.addEventListener('visibilitychange', onVisibility);
      cleanups.push(() => win.removeEventListener('online', onOnline));
      cleanups.push(() => win.removeEventListener('pagehide', onVisibility));
      cleanups.push(() => doc.removeEventListener('visibilitychange', onVisibility));
      interval = setInterval(() => { if (dirty.size) flush(); }, 30000);
    }
  }

  function stop() {
    clearTimeout(timer);
    clearInterval(interval);
    for (const c of cleanups.splice(0)) c();
  }

  function onStatus(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  function reportAuthError() {
    setState('auth_error');
  }

  return { save, flush, status, onStatus, start, stop, reportAuthError };
}
