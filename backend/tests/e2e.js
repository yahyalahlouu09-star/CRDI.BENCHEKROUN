/**
 * Test de bout en bout de l'API, contre la VRAIE base MongoDB configurée dans .env.
 *   npm run test:e2e
 * Démarre sa propre instance du serveur (port aléatoire), crée des comptes et demandes de test,
 * vérifie fonctionnalités et protections, puis supprime tout ce qu'il a créé.
 * (Les limites de débit sont désactivées dans ce mode : elles sont testées séparément.)
 */
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

const assert = (await import('node:assert/strict')).default;
const { randomBytes } = await import('node:crypto');
const env = (await import('../config/env.js')).default;
const { connectDb, disconnectDb } = await import('../config/db.js');
const { initCrypto } = await import('../utils/crypto.js');
const { createApp } = await import('../app.js');
const bcrypt = (await import('bcrypt')).default;
const User = (await import('../models/User.js')).default;
const AppointmentRequest = (await import('../models/AppointmentRequest.js')).default;
const AuditLog = (await import('../models/AuditLog.js')).default;
const { COOKIE_NAME } = await import('../middleware/auth.js');

initCrypto({ encryptionKey: env.DATA_ENCRYPTION_KEY, hashSecret: env.HASH_SECRET });
await connectDb(env.MONGODB_URI);
const server = createApp().listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const tag = randomBytes(4).toString('hex');
const ADMIN = { email: `e2e-admin-${tag}@test.invalid`, password: `phrase de test ${tag} très longue`, name: 'E2E Admin' };
const STAFF = { email: `e2e-staff-${tag}@test.invalid`, temp: `temporaire ${tag} secret ok`, password: `nouveau secret ${tag} bien long`, name: 'E2E Secretariat' };
const created = { refs: [], users: [] };
let passed = 0;
let failed = 0;

async function call(method, path, { body, cookie, origin = BASE, headers = {}, raw } = {}) {
  const h = { ...headers };
  if (origin) h.Origin = origin;
  if (cookie) h.Cookie = `${COOKIE_NAME}=${cookie}`;
  if (body !== undefined && !raw) h['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}/api${path}`, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  const setCookie = res.headers.get('set-cookie') ?? '';
  const token = new RegExp(`${COOKIE_NAME}=([^;]*)`).exec(setCookie)?.[1] || null;
  return { status: res.status, json, headers: res.headers, setCookie, token };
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

const valid = { exam: 'mri', period: 'morning', name: `Patient E2E ${tag}`, phone: '06 61 23 45 67', note: 'Test automatique', consent: true, lang: 'fr' };
let adminCookie;
let staffCookie;
let requestId;

console.log(`\nTest de bout en bout — ${BASE}\n`);
try {
  await User.create({ email: ADMIN.email, name: ADMIN.name, role: 'admin', passwordHash: await bcrypt.hash(ADMIN.password, 10) });
  created.users.push(ADMIN.email);

  console.log('Public');
  await step('santé de l’API', async () => {
    const r = await call('GET', '/health');
    assert.equal(r.status, 200);
    assert.equal(r.json.status, 'ok');
  });
  await step('en-têtes de sécurité (CSP, nosniff, anti-iframe, no-store)', async () => {
    const r = await call('GET', '/health');
    assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
    assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.headers.get('x-powered-by'), null);
  });
  await step('demande valide → 201 + référence', async () => {
    const r = await call('POST', '/requests', { body: valid });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.match(r.json.ref, /^BK-[2-9A-HJ-NP-Z]{6}$/);
    assert.equal(r.json.phone, '+212661234567');
    created.refs.push(r.json.ref);
  });
  await step('données chiffrées en base (nom, téléphone, remarque)', async () => {
    const doc = await AppointmentRequest.findOne({ ref: created.refs[0] }).lean();
    assert.ok(doc.nameEnc.startsWith('v1.') && !doc.nameEnc.includes('Patient'));
    assert.ok(doc.phoneEnc.startsWith('v1.') && !doc.phoneEnc.includes('661'));
    assert.ok(doc.noteEnc.startsWith('v1.'));
    assert.ok(doc.expiresAt > new Date(), 'date de suppression automatique');
    requestId = doc._id.toString();
  });
  await step('validation : champs invalides → 400 détaillé', async () => {
    const r = await call('POST', '/requests', { body: { ...valid, phone: '123', period: 'soir', consent: false } });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.json.details).sort(), ['consent', 'period', 'phone']);
  });
  await step('injection NoSQL ({ "$gt": "" }) refusée', async () => {
    const r = await call('POST', '/requests', { body: { ...valid, name: { $gt: '' }, exam: { $ne: null } } });
    assert.equal(r.status, 400);
  });
  await step('pot de miel anti-robots', async () => {
    const r = await call('POST', '/requests', { body: { ...valid, website: 'spam' } });
    assert.equal(r.status, 400);
  });
  await step('CSRF : origine absente ou étrangère → 403', async () => {
    assert.equal((await call('POST', '/requests', { body: valid, origin: null })).status, 403);
    assert.equal((await call('POST', '/requests', { body: valid, origin: 'https://evil.example' })).status, 403);
  });
  await step('CSRF : formulaire non-JSON → 415', async () => {
    const r = await call('POST', '/requests', { raw: 'exam=mri&name=x', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    assert.equal(r.status, 415);
  });
  await step('JSON malformé / trop volumineux', async () => {
    assert.equal((await call('POST', '/requests', { raw: '{"exam":', headers: { 'Content-Type': 'application/json' } })).status, 400);
    assert.equal((await call('POST', '/requests', { body: { ...valid, note: 'x'.repeat(20_000) } })).status, 413);
  });

  console.log('Authentification');
  await step('espace admin inaccessible sans session → 401', async () => {
    assert.equal((await call('GET', '/admin/requests')).status, 401);
    assert.equal((await call('GET', '/admin/stats')).status, 401);
  });
  await step('mauvais mot de passe / e-mail inconnu → même réponse 401', async () => {
    const a = await call('POST', '/auth/login', { body: { email: ADMIN.email, password: 'mauvais' } });
    const b = await call('POST', '/auth/login', { body: { email: `inconnu-${tag}@test.invalid`, password: 'mauvais' } });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.json.error, b.json.error);
  });
  await step('connexion → cookie HttpOnly, SameSite=Strict', async () => {
    const r = await call('POST', '/auth/login', { body: { email: ADMIN.email.toUpperCase(), password: ADMIN.password } });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.ok(r.token, 'cookie de session');
    assert.match(r.setCookie, /HttpOnly/i);
    assert.match(r.setCookie, /SameSite=Strict/i);
    assert.equal(r.json.user.role, 'admin');
    assert.equal(r.json.user.passwordHash, undefined);
    adminCookie = r.token;
  });
  await step('jeton falsifié → 401', async () => {
    const [h, p] = adminCookie.split('.');
    const forged = `${h}.${p}.${Buffer.from('signature-bidon').toString('base64url')}`;
    assert.equal((await call('GET', '/auth/me', { cookie: forged })).status, 401);
    const noneAlg = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${p}.`;
    assert.equal((await call('GET', '/auth/me', { cookie: noneAlg })).status, 401);
  });

  console.log('Administration');
  await step('tableau de bord', async () => {
    const r = await call('GET', '/admin/stats', { cookie: adminCookie });
    assert.equal(r.status, 200);
    assert.ok(r.json.total >= 1);
    assert.equal(r.json.days.length, 14);
    assert.equal(r.json.months.length, 12);
  });
  await step('liste + recherche par référence, téléphone et nom', async () => {
    const ref = created.refs[0];
    const byRef = await call('GET', `/admin/requests?q=${ref}`, { cookie: adminCookie });
    assert.equal(byRef.json.items[0]?.ref, ref);
    assert.equal(byRef.json.items[0].name, valid.name, 'nom déchiffré');
    const byPhone = await call('GET', `/admin/requests?q=${encodeURIComponent('+212 661 234 567')}`, { cookie: adminCookie });
    assert.ok(byPhone.json.items.some((i) => i.ref === ref));
    const byName = await call('GET', `/admin/requests?q=${encodeURIComponent(`patient e2e ${tag}`)}`, { cookie: adminCookie });
    assert.ok(byName.json.items.some((i) => i.ref === ref));
    const filtered = await call('GET', `/admin/requests?status=confirmed&q=${ref}`, { cookie: adminCookie });
    assert.equal(filtered.json.total, 0);
  });
  await step('filtres invalides → 400', async () => {
    assert.equal((await call('GET', '/admin/requests?status=x', { cookie: adminCookie })).status, 400);
    assert.equal((await call('GET', '/admin/requests?status=new&status=done', { cookie: adminCookie })).status, 400, 'tableau refusé');
    // « status[$ne]=x » n'est jamais transformé en objet (parseur simple) : paramètre inconnu, ignoré.
    const inj = await call('GET', `/admin/requests?status[$ne]=x&q=${created.refs[0]}`, { cookie: adminCookie });
    assert.equal(inj.status, 200);
    assert.equal(inj.json.total, 1);
    assert.equal((await call('GET', '/admin/requests?from=hier', { cookie: adminCookie })).status, 400);
  });
  await step('détail, changement de statut, note interne', async () => {
    const d = await call('GET', `/admin/requests/${requestId}`, { cookie: adminCookie });
    assert.equal(d.json.item.note, 'Test automatique');
    const s = await call('PATCH', `/admin/requests/${requestId}`, { cookie: adminCookie, body: { status: 'confirmed', staffNote: 'Rappelée à 10h' } });
    assert.equal(s.status, 200);
    assert.equal(s.json.item.status, 'confirmed');
    assert.equal(s.json.item.staffNote, 'Rappelée à 10h');
    assert.equal(s.json.item.handledBy.email, ADMIN.email);
    const bad = await call('PATCH', `/admin/requests/${requestId}`, { cookie: adminCookie, body: { status: 'archived' } });
    assert.equal(bad.status, 400);
    assert.equal((await call('GET', '/admin/requests/000000000000000000000000', { cookie: adminCookie })).status, 404);
    assert.equal((await call('GET', '/admin/requests/pas-un-id', { cookie: adminCookie })).status, 404);
  });
  await step('journal d’audit alimenté', async () => {
    const r = await call('GET', '/admin/audit', { cookie: adminCookie });
    assert.ok(r.json.items.some((a) => a.action === 'request_status' && a.target === created.refs[0]));
    assert.ok(r.json.items.some((a) => a.action === 'login' && a.actor === ADMIN.email));
  });

  console.log('Comptes & permissions');
  await step('création d’un compte secrétariat (mot de passe faible refusé)', async () => {
    const weak = await call('POST', '/admin/users', { cookie: adminCookie, body: { email: STAFF.email, name: STAFF.name, role: 'staff', password: 'court' } });
    assert.equal(weak.status, 400);
    const r = await call('POST', '/admin/users', { cookie: adminCookie, body: { email: STAFF.email, name: STAFF.name, role: 'staff', password: STAFF.temp } });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.item.mustChangePassword, true);
    created.users.push(STAFF.email);
    const dup = await call('POST', '/admin/users', { cookie: adminCookie, body: { email: STAFF.email, name: 'Xavier', role: 'staff', password: STAFF.temp } });
    assert.equal(dup.status, 409);
  });
  await step('mot de passe temporaire : changement obligatoire avant tout accès', async () => {
    const r = await call('POST', '/auth/login', { body: { email: STAFF.email, password: STAFF.temp } });
    assert.equal(r.status, 200);
    assert.equal((await call('GET', '/admin/requests', { cookie: r.token })).json.error, 'password_change_required');
    const c = await call('POST', '/auth/password', { cookie: r.token, body: { currentPassword: STAFF.temp, newPassword: STAFF.password } });
    assert.equal(c.status, 200, JSON.stringify(c.json));
    assert.equal((await call('GET', '/auth/me', { cookie: r.token })).status, 401, 'ancien jeton révoqué');
    staffCookie = c.token;
    assert.equal((await call('GET', '/admin/requests', { cookie: staffCookie })).status, 200);
  });
  await step('secrétariat : pas d’accès aux comptes, au journal, ni à la suppression', async () => {
    assert.equal((await call('GET', '/admin/users', { cookie: staffCookie })).status, 403);
    assert.equal((await call('GET', '/admin/audit', { cookie: staffCookie })).status, 403);
    assert.equal((await call('DELETE', `/admin/requests/${requestId}`, { cookie: staffCookie })).status, 403);
    assert.equal((await call('POST', '/admin/users', { cookie: staffCookie, body: { email: 'x@y.ma', name: 'X', role: 'admin', password: STAFF.temp } })).status, 403);
  });
  await step('verrouillage après 5 échecs, puis déverrouillage par un admin', async () => {
    for (let i = 0; i < 5; i++) await call('POST', '/auth/login', { body: { email: STAFF.email, password: `faux-${i}` } });
    const locked = await call('POST', '/auth/login', { body: { email: STAFF.email, password: STAFF.password } });
    assert.equal(locked.status, 429);
    assert.equal(locked.json.error, 'locked');
    const staff = await User.findOne({ email: STAFF.email });
    await call('PATCH', `/admin/users/${staff._id}`, { cookie: adminCookie, body: { unlock: true } });
    const ok = await call('POST', '/auth/login', { body: { email: STAFF.email, password: STAFF.password } });
    assert.equal(ok.status, 200);
    staffCookie = ok.token;
  });
  await step('désactivation : sessions coupées immédiatement', async () => {
    const staff = await User.findOne({ email: STAFF.email });
    const r = await call('PATCH', `/admin/users/${staff._id}`, { cookie: adminCookie, body: { active: false } });
    assert.equal(r.status, 200);
    assert.equal((await call('GET', '/auth/me', { cookie: staffCookie })).status, 401);
    assert.equal((await call('POST', '/auth/login', { body: { email: STAFF.email, password: STAFF.password } })).status, 401);
  });
  await step('un admin ne peut pas se retirer ses propres droits', async () => {
    const me = await User.findOne({ email: ADMIN.email });
    const r = await call('PATCH', `/admin/users/${me._id}`, { cookie: adminCookie, body: { role: 'staff' } });
    assert.equal(r.status, 400);
  });
  await step('suppression d’une demande (admin)', async () => {
    const extra = await call('POST', '/requests', { body: { ...valid, exam: 'other', period: 'afternoon' } });
    created.refs.push(extra.json.ref);
    const doc = await AppointmentRequest.findOne({ ref: extra.json.ref });
    assert.equal((await call('DELETE', `/admin/requests/${doc._id}`, { cookie: adminCookie })).status, 204);
    assert.equal(await AppointmentRequest.countDocuments({ ref: extra.json.ref }), 0);
  });
  await step('déconnexion : le jeton devient inutilisable', async () => {
    assert.equal((await call('POST', '/auth/logout', { cookie: adminCookie })).status, 204);
    assert.equal((await call('GET', '/auth/me', { cookie: adminCookie })).status, 401);
  });
} finally {
  // Nettoyage : tout ce que le test a créé est supprimé.
  // Pilote natif (pas de sanitizeFilter) : ces filtres sont écrits ici, jamais issus d'une requête.
  const users = await User.collection.find({ email: { $in: created.users } }, { projection: { _id: 1 } }).toArray();
  await AppointmentRequest.collection.deleteMany({ ref: { $in: created.refs } });
  await AuditLog.collection.deleteMany({
    $or: [
      { actorEmail: { $in: created.users } },
      { target: { $in: [...created.refs, ...users.map((u) => u._id.toString())] } },
      { 'meta.email': { $regex: `^(e2e-[a-z]+|inconnu)-${tag}@` } },
    ],
  });
  await User.collection.deleteMany({ email: { $in: created.users } });
  server.close();
  await disconnectDb();
  console.log(`\n${passed} réussis, ${failed} échoués — données de test supprimées.\n`);
  process.exit(failed ? 1 : 0);
}
