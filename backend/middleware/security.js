import helmet from 'helmet';
import env from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

/** En-têtes de sécurité. La CSP n'autorise que nos propres fichiers (aucun script/style inline). */
export function securityHeaders() {
  const csp = helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        // blob: : aperçu local de l'ordonnance choisie, avant envoi (le fichier ne quitte pas le navigateur).
        // googleusercontent.com : photos des auteurs d'avis Google (attribution exigée par Google).
        imgSrc: ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        // Carte Google Maps : chargée uniquement après consentement explicite du visiteur.
        frameSrc: ['https://www.google.com', 'https://maps.google.com'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        ...(env.isProd ? { upgradeInsecureRequests: [] } : {}),
      },
    },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    strictTransportSecurity: env.isProd ? { maxAge: 63072000, includeSubDomains: true, preload: false } : false,
  });
  return [
    csp,
    (_req, res, next) => {
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
      next();
    },
  ];
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Protection CSRF pour les requêtes qui modifient des données :
 *  1. cookie de session `SameSite=Strict` (jamais envoyé depuis un autre site) ;
 *  2. l'en-tête Origin doit être celui du site ;
 *  3. le corps doit être en JSON (un formulaire HTML d'un autre site ne peut pas en envoyer sans pré-vol CORS,
 *     et nous ne répondons à aucun pré-vol CORS).
 */
export function sameOriginOnly(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.get('origin');
  const expected = env.PUBLIC_ORIGIN || `${req.protocol}://${req.get('host')}`;
  if (!origin || origin !== expected) return next(new HttpError(403, 'bad_origin'));
  const hasBody = req.method !== 'DELETE' && Number(req.get('content-length') ?? 0) > 0;
  // Seule exception au JSON : l'envoi d'ordonnance (PDF/JPEG/PNG). Ces types déclenchent eux aussi un pré-vol
  // CORS depuis un autre site, et l'en-tête Origin reste vérifié ci-dessus.
  const fileUpload = /^\/requests\/[^/]+\/prescription$/.test(req.path) && req.is(['application/pdf', 'image/jpeg', 'image/png']);
  if (hasBody && !fileUpload && !req.is('application/json')) return next(new HttpError(415, 'json_only'));
  next();
}

/** Les réponses de l'API ne doivent jamais être mises en cache (données personnelles). */
export function noStore(_req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  next();
}
