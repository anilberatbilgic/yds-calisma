// Sözlük: haftalık kelimeler + arkadaşın eklediği kelimeler, "biliyorum" işaretleri ve arama.
// Karşılaştırmada büyük/küçük harf ve I/ı/İ/i farkı yok sayılır (İngilizce kelimeler Türkçe klavyeyle aranabilsin).

export function norm(s) {
  return String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').trim();
}

export function mergeDictionary(contentWords, userDict) {
  const known = new Set((userDict?.biliyorum || []).map(norm));
  const out = [];
  const seen = new Set();
  for (const w of contentWords) {
    if (seen.has(norm(w.kelime))) continue;
    seen.add(norm(w.kelime));
    out.push({ kelime: w.kelime, anlam: w.anlam, ornek: w.ornek || '', kaynak: 'hafta', biliyorum: known.has(norm(w.kelime)) });
  }
  for (const w of userDict?.eklenen || []) {
    if (seen.has(norm(w.kelime))) continue;
    seen.add(norm(w.kelime));
    out.push({ kelime: w.kelime, anlam: w.anlam, ornek: w.ornek || '', kaynak: 'ben', biliyorum: known.has(norm(w.kelime)) });
  }
  return out;
}

export function searchWords(list, query) {
  const q = norm(query);
  if (!q) return list;
  return list.filter((w) => norm(w.kelime).includes(q) || norm(w.anlam).includes(q));
}
