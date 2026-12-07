// Tarih yardımcıları. Bütün tarihler 'YYYY-MM-DD' biçiminde ISO dizgesidir.
// "Bugün" her zaman İstanbul saatine göre hesaplanır; aritmetik UTC'de yapılır.

const ISTANBUL = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
});

const DAY_MS = 86400000;
const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export function todayISO(now = new Date()) {
  const parts = Object.fromEntries(ISTANBUL.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function toUTC(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(iso, n) {
  return fromUTC(toUTC(iso) + n * DAY_MS);
}

export function daysBetween(fromIso, toIso) {
  return Math.round((toUTC(toIso) - toUTC(fromIso)) / DAY_MS);
}

export function mondayOf(iso) {
  const dow = new Date(toUTC(iso)).getUTCDay(); // 0 = pazar
  return addDays(iso, dow === 0 ? -6 : 1 - dow);
}

export function weeksBetween(startIso, endIso) {
  const weeks = [];
  for (let mon = mondayOf(startIso); mon <= endIso; mon = addDays(mon, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(mon, i)));
  }
  return weeks;
}

export function weekdayTR(iso) {
  return WEEKDAYS[new Date(toUTC(iso)).getUTCDay()];
}

export function formatTR(iso) {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${weekdayTR(iso)}`;
}

export function isValidISO(iso) {
  return typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) && fromUTC(toUTC(iso)) === iso;
}
