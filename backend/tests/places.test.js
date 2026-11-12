import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

/**
 * Avis via l'API Places (New) : simulateur local de Place Details (format documenté par Google),
 * module commun et fonction Vercel (api/reviews). Aucun appel réel à Google.
 */
const seen = [];
let mode = 'ok';
const PLACE = {
  id: 'ChIJtest',
  displayName: { text: 'Centre de Radiologie Benchekroun', languageCode: 'fr' },
  rating: 4.7,
  userRatingCount: 64,
  googleMapsUri: 'https://maps.google.com/?cid=123',
  googleMapsLinks: { reviewsUri: 'https://www.google.com/maps/place//data=reviews', writeAReviewUri: 'https://www.google.com/maps/place//data=write' },
  reviews: [
    { name: 'places/ChIJtest/reviews/a', rating: 5, publishTime: '2026-10-01T10:00:00Z', text: { text: 'Very professional welcome.', languageCode: 'en' }, originalText: { text: 'Accueil très professionnel.', languageCode: 'fr' }, authorAttribution: { displayName: 'Salma B.', uri: 'https://www.google.com/maps/contrib/1', photoUri: 'https://lh3.googleusercontent.com/a/x' }, googleMapsUri: 'https://www.google.com/maps/reviews/data=a' },
    { name: 'places/ChIJtest/reviews/b', rating: 1, publishTime: '2026-09-01T10:00:00Z', text: { text: 'Attente longue.' }, authorAttribution: { displayName: 'K.', uri: 'javascript:alert(1)', photoUri: 'https://evil.example/p.png' } },
    { name: 'places/ChIJtest/reviews/c', rating: 4, publishTime: '2026-08-01T10:00:00Z', authorAttribution: { displayName: 'Sans texte' } },
  ],
};
const server = http.createServer((req, res) => {
  seen.push({ url: req.url, key: req.headers['x-goog-api-key'], mask: req.headers['x-goog-fieldmask'] });
  const send = (s, b) => {
    res.writeHead(s, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(b));
  };
  if (mode === 'denied') return send(403, { error: { status: 'PERMISSION_DENIED' } });
  if (mode === 'quota') return send(429, { error: { status: 'RESOURCE_EXHAUSTED' } });
  if (req.url !== '/v1/places/ChIJtest_valid_id') return send(404, { error: { status: 'NOT_FOUND' } });
  send(200, PLACE);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
after(() => server.close());

Object.assign(process.env, {
  GOOGLE_PLACES_API_KEY: 'cle-secrete-test',
  GOOGLE_PLACE_ID: 'ChIJtest_valid_id',
  GOOGLE_PLACES_ENDPOINT: `http://127.0.0.1:${server.address().port}/v1`,
});
const { fetchPlaceReviews, placesConfig } = await import('../services/placesReviews.js');
const handler = (await import('../../api/reviews/index.js')).default;

test('Places : requête Place Details (clé en en-tête, masque de champs)', async () => {
  seen.length = 0;
  await fetchPlaceReviews();
  assert.equal(seen[0].url, '/v1/places/ChIJtest_valid_id');
  assert.equal(seen[0].key, 'cle-secrete-test');
  assert.equal(seen[0].mask, 'id,displayName,rating,userRatingCount,googleMapsUri,googleMapsLinks,reviews');
});

test('Places : note et total de Google, texte original, avis à 1 étoile conservé, liens filtrés', async () => {
  const d = await fetchPlaceReviews();
  assert.equal(d.source, 'places');
  assert.equal(d.averageRating, 4.7);
  assert.equal(d.totalReviewCount, 64);
  assert.equal(d.newReviewUri, PLACE.googleMapsLinks.writeAReviewUri);
  assert.deepEqual(d.reviews.map((r) => r.rating), [5, 1], 'note sans texte : pas de carte ; aucun filtre par note');
  const [a, b] = d.reviews;
  assert.equal(a.comment, 'Accueil très professionnel.', 'texte de l’auteur dans sa langue');
  assert.equal(a.author, 'Salma B.');
  assert.equal(a.authorPhoto, 'https://lh3.googleusercontent.com/a/x');
  assert.equal(a.reviewUri, 'https://www.google.com/maps/reviews/data=a');
  assert.equal(b.authorUri, null, 'lien non https / non Google refusé');
  assert.equal(b.authorPhoto, null, 'photo hors googleusercontent.com refusée');
});

test('Places : erreurs Google → codes stables, jamais la clé', async () => {
  for (const [m, code] of [['denied', 'permission_denied'], ['quota', 'quota']]) {
    mode = m;
    await assert.rejects(fetchPlaceReviews(), (err) => err.code === code && !String(err.message).includes('cle-secrete'));
  }
  mode = 'ok';
  await assert.rejects(fetchPlaceReviews({ ...placesConfig(), placeId: 'x' }), { code: 'invalid_place_id' });
});

function fakeRes() {
  const res = { statusCode: 200, headers: {}, body: null };
  res.setHeader = (k, v) => (res.headers[k.toLowerCase()] = v);
  res.status = (s) => ((res.statusCode = s), res);
  res.json = (b) => ((res.body = b), res);
  return res;
}

test('Fonction Vercel : avis en direct, sans cache, sans clé dans la réponse', async () => {
  const res = fakeRes();
  await handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.body.available, true);
  assert.equal(res.body.reviews.length, 2);
  assert.ok(!JSON.stringify(res.body).includes('cle-secrete'));
});

test('Fonction Vercel : Google indisponible → section vide, pas d’erreur 500', async () => {
  mode = 'quota';
  const res = fakeRes();
  await handler({ method: 'GET' }, res);
  mode = 'ok';
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { enabled: true, available: false, error: 'quota', reviews: [] });
  const post = fakeRes();
  await handler({ method: 'POST' }, post);
  assert.equal(post.statusCode, 405);
});
