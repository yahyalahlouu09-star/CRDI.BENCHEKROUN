#!/usr/bin/env node
/**
 * Trouver le Place ID de la fiche Google du centre (API Places (New) — Text Search) :
 *   GOOGLE_PLACES_API_KEY=… npm run places:find -- "Centre Benchekroun radiologie Fès"
 * Affiche les établissements correspondants : copier l'identifiant du bon dans GOOGLE_PLACE_ID.
 */
const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
const query = process.argv.slice(2).join(' ').trim();
if (!key || !query) {
  console.error('Usage : GOOGLE_PLACES_API_KEY=… npm run places:find -- "nom et ville de l’établissement"');
  process.exit(1);
}
const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount' },
  body: JSON.stringify({ textQuery: query, languageCode: 'fr' }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`Erreur Google ${res.status} : ${body.error?.status ?? ''} ${body.error?.message ?? ''}`.trim());
  process.exit(1);
}
if (!body.places?.length) console.log('Aucun établissement trouvé.');
for (const p of body.places ?? []) {
  console.log(`\n${p.displayName?.text ?? '?'}\n  ${p.formattedAddress ?? ''}\n  Note : ${p.rating ?? '—'} (${p.userRatingCount ?? 0} avis)\n  GOOGLE_PLACE_ID=${p.id}`);
}
