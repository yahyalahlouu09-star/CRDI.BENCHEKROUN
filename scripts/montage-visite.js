#!/usr/bin/env node
/**
 * Monte la visite intérieure du centre à partir de la vidéo d'origine :  npm run video:montage -- chemin/vers/video.mp4
 *
 * La vidéo d'origine (2 min 41) montre aussi l'extérieur, le logo animé et beaucoup de détails. Ce script en
 * garde les plans utiles à une visite de l'intérieur, de l'accueil au bureau du médecin (liste `CHAPTERS`
 * ci-dessous, en secondes de la vidéo d'origine), les relie par des fondus enchaînés, puis produit dans
 * frontend/public/ les fichiers attendus par le site :
 *   videos/visite.mp4         ordinateurs (images clés rapprochées : défilement fluide dans les deux sens)
 *   videos/visite-mobile.mp4  téléphones (640 px, plus léger)
 *   images/visite-ouverture.jpg  première image, affichée pendant le chargement
 * et affiche les `scenes` (horodatages des lieux) à recopier dans center.config.js → film.
 *
 * Une vidéo d'origine en HD (1280 px de large ou plus) est gardée telle quelle, jusqu'à 1920 px. En dessous
 * (fichier 640 × 360), elle est agrandie à 1280 px avec un léger débruitage et un renfort de netteté : c'est
 * mieux qu'un agrandissement par le navigateur, mais cela ne remplace pas un fichier HD.
 *
 * Nécessite ffmpeg (macOS : `brew install ffmpeg`).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';

const FPS = 30;
const FADE = 0.4; // durée d'un fondu enchaîné (secondes)
/** Lieux de la visite et plans retenus : [début, fin] en secondes de la vidéo d'origine. */
const CHAPTERS = [
  ['reception', [[15.33, 17.9], [18.6, 20.5], [20.8, 23.0]]],
  ['path', [[30.55, 33.9], [36.8, 40.6]]],
  ['ct', [[56.3, 61.8], [131.0, 135.7], [83.0, 89.0]]],
  ['xray', [[93.0, 98.6], [99.1, 101.3]]],
  ['mri', [[106.1, 113.1]]],
  ['mammo', [[116.0, 123.4]]],
  ['ultrasound', [[124.3, 130.2]]],
  ['panoramic', [[136.0, 141.5], [149.0, 152.6]]],
  ['doctor', [[153.85, 159.0]]],
];

const [input] = process.argv.slice(2);
if (!input || !existsSync(input)) {
  console.error('Usage : npm run video:montage -- chemin/vers/video.mp4');
  process.exit(1);
}
if (spawnSync('ffmpeg', ['-version']).error) {
  console.error('ffmpeg est introuvable. Installez-le (macOS : `brew install ffmpeg`), puis relancez la commande.');
  process.exit(1);
}
const probe = (entries, file) => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', entries, '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' }).stdout.trim();
const width = Number(probe('stream=width', input));
const VIDEOS = path.resolve('frontend/public/videos');
const IMAGES = path.resolve('frontend/public/images');
mkdirSync(VIDEOS, { recursive: true });

// Plans découpés à l'image près, puis reliés par des fondus ; l'horodatage d'un lieu est le milieu du fondu qui y mène.
const clips = CHAPTERS.flatMap(([id, list]) => list.map(([a, b]) => ({ id, from: Math.round(a * FPS), to: Math.round(b * FPS) })));
const graph = [`[0:v]split=${clips.length}${clips.map((_, i) => `[s${i}]`).join('')}`];
clips.forEach((c, i) => graph.push(`[s${i}]trim=start_frame=${c.from}:end_frame=${c.to},setpts=PTS-STARTPTS,fps=${FPS},format=yuv420p,settb=AVTB[c${i}]`));
let length = (clips[0].to - clips[0].from) / FPS;
let previous = 'c0';
const scenes = [{ id: clips[0].id, at: 0 }];
for (let i = 1; i < clips.length; i++) {
  const offset = Number((length - FADE).toFixed(4));
  graph.push(`[${previous}][c${i}]xfade=transition=fade:duration=${FADE}:offset=${offset}[x${i}]`);
  if (clips[i].id !== clips[i - 1].id) scenes.push({ id: clips[i].id, at: Number((offset + FADE / 2).toFixed(2)) });
  length = offset + (clips[i].to - clips[i].from) / FPS;
  previous = `x${i}`;
}
const desktopChain = width >= 1280 ? "scale='min(1920,iw)':-2:flags=lanczos" : 'hqdn3d=1.5:1.2:3:3,scale=1280:-2:flags=lanczos,unsharp=5:5:0.9:3:3:0.0';
graph.push(`[${previous}]split=2[m1][m2]`, `[m1]${desktopChain},format=yuv420p[d]`, `[m2]scale=640:-2:flags=lanczos,format=yuv420p[m]`);

const encode = (crf) => ['-an', '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(crf),
  '-g', '12', '-keyint_min', '12', '-sc_threshold', '0', '-bf', '0', '-movflags', '+faststart'];
const desktop = path.join(VIDEOS, 'visite.mp4');
const mobile = path.join(VIDEOS, 'visite-mobile.mp4');
console.log(`Montage de ${clips.length} plans (${length.toFixed(1)} s) depuis une vidéo de ${width} px de large…`);
const run = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-filter_complex', graph.join(';'),
  '-map', '[d]', ...encode(width >= 1280 ? 23 : 25), desktop, '-map', '[m]', ...encode(26), mobile], { stdio: ['ignore', 'ignore', 'inherit'] });
if (run.status !== 0) process.exit(run.status ?? 1);
spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', desktop, '-frames:v', '1', '-q:v', '2', path.join(IMAGES, 'visite-ouverture.jpg')]);

const mb = (f) => (statSync(f).size / 1e6).toFixed(1);
console.log(`
✓ Visite prête — ${length.toFixed(1)} s
  visite.mp4        ${mb(desktop)} Mo (${probe('stream=width', desktop)} px)
  visite-mobile.mp4 ${mb(mobile)} Mo

Dans center.config.js → film → scenes :
${scenes.map((s) => `      { id: '${s.id}', at: ${s.at} },`).join('\n')}
puis \`npm run build\`.${width >= 1280 ? '' : '\n\nℹ Vidéo d\'origine en basse définition : l\'image restera douce en plein écran. Avec le fichier HD, relancez cette commande.'}`);
