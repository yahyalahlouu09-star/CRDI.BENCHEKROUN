import env from '../config/env.js';
import logger from './logger.js';

/**
 * CAPTCHA ADAPTATIF (Cloudflare Turnstile, facultatif) : il n'est demandé que lorsque le comportement est
 * suspect (plusieurs demandes depuis la même adresse ou pour le même numéro). Les vrais patients ne le voient
 * presque jamais. Sans TURNSTILE_SITE_KEY / TURNSTILE_SECRET, il est désactivé.
 */
export const captchaEnabled = () => Boolean(env.TURNSTILE_SECRET);

export async function verifyCaptcha(token, ip) {
  if (!captchaEnabled()) return true;
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, ...(ip ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });
    const body = await res.json().catch(() => ({}));
    return body.success === true;
  } catch (err) {
    // Service de vérification injoignable : on refuse (fail closed) uniquement les requêtes déjà jugées suspectes.
    logger.warn({ reason: err.name }, 'Turnstile injoignable');
    return false;
  }
}
