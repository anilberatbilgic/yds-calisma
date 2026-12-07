// Hata defteri kayıtları: yanlış ve boş sorulardan üretilir, mevcut defterle birleştirilir.

export function errorsFromExercise(set, gradeResult, dateIso) {
  return gradeResult.items.filter((x) => !x.isCorrect).map((x) => ({
    id: `alistirma:${set.id}:${x.qid}`,
    kaynak: 'alistirma',
    refId: set.id,
    soru: x.qid,
    tip: set.tip,
    verilen: x.given,
    dogru: x.key,
    tarih: dateIso,
    not: '',
    ogrendim: false,
  }));
}

export function errorsFromExam(deneme, examResult, dateIso) {
  return examResult.items.filter((x) => !x.isCorrect).map((x) => ({
    id: `deneme:${deneme.id}:${x.no}`,
    kaynak: 'deneme',
    refId: deneme.id,
    soru: x.no,
    tip: x.section,
    verilen: x.given,
    dogru: x.key,
    tarih: dateIso,
    not: '',
    ogrendim: false,
  }));
}

// Aynı kayıt yeniden gelirse: cevap ve tarih güncellenir, "öğrendim" kalkar, not korunur.
export function mergeErrors(existing, incoming) {
  const byId = new Map(existing.map((e) => [e.id, { ...e }]));
  for (const e of incoming) {
    const old = byId.get(e.id);
    byId.set(e.id, old ? { ...old, verilen: e.verilen, dogru: e.dogru, tarih: e.tarih, ogrendim: false } : { ...e });
  }
  return [...byId.values()];
}
