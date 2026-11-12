import { PlacesError, fetchPlaceReviews, placesConfig, summaryOnly } from '../../backend/services/placesReviews.js';

/**
 * Fonctions Vercel : avis Google lus en direct par l'API Places (New), côté serveur.
 * La clé (GOOGLE_PLACES_API_KEY) reste dans les variables d'environnement Vercel.
 * Aucune mise en cache des avis (règles Google Maps Platform) : un appel par affichage de la section.
 */
export function makeHandler({ summary = false } = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return res.status(405).json({ error: 'method_not_allowed' });
    }
    const cfg = placesConfig();
    if (!cfg.configured) return res.status(200).json({ enabled: true, available: false, reviews: [] });
    try {
      const data = await fetchPlaceReviews(cfg);
      return res.status(200).json(summary ? summaryOnly(data) : data);
    } catch (err) {
      const code = err instanceof PlacesError ? err.code : 'internal';
      console.warn(`[avis] Places API indisponible : ${code}${err.status ? ` (${err.status})` : ''}`);
      return res.status(200).json({ enabled: true, available: false, error: code, reviews: [] });
    }
  };
}
