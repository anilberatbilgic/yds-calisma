// Küçük SVG grafikleri (saf: SVG dizgesi döndürür). Renkler CSS değişkenlerinden gelir, iki temada da çalışır:
// --grafik (seri rengi), --grafik-iz (boş iz), --cizgi (ızgara), --soluk ve --yazi (metin), --kart (nokta halkası).
// Tek seri: açıklama kutusu yok, başlık neyi gösterdiğini söyler. Her işaretin <title>'ı dokunma/üzerine gelme bilgisidir.

const W = 320;
const r1 = (x) => Math.round(x * 10) / 10;

export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// YDS puanları çeyrek puanlıdır (81,25): iki basamağa kadar, gereksiz sıfırsız.
export function fmtNum(v) {
  return String(Math.round(v * 100) / 100).replace('.', ',');
}

function withUnit(v, unit = '') {
  return unit === '%' ? `%${fmtNum(v)}` : `${fmtNum(v)}${unit}`;
}

function svg(h, label, body) {
  return `<svg class="grafik" viewBox="0 0 ${W} ${h}" width="100%" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}

// Yatay çubuk: taban ucu düz, veri ucu 4px yuvarlak.
function hbar(x, y, w, h) {
  const r = Math.min(4, w, h / 2);
  return `M${r1(x)},${r1(y)}H${r1(x + w - r)}A${r},${r} 0 0 1 ${r1(x + w)},${r1(y + r)}V${r1(y + h - r)}A${r},${r} 0 0 1 ${r1(x + w - r)},${r1(y + h)}H${r1(x)}Z`;
}

// Dikey sütun: alt düz, üst 4px yuvarlak.
function vbar(x, base, w, h) {
  const r = Math.min(4, h, w / 2);
  return `M${r1(x)},${r1(base)}V${r1(base - h + r)}A${r},${r} 0 0 1 ${r1(x + r)},${r1(base - h)}H${r1(x + w - r)}A${r},${r} 0 0 1 ${r1(x + w)},${r1(base - h + r)}V${r1(base)}Z`;
}

// items: [{ label, value, max, ref?, text? }] — her satırda üstte ad, altta çubuk, sağda değer.
export function barChart({ items, unit = '', label = '' }) {
  if (!items?.length) return '';
  const rowH = 40;
  const barH = 10;
  const plotW = W - 58;
  const rows = items.map((it, i) => {
    const max = it.max > 0 ? it.max : 1;
    const sx = (v) => Math.max(0, Math.min(1, v / max)) * plotW;
    const y = i * rowH + 20;
    const text = it.text ?? withUnit(it.value, unit);
    const w = sx(it.value);
    const bar = w > 0 ? `<path class="bar" d="${hbar(0, y, w, barH)}"/>` : '';
    const ref = it.ref != null ? `<line class="ref" x1="${r1(sx(it.ref))}" x2="${r1(sx(it.ref))}" y1="${y - 3}" y2="${y + barH + 3}"/>` : '';
    return `<g><title>${esc(it.label)}: ${esc(text)}</title>`
      + `<text class="etiket" x="0" y="${i * rowH + 13}">${esc(it.label)}</text>`
      + `<rect class="iz" x="0" y="${y}" width="${plotW}" height="${barH}" rx="2"/>`
      + `${bar}${ref}`
      + `<text class="deger" x="${W}" y="${y + barH - 1}" text-anchor="end">${esc(text)}</text></g>`;
  });
  return svg(items.length * rowH, label, rows.join(''));
}

// points: [{ label, value }] — eşit aralıklı noktalar, ref yatay hedef çizgisi; yalnızca son değer yazılır.
export function lineChart({ points, min, max, ref, unit = '', label = '' }) {
  if (!points?.length) return '';
  const H = 170;
  const padL = 30; const padR = 40; const padT = 12; const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const span = max - min || 1;
  const n = points.length;
  const x = (i) => (n === 1 ? padL + plotW / 2 : padL + (i * plotW) / (n - 1));
  const y = (v) => padT + (1 - Math.max(0, Math.min(1, (v - min) / span))) * plotH;
  const tick = (v, cls) => `<line class="${cls}" x1="${padL}" x2="${padL + plotW}" y1="${r1(y(v))}" y2="${r1(y(v))}"/>`
    + `<text class="eksen" x="${padL - 6}" y="${r1(y(v) + 4)}" text-anchor="end">${esc(fmtNum(v))}</text>`;
  let body = tick(min, 'izgara') + tick(max, 'izgara');
  if (ref != null) body += tick(ref, 'ref');
  if (n > 1) body += `<polyline class="seri" points="${points.map((p, i) => `${r1(x(i))},${r1(y(p.value))}`).join(' ')}"/>`;
  body += points.map((p, i) => `<g><title>${esc(p.label)}: ${esc(withUnit(p.value, unit))}</title>`
    + `<rect x="${r1(x(i) - 12)}" y="${r1(y(p.value) - 12)}" width="24" height="24" fill="transparent"/>`
    + `<circle class="nokta" cx="${r1(x(i))}" cy="${r1(y(p.value))}" r="4"/></g>`).join('');
  const last = points[n - 1];
  body += `<text class="deger" x="${r1(x(n - 1) + 9)}" y="${r1(y(last.value) + 4)}">${esc(withUnit(last.value, unit))}</text>`;
  body += `<text class="eksen" x="${r1(x(0))}" y="${H - 6}" text-anchor="${n === 1 ? 'middle' : 'start'}">${esc(points[0].label)}</text>`;
  if (n > 1) body += `<text class="eksen" x="${r1(x(n - 1))}" y="${H - 6}" text-anchor="end">${esc(last.label)}</text>`;
  return svg(H, label, body);
}

// items: [{ label, value, text? }] — haftalar gibi sıralı sütunlar; yalnızca son sütunun değeri yazılır.
export function columnChart({ items, max, unit = '', label = '' }) {
  if (!items?.length) return '';
  const H = 130;
  const padL = 34; const padT = 20; const padB = 22;
  const plotW = W - padL - 4;
  const plotH = H - padT - padB;
  const base = padT + plotH;
  const slot = plotW / items.length;
  const bw = Math.max(2, Math.min(18, slot - 2));
  const m = max > 0 ? max : 1;
  const hOf = (v) => Math.max(0, Math.min(1, v / m)) * plotH;
  let body = `<line class="izgara" x1="${padL}" x2="${W - 4}" y1="${padT}" y2="${padT}"/>`
    + `<text class="eksen" x="${padL - 6}" y="${padT + 4}" text-anchor="end">${esc(withUnit(max, unit))}</text>`
    + `<line class="izgara" x1="${padL}" x2="${W - 4}" y1="${base}" y2="${base}"/>`
    + `<text class="eksen" x="${padL - 6}" y="${base + 4}" text-anchor="end">${esc(withUnit(0, unit))}</text>`;
  items.forEach((it, i) => {
    const x = padL + i * slot + (slot - bw) / 2;
    const h = hOf(it.value);
    const text = it.text ?? withUnit(it.value, unit);
    body += `<g><title>${esc(it.label)}: ${esc(text)}</title>`
      + `<rect x="${r1(padL + i * slot)}" y="${padT}" width="${r1(slot)}" height="${plotH}" fill="transparent"/>`
      + (h > 0 ? `<path class="bar" d="${vbar(x, base, bw, h)}"/>` : '')
      + '</g>';
  });
  const li = items.length - 1;
  const lx = padL + li * slot + slot / 2;
  const lastText = items[li].text ?? withUnit(items[li].value, unit);
  body += `<text class="deger" x="${r1(Math.min(lx, W - 4))}" y="${r1(base - hOf(items[li].value) - 5)}" text-anchor="${lx > W - 24 ? 'end' : 'middle'}">${esc(lastText)}</text>`;
  body += `<text class="eksen" x="${r1(padL + slot / 2)}" y="${H - 6}" text-anchor="start">${esc(items[0].label)}</text>`;
  if (li > 0) body += `<text class="eksen" x="${W - 4}" y="${H - 6}" text-anchor="end">${esc(items[li].label)}</text>`;
  return svg(H, label, body);
}
