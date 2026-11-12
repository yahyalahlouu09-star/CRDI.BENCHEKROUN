import { ROLES } from '../models/User.js';
import { isEmail, validator } from './common.js';

const COMMON = new Set([
  'password1234', 'motdepasse123', 'azertyuiop12', 'qwertyuiop12', '123456789012', 'administrateur',
  'benchekroun123', 'centrebenchekroun', 'radiologie2024', 'radiologie2025', 'radiologie2026', 'welcome12345',
]);

/**
 * Politique de mot de passe (recommandations NIST/ANSSI) : longueur avant complexité.
 * ≥ 12 caractères, ≤ 72 octets (limite bcrypt), pas de mot de passe courant, pas l'e-mail ou le nom.
 * Retourne un code d'erreur ou null.
 */
export function checkPasswordPolicy(password, { email = '', name = '' } = {}) {
  if (typeof password !== 'string') return 'type';
  if (password.length < 12) return 'too_short';
  if (Buffer.byteLength(password, 'utf8') > 72) return 'too_long';
  if (/^(.)\1+$/.test(password)) return 'weak';
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return 'weak';
  const local = email.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) return 'personal';
  const n = name.toLowerCase().replace(/\s+/g, '');
  if (n.length >= 4 && lower.replace(/\s+/g, '').includes(n)) return 'personal';
  return null;
}

function emailField(v, required) {
  const raw = v.body.email;
  if (raw === undefined || raw === '') {
    if (required) v.fail('email', 'required');
    return;
  }
  if (typeof raw !== 'string' || !isEmail(raw.trim())) return void v.fail('email', 'invalid');
  v.out.email = raw.trim().toLowerCase();
}

function passwordField(v, field, ctx) {
  const pw = v.body[field];
  if (pw === undefined || pw === '') return void v.fail(field, 'required');
  const err = checkPasswordPolicy(pw, ctx);
  if (err) return void v.fail(field, err);
  v.out[field] = pw; // jamais nettoyé/modifié : haché tel quel
}

export function validateLogin(body) {
  const v = validator(body);
  emailField(v, true);
  const pw = v.body.password;
  if (typeof pw !== 'string' || !pw) v.fail('password', 'required');
  else if (Buffer.byteLength(pw, 'utf8') > 72) v.fail('password', 'too_long');
  else v.out.password = pw;
  return v.done();
}

export function validateCreateUser(body) {
  const v = validator(body);
  emailField(v, true);
  v.text('name', { required: true, min: 2, max: 80 });
  v.oneOf('role', ROLES, { required: true });
  passwordField(v, 'password', { email: v.out.email, name: v.out.name });
  return v.done();
}

export function validateUpdateUser(body) {
  const v = validator(body);
  v.text('name', { min: 2, max: 80 });
  v.oneOf('role', ROLES);
  v.bool('active');
  if (v.body.unlock !== undefined) v.bool('unlock');
  return v.done();
}

export function validateSetPassword(body, ctx) {
  const v = validator(body);
  passwordField(v, 'password', ctx);
  return v.done();
}

export function validateChangePassword(body, ctx) {
  const v = validator(body);
  const current = v.body.currentPassword;
  if (typeof current !== 'string' || !current) v.fail('currentPassword', 'required');
  else v.out.currentPassword = current;
  passwordField(v, 'newPassword', ctx);
  if (v.out.newPassword && v.out.newPassword === v.out.currentPassword) v.fail('newPassword', 'same');
  return v.done();
}
