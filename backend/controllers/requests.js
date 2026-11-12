import center from '../../center.config.js';
import AppointmentRequest from '../models/AppointmentRequest.js';
import { validateNewRequest } from '../validators/request.js';
import { encrypt, hmac, newReference, newToken } from '../utils/crypto.js';
import { HttpError } from '../utils/httpError.js';
import logger from '../utils/logger.js';

const DAY = 24 * 60 * 60 * 1000;
/** Délai pour envoyer l'ordonnance après la création de la demande. */
const UPLOAD_WINDOW = 30 * 60 * 1000;

/**
 * POST /api/requests — enregistre une demande et renvoie sa référence.
 * Le front ouvre ensuite WhatsApp avec un message prérempli : le patient l'envoie lui-même,
 * et le centre confirme l'heure exacte. La demande n'est JAMAIS présentée comme un rendez-vous confirmé.
 */
export async function createRequest(req, res) {
  const data = validateNewRequest(req.body);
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
        phoneHash: hmac(data.phone),
        noteEnc: encrypt(data.note),
        ipHash: req.ip ? hmac(req.ip) : null,
        expiresAt,
        ...(uploadToken ? { uploadTokenHash: hmac(uploadToken), uploadTokenExpiresAt: new Date(Date.now() + UPLOAD_WINDOW) } : {}),
      });
      logger.info({ ref, exam: data.exam }, 'Nouvelle demande de rendez-vous');
      return res.status(201).json({ ref, status: 'new', phone: data.phone, ...(uploadToken ? { uploadToken } : {}) });
    } catch (err) {
      if (err?.code === 11000) continue;
      throw err;
    }
  }
  throw new HttpError(503, 'retry');
}
