import mongoose from 'mongoose';

/** Journal des actions sensibles (connexions, changements de statut, comptes). Conservé 1 an. */
const auditSchema = new mongoose.Schema({
  at: { type: Date, default: Date.now },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  actorEmail: { type: String, default: null },
  action: { type: String, required: true, maxlength: 64 },
  target: { type: String, default: null, maxlength: 64 },
  meta: { type: mongoose.Schema.Types.Mixed, default: undefined },
  ipHash: { type: String, default: null },
});

auditSchema.index({ at: -1 });
auditSchema.index({ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 365 });

export default mongoose.model('AuditLog', auditSchema, 'audit_logs');
