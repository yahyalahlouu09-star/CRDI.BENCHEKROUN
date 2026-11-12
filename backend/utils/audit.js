import AuditLog from '../models/AuditLog.js';
import logger from './logger.js';
import { hmac } from './crypto.js';

/** Enregistre une action sensible. Ne bloque jamais la requête si l'écriture échoue. */
export async function audit(req, action, { target = null, meta, actor } = {}) {
  const user = actor ?? req.user ?? null;
  try {
    await AuditLog.create({
      actor: user?._id ?? null,
      actorEmail: user?.email ?? meta?.email ?? null,
      action,
      target: target ? String(target) : null,
      meta,
      ipHash: req.ip ? hmac(req.ip) : null,
    });
  } catch (err) {
    logger.error({ action, err: err.message }, 'Audit : écriture impossible');
  }
}
