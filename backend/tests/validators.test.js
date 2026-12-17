import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, cleanText } from '../validators/common.js';
import { validateNewRequest, validateListQuery, validateRequestUpdate } from '../validators/request.js';
import { checkPasswordPolicy, validateLogin, validateCreateUser } from '../validators/user.js';
import { normalizePhone as clientNormalizePhone } from '../../frontend/src/js/phone.js';

const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const valid = { exam: 'mri', date: inDays(3), name: 'Salma El Idrissi', phone: '06 61 23 45 67', consent: true, lang: 'fr' };

const expectValidation = (fn, field) => {
  assert.throws(fn, (err) => {
    assert.equal(err.status, 400);
    if (field) assert.ok(err.details?.[field], `erreur attendue sur « ${field} », reçu ${JSON.stringify(err.details)}`);
    return true;
  });
};

test('téléphone : formats marocains et internationaux normalisés', () => {
  const cases = {
    '0661234567': '+212661234567',
    '06 61 23 45 67': '+212661234567',
    '06.61.23.45.67': '+212661234567',
    '+212 6 61 23 45 67': '+212661234567',
    '00212661234567': '+212661234567',
    '+212 (0) 661234567': '+212661234567',
    '0535123456': '+212535123456',
    '+33 6 12 34 56 78': '+33612345678',
    '+1 415 555 0101': '+14155550101',
  };
  for (const [input, expected] of Object.entries(cases)) assert.equal(normalizePhone(input), expected, input);
});

test('téléphone : valeurs invalides refusées', () => {
  for (const bad of ['', '12345', '0661', '0861234567', '+212 8 12 34 56 78', 'abc', '06612345678901234', '+2126612345', '6+61234567', null, 42, { $gt: '' }]) {
    assert.equal(normalizePhone(bad), null, String(bad));
  }
});

test('téléphone : le navigateur applique exactement la même règle que le serveur', () => {
  const samples = ['0661234567', '06 61 23 45 67', '+212 6 61 23 45 67', '00212661234567', '+33 6 12 34 56 78', '12345', '0861234567', 'abc', '+212 (0) 661234567'];
  for (const s of samples) assert.equal(clientNormalizePhone(s), normalizePhone(s), s);
});

test('demande valide : nettoyée et normalisée', () => {
  const out = validateNewRequest({ ...valid, name: '  Salma​   El  Idrissi ', note: 'Ligne 1\r\n\r\n\r\n\r\nLigne 2' });
  assert.equal(out.name, 'Salma El Idrissi');
  assert.equal(out.phone, '+212661234567');
  assert.equal(out.note, 'Ligne 1\n\nLigne 2');
  assert.equal(out.lang, 'fr');
});

test('demande : champs obligatoires et valeurs hors liste', () => {
  expectValidation(() => validateNewRequest({ ...valid, exam: 'scanner-inexistant' }), 'exam');
  expectValidation(() => validateNewRequest({ ...valid, date: undefined }), 'date');
  expectValidation(() => validateNewRequest({ ...valid, date: '2026-02-30' }), 'date');
  expectValidation(() => validateNewRequest({ ...valid, date: '18/12/2026' }), 'date');
  expectValidation(() => validateNewRequest({ ...valid, date: inDays(-5) }), 'date');
  expectValidation(() => validateNewRequest({ ...valid, date: inDays(200) }), 'date');
  expectValidation(() => validateNewRequest({ ...valid, period: 'morning' }), 'period');
  expectValidation(() => validateNewRequest({ ...valid, name: 'A' }), 'name');
  expectValidation(() => validateNewRequest({ ...valid, phone: '123' }), 'phone');
  expectValidation(() => validateNewRequest({ ...valid, consent: 'true' }), 'consent');
  expectValidation(() => validateNewRequest({ ...valid, note: 'x'.repeat(501) }), 'note');
  expectValidation(() => validateNewRequest({ ...valid, lang: 'de' }), 'lang');
  expectValidation(() => validateNewRequest(null), 'exam');
});

test('demande : objets d’injection NoSQL refusés', () => {
  expectValidation(() => validateNewRequest({ ...valid, name: { $gt: '' } }), 'name');
  expectValidation(() => validateNewRequest({ ...valid, exam: { $ne: null } }), 'exam');
  expectValidation(() => validateNewRequest({ ...valid, phone: ['0661234567'] }), 'phone');
});

test('demande : pot de miel anti-robots', () => {
  assert.throws(() => validateNewRequest({ ...valid, website: 'http://spam' }), (e) => e.code === 'rejected');
});

test('filtres d’administration', () => {
  assert.deepEqual(validateListQuery({ status: 'new', page: '2' }), { status: 'new', page: 2, limit: 25 });
  expectValidation(() => validateListQuery({ from: '2026-13-45' }), 'from');
  expectValidation(() => validateListQuery({ status: ['new'] }), 'status');
  expectValidation(() => validateListQuery({ limit: '1000' }), 'limit');
  assert.deepEqual(validateRequestUpdate({ staffNote: '' }), { staffNote: null });
  expectValidation(() => validateRequestUpdate({ status: 'archived' }), 'status');
  expectValidation(() => validateRequestUpdate({}));
});

test('politique de mot de passe', () => {
  assert.equal(checkPasswordPolicy('court'), 'too_short');
  assert.equal(checkPasswordPolicy('aaaaaaaaaaaaaaa'), 'weak');
  assert.equal(checkPasswordPolicy('password1234'), 'weak');
  assert.equal(checkPasswordPolicy('salma.idrissi2026', { email: 'salma.idrissi@centre.ma' }), 'personal');
  assert.equal(checkPasswordPolicy('x'.repeat(40) + 'é'.repeat(20)), 'weak'); // trop peu de caractères différents
  assert.equal(checkPasswordPolicy('abcdefghij'.repeat(26)), 'too_long'); // > 256 caractères
  assert.equal(checkPasswordPolicy('é'.repeat(30) + 'abcdefghijklmnop'), null); // > 72 octets accepté (Argon2id)
  assert.equal(checkPasswordPolicy('trois cafés au soleil de Fès'), null);
});

test('connexion et création de compte', () => {
  assert.deepEqual(validateLogin({ email: ' Admin@Centre.MA ', password: 'x' }), { email: 'admin@centre.ma', password: 'x' });
  expectValidation(() => validateLogin({ email: { $gt: '' }, password: 'x' }), 'email');
  expectValidation(() => validateCreateUser({ email: 'a@b.ma', name: 'Nadia', role: 'superadmin', password: 'trois cafés au soleil' }), 'role');
});

test('nettoyage de texte : caractères de contrôle et de direction supprimés', () => {
  assert.equal(cleanText('a\u0000b‮c⁦d'), 'abcd');
});
