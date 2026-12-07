// Geri sayan süre ve soru başına harcanan süre. Süre bitince eksiye sayar.

export function createTimer({ limitSec, now = () => Date.now() }) {
  const start = now();
  const per = {};
  let current = null;
  let currentStart = start;
  const elapsed = () => Math.floor((now() - start) / 1000);
  return {
    elapsed,
    remaining: () => limitSec - elapsed(),
    overtime: () => Math.max(0, elapsed() - limitSec),
    switchQuestion(qid) {
      const t = now();
      if (current !== null) per[current] = (per[current] || 0) + (t - currentStart);
      current = qid;
      currentStart = t;
    },
    perQuestion() {
      const out = { ...per };
      if (current !== null) out[current] = (out[current] || 0) + (now() - currentStart);
      return Object.fromEntries(Object.entries(out).map(([k, ms]) => [k, Math.round(ms / 1000)]));
    },
  };
}

export function formatClock(sec) {
  const sign = sec < 0 ? '-' : '';
  const a = Math.abs(sec);
  return `${sign}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
}
