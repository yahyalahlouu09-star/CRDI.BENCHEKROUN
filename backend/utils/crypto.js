import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt } from 'node:crypto';

/**
 * Chiffrement applicatif AES-256-GCM (authentifié) des données patients.
 * Format : "v1.<iv>.<tag>.<ciphertext>" en base64url — le préfixe permet une future rotation de clé.
 */
const VERSION = 'v1';
let key = null;
let hashSecret = null;

export function initCrypto({ encryptionKey, hashSecret: secret }) {
  const k = Buffer.from(encryptionKey, 'base64');
  if (k.length !== 32) throw new Error('Clé de chiffrement invalide');
  key = k;
  hashSecret = secret;
}

function requireKey() {
  if (!key) throw new Error('Chiffrement non initialisé');
  return key;
}

export function encrypt(plain) {
  if (plain === null || plain === undefined || plain === '') return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', requireKey(), iv);
  const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return [VERSION, iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
}

export function decrypt(payload) {
  if (!payload) return null;
  const [version, iv, tag, ct] = payload.split('.');
  if (version !== VERSION || !iv || !tag || ct === undefined) throw new Error('Format chiffré inconnu');
  const decipher = createDecipheriv('aes-256-gcm', requireKey(), Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(ct, 'base64url')), decipher.final()]).toString('utf8');
}

/** Empreinte irréversible (IP, index de recherche téléphone) : HMAC-SHA256 avec secret serveur. */
export function hmac(value) {
  if (!hashSecret) throw new Error('Hachage non initialisé');
  return createHmac('sha256', hashSecret).update(String(value)).digest('hex');
}

/** Référence lisible au téléphone : sans 0/O ni 1/I/L. Ex. "BK-7F3K9Q". */
const REF_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function newReference() {
  let s = '';
  for (let i = 0; i < 6; i++) s += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `BK-${s}`;
}
