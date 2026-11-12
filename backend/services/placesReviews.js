/**
 * Avis Google via l'API officielle Places (New) — Place Details.
 *   GET https://places.googleapis.com/v1/places/{PLACE_ID}   (en-têtes X-Goog-Api-Key et X-Goog-FieldMask)
 *
 * Sans dépendance : utilisé par les fonctions Vercel (api/reviews/*) et par le serveur Express.
 * Google renvoie la note moyenne, le nombre total d'avis et au plus 5 avis, « les plus pertinents »
 * selon Google. Règles Google Maps Platform respectées :
 *   - aucune copie des avis (lus en direct à chaque affichage) ;
 *   - auteur crédité (photo, nom, lien vers son profil), lien vers chaque avis sur Google Maps ;
 *   - attribution « Google Maps » et mention de l'ordre choisi par Google (affichées par le site).
 * La clé API n'est jamais transmise au navigateur ni écrite dans les journaux.
 */

// Enterprise + Atmosphere (à cause de `reviews`) : voir la tarification Google Maps Platform.
const FIELDS = 'id,displayName,rating,userRatingCount,googleMapsUri,googleMapsLinks,reviews';
const PLACE_ID = /^[A-Za-z0-9_-]{10,300}$/;

export class PlacesError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status ?? null;
  }
}

export function placesConfig(env = process.env) {
  const key = env.GOOGLE_PLACES_API_KEY?.trim() || null;
  const placeId = env.GOOGLE_PLACE_ID?.trim() || null;
  return {
    key,
    placeId,
    configured: Boolean(key && placeId),
    endpoint: env.GOOGLE_PLACES_ENDPOINT?.trim() || 'https://places.googleapis.com/v1',
  };
}

/** Lien https vers un domaine Google uniquement (affiché aux patients). */
function googleUrl(u, hosts = /(^|\.)(google\.[a-z.]+|goo\.gl|googleusercontent\.com)$/) {
  try {
    const url = new URL(String(u));
    return url.protocol === 'https:' && hosts.test(url.hostname) ? url.href.slice(0, 600) : null;
  } catch {
    return null;
  }
}

const text = (v, max = 10_000) => (typeof v === 'string' && v.trim() ? v.slice(0, max) : null);

function mapReview(r) {
  const rating = Number(r?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  // Texte de l'auteur, dans sa langue d'origine (sinon la version renvoyée par Google).
  const comment = text(r.originalText?.text) ?? text(r.text?.text);
  const date = r.publishTime && !Number.isNaN(Date.parse(r.publishTime)) ? new Date(r.publishTime).toISOString() : null;
  return {
    id: text(r.name, 300) ?? `${date}-${rating}`,
    author: text(r.authorAttribution?.displayName, 200),
    authorUri: googleUrl(r.authorAttribution?.uri),
    authorPhoto: googleUrl(r.authorAttribution?.photoUri, /(^|\.)googleusercontent\.com$/),
    anonymous: false,
    rating,
    comment,
    date,
    reviewUri: googleUrl(r.googleMapsUri),
    reply: null, // l'API Places ne fournit pas les réponses du propriétaire
  };
}

/** Appel unique à Place Details ; réponse normalisée au format de /api/reviews. */
export async function fetchPlaceReviews(cfg = placesConfig()) {
  if (!cfg.configured) throw new PlacesError('not_configured');
  if (!PLACE_ID.test(cfg.placeId)) throw new PlacesError('invalid_place_id');
  let res;
  try {
    res = await fetch(`${cfg.endpoint}/places/${encodeURIComponent(cfg.placeId)}`, {
      headers: { 'X-Goog-Api-Key': cfg.key, 'X-Goog-FieldMask': FIELDS, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new PlacesError('network');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || typeof body !== 'object') {
    const map = { 400: 'invalid_request', 403: 'permission_denied', 404: 'place_not_found', 429: 'quota' };
    throw new PlacesError(map[res.status] ?? 'google_error', res.status);
  }
  const rating = Number(body.rating);
  const count = Number(body.userRatingCount);
  const reviews = (Array.isArray(body.reviews) ? body.reviews : []).map(mapReview).filter((r) => r && r.comment);
  return {
    enabled: true,
    available: Number.isFinite(rating) || reviews.length > 0,
    source: 'places',
    placeName: text(body.displayName?.text, 200),
    averageRating: Number.isFinite(rating) && rating >= 1 && rating <= 5 ? rating : null,
    totalReviewCount: Number.isInteger(count) && count >= 0 ? count : 0,
    mapsUri: googleUrl(body.googleMapsLinks?.reviewsUri) ?? googleUrl(body.googleMapsUri),
    newReviewUri: googleUrl(body.googleMapsLinks?.writeAReviewUri),
    fetchedAt: new Date().toISOString(),
    reviews,
  };
}

/** Résumé sans les avis (pour /api/reviews/summary). */
export function summaryOnly({ reviews, ...rest }) {
  return rest;
}
