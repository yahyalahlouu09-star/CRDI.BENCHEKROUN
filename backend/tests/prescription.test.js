import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { decryptBuffer, encryptBuffer, initCrypto } from '../utils/crypto.js';
import { cleanName, inspectPrescription } from '../utils/prescriptionFile.js';

initCrypto({ encryptionKey: randomBytes(32).toString('base64'), hashSecret: 'x'.repeat(40) });

const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n', 'latin1');
const code = async (p) => {
  try {
    await p;
    return null;
  } catch (err) {
    return err.code ?? err.message;
  }
};

test('ordonnance : PDF valide accepté, nom de stockage aléatoire', async () => {
  const f = await inspectPrescription(PDF, 'application/pdf', encodeURIComponent('Ordonnance Dr. Alami.pdf'));
  assert.equal(f.mime, 'application/pdf');
  assert.equal(f.originalName, 'Ordonnance Dr. Alami.pdf');
  assert.match(f.storageName, /^[0-9a-f-]{36}\.pdf$/);
  assert.ok(f.data.equals(PDF));
});

test('ordonnance : extension, type annoncé et contenu réel doivent concorder', async () => {
  const exe = Buffer.concat([Buffer.from('MZ'), randomBytes(200)]);
  assert.equal(await code(inspectPrescription(exe, 'application/pdf', 'scan.pdf')), 'file_type', 'exécutable déguisé en PDF');
  assert.equal(await code(inspectPrescription(PDF, 'application/pdf', 'scan.exe')), 'file_type', 'mauvaise extension');
  assert.equal(await code(inspectPrescription(PDF, 'image/png', 'scan.png')), 'file_type', 'PDF annoncé comme PNG');
  assert.equal(await code(inspectPrescription(Buffer.from('<svg onload=alert(1)>'), 'image/svg+xml', 'a.svg')), 'file_type');
  assert.equal(await code(inspectPrescription(Buffer.from('<html>'), 'text/html', 'a.html')), 'file_type');
  assert.equal(await code(inspectPrescription(Buffer.alloc(0), 'application/pdf', 'a.pdf')), 'file_empty');
  assert.equal(await code(inspectPrescription(Buffer.alloc(10 * 1024 * 1024 + 1, 0x25), 'application/pdf', 'a.pdf')), 'file_too_large');
});

test('ordonnance : PDF avec contenu actif refusé', async () => {
  for (const active of ['/JavaScript', '/JS', '/Launch', '/EmbeddedFile']) {
    const pdf = Buffer.from(`%PDF-1.7\n1 0 obj << /OpenAction << /S ${active} >> >> endobj\n%%EOF`, 'latin1');
    assert.equal(await code(inspectPrescription(pdf, 'application/pdf', 'a.pdf')), 'file_unsafe', active);
  }
});

test('ordonnance : image réencodée, métadonnées (GPS, appareil) supprimées', async () => {
  const jpeg = await sharp({ create: { width: 64, height: 48, channels: 3, background: '#fff' } })
    .jpeg()
    .withExif({ IFD0: { Make: 'TelephoneTest', Model: 'X' } })
    .toBuffer();
  assert.ok((await sharp(jpeg).metadata()).exif, 'le fichier de test contient bien des métadonnées');
  const f = await inspectPrescription(jpeg, 'image/jpeg', 'photo.JPG');
  const meta = await sharp(f.data).metadata();
  assert.equal(meta.format, 'jpeg');
  assert.equal(meta.exif, undefined);
  assert.equal(await code(inspectPrescription(Buffer.from([0xff, 0xd8, 0xff, 0x00, 1, 2, 3]), 'image/jpeg', 'x.jpg')), 'file_type', 'JPEG corrompu');
});

test('ordonnance : nom d’origine nettoyé (chemins, caractères de contrôle et de direction)', () => {
  assert.equal(cleanName('..%2F..%2Fetc%2Fpasswd'), '.._.._etc_passwd');
  assert.equal(cleanName('ord‮fdp.exe'), 'ordfdp.exe');
  assert.equal(cleanName('%E0%A4%A'), 'ordonnance');
});

test('chiffrement des fichiers : aller-retour et altération détectée', () => {
  const enc = encryptBuffer(PDF);
  assert.ok(!enc.includes(Buffer.from('%PDF')), 'le contenu n’apparaît pas en clair');
  assert.ok(decryptBuffer(enc).equals(PDF));
  enc[enc.length - 1] ^= 1;
  assert.throws(() => decryptBuffer(enc));
});
