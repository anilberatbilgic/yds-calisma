// Açık / koyu tema. Yalnızca kullanıcının seçimi geçerlidir; telefonun ayarına bakılmaz.
// Seçim yoksa açık tema. Seçim bu cihaza özel olduğu için localStorage'da tutulur.
// meta theme-color üst şeridin rengidir: iPhone durum çubuğu simgeleri hep beyaz olduğundan iki temada da koyu/marka rengi.

const KEY = 'yds-tema';
const BAR = { acik: '#3b6ef5', koyu: '#0d121c' };

export function themeOf(saved) {
  return saved === 'koyu' ? 'koyu' : 'acik';
}

function readSaved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function currentTheme() {
  return themeOf(readSaved());
}

export function applyTheme(theme) {
  const t = themeOf(theme);
  document.documentElement.dataset.tema = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = BAR[t];
}

export function setTheme(theme) {
  try { localStorage.setItem(KEY, themeOf(theme)); } catch { /* yalnızca bu oturum */ }
  applyTheme(theme);
}

export function applySavedTheme() {
  applyTheme(currentTheme());
}
