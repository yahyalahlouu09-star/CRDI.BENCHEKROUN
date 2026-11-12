/**
 * Normalise un numéro au format international « +212… » — même règle que le serveur
 * (backend/validators/common.js). Retourne null si invalide.
 */
export function normalizePhone(input) {
  const raw = String(input ?? '').trim();
  if (!/^[+\d\s().\-/]{6,24}$/.test(raw)) return null;
  let digits = raw.replace(/[^\d+]/g, '');
  if (digits.indexOf('+') > 0) return null;
  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  else if (/^0[5-7]\d{8}$/.test(digits)) digits = `212${digits.slice(1)}`;
  else return null;
  if (digits.startsWith('2120')) digits = `212${digits.slice(4)}`;
  if (digits.startsWith('212') && !/^212[5-7]\d{8}$/.test(digits)) return null;
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  return `+${digits}`;
}
