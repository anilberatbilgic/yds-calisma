// Açık / koyu tema. Kayıtlı seçim yoksa telefonun ayarı izlenir.
// Seçim bu cihaza özel bir tercih olduğu için localStorage'da tutulur.

const KEY = 'yds-tema';

export function effectiveTheme(saved, systemDark) {
  if (saved === 'acik' || saved === 'koyu') return saved;
  return systemDark ? 'koyu' : 'acik';
}

export function toggledTheme(saved, systemDark) {
  return effectiveTheme(saved, systemDark) === 'koyu' ? 'acik' : 'koyu';
}

function readSaved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

function apply(theme) {
  document.documentElement.dataset.tema = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'koyu' ? '#0f1420' : '#f6f7fb';
}

export function initTheme(button) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const render = () => {
    const theme = effectiveTheme(readSaved(), media.matches);
    apply(theme);
    if (button) {
      button.textContent = theme === 'koyu' ? '☀' : '☾';
      button.setAttribute('aria-label', theme === 'koyu' ? 'Açık temaya geç' : 'Koyu temaya geç');
    }
  };
  render();
  media.addEventListener?.('change', render);
  button?.addEventListener('click', () => {
    try { localStorage.setItem(KEY, toggledTheme(readSaved(), media.matches)); } catch { /* yalnızca bu oturum */ }
    render();
  });
}
