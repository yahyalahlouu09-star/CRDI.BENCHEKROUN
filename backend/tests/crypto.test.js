import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { decrypt, encrypt, hmac, initCrypto, newReference } from '../utils/crypto.js';

initCrypto({ encryptionKey: randomBytes(32).toString('base64'), hashSecret: 'x'.repeat(40) });

test('chiffrement AES-256-GCM : aller-retour, IV aléatoire', () => {
  const a = encrypt('Salma El Idrissi — سلمى');
  const b = encrypt('Salma El Idrissi — سلمى');
  assert.notEqual(a, b, 'deux chiffrements du même texte doivent différer');
  assert.match(a, /^v1\./);
  assert.equal(decrypt(a), 'Salma El Idrissi — سلمى');
  assert.equal(encrypt(''), null);
  assert.equal(decrypt(null), null);
});

test('chiffrement : toute altération est détectée', () => {
  const parts = encrypt('+212661234567').split('.');
  const ct = Buffer.from(parts[3], 'base64url');
  ct[0] ^= 1;
  parts[3] = ct.toString('base64url');
  assert.throws(() => decrypt(parts.join('.')));
});

test('chiffrement : une autre clé ne peut pas déchiffrer', () => {
  const secret = encrypt('donnée patient');
  initCrypto({ encryptionKey: randomBytes(32).toString('base64'), hashSecret: 'y'.repeat(40) });
  assert.throws(() => decrypt(secret));
});

test('HMAC déterministe, référence lisible', () => {
  assert.equal(hmac('+212661234567'), hmac('+212661234567'));
  assert.notEqual(hmac('+212661234567'), hmac('+212661234568'));
  for (let i = 0; i < 200; i++) assert.match(newReference(), /^BK-[2-9A-HJ-NP-Z]{6}$/);
});
