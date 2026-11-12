import bcrypt from 'bcrypt';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { validateCreateUser, validateSetPassword, validateUpdateUser } from '../validators/user.js';
import { BCRYPT_ROUNDS } from './auth.js';
import { audit } from '../utils/audit.js';
import { HttpError } from '../utils/httpError.js';

async function findUser(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id)) throw new HttpError(404, 'not_found');
  const user = await User.findById(id);
  if (!user) throw new HttpError(404, 'not_found');
  return user;
}

export async function listUsers(_req, res) {
  const users = await User.find({}).sort({ createdAt: 1 });
  res.json({ items: users.map((u) => u.toPublic()) });
}

/** Création d'un compte : le mot de passe initial devra être changé à la première connexion. */
export async function createUser(req, res) {
  const data = validateCreateUser(req.body);
  if (await User.exists({ email: data.email })) throw new HttpError(409, 'email_taken');
  const user = await User.create({
    email: data.email,
    name: data.name,
    role: data.role,
    passwordHash: await bcrypt.hash(data.password, BCRYPT_ROUNDS),
    mustChangePassword: true,
  });
  await audit(req, 'user_created', { target: user._id, meta: { email: user.email, role: user.role } });
  res.status(201).json({ item: user.toPublic() });
}

export async function updateUser(req, res) {
  const data = validateUpdateUser(req.body);
  const user = await findUser(req.params.id);
  const self = user._id.equals(req.user._id);

  if (self && (data.active === false || (data.role && data.role !== 'admin'))) throw new HttpError(400, 'cannot_demote_self');
  const losingAdmin = user.role === 'admin' && user.active && (data.active === false || (data.role && data.role !== 'admin'));
  if (losingAdmin && (await User.countDocuments({ role: 'admin', active: true })) <= 1) throw new HttpError(400, 'last_admin');

  const changed = {};
  for (const k of ['name', 'role', 'active']) {
    if (data[k] !== undefined && data[k] !== user[k]) {
      changed[k] = data[k];
      user[k] = data[k];
    }
  }
  if (data.active === false) user.tokenVersion += 1; // coupe immédiatement ses sessions
  if (data.role && changed.role) user.tokenVersion += 1;
  if (data.unlock) {
    user.lockedUntil = null;
    user.failedLogins = 0;
    changed.unlocked = true;
  }
  await user.save();
  if (Object.keys(changed).length) await audit(req, 'user_updated', { target: user._id, meta: changed });
  res.json({ item: user.toPublic() });
}

/** Réinitialisation par un administrateur (pas d'e-mail) : mot de passe temporaire, à changer à la connexion. */
export async function setUserPassword(req, res) {
  const user = await findUser(req.params.id);
  const { password } = validateSetPassword(req.body, { email: user.email, name: user.name });
  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.mustChangePassword = true;
  user.tokenVersion += 1;
  user.lockedUntil = null;
  user.failedLogins = 0;
  await user.save();
  await audit(req, 'user_password_reset', { target: user._id });
  res.json({ item: user.toPublic() });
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
