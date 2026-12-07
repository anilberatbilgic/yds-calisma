// Puanlama. YDS'de yanlış doğruyu götürmez; puan = doğru × 1,25.

export function scoreFromCorrect(n) {
  return n * 1.25;
}

export function gradeExercise(set, answers) {
  const items = set.sorular.map((q) => {
    const given = answers[q.id] ?? null;
    return { qid: q.id, given, key: q.dogru, isCorrect: given === q.dogru };
  });
  const correct = items.filter((x) => x.isCorrect).length;
  const blank = items.filter((x) => x.given === null).length;
  return { correct, wrong: items.length - correct - blank, blank, total: items.length, items };
}

export function gradeExam(deneme, answers) {
  const key = deneme.anahtar.split('');
  const sectionOf = (no) => deneme.bolumler.find((b) => no >= b.ilk && no <= b.son)?.ad ?? '';
  const items = key.map((k, i) => {
    const given = answers[i] ?? null;
    return { no: i + 1, given, key: k, isCorrect: given === k, section: sectionOf(i + 1) };
  });
  const sections = deneme.bolumler.map((b) => {
    const part = items.filter((x) => x.no >= b.ilk && x.no <= b.son);
    const correct = part.filter((x) => x.isCorrect).length;
    const blank = part.filter((x) => x.given === null).length;
    return { ad: b.ad, ilk: b.ilk, son: b.son, correct, wrong: part.length - correct - blank, blank };
  });
  const correct = items.filter((x) => x.isCorrect).length;
  const blank = items.filter((x) => x.given === null).length;
  return { correct, wrong: items.length - correct - blank, blank, score: scoreFromCorrect(correct), sections, items };
}

// Hedef puana ulaşmak için gereken ek doğru sayısı (90 puan = 72 doğru).
export function correctNeeded(targetScore, correct) {
  return Math.max(0, Math.ceil(targetScore / 1.25) - correct);
}
