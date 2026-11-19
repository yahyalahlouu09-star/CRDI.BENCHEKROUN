/**
 * Restauration d'une sauvegarde chiffrée :  npm run backup:restore -- backups/benchekroun-AAAA-MM-JJTHH-MM.bkb [--drop]
 *
 * 1. Déchiffre dans un fichier temporaire (0600) et VÉRIFIE l'intégrité (tag GCM) AVANT toute écriture en base :
 *    un fichier altéré ou chiffré avec une autre clé est refusé.
 * 2. mongorestore (--drop : remplace les collections existantes ; à utiliser pour une restauration complète).
 *
 * ⚠️ Tester la restauration régulièrement sur une base de TEST (MONGODB_RESTORE_URI) : une sauvegarde jamais
 *    restaurée n'est pas une sauvegarde. Les données patients restaurées restent lisibles uniquement avec la
 *    DATA_ENCRYPTION_KEY d'origine.
 */
import { spawn } from 'node:child_process';
import { createDecipheriv } from 'node:crypto';
import { closeSync, createReadStream, createWriteStream, openSync, readSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

const [file, ...flags] = process.argv.slice(2);
const uri = process.env.MONGODB_RESTORE_URI || process.env.MONGODB_URI;
const key = Buffer.from(process.env.BACKUP_ENCRYPTION_KEY ?? '', 'base64');
if (!file) fail('Usage : npm run backup:restore -- <fichier.bkb> [--drop]');
if (!uri) fail('MONGODB_RESTORE_URI (ou MONGODB_URI) manquant.');
if (key.length !== 32) fail('BACKUP_ENCRYPTION_KEY invalide.');

const size = statSync(file).size;
if (size < 4 + 12 + 16) fail('Fichier trop court.');
const fd = openSync(file, 'r');
const head = Buffer.alloc(16);
const tag = Buffer.alloc(16);
readSync(fd, head, 0, 16, 0);
readSync(fd, tag, 0, 16, size - 16);
closeSync(fd);
if (head.subarray(0, 4).toString() !== 'BKB1') fail('Format inconnu (fichier non produit par npm run backup).');

const decipher = createDecipheriv('aes-256-gcm', key, head.subarray(4, 16));
decipher.setAuthTag(tag);
const tmp = path.join(tmpdir(), `bk-restore-${process.pid}.archive.gz`);
const cleanup = () => { try { unlinkSync(tmp); } catch {} };
process.on('exit', cleanup);
try {
  await pipeline(createReadStream(file, { start: 16, end: size - 17 }), decipher, createWriteStream(tmp, { mode: 0o600 }));
} catch {
  fail('Déchiffrement impossible : mauvaise clé ou fichier altéré. Rien n’a été restauré.');
}
console.log('✓ Intégrité vérifiée. Restauration…');

const cfg = path.join(tmpdir(), `.mongorestore-${process.pid}.yaml`);
writeFileSync(cfg, `uri: ${JSON.stringify(uri)}\n`, { mode: 0o600 });
process.on('exit', () => { try { unlinkSync(cfg); } catch {} });
const args = ['--archive=' + tmp, '--gzip', '--config', cfg, ...(flags.includes('--drop') ? ['--drop'] : [])];
const child = spawn('mongorestore', args, { stdio: 'inherit' });
child.on('error', (err) => fail(err.code === 'ENOENT' ? 'mongorestore introuvable : installez les « MongoDB Database Tools ».' : err.message));
child.on('close', (code) => {
  if (code !== 0) fail(`mongorestore a échoué (code ${code}).`);
  console.log('✓ Restauration terminée.');
});
