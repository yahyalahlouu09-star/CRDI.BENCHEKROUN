import { HttpError } from '../utils/httpError.js';
import logger from '../utils/logger.js';

export function apiNotFound(_req, _res, next) {
  next(new HttpError(404, 'not_found'));
}

/** Réponses d'erreur uniformes `{ error, details? }`. Aucun détail technique n'est renvoyé au client. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.code, ...(err.details ? { details: err.details } : {}) });
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad_json' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'too_large' });
  if (err?.name === 'ValidationError' || err?.name === 'CastError') return res.status(400).json({ error: 'validation' });

  logger.error({ err: err?.message, stack: err?.stack?.split('\n').slice(0, 4).join(' | '), path: req.path }, 'Erreur serveur');
  res.status(500).json({ error: 'server' });
}
