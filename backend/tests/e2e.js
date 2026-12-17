/**
 * Test de bout en bout de l'API, contre la VRAIE base MongoDB configurée dans .env.
 *   npm run test:e2e
 * Démarre sa propre instance du serveur (port aléatoire), crée des comptes et demandes de test,
 * vérifie fonctionnalités et protections, puis supprime tout ce qu'il a créé.
 * (Les limites de débit sont désactivées dans ce mode : elles sont testées séparément.)
 */
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';
process.env.MAX_REQUESTS_PER_PHONE_DAY = '100'; // le test envoie plusieurs demandes avec le même numéro

const assert = (await import('node:assert/strict')).default;
const { randomBytes } = await import('node:crypto');
const env = (await import('../config/env.js')).default;
const { connectDb, disconnectDb } = await import('../config/db.js');
const { initCrypto } = await import('../utils/crypto.js');
const { initAudit } = await import('../utils/audit.js');
const { hashPassword } = await import('../utils/password.js');
const { totpAt, currentStep } = await import('../utils/totp.js');
const { createApp } = await import('../app.js');
const User = (await import('../models/User.js')).default;
const AppointmentRequest = (await import('../models/AppointmentRequest.js')).default;
const AuditLog = (await import('../models/AuditLog.js')).default;
const Prescription = (await import('../models/Prescription.js')).default;
const Session = (await import('../models/Session.js')).default;
const { COOKIE_NAME } = await import('../middleware/auth.js');

initCrypto({ encryptionKey: env.DATA_ENCRYPTION_KEY, hashSecret: env.HASH_SECRET });
initAudit(env.HASH_SECRET);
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

const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const valid = { exam: 'mri', date: inDays(3), name: `Patient E2E ${tag}`, phone: '06 61 23 45 67', note: 'Test automatique', consent: true, lang: 'fr' };
let adminCookie;
let staffCookie;
let requestId;

console.log(`\nTest de bout en bout — ${BASE}\n`);
try {
  await User.create({ email: ADMIN.email, name: ADMIN.name, role: 'super_admin', passwordHash: await hashPassword(ADMIN.password) });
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
    const r = await call('POST', '/requests', { body: { ...valid, phone: '123', date: 'demain', consent: false } });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.json.details).sort(), ['consent', 'date', 'phone']);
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
  let recoveryCodes = [];
  await step('connexion super admin → configuration 2FA obligatoire, cookie HttpOnly SameSite=Strict', async () => {
    const r = await call('POST', '/auth/login', { body: { email: ADMIN.email.toUpperCase(), password: ADMIN.password } });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.next, 'mfa_setup');
    assert.equal(r.json.user, undefined, 'pas de profil avant la 2FA');
    assert.ok(r.token, 'cookie de session en attente');
    assert.match(r.setCookie, /HttpOnly/i);
    assert.match(r.setCookie, /SameSite=Strict/i);
    assert.equal((await call('GET', '/admin/requests', { cookie: r.token })).json.error, 'mfa_setup_required', 'aucun accès avant la 2FA');
    const setup = await call('GET', '/auth/mfa/setup', { cookie: r.token });
    assert.equal(setup.status, 200);
    assert.match(setup.json.uri, /^otpauth:\/\/totp\//);
    assert.match(setup.json.qr, /^data:image\/png;base64,/);
    assert.equal((await call('POST', '/auth/mfa/enable', { cookie: r.token, body: { code: '000000' } })).status, 400);
    const en = await call('POST', '/auth/mfa/enable', { cookie: r.token, body: { code: totpAt(setup.json.secret, currentStep()) } });
    assert.equal(en.status, 200, JSON.stringify(en.json));
    assert.equal(en.json.user.role, 'super_admin');
    assert.equal(en.json.user.mfaEnabled, true);
    assert.equal(en.json.user.passwordHash, undefined);
    assert.equal(en.json.recoveryCodes.length, 10);
    assert.ok(en.token && en.token !== r.token, 'nouvel identifiant de session (anti-fixation)');
    assert.equal((await call('GET', '/auth/me', { cookie: r.token })).status, 401, 'ancienne session détruite');
    recoveryCodes = en.json.recoveryCodes;
    adminCookie = en.token;
    const u = await User.findOne({ email: ADMIN.email }).select('+passwordHash +mfaSecretEnc').lean();
    assert.match(u.passwordHash, /^\$argon2id\$/);
    assert.ok(u.mfaSecretEnc.startsWith('v1.'), 'secret TOTP chiffré');
  });
  await step('connexion suivante : code 2FA exigé, code de secours à usage unique', async () => {
    const r = await call('POST', '/auth/login', { body: { email: ADMIN.email, password: ADMIN.password } });
    assert.equal(r.json.next, 'mfa');
    assert.equal((await call('GET', '/admin/stats', { cookie: r.token })).json.error, 'mfa_required');
    assert.equal((await call('POST', '/auth/mfa/verify', { cookie: r.token, body: { code: '123456' } })).json.error, 'mfa_invalid');
    const ok = await call('POST', '/auth/mfa/verify', { cookie: r.token, body: { recoveryCode: recoveryCodes[0] } });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(ok.json.recoveryCodesLeft, 9);
    const again = await call('POST', '/auth/login', { body: { email: ADMIN.email, password: ADMIN.password } });
    assert.equal((await call('POST', '/auth/mfa/verify', { cookie: again.token, body: { recoveryCode: recoveryCodes[0] } })).json.error, 'mfa_invalid', 'code de secours déjà utilisé');
    // Vol de cookie : rejoué depuis un autre navigateur → session détruite.
    assert.equal((await call('GET', '/auth/me', { cookie: ok.token, headers: { 'User-Agent': 'Navigateur-attaquant/1.0' } })).status, 401);
    assert.equal((await call('GET', '/auth/me', { cookie: ok.token })).status, 401, 'la session volée est fermée pour tous');
  });
  await step('cookie inventé ou mal formé → 401', async () => {
    assert.equal((await call('GET', '/auth/me', { cookie: 'A'.repeat(43) })).status, 401);
    assert.equal((await call('GET', '/auth/me', { cookie: 'eyJhbGciOiJub25lIn0.e30.' })).status, 401);
  });
  await step('sessions : liste et fermeture limitée à ses propres sessions', async () => {
    const r = await call('GET', '/auth/sessions', { cookie: adminCookie });
    assert.equal(r.status, 200);
    assert.ok(r.json.items.some((s) => s.current));
    assert.equal((await call('DELETE', '/auth/sessions/000000000000000000000000', { cookie: adminCookie })).status, 404);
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
    assert.ok(r.json.items.some((a) => a.action === 'mfa_enabled' && a.actor === ADMIN.email));
  });
  await step('journal d’audit : chaîne d’intégrité valide', async () => {
    const r = await call('GET', '/admin/audit/verify', { cookie: adminCookie });
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true, JSON.stringify(r.json));
  });

  console.log('Comptes & permissions');
  await step('création d’un compte secrétariat (mot de passe faible refusé)', async () => {
    const weak = await call('POST', '/admin/users', { cookie: adminCookie, body: { email: STAFF.email, name: STAFF.name, role: 'secretary', password: 'court' } });
    assert.equal(weak.status, 400);
    const r = await call('POST', '/admin/users', { cookie: adminCookie, body: { email: STAFF.email, name: STAFF.name, role: 'secretary', password: STAFF.temp } });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.item.mustChangePassword, true);
    created.users.push(STAFF.email);
    const dup = await call('POST', '/admin/users', { cookie: adminCookie, body: { email: STAFF.email, name: 'Xavier', role: 'secretary', password: STAFF.temp } });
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
    assert.equal((await call('GET', '/admin/requests/' + requestId + '/prescription', { cookie: staffCookie })).status, 404, 'lecture autorisée (aucune ordonnance ici)');
    assert.equal((await call('GET', '/admin/audit/verify', { cookie: staffCookie })).status, 403);
    assert.equal((await call('DELETE', `/admin/requests/${requestId}/prescription`, { cookie: staffCookie })).status, 403);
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
    const r = await call('PATCH', `/admin/users/${me._id}`, { cookie: adminCookie, body: { role: 'secretary' } });
    assert.equal(r.status, 400);
  });
  console.log('Ordonnance');
  const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n', 'latin1');
  let rx = {};
  const upload = (ref, body, { token = rx.token, type = 'application/pdf', name = 'Ordonnance.pdf', origin } = {}) =>
    call('POST', `/requests/${ref}/prescription`, {
      raw: body,
      origin,
      headers: { 'Content-Type': type, ...(token ? { 'X-Upload-Token': token } : {}), 'X-File-Name': encodeURIComponent(name) },
    });
  await step('demande avec ordonnance annoncée → jeton d’envoi (sans ordonnance : aucun jeton)', async () => {
    const r = await call('POST', '/requests', { body: { ...valid, prescription: true } });
    assert.equal(r.status, 201);
    assert.ok(r.json.uploadToken?.length >= 40);
    created.refs.push(r.json.ref);
    rx = { ref: r.json.ref, token: r.json.uploadToken };
    const plain = await call('POST', '/requests', { body: valid });
    created.refs.push(plain.json.ref);
    assert.equal(plain.json.uploadToken, undefined);
    assert.equal((await upload(plain.json.ref, PDF, { token: rx.token })).status, 403, 'jeton d’une autre demande');
  });
  await step('envoi refusé : sans jeton, mauvais jeton, autre site', async () => {
    assert.equal((await upload(rx.ref, PDF, { token: null })).status, 403);
    assert.equal((await upload(rx.ref, PDF, { token: 'x'.repeat(43) })).status, 403);
    assert.equal((await upload(rx.ref, PDF, { origin: 'https://evil.example' })).status, 403);
  });
  await step('envoi refusé : exécutable déguisé, PDF actif, format non accepté', async () => {
    assert.equal((await upload(rx.ref, Buffer.concat([Buffer.from('MZ'), randomBytes(64)]))).status, 415);
    assert.equal((await upload(rx.ref, Buffer.from('%PDF-1.7\n<< /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>', 'latin1'))).status, 415);
    assert.equal((await upload(rx.ref, Buffer.from('<svg/>'), { type: 'image/svg+xml', name: 'a.svg' })).status, 415);
  });
  await step('envoi valide → 201, jeton consommé (second envoi impossible)', async () => {
    const r = await upload(rx.ref, PDF);
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.ok([403, 409].includes((await upload(rx.ref, PDF)).status));
  });
  await step('ordonnance chiffrée en base, nom de stockage aléatoire, jeton effacé', async () => {
    const req = await AppointmentRequest.findOne({ ref: rx.ref }).select('+uploadTokenHash').lean();
    assert.equal(req.hasPrescription, true);
    assert.equal(req.uploadTokenHash, null);
    const p = await Prescription.findOne({ request: req._id }).select('+data').lean();
    assert.match(p.storageName, /^[0-9a-f-]{36}\.pdf$/);
    assert.ok(!Buffer.from(p.data.buffer).includes(Buffer.from('%PDF')), 'contenu chiffré');
    assert.ok(p.originalNameEnc.startsWith('v1.') && !p.originalNameEnc.includes('Ordonnance'));
    assert.ok(p.expiresAt.getTime() === req.expiresAt.getTime(), 'même échéance que la demande');
    rx.id = req._id.toString();
  });
  await step('administration : métadonnées dans la fiche, fichier réservé au personnel connecté', async () => {
    const d = await call('GET', `/admin/requests/${rx.id}`, { cookie: adminCookie });
    assert.equal(d.json.item.prescription.name, 'Ordonnance.pdf');
    assert.equal(d.json.item.prescription.mime, 'application/pdf');
    assert.equal((await call('GET', `/admin/requests/${rx.id}/prescription`)).status, 401);
    const res = await fetch(`${BASE}/api/admin/requests/${rx.id}/prescription?download=1`, { headers: { Cookie: `${COOKIE_NAME}=${adminCookie}` } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/pdf');
    assert.match(res.headers.get('content-disposition'), /^attachment; filename="Ordonnance\.pdf"/);
    assert.match(res.headers.get('cache-control'), /no-store/);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(Buffer.from(await res.arrayBuffer()).equals(PDF), 'fichier déchiffré identique');
    assert.equal(await AuditLog.countDocuments({ action: 'prescription_download', target: rx.ref }), 1, 'accès journalisé');
  });
  await step('suppression de l’ordonnance (admin) puis cascade avec la demande', async () => {
    assert.equal((await call('DELETE', `/admin/requests/${rx.id}/prescription`, { cookie: adminCookie })).status, 204);
    assert.equal((await call('GET', `/admin/requests/${rx.id}/prescription`, { cookie: adminCookie })).status, 404);
    // Nouvelle demande avec ordonnance, supprimée en entier : l'ordonnance doit disparaître aussi.
    const r = await call('POST', '/requests', { body: { ...valid, prescription: true } });
    created.refs.push(r.json.ref);
    assert.equal((await upload(r.json.ref, PDF, { token: r.json.uploadToken })).status, 201);
    const doc = await AppointmentRequest.findOne({ ref: r.json.ref });
    assert.equal(await Prescription.countDocuments({ request: doc._id }), 1);
    assert.equal((await call('DELETE', `/admin/requests/${doc._id}`, { cookie: adminCookie })).status, 204);
    assert.equal(await Prescription.countDocuments({ request: doc._id }), 0);
  });
  await step('suppression d’une demande (admin)', async () => {
    const extra = await call('POST', '/requests', { body: { ...valid, exam: 'other', date: inDays(10) } });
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
  const reqIds = (await AppointmentRequest.collection.find({ ref: { $in: created.refs } }, { projection: { _id: 1 } }).toArray()).map((d) => d._id);
  await Prescription.collection.deleteMany({ request: { $in: reqIds } });
  await AppointmentRequest.collection.deleteMany({ ref: { $in: created.refs } });
  // Le journal d'audit n'est PAS nettoyé : il est chaîné (inviolable) et toute suppression au milieu serait
  // signalée comme une altération. Les entrées de test (comptes @test.invalid) expirent avec le journal (1 an).
  await Session.collection.deleteMany({ user: { $in: users.map((u) => u._id) } });
  await User.collection.deleteMany({ email: { $in: created.users } });
  server.close();
  await disconnectDb();
  console.log(`\n${passed} réussis, ${failed} échoués — données de test supprimées.\n`);
  process.exit(failed ? 1 : 0);
}
