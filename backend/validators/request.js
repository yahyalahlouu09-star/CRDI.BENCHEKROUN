import center from '../../center.config.js';
import { LANGS, PERIODS, STATUSES } from '../models/AppointmentRequest.js';
import { normalizePhone, validator } from './common.js';
import { HttpError } from '../utils/httpError.js';

/** Examens acceptés : ceux publiés dans center.config.js + « other » (autre besoin). */
export const EXAM_IDS = [...center.exams.map((e) => e.id), 'other'];

/** Demande publique de rendez-vous. */
export function validateNewRequest(body) {
  const v = validator(body);

  // Pot de miel : champ invisible pour les humains, rempli par les robots.
  if (v.body.website !== undefined && v.body.website !== '') throw new HttpError(400, 'rejected');
  v.only(['exam', 'date', 'name', 'phone', 'note', 'lang', 'consent', 'prescription', 'website', 'submissionId', 'captchaToken']);

  v.oneOf('exam', EXAM_IDS, { required: true });
  const date = v.text('date', { required: true, max: 10 });
  if (date !== undefined) {
    if (!isRealDate(date)) v.fail('date', 'invalid');
    else {
      // Fuseau du centre ; un jour de marge pour les visiteurs dans un autre fuseau horaire.
      const today = todayIn(CENTER_TZ);
      if (date < shiftDate(today, -1) || date > shiftDate(today, MAX_DAYS_AHEAD + 1)) v.fail('date', 'out_of_range');
    }
  }
  v.text('name', { required: true, min: 2, max: 80 });
  const phone = v.text('phone', { required: true, max: 24 });
  if (phone !== undefined) {
    const normalized = normalizePhone(phone);
    if (normalized) v.out.phone = normalized;
    else v.fail('phone', 'invalid');
  }
  v.text('note', { max: 500, multiline: true });
  v.oneOf('lang', LANGS);
  if (v.body.consent !== true) v.fail('consent', 'required');
  if (v.body.prescription !== undefined && typeof v.body.prescription !== 'boolean') v.fail('prescription', 'invalid');
  else if (v.body.prescription === true) v.out.prescription = true;

  // Identifiant unique de soumission (généré par le navigateur) : un double clic ou un renvoi réseau
  // ne crée pas deux demandes.
  const sid = v.body.submissionId;
  if (sid !== undefined) {
    if (typeof sid === 'string' && UUID_RE.test(sid)) v.out.submissionId = sid.toLowerCase();
    else v.fail('submissionId', 'invalid');
  }
  const cap = v.body.captchaToken;
  if (cap !== undefined) {
    if (typeof cap === 'string' && cap.length > 0 && cap.length <= 2048) v.out.captchaToken = cap;
    else v.fail('captchaToken', 'invalid');
  }

  const out = v.done();
  out.lang ??= 'fr';
  return out;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Une demande peut viser une date jusqu'à 90 jours à l'avance (même règle que le formulaire). */
export const MAX_DAYS_AHEAD = 90;
const CENTER_TZ = 'Africa/Casablanca';

function isRealDate(s) {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
/** Date du jour (AAAA-MM-JJ) dans un fuseau donné. */
export function todayIn(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function shiftDate(s, days) {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Filtres de la liste d'administration (query string). */
export function validateListQuery(query) {
  const v = validator(query);
  v.only(['status', 'exam', 'period', 'q', 'from', 'to', 'page', 'limit']);
  v.oneOf('status', STATUSES);
  v.oneOf('exam', EXAM_IDS);
  v.oneOf('period', PERIODS);
  v.text('q', { max: 80 });
  for (const f of ['from', 'to']) {
    const d = v.text(f, { max: 10 });
    if (d !== undefined && (!DATE_RE.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`)))) v.fail(f, 'invalid');
  }
  const page = Number(v.body.page ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 10_000) v.fail('page', 'invalid');
  const limit = Number(v.body.limit ?? 25);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) v.fail('limit', 'invalid');
  const out = v.done();
  return { ...out, page, limit };
}

/** Mise à jour d'une demande par le secrétariat. */
export function validateRequestUpdate(body) {
  const v = validator(body);
  v.only(['status', 'staffNote']);
  v.oneOf('status', STATUSES);
  if (v.body.staffNote !== undefined) {
    if (v.body.staffNote === '' || v.body.staffNote === null) v.out.staffNote = null;
    else v.text('staffNote', { max: 2000, multiline: true });
  }
  const out = v.done();
  if (out.status === undefined && !('staffNote' in out)) throw new HttpError(400, 'validation', { _: 'empty' });
  return out;
}
