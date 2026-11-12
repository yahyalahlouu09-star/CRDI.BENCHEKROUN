import google from '../config/googleBusiness.js';
import GoogleSettings from '../models/GoogleSettings.js';
import {
  GoogleError,
  buildAuthUrl,
  disconnect,
  getCachedReviews,
  getSettings,
  handleOAuthCallback,
  isConfigured,
  listLocations,
  selectLocation,
  syncReviews,
} from '../services/googleReviewsService.js';
import { audit } from '../utils/audit.js';
import { HttpError } from '../utils/httpError.js';
import logger from '../utils/logger.js';

/* ───────────── Public ───────────── */

// Données publiques (déjà visibles sur Google) : petit cache navigateur pour alléger le serveur.
const publicCache = (res) => res.setHeader('Cache-Control', 'public, max-age=300');

function summaryOf(settings, cache) {
  return {
    enabled: settings.enabled,
    available: Boolean(cache),
    averageRating: cache?.averageRating ?? null,
    totalReviewCount: cache?.totalReviewCount ?? 0,
    mapsUri: settings.mapsUri,
    newReviewUri: settings.newReviewUri,
    fetchedAt: cache?.fetchedAt ?? null,
  };
}

/** GET /api/reviews/summary — note moyenne et nombre d'avis fournis par Google (jamais recalculés). */
export async function reviewsSummary(_req, res) {
  const { settings, cache } = await getCachedReviews();
  publicCache(res);
  res.json(settings.enabled ? summaryOf(settings, cache) : { enabled: false, available: false });
}

/**
 * GET /api/reviews?limit=20 — avis avec commentaire, du plus récent au plus ancien, tels que renvoyés par
 * Google. Aucun tri ni filtre selon la note : un avis à 1 étoile est affiché comme un avis à 5 étoiles.
 */
export async function listReviews(req, res) {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit ?? '20', 10) || 20, 1), 50);
  const { settings, cache } = await getCachedReviews();
  publicCache(res);
  if (!settings.enabled) return res.json({ enabled: false, available: false, reviews: [] });
  const reviews = (cache?.reviews ?? [])
    .filter((r) => r.comment)
    .slice(0, limit)
    .map((r) => ({
      id: r.reviewId,
      author: r.reviewerName,
      anonymous: r.isAnonymous,
      rating: r.rating,
      comment: r.comment,
      date: r.createTime,
      updated: r.updateTime,
      reply: r.reply ? { comment: r.reply, date: r.replyTime } : null,
    }));
  res.json({ ...summaryOf(settings, cache), reviews });
}

/* ───────────── OAuth ───────────── */

/**
 * GET /api/google/oauth/callback — retour de Google après consentement.
 * Le cookie de session (SameSite=Strict) n'accompagne pas une redirection venant de Google :
 * l'autorisation repose sur `state`, aléatoire, à usage unique et créé par un administrateur connecté.
 */
export async function oauthCallback(req, res) {
  let status = 'connected';
  try {
    if (req.query.error) throw new GoogleError('oauth_denied');
    await handleOAuthCallback({ code: req.query.code, state: req.query.state });
    await audit(req, 'google_connected');
    syncReviews({ reason: 'connect' }); // en arrière-plan
  } catch (err) {
    status = err instanceof GoogleError ? err.code : 'oauth_failed';
    logger.warn({ code: status }, 'Connexion Google refusée');
  }
  res.redirect(302, `/admin/#/google/${encodeURIComponent(status)}`);
}

/* ───────────── Administration (administrateurs) ───────────── */

async function statusPayload() {
  const settings = await GoogleSettings.findOne({ key: 'google' }).select('+refreshTokenEnc') ?? (await getSettings());
  const { cache } = await getCachedReviews();
  return {
    configured: isConfigured(),
    redirectUri: google.redirectUri,
    connected: Boolean(settings.refreshTokenEnc || google.refreshToken),
    connectionSource: settings.refreshTokenEnc ? 'admin' : google.refreshToken ? 'env' : null,
    connectedAt: settings.connectedAt,
    accountId: settings.accountId,
    locationId: settings.locationId,
    locationTitle: settings.locationTitle,
    mapsUri: settings.mapsUri,
    newReviewUri: settings.newReviewUri,
    enabled: settings.enabled,
    syncHours: google.syncHours,
    lastSyncAt: settings.lastSyncAt,
    lastSuccessAt: settings.lastSuccessAt,
    lastError: settings.lastError,
    lastErrorAt: settings.lastErrorAt,
    cache: cache
      ? { reviews: cache.reviews.length, withComment: cache.reviews.filter((r) => r.comment).length, averageRating: cache.averageRating, totalReviewCount: cache.totalReviewCount, fetchedAt: cache.fetchedAt, expiresAt: cache.expiresAt }
      : null,
  };
}

/** GET /api/admin/google */
export async function googleStatus(_req, res) {
  res.json(await statusPayload());
}

/** GET /api/admin/google/connect → { url } : lien de consentement Google. */
export async function googleConnect(_req, res) {
  try {
    res.json({ url: await buildAuthUrl() });
  } catch (err) {
    if (err instanceof GoogleError) throw new HttpError(400, err.code);
    throw err;
  }
}

/** DELETE /api/admin/google/connection — oublie le jeton (la copie des avis expire d'elle-même). */
export async function googleDisconnect(req, res) {
  await disconnect();
  await audit(req, 'google_disconnected');
  res.json(await statusPayload());
}

/** GET /api/admin/google/locations — établissements accessibles avec le compte connecté. */
export async function googleLocations(_req, res) {
  try {
    res.json({ items: await listLocations() });
  } catch (err) {
    if (err instanceof GoogleError) throw new HttpError(502, err.code);
    throw err;
  }
}

const ID = /^\d{1,40}$/;

/** PUT /api/admin/google/settings — { accountId, locationId } et/ou { enabled }. */
export async function googleSettings(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const changes = {};
  if (body.enabled !== undefined) {
    if (typeof body.enabled !== 'boolean') throw new HttpError(400, 'validation', { enabled: 'type' });
    const settings = await getSettings();
    await GoogleSettings.updateOne({ _id: settings._id }, { enabled: body.enabled });
    changes.enabled = body.enabled;
  }
  if (body.accountId !== undefined || body.locationId !== undefined) {
    if (!ID.test(String(body.accountId ?? '')) || !ID.test(String(body.locationId ?? ''))) {
      throw new HttpError(400, 'validation', { location: 'invalid' });
    }
    try {
      await selectLocation({ accountId: String(body.accountId), locationId: String(body.locationId) });
    } catch (err) {
      if (err instanceof GoogleError) throw new HttpError(502, err.code);
      throw err;
    }
    changes.location = `${body.accountId}/${body.locationId}`;
    syncReviews({ reason: 'location' });
  }
  if (Object.keys(changes).length) await audit(req, 'google_settings', { meta: changes });
  res.json(await statusPayload());
}

/** POST /api/admin/google/sync — synchronisation manuelle (attend le résultat). */
export async function googleSync(req, res) {
  const result = await syncReviews({ reason: 'manual' });
  await audit(req, 'google_sync', { meta: { ok: result.ok, ...(result.error ? { error: result.error } : { count: result.count }) } });
  res.json({ result, status: await statusPayload() });
}
