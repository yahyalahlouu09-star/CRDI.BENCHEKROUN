import mongoose from 'mongoose';

/**
 * Session d'administration, stockée CÔTÉ SERVEUR. Le navigateur ne détient qu'un identifiant aléatoire
 * de 256 bits (cookie HttpOnly) ; la base n'en garde que l'empreinte HMAC : une fuite de la base ne permet pas
 * d'usurper une session. Déconnexion = suppression du document : effet immédiat.
 *
 * stage :
 *   - mfa      : mot de passe vérifié, code de double authentification attendu (5 minutes) ;
 *   - mfa_setup: mot de passe vérifié, double authentification obligatoire à configurer (15 minutes) ;
 *   - full     : session complète.
 */
const sessionSchema = new mongoose.Schema({
  idHash: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  stage: { type: String, enum: ['mfa', 'mfa_setup', 'full'], required: true },
  /** Version des jetons du compte au moment de la connexion (révocation globale). */
  tokenVersion: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now },
  lastSeenAt: { type: Date, default: Date.now },
  /** Échéance absolue (index TTL : MongoDB supprime la session expirée). */
  expiresAt: { type: Date, required: true },
  ipHash: { type: String, default: null },
  /** Empreinte du navigateur (User-Agent) : un cookie volé et rejoué depuis un autre navigateur est refusé. */
  uaHash: { type: String, default: null },
  /** Libellé lisible (« Chrome · macOS ») pour la liste des sessions : pas d'adresse IP en clair. */
  device: { type: String, default: null, maxlength: 80 },
  mfaAttempts: { type: Number, default: 0 },
});

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('Session', sessionSchema, 'sessions');
