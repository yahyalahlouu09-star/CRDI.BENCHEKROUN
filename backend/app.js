import express from 'express';
import cookieParser from 'cookie-parser';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import env from './config/env.js';
import api from './routes/api.js';
import { allowedMethods, rejectMalformed, securityHeaders } from './middleware/security.js';
import { errorHandler } from './middleware/error.js';

export const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../frontend/dist');
const LANGS = ['fr', 'ar', 'en'];
const YEAR = 365 * 24 * 3600;

/** Langue préférée : choix mémorisé (cookie `lang`), sinon langue du navigateur, sinon français. */
function preferredLang(req) {
  const saved = req.cookies?.lang;
  if (LANGS.includes(saved)) return saved;
  return req.acceptsLanguages(...LANGS) || 'fr';
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.set('query parser', 'simple');

  app.use(rejectMalformed, allowedMethods);
  app.use(securityHeaders());
  app.use(cookieParser());
  app.use('/api', express.json({ limit: '10kb', strict: true }), api);

  // ── Site statique (généré par `npm run build`) ──
  app.get('/', (req, res) => {
    res.setHeader('Vary', 'Accept-Language, Cookie');
    res.redirect(302, `/${preferredLang(req)}/`);
  });

  app.use('/admin', (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  app.use(
    express.static(DIST, {
      index: 'index.html',
      redirect: true,
      dotfiles: 'ignore',
      setHeaders(res, filePath) {
        const rel = path.relative(DIST, filePath).split(path.sep).join('/');
        if (/^(assets|images|videos)\//.test(rel)) res.setHeader('Cache-Control', `public, max-age=${YEAR}, immutable`);
        else if (rel.startsWith('fonts/')) res.setHeader('Cache-Control', `public, max-age=${30 * 24 * 3600}`);
        else if (rel.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
        else res.setHeader('Cache-Control', 'public, max-age=86400');
      },
    }),
  );

  // Page 404 dans la langue de l'URL demandée.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const lang = LANGS.find((l) => req.path === `/${l}` || req.path.startsWith(`/${l}/`)) ?? preferredLang(req);
    const page = path.join(DIST, lang, '404.html');
    if (!existsSync(page)) return res.status(404).type('text').send('404');
    res.status(404).setHeader('Cache-Control', 'no-cache');
    res.sendFile(page);
  });

  app.use(errorHandler);
  return app;
}
