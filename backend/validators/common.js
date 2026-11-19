import { HttpError } from '../utils/httpError.js';

/**
 * Petits validateurs explicites. Règle d'or : un champ attendu comme texte DOIT être une chaîne —
 * un objet ou un tableau (tentative d'injection `{ "$gt": "" }`) est rejeté.
 */

// Caractères de contrôle (sauf saut de ligne/tabulation) et caractères invisibles de direction.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g;

export function cleanText(value, { multiline = false } = {}) {
  let s = value.normalize('NFC').replace(CONTROL, '');
  s = multiline ? s.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
  return s.trim();
}

/** Accumulateur d'erreurs par champ ; `done()` lève une 400 si au moins une erreur. */
export function validator(input) {
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const errors = {};
  const out = {};

  const api = {
    body,
    out,
    fail(field, code) {
      errors[field] ??= code;
      return api;
    },
    /** Texte : `required`, `min`, `max`, `multiline`. Retourne la valeur nettoyée ou undefined. */
    text(field, { required = false, min = 0, max = 200, multiline = false } = {}) {
      const v = body[field];
      if (v === undefined || v === null || v === '') {
        if (required) api.fail(field, 'required');
        return undefined;
      }
      if (typeof v !== 'string') return void api.fail(field, 'type');
      const s = cleanText(v, { multiline });
      if (!s) {
        if (required) api.fail(field, 'required');
        return undefined;
      }
      if (s.length < min) return void api.fail(field, 'too_short');
      if (s.length > max) return void api.fail(field, 'too_long');
      out[field] = s;
      return s;
    },
    oneOf(field, allowed, { required = false } = {}) {
      const v = body[field];
      if (v === undefined || v === null || v === '') {
        if (required) api.fail(field, 'required');
        return undefined;
      }
      if (typeof v !== 'string' || !allowed.includes(v)) return void api.fail(field, 'invalid');
      out[field] = v;
      return v;
    },
    bool(field, { required = false } = {}) {
      const v = body[field];
      if (v === undefined) {
        if (required) api.fail(field, 'required');
        return undefined;
      }
      if (typeof v !== 'boolean') return void api.fail(field, 'type');
      out[field] = v;
      return v;
    },
    /** Rejette toute propriété non prévue (mass assignment, champs parasites). */
    only(allowed) {
      for (const k of Object.keys(body)) if (!allowed.includes(k)) api.fail(k.slice(0, 40), 'unexpected');
      return api;
    },
    done() {
      if (Object.keys(errors).length) throw new HttpError(400, 'validation', errors);
      return out;
    },
  };
  return api;
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
export const isEmail = (s) => typeof s === 'string' && s.length <= 254 && EMAIL_RE.test(s);

/**
 * Normalise un numéro de téléphone au format international « +XXXXXXXX ».
 * Accepte les formats marocains usuels (06…, 05…, 07…, 00212…, +212…) et les numéros étrangers en +/00.
 * Retourne null si le numéro est invalide.
 */
export function normalizePhone(input) {
  if (typeof input !== 'string') return null;
  const raw = input.trim();
  if (!/^[+\d\s().\-/]{6,24}$/.test(raw)) return null;
  let digits = raw.replace(/[^\d+]/g, '');
  if (digits.indexOf('+') > 0) return null;
  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  else if (/^0[5-7]\d{8}$/.test(digits)) digits = `212${digits.slice(1)}`;
  else return null;
  if (digits.startsWith('2120')) digits = `212${digits.slice(4)}`; // +212 0 6… → +212 6…
  if (digits.startsWith('212') && !/^212[5-7]\d{8}$/.test(digits)) return null;
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  return `+${digits}`;
}
