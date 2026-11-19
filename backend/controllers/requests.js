import mongoose from 'mongoose';
import center from '../../center.config.js';
import env from '../config/env.js';
import AppointmentRequest from '../models/AppointmentRequest.js';
import { validateNewRequest } from '../validators/request.js';
import { encrypt, hmac, newReference, newToken } from '../utils/crypto.js';
import { captchaEnabled, verifyCaptcha } from '../utils/captcha.js';
import { HttpError } from '../utils/httpError.js';
import logger from '../utils/logger.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Délai pour envoyer l'ordonnance après la création de la demande. */
const UPLOAD_WINDOW = 30 * 60 * 1000;

/** GET /api/config — réglages publics utiles au formulaire (aucun secret). */
export function publicConfig(_req, res) {
  res.json({ captchaSiteKey: captchaEnabled() ? env.TURNSTILE_SITE_KEY : null });
}

const since = (ms) => mongoose.trusted({ $gte: new Date(Date.now() - ms) });

/**
 * POST /api/requests — enregistre une demande et renvoie sa référence.
 * Le front ouvre ensuite WhatsApp avec un message prérempli : le patient l'envoie lui-même,
 * et le centre confirme l'heure exacte. La demande n'est JAMAIS présentée comme un rendez-vous confirmé.
 *
 * Anti-abus, du moins au plus contraignant : pot de miel (validateur) → limite par IP (route) →
 * soumission unique (submissionId) → plafond par numéro de téléphone → CAPTCHA si comportement suspect.
 */
export async function createRequest(req, res) {
  const data = validateNewRequest(req.body);
  const phoneHash = hmac(data.phone);
  const ipHash = req.ip ? hmac(req.ip) : null;

  // 1. Même soumission renvoyée (double clic, réseau coupé puis relance) : on renvoie la même demande.
  const submissionHash = data.submissionId ? hmac(`sub:${data.submissionId}`) : null;
  if (submissionHash) {
    const existing = await AppointmentRequest.findOne({ submissionHash, phoneHash }).select('+uploadTokenHash');
    if (existing) return res.status(200).json(await replay(existing, data));
  }

  // 2. Plafond par numéro : évite d'inonder le secrétariat au nom d'un même patient.
  const [phoneCount, ipCount] = await Promise.all([
    AppointmentRequest.countDocuments({ phoneHash, createdAt: since(DAY) }),
    ipHash ? AppointmentRequest.countDocuments({ ipHash, createdAt: since(HOUR) }) : 0,
  ]);
  if (phoneCount >= env.MAX_REQUESTS_PER_PHONE_DAY) {
    logger.warn({ reason: 'phone_cap' }, 'Demande refusée : trop de demandes pour ce numéro');
    throw new HttpError(429, 'too_many_for_phone');
  }

  // 3. CAPTCHA adaptatif : seulement si la même adresse ou le même numéro a déjà envoyé une demande récemment.
  if (captchaEnabled() && (ipCount >= 2 || phoneCount >= 1)) {
    if (!data.captchaToken) throw new HttpError(428, 'captcha_required', { siteKey: env.TURNSTILE_SITE_KEY });
    if (!(await verifyCaptcha(data.captchaToken, req.ip))) throw new HttpError(428, 'captcha_failed', { siteKey: env.TURNSTILE_SITE_KEY });
  }

  const expiresAt = new Date(Date.now() + center.retentionDays * DAY);
  // Collision de référence improbable (31^6 ≈ 887 M) : quelques essais suffisent.
  for (let attempt = 0; attempt < 5; attempt++) {
    const ref = newReference();
    // Ordonnance annoncée : jeton à usage unique pour l'envoyer (seule son empreinte est conservée).
    const uploadToken = data.prescription ? newToken() : null;
    try {
      await AppointmentRequest.create({
        ref,
        exam: data.exam,
        period: data.period,
        lang: data.lang,
        nameEnc: encrypt(data.name),
        phoneEnc: encrypt(data.phone),
        phoneHash,
        noteEnc: encrypt(data.note),
        ipHash,
        submissionHash,
        expiresAt,
        ...(uploadToken ? { uploadTokenHash: hmac(uploadToken), uploadTokenExpiresAt: new Date(Date.now() + UPLOAD_WINDOW) } : {}),
      });
      logger.info({ ref, exam: data.exam }, 'Nouvelle demande de rendez-vous');
      return res.status(201).json({ ref, status: 'new', phone: data.phone, ...(uploadToken ? { uploadToken } : {}) });
    } catch (err) {
      if (err?.code === 11000 && err?.keyPattern?.submissionHash) {
        const existing = await AppointmentRequest.findOne({ submissionHash, phoneHash });
        if (existing) return res.status(200).json(await replay(existing, data));
      }
      if (err?.code === 11000) continue;
      throw err;
    }
  }
  throw new HttpError(503, 'retry');
}

/** Réponse à une soumission rejouée : même référence ; nouveau jeton d'envoi si l'ordonnance n'est pas encore arrivée. */
async function replay(doc, data) {
  const body = { ref: doc.ref, status: doc.status, phone: data.phone, duplicate: true };
  if (data.prescription && !doc.hasPrescription) {
    const uploadToken = newToken();
    doc.uploadTokenHash = hmac(uploadToken);
    doc.uploadTokenExpiresAt = new Date(Date.now() + UPLOAD_WINDOW);
    await doc.save();
    body.uploadToken = uploadToken;
  }
  return body;
}
