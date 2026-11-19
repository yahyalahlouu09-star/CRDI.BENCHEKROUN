import argon2 from 'argon2';
import bcrypt from 'bcrypt';

/**
 * Hachage des mots de passe : Argon2id (recommandation OWASP 2024 : m=19 Mio, t=2, p=1 au minimum ;
 * on prend une marge : 64 Mio, t=3). Les anciens hachages bcrypt restent vérifiables et sont convertis
 * en Argon2id automatiquement à la connexion suivante (aucune action demandée aux utilisateurs).
 */
const OPTIONS = { type: argon2.argon2id, memoryCost: 64 * 1024, timeCost: 3, parallelism: 1 };

export const hashPassword = (plain) => argon2.hash(plain, OPTIONS);

const isBcrypt = (hash) => /^\$2[aby]\$/.test(hash ?? '');

export async function verifyPassword(hash, plain) {
  if (typeof hash !== 'string' || typeof plain !== 'string') return false;
  try {
    if (isBcrypt(hash)) return await bcrypt.compare(plain, hash);
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

/** Vrai si le hachage doit être recalculé (ancien bcrypt, ou paramètres Argon2 renforcés depuis). */
export function needsRehash(hash) {
  if (isBcrypt(hash)) return true;
  try {
    return argon2.needsRehash(hash, OPTIONS);
  } catch {
    return true;
  }
}

/** Hachage factice : égalise le temps de réponse quand l'e-mail n'existe pas (pas d'énumération de comptes). */
let dummy;
export async function burnTime(plain) {
  dummy ??= await hashPassword(`dummy-${Math.random()}`);
  await verifyPassword(dummy, String(plain ?? ''));
}
