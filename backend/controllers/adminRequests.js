import mongoose from 'mongoose';
import AppointmentRequest, { STATUSES } from '../models/AppointmentRequest.js';
import Prescription from '../models/Prescription.js';
import { validateListQuery, validateRequestUpdate, EXAM_IDS } from '../validators/request.js';
import { normalizePhone } from '../validators/common.js';
import { decrypt, encrypt, hmac } from '../utils/crypto.js';
import { audit } from '../utils/audit.js';
import { HttpError } from '../utils/httpError.js';
import { TZ, addDays, startOfDayInTz, ymdInTz } from '../utils/time.js';

const REF_RE = /^BK-[2-9A-HJ-NP-Z]{6}$/;
const NAME_SEARCH_CAP = 2000;

function serialize(doc, { full = false } = {}) {
  const base = {
    id: doc._id.toString(),
    ref: doc.ref,
    exam: doc.exam,
    date: doc.date ?? null,
    period: doc.period ?? null,
    lang: doc.lang,
    status: doc.status,
    name: decrypt(doc.nameEnc),
    phone: decrypt(doc.phoneEnc),
    createdAt: doc.createdAt,
    statusChangedAt: doc.statusChangedAt,
    hasNote: Boolean(doc.noteEnc),
    hasPrescription: Boolean(doc.hasPrescription),
  };
  if (!full) return base;
  return {
    ...base,
    note: decrypt(doc.noteEnc),
    staffNote: decrypt(doc.staffNoteEnc),
    handledBy: doc.handledBy ? { name: doc.handledBy.name, email: doc.handledBy.email } : null,
    expiresAt: doc.expiresAt,
  };
}

const normalizeForSearch = (s) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ًͯ-ٟ]/g, '') // accents latins + voyelles courtes arabes
    .toLowerCase();

async function findDoc(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id)) throw new HttpError(404, 'not_found');
  const doc = await AppointmentRequest.findById(id).populate('handledBy', 'name email');
  if (!doc) throw new HttpError(404, 'not_found');
  return doc;
}

/** GET /api/admin/requests — liste filtrée et paginée. */
export async function listRequests(req, res) {
  const q = validateListQuery(req.query);
  const filter = {};
  if (q.status) filter.status = q.status;
  if (q.exam) filter.exam = q.exam;
  if (q.period) filter.period = q.period;
  if (q.from || q.to) {
    const range = {};
    if (q.from) range.$gte = startOfDayInTz(q.from);
    if (q.to) range.$lt = startOfDayInTz(addDays(q.to, 1));
    filter.createdAt = mongoose.trusted(range);
  }

  // Les noms et téléphones sont chiffrés : recherche exacte par référence ou par téléphone (empreinte HMAC),
  // sinon recherche par nom après déchiffrement d'un ensemble borné.
  let nameQuery = null;
  if (q.q) {
    const upper = q.q.toUpperCase().replace(/\s+/g, '');
    const phone = normalizePhone(q.q);
    if (REF_RE.test(upper)) filter.ref = upper;
    else if (phone) filter.phoneHash = hmac(phone);
    else nameQuery = normalizeForSearch(q.q);
  }

  const skip = (q.page - 1) * q.limit;
  let items;
  let total;
  if (nameQuery) {
    const docs = await AppointmentRequest.find(filter).sort({ createdAt: -1 }).limit(NAME_SEARCH_CAP).lean();
    const matches = docs.filter((d) => normalizeForSearch(decrypt(d.nameEnc)).includes(nameQuery));
    total = matches.length;
    items = matches.slice(skip, skip + q.limit).map((d) => serialize(d));
  } else {
    [total, items] = await Promise.all([
      AppointmentRequest.countDocuments(filter),
      AppointmentRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(q.limit).lean(),
    ]);
    items = items.map((d) => serialize(d));
  }
  res.json({ items, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
}

/** Métadonnées de l'ordonnance (jamais son contenu) pour la fiche d'une demande. */
async function prescriptionInfo(doc) {
  if (!doc.hasPrescription) return null;
  const p = await Prescription.findOne({ request: doc._id }).lean();
  if (!p) return null;
  return { name: decrypt(p.originalNameEnc), mime: p.mime, size: p.size, uploadedAt: p.createdAt, expiresAt: p.expiresAt };
}

/** GET /api/admin/requests/:id */
export async function getRequest(req, res) {
  const doc = await findDoc(req.params.id);
  res.json({ item: { ...serialize(doc, { full: true }), prescription: await prescriptionInfo(doc) } });
}

/** PATCH /api/admin/requests/:id — statut et/ou note interne. */
export async function updateRequest(req, res) {
  const changes = validateRequestUpdate(req.body);
  const doc = await findDoc(req.params.id);
  const before = doc.status;

  if (changes.status && changes.status !== doc.status) {
    doc.status = changes.status;
    doc.statusChangedAt = new Date();
    doc.handledBy = req.user._id;
  }
  if ('staffNote' in changes) doc.staffNoteEnc = encrypt(changes.staffNote);
  await doc.save();
  await doc.populate('handledBy', 'name email');

  if (changes.status && changes.status !== before) {
    await audit(req, 'request_status', { target: doc.ref, meta: { from: before, to: changes.status } });
  }
  if ('staffNote' in changes) await audit(req, 'request_note', { target: doc.ref });
  res.json({ item: { ...serialize(doc, { full: true }), prescription: await prescriptionInfo(doc) } });
}

/** DELETE /api/admin/requests/:id — suppression définitive (administrateur uniquement). */
export async function deleteRequest(req, res) {
  const doc = await findDoc(req.params.id);
  await Prescription.deleteOne({ request: doc._id }); // l'ordonnance disparaît avec la demande
  await doc.deleteOne();
  await audit(req, 'request_deleted', { target: doc.ref });
  res.status(204).end();
}

/** GET /api/admin/stats — tableau de bord. */
export async function stats(_req, res) {
  const today = ymdInTz();
  const since14 = startOfDayInTz(addDays(today, -13));
  const monthStart = startOfDayInTz(`${today.slice(0, 7)}-01`);
  const [year, month] = today.slice(0, 7).split('-').map(Number);
  const since12m = startOfDayInTz(new Date(Date.UTC(year, month - 12, 1)).toISOString().slice(0, 10));

  const [byStatus, byExam, daily, monthly] = await Promise.all([
    AppointmentRequest.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    AppointmentRequest.aggregate([{ $group: { _id: '$exam', n: { $sum: 1 } } }]),
    AppointmentRequest.aggregate([
      { $match: { createdAt: { $gte: since14 } } },
      { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: TZ } }, n: { $sum: 1 } } },
    ]),
    AppointmentRequest.aggregate([
      { $match: { createdAt: { $gte: since12m } } },
      { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m', timezone: TZ } }, n: { $sum: 1 } } },
    ]),
  ]);

  const statusCounts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const r of byStatus) if (r._id in statusCounts) statusCounts[r._id] = r.n;
  const examCounts = Object.fromEntries(EXAM_IDS.map((e) => [e, 0]));
  for (const r of byExam) examCounts[r._id] = r.n;

  const dailyMap = new Map(daily.map((d) => [d._id, d.n]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = addDays(today, i - 13);
    return { date: d, n: dailyMap.get(d) ?? 0 };
  });
  const monthlyMap = new Map(monthly.map((d) => [d._id, d.n]));
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const dt = new Date(Date.UTC(year, month - 1 - i, 1));
    const key = dt.toISOString().slice(0, 7);
    months.push({ month: key, n: monthlyMap.get(key) ?? 0 });
  }

  const [recent, monthCount] = await Promise.all([
    AppointmentRequest.find({}).sort({ createdAt: -1 }).limit(6).lean(),
    AppointmentRequest.countDocuments({ createdAt: mongoose.trusted({ $gte: monthStart }) }),
  ]);

  res.json({
    total: Object.values(statusCounts).reduce((a, b) => a + b, 0),
    status: statusCounts,
    exams: examCounts,
    today: days.at(-1).n,
    month: monthCount,
    days,
    months,
    recent: recent.map((d) => serialize(d)),
  });
}
