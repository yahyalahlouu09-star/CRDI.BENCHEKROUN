import { createHash } from 'node:crypto';
import env from '../config/env.js';
import AppointmentRequest from '../models/AppointmentRequest.js';
import Prescription from '../models/Prescription.js';
import Quarantine from '../models/Quarantine.js';
import { clamavConfigured, scanBuffer } from '../utils/clamav.js';
import { decrypt, decryptBuffer, encrypt, encryptBuffer, hmac, sameHash } from '../utils/crypto.js';
import { inspectPrescription } from '../utils/prescriptionFile.js';
import { audit } from '../utils/audit.js';
import { HttpError } from '../utils/httpError.js';
import logger from '../utils/logger.js';

const REF_RE = /^BK-[2-9A-HJ-NP-Z]{6}$/;

/**
 * POST /api/requests/:ref/prescription — envoi de l'ordonnance par le patient (facultatif).
 * Corps : le fichier brut (Content-Type : application/pdf, image/jpeg ou image/png).
 * En-têtes : X-Upload-Token (jeton reçu à la création de la demande), X-File-Name (nom d'origine, encodé URI).
 * Le contenu du fichier n'apparaît jamais dans les journaux.
 */
export async function uploadPrescription(req, res) {
  const ref = String(req.params.ref ?? '').toUpperCase();
  const token = req.get('x-upload-token');
  if (!REF_RE.test(ref) || !token || token.length > 100) throw new HttpError(403, 'upload_denied');

  const doc = await AppointmentRequest.findOne({ ref }).select('+uploadTokenHash +uploadTokenExpiresAt');
  if (!doc || !doc.uploadTokenHash || !sameHash(doc.uploadTokenHash, hmac(token))) throw new HttpError(403, 'upload_denied');
  if (!doc.uploadTokenExpiresAt || doc.uploadTokenExpiresAt < new Date()) throw new HttpError(403, 'upload_expired');
  if (doc.hasPrescription) throw new HttpError(409, 'already_uploaded');

  // Analyse antivirus du fichier TEL QU'ENVOYÉ (avant toute conversion) : un fichier infecté est mis en quarantaine.
  await antivirus(req, ref, req.body);
  const file = await inspectPrescription(req.body, req.get('content-type'), req.get('x-file-name'));

  await Prescription.create({
    request: doc._id,
    storageName: file.storageName,
    originalNameEnc: encrypt(file.originalName),
    mime: file.mime,
    size: file.size,
    data: encryptBuffer(file.data),
    expiresAt: doc.expiresAt,
  });
  // Jeton consommé : un second envoi est impossible.
  doc.hasPrescription = true;
  doc.uploadTokenHash = null;
  doc.uploadTokenExpiresAt = null;
  await doc.save();

  logger.info({ ref, mime: file.mime, size: file.size }, 'Ordonnance reçue');
  res.status(201).json({ ok: true, size: file.size });
}

/**
 * Antivirus ClamAV. Infecté → quarantaine chiffrée + alerte + refus. Antivirus absent ou en panne :
 * refus si CLAMAV_REQUIRED=true (recommandé en production), sinon envoi accepté et avertissement journalisé
 * (les contrôles de format, la réécriture des images et le blocage du contenu actif des PDF restent appliqués).
 */
async function antivirus(req, ref, buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) return;
  if (!clamavConfigured()) {
    if (env.CLAMAV_REQUIRED) throw new HttpError(503, 'scan_unavailable');
    return;
  }
  const result = await scanBuffer(buf);
  if (result.status === 'clean') return;
  if (result.status === 'infected') {
    await Quarantine.create({
      ref,
      reason: `antivirus:${result.signature}`,
      mime: String(req.get('content-type') ?? '').slice(0, 64),
      size: buf.length,
      sha256: createHash('sha256').update(buf).digest('hex'),
      data: encryptBuffer(buf),
      ipHash: req.ip ? hmac(req.ip) : null,
    });
    await audit(req, 'file_quarantined', { target: ref, meta: { signature: result.signature } });
    throw new HttpError(415, 'file_unsafe');
  }
  logger.warn({ reason: result.reason }, 'Antivirus indisponible');
  if (env.CLAMAV_REQUIRED) throw new HttpError(503, 'scan_unavailable');
}

async function findWithPrescription(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id)) throw new HttpError(404, 'not_found');
  const request = await AppointmentRequest.findById(id);
  if (!request) throw new HttpError(404, 'not_found');
  return request;
}

/** Nom proposé au téléchargement : ASCII sûr + version UTF-8 (RFC 5987). */
function disposition(kind, name) {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\;]/g, '_');
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/**
 * GET /api/admin/requests/:id/prescription[?download=1] — lecture de l'ordonnance (personnel authentifié).
 * Déchiffrée à la volée, jamais mise en cache, chaque accès journalisé.
 */
export async function readPrescription(req, res) {
  const request = await findWithPrescription(req.params.id);
  const p = await Prescription.findOne({ request: request._id }).select('+data');
  if (!p) throw new HttpError(404, 'not_found');

  const download = req.query.download === '1';
  const name = decrypt(p.originalNameEnc) ?? p.storageName;
  const body = decryptBuffer(p.data);
  await audit(req, download ? 'prescription_download' : 'prescription_view', { target: request.ref });

  res.setHeader('Content-Type', p.mime);
  res.setHeader('Content-Length', body.length);
  res.setHeader('Content-Disposition', disposition(download ? 'attachment' : 'inline', name));
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  // Le document s'affiche seul (lecteur PDF ou image du navigateur) : aucun script, aucune intégration externe.
  res.setHeader('Content-Security-Policy', p.mime === 'application/pdf' ? "frame-ancestors 'self'" : "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'");
  res.end(body);
}

/** DELETE /api/admin/requests/:id/prescription — suppression anticipée (administrateur). */
export async function deletePrescription(req, res) {
  const request = await findWithPrescription(req.params.id);
  const { deletedCount } = await Prescription.deleteOne({ request: request._id });
  if (!deletedCount) throw new HttpError(404, 'not_found');
  request.hasPrescription = false;
  await request.save();
  await audit(req, 'prescription_deleted', { target: request.ref });
  res.status(204).end();
}
