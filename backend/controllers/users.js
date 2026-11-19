import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import Quarantine from '../models/Quarantine.js';
import { canManageRole, manageableRoles } from '../config/roles.js';
import { validateCreateUser, validateSetPassword, validateUpdateUser } from '../validators/user.js';
import { revokeAllSessions } from '../middleware/auth.js';
import { hashPassword } from '../utils/password.js';
import { audit, verifyAuditChain } from '../utils/audit.js';
import { HttpError } from '../utils/httpError.js';

async function findUser(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id)) throw new HttpError(404, 'not_found');
  const user = await User.findById(id);
  if (!user) throw new HttpError(404, 'not_found');
  return user;
}

/** Un compte ne peut agir que sur les comptes d'un rôle qu'il a le droit de gérer (contrôle côté serveur, anti-IDOR). */
function assertCanManage(actor, target) {
  if (!canManageRole(actor.role, target.role)) throw new HttpError(403, 'forbidden');
}

export async function listUsers(req, res) {
  const users = await User.find({}).sort({ createdAt: 1 });
  res.json({
    items: users.map((u) => ({ ...u.toPublic(), manageable: canManageRole(req.user.role, u.role) && !u._id.equals(req.user._id) })),
    assignableRoles: manageableRoles(req.user.role),
  });
}

/** Création d'un compte : le mot de passe initial devra être changé à la première connexion. */
export async function createUser(req, res) {
  const data = validateCreateUser(req.body);
  if (!canManageRole(req.user.role, data.role)) throw new HttpError(403, 'forbidden');
  if (await User.exists({ email: data.email })) throw new HttpError(409, 'email_taken');
  const user = await User.create({
    email: data.email,
    name: data.name,
    role: data.role,
    passwordHash: await hashPassword(data.password),
    mustChangePassword: true,
  });
  await audit(req, data.role === 'super_admin' ? 'super_admin_created' : 'user_created', { target: user._id, meta: { email: user.email, role: user.role } });
  res.status(201).json({ item: user.toPublic() });
}

const SUPER = 'super_admin';

export async function updateUser(req, res) {
  const data = validateUpdateUser(req.body);
  const user = await findUser(req.params.id);
  const self = user._id.equals(req.user._id);
  if (self && (data.active === false || (data.role && data.role !== user.role))) throw new HttpError(400, 'cannot_demote_self');
  if (!self) assertCanManage(req.user, user);
  if (data.role && !canManageRole(req.user.role, data.role)) throw new HttpError(403, 'forbidden');

  const losingSuper = user.role === SUPER && user.active && (data.active === false || (data.role && data.role !== SUPER));
  if (losingSuper && (await User.countDocuments({ role: SUPER, active: true })) <= 1) throw new HttpError(400, 'last_admin');

  const changed = {};
  for (const k of ['name', 'role', 'active']) {
    if (data[k] !== undefined && data[k] !== user[k]) {
      changed[k] = data[k];
      user[k] = data[k];
    }
  }
  const revoke = data.active === false || Boolean(changed.role);
  if (revoke) user.tokenVersion += 1; // coupe immédiatement ses sessions
  if (data.unlock) {
    user.lockedUntil = null;
    user.failedLogins = 0;
    user.lockouts = 0;
    changed.unlocked = true;
  }
  await user.save();
  if (revoke) await revokeAllSessions(user._id);
  if (Object.keys(changed).length) await audit(req, 'user_updated', { target: user._id, meta: changed });
  res.json({ item: user.toPublic() });
}

/** Réinitialisation par un administrateur (pas d'e-mail) : mot de passe temporaire, à changer à la connexion. */
export async function setUserPassword(req, res) {
  const user = await findUser(req.params.id);
  if (user._id.equals(req.user._id)) throw new HttpError(400, 'use_account_page');
  assertCanManage(req.user, user);
  const { password } = validateSetPassword(req.body, { email: user.email, name: user.name });
  user.passwordHash = await hashPassword(password);
  user.mustChangePassword = true;
  user.tokenVersion += 1;
  user.lockedUntil = null;
  user.failedLogins = 0;
  await user.save();
  await revokeAllSessions(user._id);
  await audit(req, 'user_password_reset', { target: user._id });
  res.json({ item: user.toPublic() });
}

/** DELETE /api/admin/users/:id/mfa — téléphone perdu : la double authentification devra être reconfigurée. */
export async function resetUserMfa(req, res) {
  const user = await findUser(req.params.id);
  if (user._id.equals(req.user._id)) throw new HttpError(400, 'use_account_page');
  assertCanManage(req.user, user);
  await User.updateOne(
    { _id: user._id },
    { mfaEnabled: false, mfaSecretEnc: null, mfaPendingSecretEnc: null, mfaRecoveryHashes: [], mfaLastStep: -1, mfaEnabledAt: null, $inc: { tokenVersion: 1 } },
  );
  await revokeAllSessions(user._id);
  await audit(req, 'user_mfa_reset', { target: user._id });
  res.json({ item: (await User.findById(user._id)).toPublic() });
}

/** POST /api/admin/users/:id/sessions/revoke — déconnecte le compte de tous ses appareils. */
export async function revokeUserSessions(req, res) {
  const user = await findUser(req.params.id);
  if (!user._id.equals(req.user._id)) assertCanManage(req.user, user);
  await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
  await revokeAllSessions(user._id);
  await audit(req, 'user_sessions_revoked', { target: user._id });
  res.status(204).end();
}

export async function listAudit(req, res) {
  const page = Math.max(1, Math.min(1000, Number.parseInt(req.query.page, 10) || 1));
  const limit = 50;
  const [total, items] = await Promise.all([
    AuditLog.countDocuments({}),
    AuditLog.find({}).sort({ at: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  res.json({
    items: items.map((a) => ({
      id: a._id.toString(),
      at: a.at,
      actor: a.actorEmail,
      action: a.action,
      target: a.target,
      meta: a.meta ?? null,
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
}

/** GET /api/admin/audit/verify — contrôle d'intégrité du journal (super administrateur). */
export async function verifyAudit(req, res) {
  const result = await verifyAuditChain();
  await audit(req, result.ok ? 'audit_verified' : 'audit_chain_broken', { meta: { checked: result.checked, ...(result.firstBroken ?? {}) } });
  res.json(result);
}

/** GET /api/admin/quarantine — fichiers refusés par l'antivirus (métadonnées seulement, jamais le contenu). */
export async function listQuarantine(_req, res) {
  const items = await Quarantine.find({}).sort({ at: -1 }).limit(100).lean();
  res.json({ items: items.map((q) => ({ id: q._id.toString(), at: q.at, ref: q.ref, reason: q.reason, mime: q.mime, size: q.size, sha256: q.sha256, expiresAt: q.expiresAt })) });
}
