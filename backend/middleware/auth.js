import mongoose from 'mongoose';
import env from '../config/env.js';
import { can } from '../config/roles.js';
import Session from '../models/Session.js';
import User from '../models/User.js';
import { hmac, newToken } from '../utils/crypto.js';
import { HttpError } from '../utils/httpError.js';
import { audit } from '../utils/audit.js';

/** En production (HTTPS), le préfixe __Host- garantit un cookie Secure, sans domaine, sur tout le site. */
export const COOKIE_NAME = env.isProd ? '__Host-bk_session' : 'bk_session';
const COOKIE_OPTS = { httpOnly: true, secure: env.isProd, sameSite: 'strict', path: '/' };
const MIN = 60 * 1000;
const STAGE_TTL = { mfa: 5 * MIN, mfa_setup: 15 * MIN };
/** On ne réécrit `lastSeenAt` qu'une fois par minute (évite une écriture en base par requête). */
const TOUCH_EVERY = MIN;

const uaHash = (req) => hmac(`ua:${req.get('user-agent') ?? ''}`);

/** Libellé lisible de l'appareil (navigateur · système), sans donnée identifiante. */
function deviceLabel(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} · ${os}` : browser;
}

/**
 * Ouvre une nouvelle session (nouvel identifiant à CHAQUE étape : connexion, double authentification,
 * changement de mot de passe — protection contre la fixation de session). L'ancienne session est supprimée.
 */
export async function openSession(req, res, user, stage = 'full') {
  const previous = req.cookies?.[COOKIE_NAME];
  if (previous) await Session.deleteOne({ idHash: hmac(`sid:${previous}`) });
  const token = newToken();
  const now = Date.now();
  const ttl = STAGE_TTL[stage] ?? env.SESSION_HOURS * 3600 * 1000;
  await Session.create({
    idHash: hmac(`sid:${token}`),
    user: user._id,
    stage,
    tokenVersion: user.tokenVersion,
    expiresAt: new Date(now + ttl),
    ipHash: req.ip ? hmac(req.ip) : null,
    uaHash: uaHash(req),
    device: deviceLabel(req.get('user-agent')),
  });
  // Cookie de session « navigateur » (pas de maxAge) : il disparaît à la fermeture du navigateur.
  res.cookie(COOKIE_NAME, token, COOKIE_OPTS);
  return token;
}

export function clearSession(res) {
  res.clearCookie(COOKIE_NAME, COOKIE_OPTS);
}

export async function destroyCurrentSession(req, res) {
  const token = req.cookies?.[COOKIE_NAME];
  if (token) await Session.deleteOne({ idHash: hmac(`sid:${token}`) });
  clearSession(res);
}

/** Révoque toutes les sessions d'un compte (sauf éventuellement la session courante). */
export async function revokeAllSessions(userId, { exceptId } = {}) {
  const filter = { user: userId };
  if (exceptId) filter._id = mongoose.trusted({ $ne: exceptId });
  await Session.deleteMany(filter);
}

/** Charge la session du cookie et son compte ; vérifie expiration, inactivité, navigateur et état du compte. */
async function loadSession(req, res) {
  const token = req.cookies?.[COOKIE_NAME];
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new HttpError(401, 'unauthenticated');
  const session = await Session.findOne({ idHash: hmac(`sid:${token}`) });
  const now = Date.now();
  if (!session || session.expiresAt.getTime() <= now) {
    clearSession(res);
    throw new HttpError(401, 'session_expired');
  }
  if (session.stage === 'full' && now - session.lastSeenAt.getTime() > env.SESSION_IDLE_MINUTES * MIN) {
    await session.deleteOne();
    clearSession(res);
    throw new HttpError(401, 'session_idle');
  }
  if (session.uaHash && session.uaHash !== uaHash(req)) {
    // Cookie présenté par un autre navigateur que celui de la connexion : probable vol de session.
    await session.deleteOne();
    clearSession(res);
    await audit(req, 'session_hijack_suspected', { target: String(session.user) });
    throw new HttpError(401, 'session_expired');
  }
  const user = await User.findById(session.user);
  if (!user || !user.active || user.tokenVersion !== session.tokenVersion) {
    await session.deleteOne();
    clearSession(res);
    throw new HttpError(401, 'session_expired');
  }
  if (session.stage === 'full' && now - session.lastSeenAt.getTime() > TOUCH_EVERY) {
    session.lastSeenAt = new Date(now);
    await session.save();
  }
  return { session, user };
}

/**
 * Session en cours de double authentification (étape « mfa » ou « mfa_setup ») : seules les routes
 * de vérification / configuration de la double authentification l'acceptent.
 */
export function requirePendingSession(...stages) {
  return async (req, res, next) => {
    try {
      const { session, user } = await loadSession(req, res);
      if (!stages.includes(session.stage)) throw new HttpError(403, 'forbidden');
      req.session = session;
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Session complète obligatoire. Vérifie en base, à chaque requête, la session ET le compte :
 * un compte désactivé, une session révoquée ou expirée sont refusés immédiatement.
 */
export function requireAuth({ allowPasswordChange = false } = {}) {
  return async (req, res, next) => {
    try {
      const { session, user } = await loadSession(req, res);
      if (session.stage === 'mfa') throw new HttpError(401, 'mfa_required');
      if (session.stage === 'mfa_setup') throw new HttpError(403, 'mfa_setup_required');
      if (user.mustChangePassword && !allowPasswordChange) throw new HttpError(403, 'password_change_required');
      req.session = session;
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Autorisation par permission (config/roles.js), évaluée sur le rôle EN BASE. */
export const requirePermission = (permission) => (req, _res, next) =>
  can(req.user?.role, permission) ? next() : next(new HttpError(403, 'forbidden'));
