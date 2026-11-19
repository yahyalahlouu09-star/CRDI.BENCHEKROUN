import QRCode from 'qrcode';
import mongoose from 'mongoose';
import env from '../config/env.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import { validateChangePassword, validateLogin, validateMfaCode } from '../validators/user.js';
import { destroyCurrentSession, openSession, revokeAllSessions } from '../middleware/auth.js';
import { burnTime, hashPassword, needsRehash, verifyPassword } from '../utils/password.js';
import { newRecoveryCodes, newTotpSecret, normalizeRecoveryCode, otpauthUri, verifyTotp } from '../utils/totp.js';
import { decrypt, encrypt, hmac, sameHash } from '../utils/crypto.js';
import { audit } from '../utils/audit.js';
import { HttpError } from '../utils/httpError.js';

const MAX_FAILED = 5;
const BASE_LOCK_MS = 15 * 60 * 1000;
const MAX_LOCK_MS = 24 * 60 * 60 * 1000;
const MAX_MFA_ATTEMPTS = 5;

/** Verrouillage progressif : 15 min, 30 min, 1 h, 2 h… jusqu'à 24 h. */
export const lockDuration = (lockouts) => Math.min(BASE_LOCK_MS * 2 ** Math.max(0, lockouts), MAX_LOCK_MS);
/** Temporisation progressive de la réponse après des échecs (ralentit le devinage, invisible pour un humain). */
const delay = (failed) => new Promise((r) => setTimeout(r, env.isTest ? 0 : Math.min(250 * 2 ** failed, 4000)));

const hashRecovery = (code) => hmac(`recovery:${normalizeRecoveryCode(code)}`);

/** Étape suivante après un mot de passe correct. */
function stageFor(user) {
  if (user.mfaEnabled) return 'mfa';
  if (user.mfaRequired) return 'mfa_setup';
  return 'full';
}

export async function login(req, res) {
  const { email, password } = validateLogin(req.body);
  const user = await User.findOne({ email }).select('+passwordHash');

  if (!user || !user.active) {
    await burnTime(password);
    await audit(req, 'login_failed', { meta: { email, reason: user ? 'inactive' : 'unknown' } });
    await delay(2);
    throw new HttpError(401, 'invalid_credentials');
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await audit(req, 'login_locked', { actor: user, target: user._id });
    const retryAfter = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
    throw new HttpError(429, 'locked', { retryAfter });
  }

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) {
    const failed = user.failedLogins + 1;
    const lock = failed >= MAX_FAILED;
    await User.updateOne(
      { _id: user._id },
      lock
        ? { failedLogins: 0, lockouts: user.lockouts + 1, lockedUntil: new Date(Date.now() + lockDuration(user.lockouts)) }
        : { failedLogins: failed },
    );
    if (lock) await revokeAllSessions(user._id); // attaque probable : on coupe aussi les sessions ouvertes
    await audit(req, lock ? 'account_locked' : 'login_failed', { actor: user, target: user._id, meta: { failed } });
    await delay(failed);
    throw new HttpError(401, 'invalid_credentials');
  }

  // Conversion transparente bcrypt → Argon2id (ou renforcement des paramètres).
  if (needsRehash(user.passwordHash)) user.passwordHash = await hashPassword(password);
  user.failedLogins = 0;
  user.lockedUntil = null;
  const stage = stageFor(user);
  if (stage === 'full') {
    user.lockouts = 0;
    user.lastLoginAt = new Date();
  }
  await user.save();
  await openSession(req, res, user, stage);
  await audit(req, stage === 'full' ? 'login' : 'login_password_ok', { actor: user, target: user._id, meta: stage === 'full' ? undefined : { next: stage } });
  if (stage === 'full') return res.json({ user: user.toPublic() });
  res.json({ next: stage === 'mfa' ? 'mfa' : 'mfa_setup' });
}

/** POST /api/auth/mfa/verify — { code } (6 chiffres) ou { recoveryCode }. */
export async function verifyMfa(req, res) {
  const { code, recoveryCode } = validateMfaCode(req.body);
  const user = await User.findById(req.user._id).select('+mfaSecretEnc +mfaLastStep +mfaRecoveryHashes');
  const session = req.session;

  let ok = false;
  let usedRecovery = false;
  if (code) {
    const step = verifyTotp(decrypt(user.mfaSecretEnc), code, { lastStep: user.mfaLastStep });
    if (step !== null) {
      // Mise à jour conditionnelle : deux requêtes simultanées ne peuvent pas consommer le même code.
      const r = await User.updateOne({ _id: user._id, mfaLastStep: mongoose.trusted({ $lt: step }) }, { mfaLastStep: step });
      ok = r.modifiedCount === 1;
    }
  } else if (recoveryCode) {
    const h = hashRecovery(recoveryCode);
    const match = user.mfaRecoveryHashes.find((x) => sameHash(x, h));
    if (match) {
      const r = await User.updateOne({ _id: user._id }, { $pull: { mfaRecoveryHashes: match } });
      ok = r.modifiedCount === 1;
      usedRecovery = ok;
    }
  }

  if (!ok) {
    session.mfaAttempts += 1;
    if (session.mfaAttempts >= MAX_MFA_ATTEMPTS) {
      await session.deleteOne();
      await audit(req, 'mfa_locked', { target: user._id });
      throw new HttpError(401, 'mfa_too_many');
    }
    await session.save();
    await audit(req, 'mfa_failed', { target: user._id });
    await delay(session.mfaAttempts);
    throw new HttpError(401, 'mfa_invalid');
  }

  user.lockouts = 0;
  user.lastLoginAt = new Date();
  await User.updateOne({ _id: user._id }, { lockouts: 0, lastLoginAt: user.lastLoginAt });
  await openSession(req, res, user, 'full');
  await audit(req, usedRecovery ? 'login_recovery_code' : 'login', { target: user._id, meta: { mfa: true } });
  const fresh = await User.findById(user._id).select('+mfaRecoveryHashes');
  res.json({ user: fresh.toPublic(), recoveryCodesLeft: fresh.mfaRecoveryHashes.length });
}

/** GET /api/auth/mfa/setup — génère un secret (en attente de confirmation) + QR code. */
export async function mfaSetup(req, res) {
  const user = await User.findById(req.user._id);
  if (user.mfaEnabled) throw new HttpError(409, 'mfa_already_enabled');
  const secret = newTotpSecret();
  await User.updateOne({ _id: user._id }, { mfaPendingSecretEnc: encrypt(secret) });
  const uri = otpauthUri({ secret, account: user.email, issuer: env.MFA_ISSUER });
  const qr = await QRCode.toDataURL(uri, { errorCorrectionLevel: 'M', margin: 1, width: 220 });
  res.json({ secret, uri, qr });
}

/** POST /api/auth/mfa/enable — { code } : confirme le secret, renvoie les codes de secours (affichés UNE fois). */
export async function mfaEnable(req, res) {
  const { code } = validateMfaCode(req.body, { totpOnly: true });
  const user = await User.findById(req.user._id).select('+mfaPendingSecretEnc');
  if (user.mfaEnabled) throw new HttpError(409, 'mfa_already_enabled');
  const secret = decrypt(user.mfaPendingSecretEnc);
  if (!secret) throw new HttpError(400, 'mfa_setup_missing');
  const step = verifyTotp(secret, code);
  if (step === null) throw new HttpError(400, 'mfa_invalid');

  const codes = newRecoveryCodes();
  await User.updateOne(
    { _id: user._id },
    {
      mfaEnabled: true,
      mfaSecretEnc: encrypt(secret),
      mfaPendingSecretEnc: null,
      mfaLastStep: step,
      mfaRecoveryHashes: codes.map(hashRecovery),
      mfaEnabledAt: new Date(),
      lockouts: 0,
      lastLoginAt: new Date(),
    },
  );
  const fresh = await User.findById(user._id);
  // Toutes les autres sessions du compte sont coupées ; la session courante devient complète.
  await revokeAllSessions(user._id, { exceptId: req.session._id });
  await openSession(req, res, fresh, 'full');
  await audit(req, 'mfa_enabled', { target: user._id });
  res.json({ user: fresh.toPublic(), recoveryCodes: codes });
}

/** POST /api/auth/mfa/disable — { password, code } ; impossible si la double authentification est obligatoire pour le rôle. */
export async function mfaDisable(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash +mfaSecretEnc +mfaLastStep');
  if (user.mfaRequired) throw new HttpError(403, 'mfa_required_for_role');
  if (!user.mfaEnabled) throw new HttpError(409, 'mfa_not_enabled');
  const { code } = validateMfaCode(req.body, { totpOnly: true });
  const pw = req.body?.password;
  if (typeof pw !== 'string' || !(await verifyPassword(user.passwordHash, pw))) throw new HttpError(400, 'validation', { password: 'wrong' });
  if (verifyTotp(decrypt(user.mfaSecretEnc), code, { lastStep: user.mfaLastStep }) === null) throw new HttpError(400, 'mfa_invalid');
  await User.updateOne({ _id: user._id }, { mfaEnabled: false, mfaSecretEnc: null, mfaRecoveryHashes: [], mfaLastStep: -1, mfaEnabledAt: null });
  await audit(req, 'mfa_disabled', { target: user._id });
  res.json({ user: (await User.findById(user._id)).toPublic() });
}

/** POST /api/auth/mfa/recovery-codes — { code } : régénère 10 codes de secours (les anciens sont invalidés). */
export async function regenerateRecoveryCodes(req, res) {
  const { code } = validateMfaCode(req.body, { totpOnly: true });
  const user = await User.findById(req.user._id).select('+mfaSecretEnc +mfaLastStep');
  if (!user.mfaEnabled) throw new HttpError(409, 'mfa_not_enabled');
  const step = verifyTotp(decrypt(user.mfaSecretEnc), code, { lastStep: user.mfaLastStep });
  if (step === null) throw new HttpError(400, 'mfa_invalid');
  const codes = newRecoveryCodes();
  await User.updateOne({ _id: user._id }, { mfaRecoveryHashes: codes.map(hashRecovery), mfaLastStep: step });
  await audit(req, 'mfa_recovery_regenerated', { target: user._id });
  res.json({ recoveryCodes: codes });
}

export async function logout(req, res) {
  await destroyCurrentSession(req, res);
  await audit(req, 'logout', { target: req.user._id });
  res.status(204).end();
}

/** POST /api/auth/logout-all — ferme toutes les sessions du compte, partout. */
export async function logoutAll(req, res) {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  await revokeAllSessions(req.user._id);
  await destroyCurrentSession(req, res);
  await audit(req, 'logout_all', { target: req.user._id });
  res.status(204).end();
}

export function me(req, res) {
  res.json({ user: req.user.toPublic(), session: { idleMinutes: env.SESSION_IDLE_MINUTES, expiresAt: req.session.expiresAt } });
}

/** GET /api/auth/sessions — sessions ouvertes du compte (appareil, dates). */
export async function listSessions(req, res) {
  const items = await Session.find({ user: req.user._id, stage: 'full' }).sort({ lastSeenAt: -1 }).lean();
  res.json({
    items: items.map((s) => ({ id: s._id.toString(), device: s.device, createdAt: s.createdAt, lastSeenAt: s.lastSeenAt, expiresAt: s.expiresAt, current: s._id.equals(req.session._id) })),
  });
}

/** DELETE /api/auth/sessions/:id — ferme une de SES sessions (contrôle de propriété : pas d'IDOR). */
export async function revokeSession(req, res) {
  const id = req.params.id;
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id)) throw new HttpError(404, 'not_found');
  const { deletedCount } = await Session.deleteOne({ _id: id, user: req.user._id });
  if (!deletedCount) throw new HttpError(404, 'not_found');
  await audit(req, 'session_revoked', { target: req.user._id });
  res.status(204).end();
}

export async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash');
  const { currentPassword, newPassword } = validateChangePassword(req.body, { email: user.email, name: user.name });
  if (!(await verifyPassword(user.passwordHash, currentPassword))) {
    await audit(req, 'password_change_failed', { target: user._id });
    throw new HttpError(400, 'validation', { currentPassword: 'wrong' });
  }
  user.passwordHash = await hashPassword(newPassword);
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date();
  user.tokenVersion += 1; // déconnecte les autres sessions
  await user.save();
  await revokeAllSessions(user._id);
  await openSession(req, res, user, 'full'); // nouvelle session pour l'appareil courant
  await audit(req, 'password_changed', { target: user._id });
  res.json({ user: user.toPublic() });
}
