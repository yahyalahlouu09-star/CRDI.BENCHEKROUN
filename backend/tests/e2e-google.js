/**
 * Test de bout en bout de l'intégration des avis Google, contre la VRAIE base MongoDB (.env) et un
 * SIMULATEUR local des API Google (OAuth 2.0, Account Management v1, Business Information v1, reviews v4),
 * qui reproduit le format documenté des réponses. Aucun appel réel à Google.
 *   npm run test:e2e:google
 * Les réglages Google existants sont sauvegardés puis restaurés ; tout ce que le test crée est supprimé.
 */
import http from 'node:http';
import { randomBytes } from 'node:crypto';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

/* ── Simulateur Google ── */
const mock = { tokenCalls: 0, failReviews: null, expireFirstToken: false, lastAuth: null };
const REVIEWS = [
  { reviewId: 'r1', reviewer: { displayName: 'Salma B.', isAnonymous: false }, starRating: 'FIVE', comment: 'Accueil très professionnel, examen rapide.', createTime: '2026-10-02T09:00:00Z', updateTime: '2026-10-02T09:00:00Z', reviewReply: { comment: 'Merci pour votre confiance.', updateTime: '2026-10-03T10:00:00Z' } },
  { reviewId: 'r2', reviewer: { displayName: 'Utilisateur', isAnonymous: true }, starRating: 'ONE', comment: 'Attente trop longue.', createTime: '2026-09-15T09:00:00Z' },
  { reviewId: 'r3', reviewer: { displayName: 'Karim', isAnonymous: false }, starRating: 'FOUR', createTime: '2026-09-01T09:00:00Z' }, // note sans commentaire
  { reviewId: 'r4', reviewer: { displayName: 'Nadia' }, starRating: 'STAR_RATING_UNSPECIFIED', comment: 'invalide', createTime: '2026-08-01T09:00:00Z' }, // ignoré
];
const google = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (req.method === 'POST' && url.pathname === '/token') {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const p = new URLSearchParams(raw);
      mock.tokenCalls++;
      if (p.get('client_secret') !== 'secret-test') return json(401, { error: 'invalid_client' });
      if (p.get('grant_type') === 'authorization_code') {
        if (p.get('code') !== 'code-ok') return json(400, { error: 'invalid_grant' });
        return json(200, { access_token: 'at-0', expires_in: 3599, refresh_token: 'rt-secret-123', scope: 'https://www.googleapis.com/auth/business.manage', token_type: 'Bearer' });
      }
      if (p.get('grant_type') === 'refresh_token' && p.get('refresh_token') === 'rt-secret-123') {
        return json(200, { access_token: `at-${mock.tokenCalls}`, expires_in: 3599, token_type: 'Bearer' });
      }
      return json(400, { error: 'invalid_grant' });
    });
    return;
  }
  const auth = req.headers.authorization ?? '';
  mock.lastAuth = auth;
  if (!/^Bearer at-\d+$/.test(auth)) return json(401, { error: { status: 'UNAUTHENTICATED' } });
  if (mock.expireFirstToken && auth === 'Bearer at-0') return json(401, { error: { status: 'UNAUTHENTICATED' } });
  if (url.pathname === '/v1/accounts') return json(200, { accounts: [{ name: 'accounts/111', accountName: 'Centre Benchekroun', type: 'LOCATION_GROUP' }] });
  if (url.pathname === '/v1/accounts/111/locations') {
    if (!url.searchParams.get('readMask')) return json(400, { error: { status: 'INVALID_ARGUMENT' } });
    return json(200, { locations: [{ name: 'locations/222', title: 'Centre de Radiologie Benchekroun', storefrontAddress: { addressLines: ['Health Plaza, RDC'], locality: 'Fès' }, metadata: { mapsUri: 'https://maps.google.com/maps?cid=1', newReviewUri: 'https://search.google.com/local/writereview?placeid=X', placeId: 'X' } }] });
  }
  if (url.pathname === '/v4/accounts/111/locations/222/reviews') {
    if (mock.failReviews) return json(mock.failReviews, { error: { status: mock.failReviews === 403 ? 'PERMISSION_DENIED' : 'RESOURCE_EXHAUSTED' } });
    const page = url.searchParams.get('pageToken') === 'p2' ? 1 : 0;
    const slice = page === 0 ? REVIEWS.slice(0, 2) : REVIEWS.slice(2);
    return json(200, { reviews: slice, averageRating: 4.3, totalReviewCount: 57, ...(page === 0 ? { nextPageToken: 'p2' } : {}) });
  }
  json(404, { error: { status: 'NOT_FOUND' } });
});
google.listen(0, '127.0.0.1');
await new Promise((r) => google.once('listening', r));
const G = `http://127.0.0.1:${google.address().port}`;
Object.assign(process.env, {
  GOOGLE_CLIENT_ID: 'client-test.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'secret-test',
  GOOGLE_REDIRECT_URI: 'http://127.0.0.1/api/google/oauth/callback',
  GOOGLE_REFRESH_TOKEN: '',
  GOOGLE_ACCOUNT_ID: '',
  GOOGLE_LOCATION_ID: '',
  GOOGLE_AUTH_URL: `${G}/auth`,
  GOOGLE_TOKEN_URL: `${G}/token`,
  GOOGLE_ACCOUNTS_API: `${G}/v1`,
  GOOGLE_LOCATIONS_API: `${G}/v1`,
  GOOGLE_REVIEWS_API: `${G}/v4`,
});

/* ── Application ── */
// Ce test porte sur l'intégration Google : la double authentification (testée dans e2e.js) n'y est pas exigée.
process.env.MFA_REQUIRED_ROLES = 'super_admin';
const assert = (await import('node:assert/strict')).default;
const env = (await import('../config/env.js')).default;
const { connectDb, disconnectDb } = await import('../config/db.js');
const { initCrypto } = await import('../utils/crypto.js');
const { initAudit } = await import('../utils/audit.js');
const { createApp } = await import('../app.js');
const bcrypt = (await import('bcrypt')).default;
const User = (await import('../models/User.js')).default;
const AuditLog = (await import('../models/AuditLog.js')).default;
const GoogleSettings = (await import('../models/GoogleSettings.js')).default;
const ReviewCache = (await import('../models/ReviewCache.js')).default;
const { COOKIE_NAME } = await import('../middleware/auth.js');

initCrypto({ encryptionKey: env.DATA_ENCRYPTION_KEY, hashSecret: env.HASH_SECRET });
initAudit(env.HASH_SECRET);
await connectDb(env.MONGODB_URI);

// Sauvegarde des réglages / copies existants (base de développement) : restaurés à la fin.
const savedSettings = await GoogleSettings.collection.find({}).toArray();
const savedCache = await ReviewCache.collection.find({}).toArray();
await GoogleSettings.collection.deleteMany({});
await ReviewCache.collection.deleteMany({});

const server = createApp().listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const tag = randomBytes(4).toString('hex');
const ADMIN = { email: `e2e-gadmin-${tag}@test.invalid`, password: `phrase de test ${tag} très longue` };
const STAFF = { email: `e2e-gstaff-${tag}@test.invalid`, password: `autre phrase ${tag} assez longue` };
let passed = 0;
let failed = 0;

async function call(method, path, { body, cookie, redirect = 'follow' } = {}) {
  const headers = { Origin: BASE };
  if (cookie) headers.Cookie = `${COOKIE_NAME}=${cookie}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}/api${path}`, { method, headers, redirect, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  const token = new RegExp(`${COOKIE_NAME}=([^;]*)`).exec(res.headers.get('set-cookie') ?? '')?.[1] || null;
  return { status: res.status, json, text, headers: res.headers, token };
}
async function step(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✔ ${name}`);
  } catch (err) {
    failed++;
    console.log(`  ✖ ${name}\n      ${err.message.split('\n').join('\n      ')}`);
  }
}
const waitIdle = () => new Promise((r) => setTimeout(r, 300));

console.log(`\nAvis Google — test de bout en bout (simulateur Google : ${G})\n`);
try {
  await User.create({ email: ADMIN.email, name: 'E2E Admin', role: 'admin', passwordHash: await bcrypt.hash(ADMIN.password, 10) });
  await User.create({ email: STAFF.email, name: 'E2E Staff', role: 'secretary', passwordHash: await bcrypt.hash(STAFF.password, 10) });
  const admin = (await call('POST', '/auth/login', { body: ADMIN })).token;
  const staff = (await call('POST', '/auth/login', { body: STAFF })).token;

  await step('public : sans configuration, aucun avis (jamais d’avis inventé)', async () => {
    const r = await call('GET', '/reviews');
    assert.equal(r.status, 200);
    assert.equal(r.json.available, false);
    assert.deepEqual(r.json.reviews, []);
  });
  await step('administration réservée aux administrateurs', async () => {
    assert.equal((await call('GET', '/admin/google')).status, 401);
    assert.equal((await call('GET', '/admin/google', { cookie: staff })).status, 403);
    const r = await call('GET', '/admin/google', { cookie: admin });
    assert.equal(r.status, 200);
    assert.equal(r.json.configured, true);
    assert.equal(r.json.connected, false);
    assert.ok(!JSON.stringify(r.json).includes('secret-test'), 'aucun secret renvoyé');
  });

  let state;
  await step('OAuth : lien de consentement (business.manage, accès hors ligne, state)', async () => {
    const r = await call('GET', '/admin/google/connect', { cookie: admin });
    const url = new URL(r.json.url);
    assert.equal(url.searchParams.get('scope'), 'https://www.googleapis.com/auth/business.manage');
    assert.equal(url.searchParams.get('access_type'), 'offline');
    assert.equal(url.searchParams.get('client_id'), 'client-test.apps.googleusercontent.com');
    state = url.searchParams.get('state');
    assert.ok(state.length >= 40);
  });
  await step('OAuth : state falsifié refusé, puis retour valide → jeton conservé chiffré', async () => {
    const bad = await call('GET', `/google/oauth/callback?code=code-ok&state=${'x'.repeat(43)}`, { redirect: 'manual' });
    assert.equal(bad.status, 302);
    assert.match(bad.headers.get('location'), /#\/google\/oauth_state$/);
    const ok = await call('GET', `/google/oauth/callback?code=code-ok&state=${state}`, { redirect: 'manual' });
    assert.match(ok.headers.get('location'), /#\/google\/connected$/);
    const replay = await call('GET', `/google/oauth/callback?code=code-ok&state=${state}`, { redirect: 'manual' });
    assert.match(replay.headers.get('location'), /#\/google\/oauth_state$/, 'state à usage unique');
    const raw = await GoogleSettings.collection.findOne({ key: 'google' });
    assert.ok(raw.refreshTokenEnc?.startsWith('v1.') && !raw.refreshTokenEnc.includes('rt-secret'), 'jeton chiffré en base');
  });
  await step('comptes et établissements (readMask, liens Google)', async () => {
    const r = await call('GET', '/admin/google/locations', { cookie: admin });
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.items[0], {
      accountId: '111', accountName: 'Centre Benchekroun', locationId: '222', title: 'Centre de Radiologie Benchekroun',
      address: 'Health Plaza, RDC, Fès', mapsUri: 'https://maps.google.com/maps?cid=1', newReviewUri: 'https://search.google.com/local/writereview?placeid=X',
    });
  });
  await step('choix de l’établissement puis synchronisation (pagination, jeton rafraîchi)', async () => {
    mock.expireFirstToken = true; // le jeton d'accès reçu à la connexion est refusé : rafraîchissement automatique
    const r = await call('PUT', '/admin/google/settings', { cookie: admin, body: { accountId: '111', locationId: '222' } });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.locationTitle, 'Centre de Radiologie Benchekroun');
    await waitIdle();
    const s = await call('POST', '/admin/google/sync', { cookie: admin });
    assert.equal(s.json.result.ok, true, JSON.stringify(s.json.result));
    assert.equal(s.json.result.count, 3, '3 avis valides sur 2 pages (1 note invalide ignorée)');
    assert.equal(s.json.status.cache.totalReviewCount, 57);
    assert.ok(new Date(s.json.status.cache.expiresAt) - Date.now() <= 30 * 86400_000 + 5000, 'copie limitée à 30 jours');
    mock.expireFirstToken = false;
  });
  await step('public : note et total de Google, avis avec texte, sans filtre par note', async () => {
    const r = await call('GET', '/reviews');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('cache-control'), /public, max-age=300/);
    assert.equal(r.json.averageRating, 4.3);
    assert.equal(r.json.totalReviewCount, 57);
    assert.deepEqual(r.json.reviews.map((x) => [x.id, x.rating]), [['r1', 5], ['r2', 1]], 'l’avis à 1 étoile est conservé ; la note sans texte n’a pas de carte');
    assert.equal(r.json.reviews[0].author, 'Salma B.');
    assert.equal(r.json.reviews[0].reply.comment, 'Merci pour votre confiance.');
    assert.equal(r.json.reviews[1].author, null, 'avis anonyme : pas de nom');
    assert.equal(r.json.reviews[0].comment, REVIEWS[0].comment, 'texte inchangé');
    assert.ok(!/at-\d|rt-secret|secret-test/.test(r.text), 'aucun jeton dans la réponse');
    const sum = await call('GET', '/reviews/summary');
    assert.equal(sum.json.averageRating, 4.3);
    assert.equal(sum.json.newReviewUri, 'https://search.google.com/local/writereview?placeid=X');
  });
  await step('Google indisponible / quota : erreur enregistrée, la copie reste affichée', async () => {
    mock.failReviews = 429;
    const s = await call('POST', '/admin/google/sync', { cookie: admin });
    assert.deepEqual(s.json.result, { ok: false, error: 'quota' });
    assert.equal(s.json.status.lastError, 'quota');
    assert.equal((await call('GET', '/reviews')).json.reviews.length, 2);
    mock.failReviews = 403;
    assert.equal((await call('POST', '/admin/google/sync', { cookie: admin })).json.result.error, 'permission_denied');
    mock.failReviews = null;
    const ok = await call('POST', '/admin/google/sync', { cookie: admin });
    assert.equal(ok.json.status.lastError, null);
  });
  await step('section désactivée par l’administrateur → rien d’affiché', async () => {
    await call('PUT', '/admin/google/settings', { cookie: admin, body: { enabled: false } });
    const r = await call('GET', '/reviews');
    assert.equal(r.json.enabled, false);
    assert.deepEqual(r.json.reviews, []);
    await call('PUT', '/admin/google/settings', { cookie: admin, body: { enabled: true } });
    assert.equal((await call('PUT', '/admin/google/settings', { cookie: admin, body: { enabled: 'oui' } })).status, 400);
  });
  await step('déconnexion : jeton oublié ; actions journalisées', async () => {
    const r = await call('DELETE', '/admin/google/connection', { cookie: admin });
    assert.equal(r.json.connected, false);
    const raw = await GoogleSettings.collection.findOne({ key: 'google' });
    assert.equal(raw.refreshTokenEnc, null);
    const actions = await AuditLog.distinct('action', { actorEmail: ADMIN.email });
    for (const a of ['google_settings', 'google_sync', 'google_disconnected']) assert.ok(actions.includes(a), a);
  });
} finally {
  const users = await User.collection.find({ email: { $in: [ADMIN.email, STAFF.email] } }, { projection: { _id: 1 } }).toArray();
  // Journal d'audit chaîné : jamais nettoyé (une suppression serait signalée comme une altération).
  await User.collection.deleteMany({ email: { $in: [ADMIN.email, STAFF.email] } });
  await GoogleSettings.collection.deleteMany({});
  await ReviewCache.collection.deleteMany({});
  if (savedSettings.length) await GoogleSettings.collection.insertMany(savedSettings);
  if (savedCache.length) await ReviewCache.collection.insertMany(savedCache);
  server.close();
  google.close();
  await disconnectDb();
  console.log(`\n${passed} réussis, ${failed} échoués — données de test supprimées, réglages d’origine restaurés.\n`);
  process.exit(failed ? 1 : 0);
}
