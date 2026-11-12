import mongoose from 'mongoose';
import google from '../config/googleBusiness.js';
import GoogleSettings from '../models/GoogleSettings.js';
import ReviewCache from '../models/ReviewCache.js';
import { decrypt, encrypt, hmac, newToken, sameHash } from '../utils/crypto.js';
import logger from '../utils/logger.js';

/**
 * Avis Google de l'établissement, via l'API officielle Google Business Profile.
 *
 *   OAuth 2.0 (autorisation business.manage) → jeton d'accès rafraîchi automatiquement
 *   Account Management API v1      → comptes accessibles
 *   Business Information API v1    → établissements (titre, lien Maps, lien « laisser un avis »)
 *   My Business API v4 (reviews)   → avis, note moyenne et nombre total d'avis
 *
 * Aucun appel à Google pendant la visite d'un patient : le site lit la copie en base (ReviewCache),
 * renouvelée par synchronisation périodique ou manuelle. Aucun jeton n'apparaît dans les journaux.
 */

const RATING = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
const MAX_PAGES = 10; // 10 × 50 = 500 avis au plus par synchronisation
const DAY = 24 * 60 * 60 * 1000;

/** Erreur « métier » : `code` est affiché (traduit) dans l'administration ; jamais de secret dedans. */
export class GoogleError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status ?? null;
  }
}

export const isConfigured = () => Boolean(google.clientId && google.clientSecret);

export async function getSettings() {
  return (
    (await GoogleSettings.findOne({ key: 'google' })) ??
    (await GoogleSettings.create({ key: 'google', accountId: google.accountId, locationId: google.locationId }))
  );
}

async function refreshTokenOf(settings) {
  const s = await GoogleSettings.findById(settings._id).select('+refreshTokenEnc');
  return (s?.refreshTokenEnc ? decrypt(s.refreshTokenEnc) : null) ?? google.refreshToken;
}

/* ───────────── OAuth 2.0 ───────────── */

/** Lien de consentement Google. `state` (aléatoire, usage unique, 10 min) protège le retour. */
export async function buildAuthUrl() {
  if (!isConfigured() || !google.redirectUri) throw new GoogleError('not_configured');
  const state = newToken();
  const settings = await getSettings();
  await GoogleSettings.updateOne(
    { _id: settings._id },
    { oauthStateHash: hmac(state), oauthStateExpiresAt: new Date(Date.now() + 10 * 60 * 1000) },
  );
  const params = new URLSearchParams({
    client_id: google.clientId,
    redirect_uri: google.redirectUri,
    response_type: 'code',
    scope: google.scope,
    access_type: 'offline', // jeton de rafraîchissement : synchronisation sans intervention
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `${google.endpoints.auth}?${params}`;
}

async function postToken(params) {
  let res;
  try {
    res = await fetch(google.endpoints.token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ client_id: google.clientId, client_secret: google.clientSecret, ...params }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new GoogleError('network');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new GoogleError(body.error === 'invalid_grant' ? 'reconnect_required' : 'oauth_failed', res.status);
  return body;
}

/** Retour de Google après consentement : vérifie `state`, échange le code, conserve le jeton chiffré. */
export async function handleOAuthCallback({ code, state }) {
  if (typeof code !== 'string' || typeof state !== 'string' || code.length > 2000 || state.length > 100) {
    throw new GoogleError('oauth_failed');
  }
  const settings = await GoogleSettings.findOne({ key: 'google' }).select('+oauthStateHash +oauthStateExpiresAt');
  if (!settings?.oauthStateHash || !sameHash(settings.oauthStateHash, hmac(state)) || settings.oauthStateExpiresAt < new Date()) {
    throw new GoogleError('oauth_state');
  }
  settings.oauthStateHash = null;
  settings.oauthStateExpiresAt = null;
  await settings.save();

  const tokens = await postToken({ grant_type: 'authorization_code', code, redirect_uri: google.redirectUri });
  if (!tokens.refresh_token) throw new GoogleError('no_refresh_token');
  if (!String(tokens.scope ?? '').split(' ').includes(google.scope)) throw new GoogleError('scope_missing');
  await GoogleSettings.updateOne(
    { _id: settings._id },
    { refreshTokenEnc: encrypt(tokens.refresh_token), connectedAt: new Date(), lastError: null, lastErrorAt: null },
  );
  accessToken = { value: tokens.access_token, exp: Date.now() + (Number(tokens.expires_in) || 0) * 1000 };
}

export async function disconnect() {
  const settings = await getSettings();
  await GoogleSettings.updateOne({ _id: settings._id }, { refreshTokenEnc: null, connectedAt: null });
  accessToken = null;
}

let accessToken = null; // { value, exp } — en mémoire seulement

async function getAccessToken(settings, { force = false } = {}) {
  if (!force && accessToken && accessToken.exp - 60_000 > Date.now()) return accessToken.value;
  if (!isConfigured()) throw new GoogleError('not_configured');
  const refresh = await refreshTokenOf(settings);
  if (!refresh) throw new GoogleError('not_connected');
  const t = await postToken({ grant_type: 'refresh_token', refresh_token: refresh });
  if (typeof t.access_token !== 'string') throw new GoogleError('oauth_failed');
  accessToken = { value: t.access_token, exp: Date.now() + (Number(t.expires_in) || 3600) * 1000 };
  return accessToken.value;
}

/** Appel GET authentifié, avec un nouvel essai si le jeton d'accès a expiré entre-temps. */
async function googleGet(settings, url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAccessToken(settings, { force: attempt > 0 });
    let res;
    try {
      res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    } catch {
      throw new GoogleError('network');
    }
    if (res.status === 401 && attempt === 0) continue;
    const body = await res.json().catch(() => null);
    if (res.ok && body && typeof body === 'object') return body;
    const reason = body?.error?.status ?? '';
    if (res.status === 401) throw new GoogleError('reconnect_required', 401);
    if (res.status === 403) throw new GoogleError(reason === 'PERMISSION_DENIED' ? 'permission_denied' : 'api_not_enabled', 403);
    if (res.status === 404) throw new GoogleError('location_not_found', 404);
    if (res.status === 429) throw new GoogleError('quota', 429); // quota 0 = accès à l'API non encore approuvé
    throw new GoogleError('google_error', res.status);
  }
  throw new GoogleError('reconnect_required', 401);
}

/* ───────────── Comptes et établissements ───────────── */

export async function listLocations() {
  const settings = await getSettings();
  const accounts = [];
  let pageToken;
  do {
    const q = new URLSearchParams({ pageSize: '20', ...(pageToken ? { pageToken } : {}) });
    const body = await googleGet(settings, `${google.endpoints.accounts}/accounts?${q}`);
    for (const a of Array.isArray(body.accounts) ? body.accounts : []) {
      const id = /^accounts\/(\d+)$/.exec(a?.name ?? '')?.[1];
      if (id) accounts.push({ id, name: String(a.accountName ?? '').slice(0, 200), type: a.type ?? null });
    }
    pageToken = body.nextPageToken;
  } while (pageToken && accounts.length < 200);

  const out = [];
  for (const acc of accounts) {
    let token;
    do {
      const q = new URLSearchParams({ pageSize: '100', readMask: 'name,title,storefrontAddress,metadata', ...(token ? { pageToken: token } : {}) });
      const body = await googleGet(settings, `${google.endpoints.locations}/accounts/${acc.id}/locations?${q}`);
      for (const l of Array.isArray(body.locations) ? body.locations : []) {
        const id = /^locations\/(\d+)$/.exec(l?.name ?? '')?.[1];
        if (!id) continue;
        out.push({
          accountId: acc.id,
          accountName: acc.name,
          locationId: id,
          title: String(l.title ?? '').slice(0, 200),
          address: (l.storefrontAddress?.addressLines ?? []).concat(l.storefrontAddress?.locality ?? []).join(', ').slice(0, 300) || null,
          mapsUri: safeGoogleUrl(l.metadata?.mapsUri),
          newReviewUri: safeGoogleUrl(l.metadata?.newReviewUri),
        });
      }
      token = body.nextPageToken;
    } while (token && out.length < 500);
  }
  return out;
}

/** N'accepte que des liens https vers un domaine Google (affichés aux patients). */
function safeGoogleUrl(u) {
  try {
    const url = new URL(String(u));
    return url.protocol === 'https:' && /(^|\.)(google\.[a-z.]+|goo\.gl|g\.page)$/.test(url.hostname) ? url.href.slice(0, 500) : null;
  } catch {
    return null;
  }
}

export async function selectLocation({ accountId, locationId }) {
  const all = await listLocations();
  const loc = all.find((l) => l.accountId === accountId && l.locationId === locationId);
  if (!loc) throw new GoogleError('location_not_found');
  const settings = await getSettings();
  await GoogleSettings.updateOne(
    { _id: settings._id },
    { accountId, locationId, locationTitle: loc.title, mapsUri: loc.mapsUri, newReviewUri: loc.newReviewUri },
  );
  // L'ancienne copie appartient à un autre établissement : elle n'est plus affichée.
  // Filtre construit par le serveur (sanitizeFilter neutralise sinon les opérateurs $…).
  await ReviewCache.deleteMany({ location: mongoose.trusted({ $ne: `accounts/${accountId}/locations/${locationId}` }) });
}

/* ───────────── Avis ───────────── */

/** Avis tel que renvoyé par Google, contrôlé champ par champ ; null si inexploitable. */
function mapReview(r) {
  const rating = RATING[r?.starRating];
  const createTime = new Date(r?.createTime);
  if (!rating || typeof r.reviewId !== 'string' || Number.isNaN(createTime.getTime())) return null;
  const date = (d) => (d && !Number.isNaN(new Date(d).getTime()) ? new Date(d) : null);
  const text = (s) => (typeof s === 'string' && s.trim() ? s.slice(0, 10_000) : null);
  return {
    reviewId: r.reviewId.slice(0, 200),
    reviewerName: r.reviewer?.isAnonymous ? null : text(r.reviewer?.displayName)?.slice(0, 200) ?? null,
    isAnonymous: Boolean(r.reviewer?.isAnonymous),
    rating,
    comment: text(r.comment),
    createTime,
    updateTime: date(r.updateTime),
    reply: text(r.reviewReply?.comment),
    replyTime: date(r.reviewReply?.updateTime),
  };
}

async function fetchReviews(settings) {
  if (!settings.accountId || !settings.locationId) throw new GoogleError('location_missing');
  const base = `${google.endpoints.reviews}/accounts/${settings.accountId}/locations/${settings.locationId}/reviews`;
  const reviews = [];
  let averageRating = null;
  let totalReviewCount = 0;
  let pageToken;
  for (let page = 0; page < MAX_PAGES; page++) {
    const q = new URLSearchParams({ pageSize: '50', orderBy: 'updateTime desc', ...(pageToken ? { pageToken } : {}) });
    const body = await googleGet(settings, `${base}?${q}`);
    if (page === 0) {
      const avg = Number(body.averageRating);
      averageRating = Number.isFinite(avg) && avg >= 1 && avg <= 5 ? avg : null;
      totalReviewCount = Number.isInteger(body.totalReviewCount) && body.totalReviewCount >= 0 ? body.totalReviewCount : 0;
    }
    if (body.reviews !== undefined && !Array.isArray(body.reviews)) throw new GoogleError('invalid_response');
    for (const r of body.reviews ?? []) {
      const m = mapReview(r);
      if (m) reviews.push(m);
    }
    pageToken = typeof body.nextPageToken === 'string' ? body.nextPageToken : null;
    if (!pageToken) break;
  }
  return { averageRating, totalReviewCount, reviews };
}

let running = null;

/** Synchronisation : remplace la copie locale par la réponse de Google. Ne lève pas : renvoie le résultat. */
export function syncReviews({ reason = 'schedule' } = {}) {
  running ??= (async () => {
    const settings = await getSettings();
    const now = new Date();
    try {
      const data = await fetchReviews(settings);
      const location = `accounts/${settings.accountId}/locations/${settings.locationId}`;
      await ReviewCache.findOneAndUpdate(
        { location },
        { ...data, location, fetchedAt: now, expiresAt: new Date(now.getTime() + google.cacheMaxDays * DAY) },
        { upsert: true, runValidators: true },
      );
      await GoogleSettings.updateOne({ _id: settings._id }, { lastSyncAt: now, lastSuccessAt: now, lastError: null, lastErrorAt: null });
      logger.info({ reason, reviews: data.reviews.length, total: data.totalReviewCount }, 'Avis Google synchronisés');
      return { ok: true, count: data.reviews.length, total: data.totalReviewCount };
    } catch (err) {
      const code = err instanceof GoogleError ? err.code : 'internal';
      await GoogleSettings.updateOne({ _id: settings._id }, { lastSyncAt: now, lastError: code, lastErrorAt: now });
      logger.warn({ reason, code, status: err.status ?? null }, 'Synchronisation des avis Google impossible');
      return { ok: false, error: code };
    }
  })().finally(() => (running = null));
  return running;
}

/** Copie actuelle (sans appel à Google). */
export async function getCachedReviews() {
  const settings = await getSettings();
  if (!settings.accountId || !settings.locationId) return { settings, cache: null };
  const cache = await ReviewCache.findOne({ location: `accounts/${settings.accountId}/locations/${settings.locationId}` }).lean();
  return { settings, cache: cache && cache.expiresAt > new Date() ? cache : null };
}

/** Synchronisation périodique (au démarrage si la copie est ancienne, puis toutes les N heures). */
export function startReviewsSync() {
  const tick = async () => {
    try {
      if (!isConfigured()) return;
      const settings = await getSettings();
      if (!settings.accountId || !settings.locationId) return;
      const fresh = settings.lastSuccessAt && Date.now() - settings.lastSuccessAt.getTime() < google.syncHours * 3600_000 * 0.9;
      if (!fresh) await syncReviews();
    } catch (err) {
      logger.warn({ err: err.message }, 'Planification des avis Google');
    }
  };
  setTimeout(tick, 5_000).unref();
  setInterval(tick, google.syncHours * 3600_000).unref();
}
