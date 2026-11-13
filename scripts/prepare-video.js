#!/usr/bin/env node
/**
 * Prépare la vidéo de la visite pour le web :  npm run video:prepare -- chemin/vers/visite.mov [nom]
 *
 * Produit dans frontend/public/videos/ :
 *   <nom>.mp4         1920 px de large — ordinateurs
 *   <nom>-mobile.mp4  1280 px de large — téléphones (plus léger)
 *
 * Réglages choisis pour la lecture pilotée par le défilement :
 *   - H.264 + MP4, lisible par tous les navigateurs ;
 *   - une image clé toutes les 12 images (-g 12, sans images B) : le navigateur peut afficher n'importe quel
 *     instant sans décoder une longue séquence — c'est ce qui rend le défilement fluide, dans les deux sens,
 *     pour un fichier deux fois plus léger qu'avec une image clé toutes les 6 images ;
 *   - « faststart » : les métadonnées sont en tête de fichier, la durée est connue dès les premiers octets ;
 *   - piste audio supprimée (la visite est muette) ; 30 images/s au plus.
 *
 * Produit aussi frontend/public/images/<nom>-ouverture.jpg : la première image de la vidéo, affichée pendant
 * le chargement (center.config.js → photos.tourOpening).
 *
 * Le fichier fourni doit être le montage final : pour retirer une intro (logo animé) ou un plan, coupez-les
 * avant, ou ajoutez les options ffmpeg -ss / -to à la commande.
 *
 * Nécessite ffmpeg (macOS : `brew install ffmpeg`).
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';

const [input, name = 'visite'] = process.argv.slice(2);
const OUT = path.resolve('frontend/public/videos');

if (!input || !existsSync(input)) {
  console.error('Usage : npm run video:prepare -- chemin/vers/visite.mov [nom]');
  process.exit(1);
}
if (spawnSync('ffmpeg', ['-version']).error) {
  console.error('ffmpeg est introuvable. Installez-le (macOS : `brew install ffmpeg`), puis relancez la commande.');
  process.exit(1);
}
if (!/^[a-z0-9-]+$/.test(name)) {
  console.error('Le nom de sortie ne doit contenir que des minuscules, chiffres et tirets.');
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const encode = (width, crf, file) =>
  new Promise((resolve, reject) => {
    const args = [
      '-y', '-i', input,
      '-an',
      '-vf', `scale='min(${width},iw)':-2:flags=lanczos,fps='min(30,source_fps)',format=yuv420p`,
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(crf),
      '-g', '12', '-keyint_min', '12', '-sc_threshold', '0', '-bf', '0',
      '-movflags', '+faststart',
      file,
    ];
    console.log(`→ ${path.relative(process.cwd(), file)} (${width} px)`);
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'inherit'] });
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg a échoué (code ${code})`))));
  });

const desktop = path.join(OUT, `${name}.mp4`);
const mobile = path.join(OUT, `${name}-mobile.mp4`);
await encode(1920, 23, desktop);
await encode(1280, 25, mobile);

const posterFile = path.resolve('frontend/public/images', `${name}-ouverture.jpg`);
spawnSync('ffmpeg', ['-y', '-i', desktop, '-frames:v', '1', '-q:v', '2', posterFile]);

const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', desktop], { encoding: 'utf8' });
const duration = Number(probe.stdout);
const width = Number(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'default=nw=1:nk=1', desktop], { encoding: 'utf8' }).stdout);
const mb = (f) => (statSync(f).size / 1e6).toFixed(1);
console.log(`
✓ Vidéo prête — durée ${Number.isFinite(duration) ? `${duration.toFixed(1)} s` : 'inconnue'}
  ${name}.mp4        ${mb(desktop)} Mo
  ${name}-mobile.mp4 ${mb(mobile)} Mo

Dans center.config.js → film :
  src: '${name}.mp4',
  srcMobile: '${name}-mobile.mp4',
  display: '${width >= 1280 ? 'full' : 'framed'}',   ← vidéo de ${width || '?'} px de large${width >= 1280 ? '' : " : trop peu pour le plein écran, elle est présentée dans un écran en perspective"}
puis calez les \`scenes\` (en secondes, entre 0 et ${Number.isFinite(duration) ? duration.toFixed(1) : 'la durée'}) et lancez \`npm run build\`.`);
