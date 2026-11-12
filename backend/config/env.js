/**
 * Variables d'environnement : lues et validées UNE fois au démarrage.
 * Le serveur refuse de démarrer si un secret manque ou est trop faible.
 */
const errors = [];

function str(name, { required = true, fallback } = {}) {
  const v = process.env[name]?.trim();
  if (v) return v;
  if (fallback !== undefined) return fallback;
  if (required) errors.push(`${name} est requis`);
  return '';
}

function int(name, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) errors.push(`${name} doit être un entier entre ${min} et ${max}`);
  return n;
}

const NODE_ENV = str('NODE_ENV', { fallback: 'development' });
const isProd = NODE_ENV === 'production';

const env = {
  NODE_ENV,
  isProd,
  isTest: NODE_ENV === 'test',
  PORT: int('PORT', 4000, { min: 1, max: 65535 }),
  /** Nombre de reverse proxies de confiance (Nginx, Caddy…) pour obtenir la vraie IP client. */
  TRUST_PROXY: int('TRUST_PROXY', 0, { min: 0, max: 10 }),
  MONGODB_URI: str('MONGODB_URI'),
  DATA_ENCRYPTION_KEY: str('DATA_ENCRYPTION_KEY'),
  HASH_SECRET: str('HASH_SECRET'),
  JWT_SECRET: str('JWT_SECRET'),
  /** Durée d'une session d'administration (heures). */
  SESSION_HOURS: int('SESSION_HOURS', 8, { min: 1, max: 24 }),
  /** Origine publique du site (contrôle anti-CSRF). Ex. https://www.centre-benchekroun.ma */
  PUBLIC_ORIGIN: str('PUBLIC_ORIGIN', { fallback: '' }),
};

if (env.DATA_ENCRYPTION_KEY && Buffer.from(env.DATA_ENCRYPTION_KEY, 'base64').length !== 32) {
  errors.push('DATA_ENCRYPTION_KEY doit faire 32 octets encodés en base64');
}
if (env.HASH_SECRET && env.HASH_SECRET.length < 32) errors.push('HASH_SECRET doit faire au moins 32 caractères');
if (env.JWT_SECRET && env.JWT_SECRET.length < 32) errors.push('JWT_SECRET doit faire au moins 32 caractères');
if (env.MONGODB_URI && !/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI)) errors.push('MONGODB_URI invalide');
if (isProd && !env.PUBLIC_ORIGIN) errors.push('PUBLIC_ORIGIN est requis en production');

if (errors.length) {
  console.error(`Configuration invalide (.env) :\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}

export default Object.freeze(env);
