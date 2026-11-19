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
  /** Ancien secret de signature des sessions (JWT) : n'est plus utilisé, toléré pour compatibilité. */
  JWT_SECRET: str('JWT_SECRET', { required: false }),
  /** Durée MAXIMALE d'une session d'administration (heures), même active. */
  SESSION_HOURS: int('SESSION_HOURS', 8, { min: 1, max: 24 }),
  /** Déconnexion automatique après N minutes sans activité. */
  SESSION_IDLE_MINUTES: int('SESSION_IDLE_MINUTES', 30, { min: 5, max: 240 }),
  /** Rôles pour lesquels la double authentification (TOTP) est OBLIGATOIRE (séparés par des virgules). */
  MFA_REQUIRED_ROLES: str('MFA_REQUIRED_ROLES', { fallback: 'super_admin,admin,doctor' })
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean),
  /** Nom affiché dans l'application d'authentification du téléphone. */
  MFA_ISSUER: str('MFA_ISSUER', { fallback: 'Centre Benchekroun' }),
  /** Antivirus ClamAV (démon clamd, protocole INSTREAM). Vide = pas d'analyse antivirus. */
  CLAMAV_HOST: str('CLAMAV_HOST', { fallback: '' }),
  CLAMAV_PORT: int('CLAMAV_PORT', 3310, { min: 1, max: 65535 }),
  /** true = refuser les ordonnances si l'antivirus est absent ou injoignable (recommandé en production). */
  CLAMAV_REQUIRED: str('CLAMAV_REQUIRED', { fallback: 'false' }) === 'true',
  /** Webhook (Slack, Discord, Teams…) recevant les alertes de sécurité critiques. Facultatif. */
  ALERT_WEBHOOK_URL: str('ALERT_WEBHOOK_URL', { fallback: '' }),
  /** Autorise une connexion MongoDB sans TLS en production (déconseillé ; réseau privé uniquement). */
  MONGODB_ALLOW_PLAINTEXT: str('MONGODB_ALLOW_PLAINTEXT', { fallback: 'false' }) === 'true',
  /** Nombre maximal de demandes de rendez-vous par numéro de téléphone sur 24 h. */
  MAX_REQUESTS_PER_PHONE_DAY: int('MAX_REQUESTS_PER_PHONE_DAY', 3, { min: 1, max: 50 }),
  /** Cloudflare Turnstile (CAPTCHA adaptatif, facultatif) : clé publique + clé secrète. */
  TURNSTILE_SITE_KEY: str('TURNSTILE_SITE_KEY', { fallback: '' }),
  TURNSTILE_SECRET: str('TURNSTILE_SECRET', { fallback: '' }),
  /** Origine publique du site (contrôle anti-CSRF). Ex. https://www.centre-benchekroun.ma */
  PUBLIC_ORIGIN: str('PUBLIC_ORIGIN', { fallback: '' }),
};

if (env.DATA_ENCRYPTION_KEY && Buffer.from(env.DATA_ENCRYPTION_KEY, 'base64').length !== 32) {
  errors.push('DATA_ENCRYPTION_KEY doit faire 32 octets encodés en base64');
}
if (env.HASH_SECRET && env.HASH_SECRET.length < 32) errors.push('HASH_SECRET doit faire au moins 32 caractères');
if (env.MONGODB_URI && !/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI)) errors.push('MONGODB_URI invalide');
if (isProd && !env.PUBLIC_ORIGIN) errors.push('PUBLIC_ORIGIN est requis en production');
if (env.PUBLIC_ORIGIN && !/^https?:\/\/[^/\s]+$/.test(env.PUBLIC_ORIGIN)) errors.push('PUBLIC_ORIGIN : origine seule, sans « / » final (ex. https://www.site.ma)');
if (isProd && env.PUBLIC_ORIGIN && !env.PUBLIC_ORIGIN.startsWith('https://')) errors.push('PUBLIC_ORIGIN doit être en https:// en production');
// Données de santé : en production, la connexion à MongoDB doit être chiffrée (Atlas « mongodb+srv » l'est par défaut).
if (isProd && env.MONGODB_URI && !env.MONGODB_ALLOW_PLAINTEXT) {
  const tlsOn = env.MONGODB_URI.startsWith('mongodb+srv://') || /[?&](tls|ssl)=true\b/i.test(env.MONGODB_URI);
  if (!tlsOn || /[?&](tls|ssl)=false\b/i.test(env.MONGODB_URI)) errors.push('MONGODB_URI doit utiliser TLS en production (mongodb+srv:// ou ?tls=true)');
  if (/[?&]tlsAllowInvalid(Certificates|Hostnames)=true/i.test(env.MONGODB_URI)) errors.push('MONGODB_URI : la vérification du certificat TLS ne doit pas être désactivée');
}
const KNOWN_ROLES = ['super_admin', 'admin', 'doctor', 'secretary'];
for (const r of env.MFA_REQUIRED_ROLES) if (!KNOWN_ROLES.includes(r)) errors.push(`MFA_REQUIRED_ROLES : rôle inconnu « ${r} »`);
if (isProd && !env.MFA_REQUIRED_ROLES.includes('super_admin')) errors.push('MFA_REQUIRED_ROLES doit inclure super_admin en production');
if (Boolean(env.TURNSTILE_SITE_KEY) !== Boolean(env.TURNSTILE_SECRET)) errors.push('TURNSTILE_SITE_KEY et TURNSTILE_SECRET vont ensemble');
if (env.ALERT_WEBHOOK_URL && !env.ALERT_WEBHOOK_URL.startsWith('https://')) errors.push('ALERT_WEBHOOK_URL doit être en https://');

if (errors.length) {
  console.error(`Configuration invalide (.env) :\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}

export default Object.freeze(env);
