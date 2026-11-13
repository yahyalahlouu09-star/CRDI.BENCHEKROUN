#!/usr/bin/env node
/**
 * Monte la vidéo de la visite à partir de la vidéo d'origine du centre :
 *   npm run video:montage -- chemin/vers/video.mp4
 *
 * La page d'accueil est une seule visite pilotée par le défilement : on entre par l'accueil, on traverse les
 * salles, on arrive au bureau du médecin, puis on ressort devant le bâtiment. Ce script garde de la vidéo
 * d'origine (2 min 41) les plans utiles à ce parcours (liste `CHAPTERS`, en secondes de la vidéo d'origine),
 * les relie par des fondus enchaînés et produit, dans frontend/public/ :
 *   videos/visite.mp4          format paysage — ordinateurs, tablettes et téléphones à l'horizontale
 *   videos/visite-mobile.mp4   format vertical 3:4 — téléphones : chaque plan est recadré sur son sujet
 *   images/visite-ouverture.jpg, visite-ouverture-mobile.jpg   première image, affichée pendant le chargement
 * puis affiche les réglages (`duration`, `scenes`) à recopier dans center.config.js → film.
 *
 * Aucun mouvement de caméra n'est ajouté : seuls des plans d'origine, coupés et recadrés, sont utilisés.
 *
 * Qualité : une vidéo d'origine en HD (1280 px de large ou plus) est gardée telle quelle, jusqu'à 1920 px. En
 * dessous (fichier 640 × 360), elle est agrandie avec un léger débruitage et un renfort de netteté : c'est mieux
 * qu'un agrandissement par le navigateur, mais cela ne remplace pas un fichier HD.
 *
 * Nécessite ffmpeg (macOS : `brew install ffmpeg`).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';

const FPS = 30;
const FADE = 0.4; // fondu enchaîné entre deux plans (secondes)
const LONG_FADE = 0.9; // fondu d'un lieu à un autre monde : sortie du bureau, tombée du soir
/**
 * Lieux et plans retenus : [début, fin, centre] — début et fin en secondes de la vidéo d'origine ; `centre` est
 * la position horizontale du sujet dans l'image (0 = bord gauche, 1 = bord droit), pour le recadrage vertical.
 */
const CHAPTERS = [
  ['reception', [[15.33, 17.9, 0.66], [18.6, 20.5, 0.72], [20.8, 23.0, 0.6]]],
  ['path', [[30.55, 33.9, 0.45], [36.8, 40.6, 0.5]]],
  ['ct', [[56.3, 61.8, 0.5], [131.0, 135.7, 0.45], [83.0, 89.0, 0.42]]],
  ['xray', [[93.0, 98.6, 0.62], [99.1, 101.3, 0.45]]],
  ['mri', [[106.1, 113.1, 0.45]]],
  ['mammo', [[116.0, 123.4, 0.62]]],
  ['ultrasound', [[124.3, 130.2, 0.42]]],
  ['panoramic', [[136.0, 141.5, 0.45], [149.0, 152.6, 0.45]]],
  ['doctor', [[153.85, 159.0, 0.58]]], //   le bureau du médecin
  ['building', [[9.05, 14.9, 0.45]]], //    la façade, de jour
  ['evening', [[7.07, 8.6, 0.5]]], //       le bâtiment vu de loin, le soir
];
const LONG = new Set(['building', 'evening']);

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
const height = Number(probe('stream=height', input));
const hd = width >= 1280;
const VIDEOS = path.resolve('frontend/public/videos');
const IMAGES = path.resolve('frontend/public/images');
mkdirSync(VIDEOS, { recursive: true });

const clips = CHAPTERS.flatMap(([id, list]) => list.map(([a, b, x]) => ({ id, from: Math.round(a * FPS), to: Math.round(b * FPS), x })));

/** Graphe ffmpeg : plans découpés à l'image près (et recadrés si `crop`), reliés par des fondus. */
function graph(crop, finish) {
  const g = [`[0:v]split=${clips.length}${clips.map((_, i) => `[s${i}]`).join('')}`];
  clips.forEach((c, i) => g.push(`[s${i}]trim=start_frame=${c.from}:end_frame=${c.to},setpts=PTS-STARTPTS,fps=${FPS}${crop ? `,${crop(c)}` : ''},format=yuv420p,settb=AVTB[c${i}]`));
  let length = (clips[0].to - clips[0].from) / FPS;
  let previous = 'c0';
  const scenes = [{ id: clips[0].id, at: 0 }];
  for (let i = 1; i < clips.length; i++) {
    const changes = clips[i].id !== clips[i - 1].id;
    const fade = changes && LONG.has(clips[i].id) ? LONG_FADE : FADE;
    const offset = Number((length - fade).toFixed(4));
    g.push(`[${previous}][c${i}]xfade=transition=fade:duration=${fade}:offset=${offset}[x${i}]`);
    // L'horodatage d'un lieu est le milieu du fondu qui y mène.
    if (changes) scenes.push({ id: clips[i].id, at: Number((offset + fade / 2).toFixed(2)) });
    length = offset + (clips[i].to - clips[i].from) / FPS;
    previous = `x${i}`;
  }
  g.push(`[${previous}]${finish},format=yuv420p[out]`);
  return { filter: g.join(';'), scenes, length };
}

const encode = (crf) => ['-an', '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(crf),
  '-g', '12', '-keyint_min', '12', '-sc_threshold', '0', '-bf', '0', '-movflags', '+faststart'];
function render(file, g, crf) {
  const run = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-filter_complex', g.filter, '-map', '[out]', ...encode(crf), file], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (run.status !== 0) process.exit(run.status ?? 1);
}
const restore = 'hqdn3d=1.5:1.2:3:3,'; // source basse définition : léger débruitage avant agrandissement
const sharpen = ',unsharp=5:5:0.9:3:3:0.0';

// 1. Paysage
const desktop = path.join(VIDEOS, 'visite.mp4');
const wide = graph(null, hd ? "scale='min(1920,iw)':-2:flags=lanczos" : `${restore}scale=1280:-2:flags=lanczos${sharpen}`);
console.log(`Montage de ${clips.length} plans (${wide.length.toFixed(1)} s) depuis une vidéo de ${width} × ${height} px…`);
render(desktop, wide, hd ? 23 : 25);

// 2. Vertical 3:4, recadré plan par plan sur le sujet
const mobile = path.join(VIDEOS, 'visite-mobile.mp4');
const cw = Math.floor((height * 3) / 4 / 2) * 2;
const cropAt = (c) => `crop=${cw}:${height}:${Math.round(Math.min(Math.max(c.x * width - cw / 2, 0), width - cw))}:0`;
const tallHeight = hd ? Math.min(height, 960) : 720;
const tall = graph(cropAt, hd ? `scale=-2:${tallHeight}:flags=lanczos` : `${restore}scale=-2:${tallHeight}:flags=lanczos${sharpen}`);
render(mobile, tall, hd ? 24 : 25);

// 3. Images d'ouverture
for (const [video, image] of [[desktop, 'visite-ouverture.jpg'], [mobile, 'visite-ouverture-mobile.jpg']]) {
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', video, '-frames:v', '1', '-q:v', '2', path.join(IMAGES, image)]);
}

const mb = (f) => (statSync(f).size / 1e6).toFixed(1);
console.log(`
✓ Visite prête — ${wide.length.toFixed(1)} s
  visite.mp4        ${mb(desktop)} Mo (${probe('stream=width', desktop)} × ${probe('stream=height', desktop)} px)
  visite-mobile.mp4 ${mb(mobile)} Mo (${probe('stream=width', mobile)} × ${probe('stream=height', mobile)} px, vertical)

Dans center.config.js → film :
    duration: ${wide.length.toFixed(2)},
    scenes: [
${wide.scenes.map((s) => `      { id: '${s.id}', at: ${s.at} },`).join('\n')}
    ],
puis \`npm run build\`.${hd ? '' : '\n\nℹ Vidéo d\'origine en basse définition : l\'image restera douce en plein écran. Avec le fichier HD, relancez cette commande.'}`);
