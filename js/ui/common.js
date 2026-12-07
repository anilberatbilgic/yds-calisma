// Ekranların ortak parçaları.
import { h } from './dom.js';

export const DAY_TYPE_LABEL = { calisma: 'Çalışma günü', deneme: 'Deneme günü', dinlenme: 'Dinlenme', sinav: 'Sınav' };

export function donemOf(ayar, iso) {
  return ayar.donemler.find((d) => iso >= d.baslangic && iso <= d.bitis) || null;
}

export function warningsBox(warnings) {
  if (!warnings?.length) return null;
  return h('details', { class: 'kart uyari-kutu' },
    h('summary', { class: 'uyari' }, `${warnings.length} uyarı`),
    ...warnings.map((w) => h('p', { class: 'uyari' }, w)));
}

export function backLink(href, text) {
  return h('a', { href, class: 'geri' }, `← ${text}`);
}

export function fmtDuration(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return m ? `${m} dk ${s % 60} sn` : `${s} sn`;
}
