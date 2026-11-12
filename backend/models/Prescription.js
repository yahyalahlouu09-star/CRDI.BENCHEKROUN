import mongoose from 'mongoose';

/**
 * Ordonnance jointe à une demande de rendez-vous. Donnée de santé : stockage privé dans MongoDB,
 * contenu et nom d'origine chiffrés (AES-256-GCM). Aucune URL publique : lecture uniquement via
 * l'administration authentifiée, chaque accès étant journalisé.
 * Supprimée automatiquement avec la demande (même échéance, index TTL), ou plus tôt par un administrateur.
 */
const prescriptionSchema = new mongoose.Schema(
  {
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'AppointmentRequest', required: true, unique: true },
    /** Nom de stockage aléatoire (UUID) : ne révèle rien du patient ni du fichier d'origine. */
    storageName: { type: String, required: true, unique: true, maxlength: 64 },
    originalNameEnc: { type: String, required: true },
    mime: { type: String, required: true, enum: ['application/pdf', 'image/jpeg', 'image/png'] },
    size: { type: Number, required: true, min: 1, max: 10 * 1024 * 1024 },
    /** Contenu chiffré : [version][IV][tag][données]. Jamais renvoyé dans une liste. */
    data: { type: Buffer, required: true, select: false },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

prescriptionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('Prescription', prescriptionSchema, 'prescriptions');
