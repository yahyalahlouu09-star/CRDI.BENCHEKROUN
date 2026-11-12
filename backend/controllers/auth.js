import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { validateChangePassword, validateLogin } from '../validators/user.js';
import { clearSession, issueSession } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';
import { HttpError } from '../utils/httpError.js';

export const BCRYPT_ROUNDS = 12;
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
// Hash d'un mot de passe aléatoire : sert à égaliser le temps de réponse quand l'e-mail n'existe pas.
const DUMMY_HASH = bcrypt.hashSync(`dummy-${Math.random()}`, BCRYPT_ROUNDS);

export async function login(req, res) {
  const { email, password } = validateLogin(req.body);
  const user = await User.findOne({ email }).select('+passwordHash');

  if (!user || !user.active) {
    await bcrypt.compare(password, DUMMY_HASH);
    await audit(req, 'login_failed', { meta: { email, reason: user ? 'inactive' : 'unknown' } });
    throw new HttpError(401, 'invalid_credentials');
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await audit(req, 'login_locked', { actor: user, target: user._id });
    const retryAfter = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
    throw new HttpError(429, 'locked', { retryAfter });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    const failed = user.failedLogins + 1;
    const lock = failed >= MAX_FAILED;
    await User.updateOne(
      { _id: user._id },
      lock ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } : { failedLogins: failed },
    );
    await audit(req, lock ? 'account_locked' : 'login_failed', { actor: user, target: user._id });
    throw new HttpError(401, 'invalid_credentials');
  }

  user.failedLogins = 0;
  user.lockedUntil = null;
  user.lastLoginAt = new Date();
  await user.save();
  issueSession(res, user);
  await audit(req, 'login', { actor: user, target: user._id });
  res.json({ user: user.toPublic() });
}

export async function logout(req, res) {
  // Invalide tous les jetons émis pour ce compte (déconnexion réelle, pas seulement côté navigateur).
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  clearSession(res);
  await audit(req, 'logout', { target: req.user._id });
  res.status(204).end();
}

export function me(req, res) {
  res.json({ user: req.user.toPublic() });
}

export async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash');
  const { currentPassword, newPassword } = validateChangePassword(req.body, { email: user.email, name: user.name });
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new HttpError(400, 'validation', { currentPassword: 'wrong' });
  }
  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date();
  user.tokenVersion += 1; // déconnecte les autres sessions
  await user.save();
  issueSession(res, user); // nouvelle session pour l'appareil courant
  await audit(req, 'password_changed', { target: user._id });
  res.json({ user: user.toPublic() });
}
