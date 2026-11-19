import mongoose from 'mongoose';

/**
 * Fichiers refusés par l'antivirus : conservés chiffrés, hors de toute ordonnance, pour analyse éventuelle
 * par un administrateur. Jamais servis au navigateur. Suppression automatique au bout de 30 jours.
 */
const quarantineSchema = new mongoose.Schema({
  at: { type: Date, default: Date.now },
  ref: { type: String, default: null, maxlength: 16 },
  reason: { type: String, required: true, maxlength: 200 },
  mime: { type: String, default: null, maxlength: 64 },
  size: { type: Number, default: 0 },
  sha256: { type: String, required: true, maxlength: 64 },
  data: { type: Buffer, select: false },
  ipHash: { type: String, default: null },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 24 * 3600 * 1000) },
});

quarantineSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
quarantineSchema.index({ at: -1 });

export default mongoose.model('Quarantine', quarantineSchema, 'quarantine');
