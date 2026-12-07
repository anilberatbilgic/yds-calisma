// Hash yönlendirici: '#/gun/2026-12-07?x=1' → { path: '/gun/:tarih', params, query }.

const routes = [];

export function route(pattern, handler) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ re, keys, handler });
}

export function navigate(hash) {
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
}

export function current() {
  const raw = location.hash.replace(/^#/, '') || '/takvim';
  const [path, qs = ''] = raw.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(qs)) };
}

export function dispatch() {
  const { path, query } = current();
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) {
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      return r.handler(params, query);
    }
  }
  location.hash = '#/takvim';
}

export function startRouter() {
  window.addEventListener('hashchange', dispatch);
  dispatch();
}
