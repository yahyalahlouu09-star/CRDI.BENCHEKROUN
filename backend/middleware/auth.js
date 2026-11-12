import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import { HttpError } from '../utils/httpError.js';

/** En production (HTTPS), le préfixe __Host- garantit un cookie Secure, sans domaine, sur tout le site. */
export const COOKIE_NAME = env.isProd ? '__Host-bk_session' : 'bk_session';
const JWT_OPTS = { algorithm: 'HS256', issuer: 'centre-benchekroun', audience: 'admin' };

export function issueSession(res, user) {
  const token = jwt.sign({ sub: user._id.toString(), tv: user.tokenVersion }, env.JWT_SECRET, {
    ...JWT_OPTS,
    expiresIn: `${env.SESSION_HOURS}h`,
  });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: env.SESSION_HOURS * 3600 * 1000,
  });
}

export function clearSession(res) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: env.isProd, sameSite: 'strict', path: '/' });
}

/**
 * Vérifie le JWT du cookie, puis l'état du compte EN BASE à chaque requête :
 * un compte désactivé, ou un jeton émis avant une déconnexion / un changement de mot de passe, est refusé.
 */
export function requireAuth({ allowPasswordChange = false } = {}) {
  return async (req, res, next) => {
    try {
      const token = req.cookies?.[COOKIE_NAME];
      if (!token) throw new HttpError(401, 'unauthenticated');
      let payload;
      try {
        payload = jwt.verify(token, env.JWT_SECRET, { ...JWT_OPTS, algorithms: ['HS256'] });
      } catch {
        clearSession(res);
        throw new HttpError(401, 'session_expired');
      }
      if (typeof payload.sub !== 'string' || !/^[a-f0-9]{24}$/.test(payload.sub)) throw new HttpError(401, 'unauthenticated');
      const user = await User.findById(payload.sub);
      if (!user || !user.active || user.tokenVersion !== payload.tv) {
        clearSession(res);
        throw new HttpError(401, 'session_expired');
      }
      if (user.mustChangePassword && !allowPasswordChange) throw new HttpError(403, 'password_change_required');
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'forbidden'));
