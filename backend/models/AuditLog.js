import mongoose from 'mongoose';

/**
 * Journal des actions sensibles (connexions, accès aux ordonnances, changements de statut, comptes). Conservé 1 an.
 *
 * Inviolabilité : chaque entrée porte `hash = HMAC(secret, prevHash + contenu)`. Modifier ou supprimer une
 * entrée au milieu du journal casse la chaîne, ce que détecte GET /api/admin/audit/verify (super administrateur).
 * Le secret HMAC n'est pas dans la base : quelqu'un qui n'a accès qu'à MongoDB ne peut pas recalculer la chaîne.
 */
const auditSchema = new mongoose.Schema({
  seq: { type: Number, required: true, unique: true },
  at: { type: Date, default: Date.now },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  actorEmail: { type: String, default: null },
  action: { type: String, required: true, maxlength: 64 },
  target: { type: String, default: null, maxlength: 64 },
  meta: { type: mongoose.Schema.Types.Mixed, default: undefined },
  ipHash: { type: String, default: null },
  prevHash: { type: String, default: null },
  hash: { type: String, required: true },
});

auditSchema.index({ at: -1 });
auditSchema.index({ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 365 });

export default mongoose.model('AuditLog', auditSchema, 'audit_logs');
