/**
 * Journal JSON structuré (une ligne par événement, lisible par tout collecteur de logs : Render, Datadog, Loki…).
 *
 * Masquage automatique : toute clé sensible (mot de passe, jeton, cookie, nom, téléphone, note, fichier…) est
 * remplacée par « [masqué] », à n'importe quelle profondeur. Les chaînes ressemblant à un numéro de téléphone,
 * un e-mail ou un jeton sont également masquées. Les données médicales n'ont rien à faire ici.
 */
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, alert: 50 };
const threshold = LEVELS[process.env.LOG_LEVEL] ?? (process.env.NODE_ENV === 'test' ? LEVELS.error : LEVELS.info);

const SENSITIVE_KEY = /pass(word)?|pwd|secret|token|cookie|authorization|session|otp|mfa|code|recovery|name|phone|tel|note|comment|email|data|body|file|prescription|ordonnance|content/i;
// Clés techniques sûres malgré le motif ci-dessus.
const SAFE_KEYS = new Set(['ref', 'mime', 'size', 'exam', 'status', 'action', 'level', 'msg', 't', 'path', 'method', 'signal', 'db', 'reason', 'code', 'from', 'to', 'role', 'count', 'ok', 'seq', 'event', 'reqId', 'ms', 'statusCode', 'alert', 'err', 'stack', 'target', 'actor']);
const PHONE = /\+?\d[\d\s().-]{7,}\d/g;
const EMAIL = /[^\s@"']+@[^\s@"']+\.[a-z]{2,}/gi;
const LONG_TOKEN = /\b[A-Za-z0-9_-]{32,}\b/g;

function scrubString(s) {
  return s.replace(EMAIL, '[e-mail]').replace(PHONE, '[tél]').replace(LONG_TOKEN, '[jeton]');
}

export function redact(value, depth = 0) {
  if (depth > 6) return '[…]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return scrubString(value).slice(0, 2000);
  if (typeof value !== 'object') return value;
  if (Buffer.isBuffer(value)) return '[binaire]';
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (!SAFE_KEYS.has(k) && SENSITIVE_KEY.test(k)) out[k] = '[masqué]';
    else out[k] = redact(v, depth + 1);
  }
  return out;
}

function write(level, a, b) {
  if (LEVELS[level] < threshold) return;
  const [fields, msg] = typeof a === 'string' ? [{}, a] : [a ?? {}, b];
  const line = JSON.stringify({ t: new Date().toISOString(), level, msg: typeof msg === 'string' ? scrubString(msg) : msg, ...redact(fields) });
  (LEVELS[level] >= LEVELS.warn ? process.stderr : process.stdout).write(line + '\n');
}

export default {
  debug: (a, b) => write('debug', a, b),
  info: (a, b) => write('info', a, b),
  warn: (a, b) => write('warn', a, b),
  error: (a, b) => write('error', a, b),
  /** Événement de sécurité critique (toujours écrit, quel que soit LOG_LEVEL… sauf en test). */
  alert: (a, b) => write('alert', a, b),
};
