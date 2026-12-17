/**
 * Tests de sécurité (sans base de données) : chaque protection ajoutée lors de l'audit est vérifiée ici.
 *   npm test
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI ??= 'mongodb://u:p@127.0.0.1:9/test';
process.env.DATA_ENCRYPTION_KEY ??= randomBytes(32).toString('base64');
process.env.HASH_SECRET ??= 'h'.repeat(40);

const { hashPassword, verifyPassword, needsRehash } = await import('../utils/password.js');
const { totpAt, verifyTotp, base32Encode, base32Decode, newTotpSecret, newRecoveryCodes, currentStep } = await import('../utils/totp.js');
const { can, canManageRole, permissionsOf, ROLES } = await import('../config/roles.js');
const { validateMfaCode, validateLogin, validateUpdateUser } = await import('../validators/user.js');
const { validateNewRequest, validateListQuery, validateRequestUpdate } = await import('../validators/request.js');
const { redact } = await import('../utils/logger.js');
const { initCrypto } = await import('../utils/crypto.js');
const { initAudit, chainHash } = await import('../utils/audit.js');
const { parseClamdReply, scanBuffer } = await import('../utils/clamav.js');
const { lockDuration } = await import('../controllers/auth.js');

initCrypto({ encryptionKey: process.env.DATA_ENCRYPTION_KEY, hashSecret: process.env.HASH_SECRET });
initAudit(process.env.HASH_SECRET);

/* ── Mots de passe ── */
test('Argon2id : hachage, vérification, refus du mauvais mot de passe', async () => {
  const hash = await hashPassword('trois cafés au soleil de Fès');
  assert.match(hash, /^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
  assert.equal(await verifyPassword(hash, 'trois cafés au soleil de Fès'), true);
  assert.equal(await verifyPassword(hash, 'trois cafés au soleil de fès'), false);
  assert.equal(await verifyPassword(hash, { $ne: '' }), false, 'objet refusé');
  assert.equal(needsRehash(hash), false);
});

test('anciens hachages bcrypt : encore vérifiables, signalés pour conversion en Argon2id', async () => {
  const legacy = await bcrypt.hash('ancien mot de passe long', 4);
  assert.equal(await verifyPassword(legacy, 'ancien mot de passe long'), true);
  assert.equal(needsRehash(legacy), true);
  assert.equal(await verifyPassword('n’importe quoi', 'x'), false);
});

test('verrouillage progressif : 15 min, 30 min, 1 h… plafonné à 24 h', () => {
  assert.equal(lockDuration(0), 15 * 60e3);
  assert.equal(lockDuration(1), 30 * 60e3);
  assert.equal(lockDuration(2), 60 * 60e3);
  assert.equal(lockDuration(20), 24 * 3600e3);
});

/* ── Double authentification ── */
test('TOTP : vecteurs de test officiels RFC 6238 (SHA-1)', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  // RFC 6238, annexe B (8 chiffres) → les 6 derniers chiffres.
  assert.equal(totpAt(secret, Math.floor(59 / 30)), '287082');
  assert.equal(totpAt(secret, Math.floor(1111111109 / 30)), '081804');
  assert.equal(totpAt(secret, Math.floor(1234567890 / 30)), '005924');
  assert.deepEqual(base32Decode(secret), Buffer.from('12345678901234567890'));
});

test('TOTP : tolérance d’horloge ±30 s, anti-rejeu, formats refusés', () => {
  const secret = newTotpSecret();
  const now = Date.now();
  const step = currentStep(now);
  assert.equal(verifyTotp(secret, totpAt(secret, step), { now }), step);
  assert.equal(verifyTotp(secret, totpAt(secret, step - 1), { now }), step - 1);
  assert.equal(verifyTotp(secret, totpAt(secret, step - 3), { now }), null, 'code trop ancien');
  assert.equal(verifyTotp(secret, totpAt(secret, step), { now, lastStep: step }), null, 'code déjà utilisé');
  assert.equal(verifyTotp(secret, '12345', { now }), null);
  assert.equal(verifyTotp(secret, { $gt: '' }, { now }), null);
});

test('codes de secours : 10 codes uniques et lisibles', () => {
  const codes = newRecoveryCodes();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const c of codes) assert.match(c, /^[a-z0-9]{4}-[a-z0-9]{4}$/);
  assert.deepEqual(validateMfaCode({ code: '123 456' }), { code: '123456' });
  assert.deepEqual(validateMfaCode({ recoveryCode: codes[0] }), { recoveryCode: codes[0] });
  assert.throws(() => validateMfaCode({ recoveryCode: codes[0] }, { totpOnly: true }));
  assert.throws(() => validateMfaCode({ code: { $ne: null } }));
});

/* ── RBAC ── */
test('RBAC : chaque rôle n’a que les droits nécessaires', () => {
  assert.deepEqual(ROLES, ['super_admin', 'admin', 'doctor', 'secretary']);
  assert.equal(can('secretary', 'requests:read'), true);
  assert.equal(can('secretary', 'requests:delete'), false);
  assert.equal(can('secretary', 'users:read'), false);
  assert.equal(can('secretary', 'audit:read'), false);
  assert.equal(can('doctor', 'prescriptions:read'), true);
  assert.equal(can('doctor', 'prescriptions:delete'), false);
  assert.equal(can('doctor', 'users:manage'), false);
  assert.equal(can('admin', 'users:manage'), true);
  assert.equal(can('admin', 'audit:verify'), false);
  assert.equal(can('super_admin', 'audit:verify'), true);
  assert.equal(can('hacker', 'requests:read'), false, 'rôle inconnu : aucun droit');
  assert.equal(can(undefined, 'requests:read'), false);
  for (const r of ROLES) assert.ok(permissionsOf(r).length > 0);
});

test('RBAC : un administrateur ne gère jamais un compte de même niveau ou supérieur', () => {
  assert.equal(canManageRole('admin', 'secretary'), true);
  assert.equal(canManageRole('admin', 'doctor'), true);
  assert.equal(canManageRole('admin', 'admin'), false);
  assert.equal(canManageRole('admin', 'super_admin'), false);
  assert.equal(canManageRole('super_admin', 'admin'), true);
  assert.equal(canManageRole('doctor', 'secretary'), false);
  assert.equal(canManageRole('secretary', 'secretary'), false);
});

/* ── Validation stricte ── */
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const valid = { exam: 'mri', date: inDays(3), name: 'Salma El Idrissi', phone: '0661234567', consent: true, lang: 'fr' };

test('propriétés non autorisées rejetées (mass assignment)', () => {
  assert.throws(() => validateNewRequest({ ...valid, status: 'confirmed' }), (e) => e.details?.status === 'unexpected');
  assert.throws(() => validateNewRequest({ ...valid, __proto__x: 1 }), (e) => e.status === 400);
  assert.throws(() => validateUpdateUser({ role: 'secretary', tokenVersion: 0 }), (e) => e.details?.tokenVersion === 'unexpected');
  assert.throws(() => validateLogin({ email: 'a@b.ma', password: 'x', role: 'super_admin' }), (e) => e.details?.role === 'unexpected');
  assert.throws(() => validateRequestUpdate({ status: 'done', handledBy: 'x' }), (e) => e.details?.handledBy === 'unexpected');
});

test('injection NoSQL et pollution de paramètres (HPP) rejetées', () => {
  assert.throws(() => validateNewRequest({ ...valid, name: { $gt: '' } }), (e) => e.details?.name === 'type');
  assert.throws(() => validateNewRequest({ ...valid, exam: ['mri', 'other'] }), (e) => e.details?.exam === 'invalid');
  assert.throws(() => validateListQuery({ status: ['new', 'done'] }), (e) => e.details?.status === 'invalid');
  assert.throws(() => validateListQuery({ q: { $regex: '.*' } }), (e) => e.details?.q === 'type');
  assert.throws(() => validateListQuery({ $where: '1' }), (e) => e.details?.$where === 'unexpected');
});

test('identifiant de soumission : UUID uniquement', () => {
  const id = '3b241101-e2bb-4255-8caf-4136c566a962';
  assert.equal(validateNewRequest({ ...valid, submissionId: id }).submissionId, id);
  assert.throws(() => validateNewRequest({ ...valid, submissionId: 'x' }), (e) => e.details?.submissionId === 'invalid');
  assert.throws(() => validateNewRequest({ ...valid, website: 'http://spam' }), (e) => e.code === 'rejected');
});

/* ── Journaux ── */
test('journaux : mots de passe, jetons, noms, téléphones et e-mails masqués', () => {
  const out = redact({
    ref: 'BK-ABCDEF',
    password: 'secret',
    uploadToken: 'abc',
    name: 'Salma',
    phone: '+212661234567',
    nested: { authorization: 'Bearer x', note: 'douleur', free: 'appelez le 06 61 23 45 67 ou salma@test.ma' },
    file: Buffer.from('PDF'),
    msg: 'jeton ' + 'A'.repeat(40),
  });
  assert.equal(out.ref, 'BK-ABCDEF');
  for (const k of ['password', 'uploadToken', 'name', 'phone', 'file']) assert.equal(out[k], '[masqué]', k);
  assert.equal(out.nested.authorization, '[masqué]');
  assert.equal(out.nested.note, '[masqué]');
  assert.doesNotMatch(out.nested.free, /661|salma@/);
  assert.doesNotMatch(out.msg, /AAAA/);
});

test('journal d’audit chaîné : toute modification est détectable', () => {
  const e1 = { seq: 1, at: new Date('2026-11-18T10:00:00Z'), actor: null, actorEmail: 'a@b.ma', action: 'login', target: 'x', meta: null, ipHash: null };
  const h1 = chainHash(null, e1);
  const e2 = { seq: 2, at: new Date('2026-11-18T10:01:00Z'), actor: null, actorEmail: 'a@b.ma', action: 'prescription_view', target: 'BK-ABCDEF', meta: null, ipHash: null };
  const h2 = chainHash(h1, e2);
  assert.equal(chainHash(h1, e2), h2, 'déterministe');
  assert.notEqual(chainHash(h1, { ...e2, actorEmail: 'autre@b.ma' }), h2, 'acteur modifié');
  assert.notEqual(chainHash(h1, { ...e2, target: 'BK-ZZZZZZ' }), h2, 'cible modifiée');
  assert.notEqual(chainHash('0'.repeat(64), e2), h2, 'entrée précédente supprimée/modifiée');
});

/* ── Antivirus ── */
test('ClamAV : interprétation des réponses clamd', () => {
  assert.deepEqual(parseClamdReply('stream: OK\0'), { status: 'clean' });
  assert.deepEqual(parseClamdReply('stream: Eicar-Signature FOUND\0'), { status: 'infected', signature: 'Eicar-Signature' });
  assert.equal(parseClamdReply('INSTREAM size limit exceeded. ERROR').status, 'unavailable');
});

test('ClamAV : protocole INSTREAM (faux démon clamd) et indisponibilité', async () => {
  const EICAR = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
  const server = net.createServer((sock) => {
    let buf = Buffer.alloc(0);
    sock.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      if (buf.subarray(-4).equals(Buffer.alloc(4))) {
        sock.end(buf.includes(Buffer.from('EICAR-STANDARD')) ? 'stream: Eicar-Signature FOUND\0' : 'stream: OK\0');
      }
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  try {
    assert.deepEqual(await scanBuffer(Buffer.from('%PDF-1.7 ordonnance'), { host: '127.0.0.1', port }), { status: 'clean' });
    assert.equal((await scanBuffer(Buffer.from(EICAR), { host: '127.0.0.1', port })).status, 'infected');
    assert.equal((await scanBuffer(Buffer.from('x'), { host: '127.0.0.1', port: 1, timeoutMs: 2000 })).status, 'unavailable');
  } finally {
    server.close();
  }
});

/* ── Couche HTTP (sans base de données) ── */
test('HTTP : méthodes, requêtes malformées, CSRF, en-têtes de sécurité, authentification', async () => {
  const { createApp } = await import('../app.js');
  const server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const raw = (method, path, headers = {}) =>
    new Promise((resolve, reject) => {
      const sock = net.connect(server.address().port, '127.0.0.1', () => {
        sock.write(`${method} ${path} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n${Object.entries(headers).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n`);
      });
      let data = '';
      sock.on('data', (d) => (data += d));
      sock.on('end', () => resolve(Number(data.split(' ')[1])));
      sock.on('error', reject);
    });
  try {
    assert.equal(await raw('TRACE', '/'), 405, 'TRACE refusé');
    assert.equal(await raw('PROPFIND', '/api/health'), 405, 'méthode inventée refusée');
    assert.equal((await fetch(`${base}/fr/`, { method: 'POST' })).status, 405, 'site statique : GET/HEAD seulement');
    assert.equal(await raw('GET', '/%2e%2e/%2e%2e/etc/passwd'), 400, 'remontée de répertoire');
    assert.equal(await raw('GET', '/fr/%00'), 400, 'octet nul');

    const origin = base;
    const csrf = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body: '{}' });
    assert.equal(csrf.status, 403, 'autre origine refusée');
    const noOrigin = await fetch(`${base}/api/requests`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(noOrigin.status, 403, 'Origin absent refusé');
    const form = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: origin }, body: 'email=a' });
    assert.equal(form.status, 415, 'formulaire HTML refusé (JSON uniquement)');

    const anon = await fetch(`${base}/api/admin/requests`);
    assert.equal(anon.status, 401, 'administration sans session');
    assert.equal((await fetch(`${base}/api/admin/requests`, { headers: { Cookie: 'bk_session=../../etc' } })).status, 401, 'cookie mal formé');
    assert.equal(anon.headers.get('cache-control'), 'no-store');
    const body = await anon.json();
    assert.deepEqual(Object.keys(body), ['error'], 'aucun détail technique');

    const page = await fetch(`${base}/api/health`);
    const csp = page.headers.get('content-security-policy');
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
    assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(page.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.match(page.headers.get('permissions-policy'), /camera=\(\)/);
    assert.equal(page.headers.get('x-powered-by'), null);
  } finally {
    server.close();
  }
});
