import { ROLES } from '../config/roles.js';
import { isEmail, validator } from './common.js';

const COMMON = new Set([
  'password1234', 'motdepasse123', 'azertyuiop12', 'qwertyuiop12', '123456789012', 'administrateur',
  'benchekroun123', 'centrebenchekroun', 'radiologie2024', 'radiologie2025', 'radiologie2026', 'welcome12345',
]);

/**
 * Politique de mot de passe (recommandations NIST/ANSSI) : longueur avant complexité.
 * ≥ 12 caractères, ≤ 256 caractères (Argon2id n'a pas la limite de 72 octets de bcrypt), pas de mot de passe
 * courant, pas l'e-mail ou le nom, au moins 5 caractères différents.
 * Retourne un code d'erreur ou null.
 */
export function checkPasswordPolicy(password, { email = '', name = '' } = {}) {
  if (typeof password !== 'string') return 'type';
  if (password.length < 12) return 'too_short';
  if (password.length > 256) return 'too_long';
  if (/^(.)\1+$/.test(password) || new Set(password).size < 5) return 'weak';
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
  v.only(['email', 'password']);
  emailField(v, true);
  const pw = v.body.password;
  if (typeof pw !== 'string' || !pw) v.fail('password', 'required');
  else if (pw.length > 256) v.fail('password', 'too_long');
  else v.out.password = pw;
  return v.done();
}

export function validateCreateUser(body) {
  const v = validator(body);
  v.only(['email', 'name', 'role', 'password']);
  emailField(v, true);
  v.text('name', { required: true, min: 2, max: 80 });
  v.oneOf('role', ROLES, { required: true });
  passwordField(v, 'password', { email: v.out.email, name: v.out.name });
  return v.done();
}

export function validateUpdateUser(body) {
  const v = validator(body);
  v.only(['name', 'role', 'active', 'unlock']);
  v.text('name', { min: 2, max: 80 });
  v.oneOf('role', ROLES);
  v.bool('active');
  if (v.body.unlock !== undefined) v.bool('unlock');
  return v.done();
}

export function validateSetPassword(body, ctx) {
  const v = validator(body);
  v.only(['password']);
  passwordField(v, 'password', ctx);
  return v.done();
}

export function validateChangePassword(body, ctx) {
  const v = validator(body);
  v.only(['currentPassword', 'newPassword']);
  const current = v.body.currentPassword;
  if (typeof current !== 'string' || !current) v.fail('currentPassword', 'required');
  else v.out.currentPassword = current;
  passwordField(v, 'newPassword', ctx);
  if (v.out.newPassword && v.out.newPassword === v.out.currentPassword) v.fail('newPassword', 'same');
  return v.done();
}

/**
 * Code de double authentification : { code: "123456" } ou { recoveryCode: "abcd-efgh" }.
 * `totpOnly` : seul le code à 6 chiffres est accepté (activation, désactivation, régénération).
 */
export function validateMfaCode(body, { totpOnly = false } = {}) {
  const v = validator(body);
  v.only(['code', 'recoveryCode', 'password']);
  const code = v.body.code;
  const recovery = v.body.recoveryCode;
  if (typeof code === 'string' && /^\d{6}$/.test(code.replace(/\s/g, ''))) v.out.code = code.replace(/\s/g, '');
  else if (!totpOnly && typeof recovery === 'string' && /^[a-z0-9-]{8,12}$/i.test(recovery.trim())) v.out.recoveryCode = recovery.trim();
  else v.fail('code', 'invalid');
  return v.done();
}
