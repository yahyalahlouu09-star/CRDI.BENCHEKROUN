import mongoose from 'mongoose';
import env from '../config/env.js';
import { ROLES, permissionsOf } from '../config/roles.js';

export { ROLES };

/** Compte d'administration (super administrateur, administrateur, médecin, secrétariat). Les patients n'ont pas de compte. */
const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, enum: ROLES, required: true, default: 'secretary' },
    /** Argon2id (les anciens hachages bcrypt sont convertis à la connexion suivante). */
    passwordHash: { type: String, required: true, select: false },
    active: { type: Boolean, default: true },
    /** Incrémenté pour révoquer TOUTES les sessions du compte (désactivation, changement de rôle, mot de passe…). */
    tokenVersion: { type: Number, default: 0 },
    /** Mot de passe défini par un administrateur : à changer à la prochaine connexion. */
    mustChangePassword: { type: Boolean, default: false },
    failedLogins: { type: Number, default: 0 },
    /** Nombre de verrouillages successifs : la durée du verrouillage double à chaque fois (15 min → 24 h max). */
    lockouts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },

    /* ── Double authentification (TOTP) ── */
    mfaEnabled: { type: Boolean, default: false },
    /** Secret TOTP chiffré (AES-256-GCM). */
    mfaSecretEnc: { type: String, default: null, select: false },
    /** Secret en cours d'activation (pas encore confirmé par un code). */
    mfaPendingSecretEnc: { type: String, default: null, select: false },
    /** Dernier pas TOTP accepté : un code ne peut pas être rejoué. */
    mfaLastStep: { type: Number, default: -1, select: false },
    /** Empreintes HMAC des codes de secours restants (usage unique). */
    mfaRecoveryHashes: { type: [String], default: [], select: false },
    mfaEnabledAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.virtual('mfaRequired').get(function mfaRequired() {
  return env.MFA_REQUIRED_ROLES.includes(this.role);
});

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    email: this.email,
    name: this.name,
    role: this.role,
    permissions: permissionsOf(this.role),
    active: this.active,
    mustChangePassword: this.mustChangePassword,
    mfaEnabled: this.mfaEnabled,
    mfaRequired: this.mfaRequired,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
    locked: Boolean(this.lockedUntil && this.lockedUntil > new Date()),
  };
};

export default mongoose.model('User', userSchema);
