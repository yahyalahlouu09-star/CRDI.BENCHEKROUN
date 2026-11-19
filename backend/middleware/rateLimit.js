import { rateLimit } from 'express-rate-limit';
import env from '../config/env.js';

/**
 * Limitation de débit par IP (stockage mémoire : adapté à une instance unique du serveur).
 * Derrière un reverse proxy, régler TRUST_PROXY pour que l'IP réelle du visiteur soit utilisée.
 */
const common = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, res, _next, options) => res.status(options.statusCode).json({ error: 'rate_limited' }),
};

/** Demandes de rendez-vous publiques : 5 par heure et par IP. */
export const requestLimiter = rateLimit({ ...common, windowMs: 60 * 60 * 1000, limit: 5 });

/** Envois d'ordonnance : 10 par heure et par IP (chaque envoi exige aussi un jeton à usage unique). */
export const uploadLimiter = rateLimit({ ...common, windowMs: 60 * 60 * 1000, limit: 10 });

/** Synchronisations manuelles des avis Google : 10 par heure (préserve le quota de l'API Google). */
export const syncLimiter = rateLimit({ ...common, windowMs: 60 * 60 * 1000, limit: 10 });

/** Tentatives de connexion : 10 par 15 minutes et par IP (en plus du verrouillage par compte). */
export const loginLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 10 });

/** Codes de double authentification : 10 par 15 minutes et par IP (en plus de la limite par session). */
export const mfaLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 10 });

/** Garde-fou global de l'API. */
export const apiLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 600 });
