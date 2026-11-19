/**
 * Sauvegarde chiffrée de MongoDB :  npm run backup
 *
 *   mongodump (archive gzip) ──► AES-256-GCM (BACKUP_ENCRYPTION_KEY) ──► BACKUP_DIR/benchekroun-AAAA-MM-JJTHH-MM.bkb
 *
 * - Les données patients sont DÉJÀ chiffrées dans la base (clé DATA_ENCRYPTION_KEY) ; la sauvegarde est chiffrée
 *   une seconde fois avec une clé DIFFÉRENTE : un fichier de sauvegarde volé est illisible.
 * - Rotation : les sauvegardes plus anciennes que BACKUP_KEEP_DAYS (30 par défaut) sont supprimées.
 * - Prérequis : outils MongoDB « mongodump/mongorestore » installés (MongoDB Database Tools).
 * - Planification : cron (serveur), « Scheduled Job » Render, ou sauvegardes intégrées d'Atlas (recommandé en plus).
 *
 * Variables : MONGODB_BACKUP_URI (compte en LECTURE SEULE de préférence, sinon MONGODB_URI),
 *             BACKUP_ENCRYPTION_KEY (32 octets base64), BACKUP_DIR (./backups), BACKUP_KEEP_DAYS (30).
 */
import { spawn } from 'node:child_process';
import { createCipheriv, randomBytes } from 'node:crypto';
import { chmodSync, createWriteStream, mkdirSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

export const MAGIC = Buffer.from('BKB1');

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

const uri = process.env.MONGODB_BACKUP_URI || process.env.MONGODB_URI;
const key = Buffer.from(process.env.BACKUP_ENCRYPTION_KEY ?? '', 'base64');
const dir = path.resolve(process.env.BACKUP_DIR || 'backups');
const keepDays = Number(process.env.BACKUP_KEEP_DAYS || 30);

if (!uri) fail('MONGODB_URI (ou MONGODB_BACKUP_URI) manquant.');
if (key.length !== 32) fail('BACKUP_ENCRYPTION_KEY doit faire 32 octets en base64 (différente de DATA_ENCRYPTION_KEY).');
if (process.env.DATA_ENCRYPTION_KEY && process.env.BACKUP_ENCRYPTION_KEY === process.env.DATA_ENCRYPTION_KEY) {
  fail('BACKUP_ENCRYPTION_KEY doit être différente de DATA_ENCRYPTION_KEY.');
}
if (!Number.isInteger(keepDays) || keepDays < 1) fail('BACKUP_KEEP_DAYS invalide.');

mkdirSync(dir, { recursive: true, mode: 0o700 });
const stamp = new Date().toISOString().slice(0, 16).replace(':', '-');
const final = path.join(dir, `benchekroun-${stamp}.bkb`);
const tmp = `${final}.part`;

const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
const out = createWriteStream(tmp, { mode: 0o600 });
out.write(Buffer.concat([MAGIC, iv]));

// L'URI (avec son mot de passe) passe par un fichier de configuration temporaire (0600), pas par la ligne de
// commande : elle n'apparaît pas dans la liste des processus (`ps`).
const cfg = path.join(dir, `.mongodump-${process.pid}.yaml`);
writeFileSync(cfg, `uri: ${JSON.stringify(uri)}\n`, { mode: 0o600 });
process.on('exit', () => { try { unlinkSync(cfg); } catch {} });
const dump = spawn('mongodump', ['--archive', '--gzip', '--quiet', '--config', cfg], { stdio: ['ignore', 'pipe', 'inherit'] });
dump.on('error', (err) => fail(err.code === 'ENOENT' ? 'mongodump introuvable : installez les « MongoDB Database Tools ».' : err.message));
const exited = new Promise((resolve) => dump.on('close', resolve));

try {
  await pipeline(dump.stdout, cipher, out, { end: false });
} catch (err) {
  try { unlinkSync(tmp); } catch {}
  fail(`Sauvegarde interrompue : ${err.message}`);
}
const code = await exited;
if (code !== 0) {
  out.destroy();
  try { unlinkSync(tmp); } catch {}
  fail(`mongodump a échoué (code ${code}).`);
}
await new Promise((resolve, reject) => out.end(cipher.getAuthTag(), (e) => (e ? reject(e) : resolve())));
renameSync(tmp, final);
chmodSync(final, 0o600);
console.log(`✓ Sauvegarde chiffrée : ${final} (${(statSync(final).size / 1048576).toFixed(1)} Mo)`);

// Rotation.
const limit = Date.now() - keepDays * 24 * 3600 * 1000;
for (const f of readdirSync(dir)) {
  if (!/^benchekroun-.*\.bkb$/.test(f)) continue;
  const p = path.join(dir, f);
  if (statSync(p).mtimeMs < limit) {
    unlinkSync(p);
    console.log(`  supprimée (plus de ${keepDays} jours) : ${f}`);
  }
}
