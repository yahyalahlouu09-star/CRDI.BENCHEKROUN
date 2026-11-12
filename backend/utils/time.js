/** Fuseau du centre : les « jours » des filtres et statistiques sont ceux de Fès, pas ceux du serveur. */
export const TZ = 'Africa/Casablanca';

/** Décalage (minutes) du fuseau du centre à un instant donné. */
function offsetMinutes(date) {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((p) => p.type === 'timeZoneName')?.value; // ex. "GMT+01:00" ou "GMT"
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(part ?? '');
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}

/** Instant UTC correspondant à minuit (heure de Fès) pour une date « YYYY-MM-DD ». */
export function startOfDayInTz(ymd) {
  const utcMidnight = new Date(`${ymd}T00:00:00Z`);
  return new Date(utcMidnight.getTime() - offsetMinutes(utcMidnight) * 60_000);
}

/** Date « YYYY-MM-DD » (heure de Fès) d'un instant. */
export function ymdInTz(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function addDays(ymd, n) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
