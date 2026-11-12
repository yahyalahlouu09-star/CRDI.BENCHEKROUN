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

  v.oneOf('exam', EXAM_IDS, { required: true });
  v.oneOf('period', PERIODS, { required: true });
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

  const out = v.done();
  out.lang ??= 'fr';
  return out;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Filtres de la liste d'administration (query string). */
export function validateListQuery(query) {
  const v = validator(query);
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
  v.oneOf('status', STATUSES);
  if (v.body.staffNote !== undefined) {
    if (v.body.staffNote === '' || v.body.staffNote === null) v.out.staffNote = null;
    else v.text('staffNote', { max: 2000, multiline: true });
  }
  const out = v.done();
  if (out.status === undefined && !('staffNote' in out)) throw new HttpError(400, 'validation', { _: 'empty' });
  return out;
}
