import mongoose from 'mongoose';

export const ROLES = ['admin', 'staff'];

/** Compte d'administration (médecin, secrétariat). Les patients n'ont pas de compte. */
const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, enum: ROLES, required: true, default: 'staff' },
    passwordHash: { type: String, required: true, select: false },
    active: { type: Boolean, default: true },
    /** Incrémenté à la déconnexion / changement de mot de passe : invalide tous les jetons émis avant. */
    tokenVersion: { type: Number, default: 0 },
    /** Mot de passe défini par un administrateur : à changer à la prochaine connexion. */
    mustChangePassword: { type: Boolean, default: false },
    failedLogins: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    email: this.email,
    name: this.name,
    role: this.role,
    active: this.active,
    mustChangePassword: this.mustChangePassword,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
    locked: Boolean(this.lockedUntil && this.lockedUntil > new Date()),
  };
};

export default mongoose.model('User', userSchema);
