import mongoose from 'mongoose';

/**
 * Réglages de l'intégration Google (document unique). Le jeton de rafraîchissement OAuth est chiffré
 * (AES-256-GCM) et n'est jamais renvoyé par l'API.
 */
const schema = new mongoose.Schema(
  {
    key: { type: String, default: 'google', unique: true },
    /** Affichage de la section « avis » sur le site. */
    enabled: { type: Boolean, default: true },
    accountId: { type: String, default: null, match: /^\d{1,40}$/ },
    locationId: { type: String, default: null, match: /^\d{1,40}$/ },
    locationTitle: { type: String, default: null, maxlength: 200 },
    mapsUri: { type: String, default: null, maxlength: 500 },
    newReviewUri: { type: String, default: null, maxlength: 500 },
    refreshTokenEnc: { type: String, default: null, select: false },
    connectedAt: { type: Date, default: null },
    /** Connexion OAuth en cours : empreinte de `state` (usage unique, 10 minutes). */
    oauthStateHash: { type: String, default: null, select: false },
    oauthStateExpiresAt: { type: Date, default: null, select: false },
    lastSyncAt: { type: Date, default: null },
    lastSuccessAt: { type: Date, default: null },
    lastError: { type: String, default: null, maxlength: 500 },
    lastErrorAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.model('GoogleSettings', schema, 'google_settings');
