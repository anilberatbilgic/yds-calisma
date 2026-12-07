// Gün ilerlemesi ve görev sonuç etiketleri.

function attemptsFor(task, attempts) {
  if (!task.baglanti) return [];
  return attempts?.[task.baglanti.tur]?.[task.baglanti.id] || [];
}

export function isTaskDone(task, dayResult, attempts) {
  if (dayResult?.tamamlanan?.includes(task.id)) return true;
  return attemptsFor(task, attempts).length > 0;
}

export function dayProgress(gun, dayResult, attempts) {
  const total = gun.gorevler.length;
  const done = gun.gorevler.filter((t) => isTaskDone(t, dayResult, attempts)).length;
  return { done, total };
}

export function latestResultLabel(task, attempts) {
  const list = attemptsFor(task, attempts);
  if (!list.length) return null;
  const s = list[list.length - 1].sonuc;
  return task.baglanti.tur === 'deneme' ? `Puan ${String(s.score).replace('.', ',')}` : `Sonuç ${s.correct}/${s.total}`;
}
