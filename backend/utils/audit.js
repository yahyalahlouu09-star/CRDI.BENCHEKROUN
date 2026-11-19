import { createHmac } from 'node:crypto';
import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';
import logger from './logger.js';
import { hmac } from './crypto.js';
import { securityAlert } from './alerts.js';

/**
 * Journal d'audit chaîné (voir models/AuditLog.js). Les écritures sont sérialisées dans le processus
 * (une seule instance du serveur, comme pour la limitation de débit en mémoire).
 */
let secret = null;
let tail = null; // { seq, hash } de la dernière entrée
let queue = Promise.resolve();

export function initAudit(hashSecret) {
  secret = createHmac('sha256', hashSecret).update('benchekroun:audit:v1').digest();
}

function canonical(e) {
  return JSON.stringify([e.seq, new Date(e.at).toISOString(), e.actor ? String(e.actor) : null, e.actorEmail ?? null, e.action, e.target ?? null, e.meta ?? null, e.ipHash ?? null]);
}

export function chainHash(prevHash, entry) {
  if (!secret) throw new Error('Audit non initialisé');
  return createHmac('sha256', secret).update(`${prevHash ?? ''}|${canonical(entry)}`).digest('hex');
}

async function loadTail() {
  if (tail) return tail;
  const last = await AuditLog.findOne({ seq: mongoose.trusted({ $exists: true }) }).sort({ seq: -1 }).select('seq hash').lean();
  tail = last ? { seq: last.seq, hash: last.hash } : { seq: 0, hash: null };
  return tail;
}

/** Le journal d'audit garde les e-mails des comptes (traçabilité), mais jamais de secret. */
const SECRET_KEY = /pass|secret|token|cookie|otp|recovery|authorization|code$/i;
function stripSecrets(meta) {
  if (!meta || typeof meta !== 'object') return meta;
  return Object.fromEntries(Object.entries(meta).filter(([k]) => !SECRET_KEY.test(k)));
}

/** Actions qui déclenchent une alerte (journal « alert » + webhook éventuel). */
const ALERT_ACTIONS = new Set(['account_locked', 'mfa_locked', 'session_hijack_suspected', 'file_quarantined', 'audit_chain_broken', 'super_admin_created']);

/** Enregistre une action sensible. Ne bloque jamais la requête si l'écriture échoue. */
export function audit(req, action, { target = null, meta, actor } = {}) {
  const user = actor ?? req?.user ?? null;
  const job = queue.then(async () => {
    try {
      const t = await loadTail();
      const entry = {
        seq: t.seq + 1,
        at: new Date(),
        actor: user?._id ?? null,
        actorEmail: user?.email ?? meta?.email ?? null,
        action,
        target: target ? String(target) : null,
        meta: meta ? stripSecrets(meta) : undefined,
        ipHash: req?.ip ? hmac(req.ip) : null,
        prevHash: t.hash,
      };
      entry.hash = chainHash(t.hash, entry);
      await AuditLog.create(entry);
      tail = { seq: entry.seq, hash: entry.hash };
    } catch (err) {
      tail = null; // relira la fin de chaîne réelle à la prochaine écriture
      logger.error({ action, err: err.message }, 'Audit : écriture impossible');
    }
    if (ALERT_ACTIONS.has(action)) securityAlert(action, { target: target ? String(target) : null, actor: user?.email ?? null });
  });
  queue = job.catch(() => {});
  return job;
}

/**
 * Vérifie la chaîne complète (entrées chaînées seulement ; le début peut avoir expiré par TTL).
 * Retourne { ok, checked, firstBroken? }.
 */
export async function verifyAuditChain() {
  await queue;
  let prev;
  let expectedSeq;
  let checked = 0;
  const cursor = AuditLog.find({ seq: mongoose.trusted({ $exists: true }) }).sort({ seq: 1 }).lean().cursor();
  for await (const e of cursor) {
    if (expectedSeq !== undefined && e.seq !== expectedSeq) return { ok: false, checked, firstBroken: { seq: expectedSeq, reason: 'missing' } };
    const prevHash = prev === undefined ? e.prevHash : prev;
    if (e.prevHash !== prevHash || chainHash(prevHash, e) !== e.hash) return { ok: false, checked, firstBroken: { seq: e.seq, reason: 'altered' } };
    prev = e.hash;
    expectedSeq = e.seq + 1;
    checked++;
  }
  return { ok: true, checked };
}

/** Pour les tests. */
export const _resetAuditTail = () => {
  tail = null;
};
