import mongoose from 'mongoose';

export const STATUSES = ['new', 'confirmed', 'done', 'cancelled', 'no_reply'];
export const PERIODS = ['morning', 'afternoon'];
export const LANGS = ['fr', 'ar', 'en'];

/**
 * Demande de rendez-vous. Ce n'est PAS un rendez-vous : le patient choisit une date, l'heure est fixée et confirmée
 * par le centre sur WhatsApp. Données minimales ; nom, téléphone et textes libres chiffrés (AES-256-GCM).
 */
const requestSchema = new mongoose.Schema(
  {
    ref: { type: String, required: true, unique: true, match: /^BK-[2-9A-HJ-NP-Z]{6}$/ },
    exam: { type: String, required: true, maxlength: 32 },
    /** Date souhaitée (AAAA-MM-JJ), sans heure : le centre fixe l'heure sur WhatsApp. */
    date: { type: String, match: /^\d{4}-\d{2}-\d{2}$/, default: null },
    /** Ancienne préférence matin / après-midi (demandes reçues avant le choix de la date). */
    period: { type: String, enum: PERIODS, default: null },
    lang: { type: String, enum: LANGS, default: 'fr' },
    nameEnc: { type: String, required: true },
    phoneEnc: { type: String, required: true },
    /** Empreinte HMAC du téléphone normalisé : permet la recherche exacte sans stocker le numéro en clair. */
    phoneHash: { type: String, required: true, index: true },
    noteEnc: { type: String, default: null },
    status: { type: String, enum: STATUSES, default: 'new' },
    staffNoteEnc: { type: String, default: null },
    statusChangedAt: { type: Date, default: null },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    ipHash: { type: String, default: null },
    /** Empreinte de l'identifiant de soumission (anti-doublon). */
    submissionHash: { type: String, default: null, select: false },
    /** Une ordonnance est jointe (stockée à part, chiffrée : modèle Prescription). */
    hasPrescription: { type: Boolean, default: false },
    /** Jeton d'envoi de l'ordonnance : empreinte HMAC seulement, usage unique, valable 30 minutes. */
    uploadTokenHash: { type: String, default: null, select: false },
    uploadTokenExpiresAt: { type: Date, default: null, select: false },
    /** Suppression automatique par MongoDB (index TTL) à cette date. */
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

requestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
requestSchema.index({ status: 1, createdAt: -1 });
requestSchema.index({ createdAt: -1 });
requestSchema.index({ phoneHash: 1, createdAt: -1 });
requestSchema.index({ ipHash: 1, createdAt: -1 });
requestSchema.index({ submissionHash: 1 }, { unique: true, partialFilterExpression: { submissionHash: { $type: 'string' } } });

export default mongoose.model('AppointmentRequest', requestSchema, 'appointment_requests');
