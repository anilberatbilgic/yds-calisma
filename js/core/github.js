// GitHub REST istemcisi. fetch dışarıdan verilir (testlerde sahte fetch kullanılır).

export class GitHubError extends Error {
  constructor(status, message) {
    super(message || `GitHub hatası (${status})`);
    this.name = 'GitHubError';
    this.status = status;
    this.kind = status === 0 ? 'network'
      : status === 401 || status === 403 ? 'auth'
      : status === 409 || status === 422 ? 'conflict'
      : status === 404 ? 'notfound'
      : 'other';
  }
}

export function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function fromBase64Utf8(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

// Yol bölümlerini ayrı ayrı kodlar (klasör ayraçları korunur).
function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

export function createGitHub({ owner, repo, branch = 'main', token, fetch, apiBase = 'https://api.github.com', timeoutMs = 15000 }) {
  const root = `${apiBase}/repos/${owner}/${repo}`;

  async function request(url, opts = {}) {
    let res;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      res = await fetch(url, {
        ...opts,
        signal: ctrl.signal,
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
    } catch (e) {
      throw new GitHubError(0, e && e.message);
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      // Kota aşımı geçici bir durumdur; izin hatası gibi gösterilmez.
      const limited = res.status === 429 || (res.status === 403 && res.headers?.get?.('x-ratelimit-remaining') === '0');
      throw new GitHubError(limited ? 0 : res.status, limited ? 'GitHub kotası doldu' : undefined);
    }
    return res.json();
  }

  return {
    async getTree() {
      const data = await request(`${root}/git/trees/${branch}?recursive=1`);
      return data.tree.filter((e) => e.type === 'blob').map(({ path, sha }) => ({ path, sha }));
    },
    async getBlobJSON(sha) {
      const data = await request(`${root}/git/blobs/${sha}`);
      return JSON.parse(fromBase64Utf8(data.content));
    },
    async getFileSha(path) {
      try {
        const data = await request(`${root}/contents/${encodePath(path)}?ref=${branch}`);
        return data.sha;
      } catch (e) {
        if (e.kind === 'notfound') return null;
        throw e;
      }
    },
    async putJSON(path, data, sha, message) {
      const body = { message, content: toBase64Utf8(JSON.stringify(data, null, 2)), branch };
      if (sha) body.sha = sha;
      const res = await request(`${root}/contents/${encodePath(path)}`, { method: 'PUT', body: JSON.stringify(body) });
      return { sha: res.content.sha };
    },
  };
}
