#!/usr/bin/env node
/**
 * Génère le site statique dans frontend/dist :
 *   - pages HTML FR / AR / EN (gabarits de src/pages + textes de src/i18n + center.config.js) ;
 *   - photos optimisées (WebP en plusieurs largeurs, image Open Graph, aperçu flouté) ;
 *   - CSS et JS versionnés (cache navigateur longue durée), sitemap.xml, robots.txt ;
 *   - espace d'administration (/admin/).
 *
 *   node frontend/build.js            build
 *   node frontend/build.js --watch    rebuild automatique à chaque modification (développement)
 *   NODE_ENV=production node frontend/build.js   build de production (vérifications strictes)
 */
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { existsSync, watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const FE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(FE);
const SRC = path.join(FE, 'src');
const PUB = path.join(FE, 'public');
const DIST = path.join(FE, 'dist');
const CACHE = path.join(ROOT, '.cache', 'images');
const WIDTHS = [480, 768, 1080, 1440, 1920, 2560];
const CSS_FILES = ['tokens', 'base', 'layout', 'components', 'home', 'pages', 'booking'];
const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

const sha = (data, n = 10) => createHash('sha256').update(data).digest('hex').slice(0, n);
const log = (...a) => console.log('[build]', ...a);

/* ───────────────────────── Mode surveillance ───────────────────────── */
if (process.argv.includes('--watch')) {
  let running = null;
  let queued = false;
  const run = () => {
    if (running) return void (queued = true);
    running = spawn(process.execPath, [fileURLToPath(import.meta.url)], { stdio: 'inherit' });
    running.on('exit', () => {
      running = null;
      if (queued) {
        queued = false;
        run();
      }
    });
  };
  let timer;
  const trigger = (_e, file) => {
    if (file && /(^|[/\\])\.|~$/.test(String(file))) return;
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  };
  for (const target of [SRC, PUB, path.join(ROOT, 'center.config.js')]) watch(target, { recursive: true }, trigger);
  log('surveillance de frontend/src, frontend/public et center.config.js…');
  run();
} else {
  await build().catch(async (err) => {
    await fs.rm(`${DIST}.tmp-${process.pid}`, { recursive: true, force: true }); // pas de dossier temporaire orphelin
    console.error(`\n[build] ✗ ${err.message}\n`);
    if (process.env.DEBUG) console.error(err);
    process.exit(1);
  });
}

/* ───────────────────────── Build ───────────────────────── */
async function build() {
  const t0 = performance.now();
  const center = (await import(pathToFileURL(path.join(ROOT, 'center.config.js')).href)).default;
  validateConfig(center);

  const { LANGS, allPages, pagePath } = await import('./src/lib/routes.js');
  const dicts = Object.fromEntries(
    await Promise.all(LANGS.map(async (l) => [l, (await import(`./src/i18n/${l}.js`)).default])),
  );
  dicts.fr = frenchTypography(dicts.fr);
  const renderers = {
    home: (await import('./src/pages/home.js')).default,
    exam: (await import('./src/pages/exam.js')).default,
    doctor: (await import('./src/pages/doctor.js')).default,
    contact: (await import('./src/pages/contact.js')).default,
    privacy: (await import('./src/pages/privacy.js')).default,
    404: (await import('./src/pages/notFound.js')).default,
  };

  const OUT = `${DIST}.tmp-${process.pid}`;
  await fs.rm(OUT, { recursive: true, force: true });
  await fs.mkdir(OUT, { recursive: true });

  // 1. Photos
  const photos = await processPhotos(center, OUT);

  // 2. CSS + JS versionnés (un dossier par version : les imports relatifs entre modules restent valides)
  const photoCss = Object.entries(photos)
    .map(([slot, p]) => `.ph--${slot}{object-position:${p.focus.x}% ${p.focus.y}%;background-image:url("${p.lqip}")}`)
    .join('\n');
  const cssSrc = await Promise.all(CSS_FILES.map((f) => fs.readFile(path.join(SRC, 'css', `${f}.css`), 'utf8')));
  const siteCss = minifyCss([...cssSrc, photoCss].join('\n'));
  const adminCss = minifyCss([cssSrc[0], await fs.readFile(path.join(SRC, 'admin', 'admin.css'), 'utf8')].join('\n'));
  const jsFiles = (await fs.readdir(path.join(SRC, 'js'))).filter((f) => f.endsWith('.js'));
  const jsSrc = Object.fromEntries(await Promise.all(jsFiles.map(async (f) => [f, await fs.readFile(path.join(SRC, 'js', f), 'utf8')])));
  const adminJs = await fs.readFile(path.join(SRC, 'admin', 'admin.js'), 'utf8');
  const version = sha([siteCss, adminCss, adminJs, ...Object.values(jsSrc)].join('\n'));
  const assetDir = path.join(OUT, 'assets', version);
  await fs.mkdir(path.join(assetDir, 'js'), { recursive: true });
  await fs.writeFile(path.join(assetDir, 'site.css'), siteCss);
  await fs.writeFile(path.join(assetDir, 'admin.css'), adminCss);
  await fs.writeFile(path.join(assetDir, 'admin.js'), adminJs);
  for (const [f, s] of Object.entries(jsSrc)) await fs.writeFile(path.join(assetDir, 'js', f), s);
  const assets = { css: `/assets/${version}/site.css`, js: `/assets/${version}/js/main.js` };

  // 3. Fichiers publics (polices, favicon)
  await fs.cp(path.join(PUB, 'fonts'), path.join(OUT, 'fonts'), { recursive: true });
  await fs.copyFile(path.join(PUB, 'favicon.svg'), path.join(OUT, 'favicon.svg'));

  // 4. Pages
  const siteUrl = center.siteUrl.replace(/\/$/, '');
  const fonts = {
    latin: ['/fonts/geist-latin-wght-normal.woff2', '/fonts/instrument-serif-latin-400-normal.woff2'],
    ar: ['/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2', '/fonts/noto-naskh-arabic-arabic-400-normal.woff2'],
  };
  const pages = allPages(center);
  let count = 0;
  for (const lang of LANGS) {
    for (const page of pages) {
      const ctx = {
        lang,
        d: dicts[lang],
        center,
        photos,
        page,
        siteUrl,
        assets,
        fonts: lang === 'ar' ? fonts.ar : fonts.latin,
        url: (p) => pagePath(lang, p),
        urlFor: (l, p) => pagePath(l, p),
      };
      const htmlOut = String(renderers[page.id](ctx));
      if (/\bundefined\b|\[object Object\]/.test(htmlOut.replace(/<script type="application\/(ld\+)?json"[\s\S]*?<\/script>/g, ''))) {
        throw new Error(`Texte manquant (undefined) dans ${pagePath(lang, page)} — vérifiez les traductions ${lang}.`);
      }
      const rel = pagePath(lang, page);
      const file = path.join(OUT, rel.endsWith('/') ? `${rel}index.html` : rel);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, htmlOut);
      count++;
    }
  }

  // 5. Administration
  const adminHtml = (await fs.readFile(path.join(SRC, 'admin', 'index.html'), 'utf8'))
    .replaceAll('{{CSS}}', `/assets/${version}/admin.css`)
    .replaceAll('{{JS}}', `/assets/${version}/admin.js`)
    .replaceAll('{{EXAMS}}', JSON.stringify(Object.fromEntries(
      [...center.exams.map((e) => e.id), 'other'].map((id) => [id, Object.fromEntries(LANGS.map((l) => [l, dicts[l].exams[id].name]))]),
    )).replace(/</g, '\\u003c'))
    .replaceAll('{{WHATSAPP}}', JSON.stringify(center.whatsapp));
  await fs.mkdir(path.join(OUT, 'admin'), { recursive: true });
  await fs.writeFile(path.join(OUT, 'admin', 'index.html'), adminHtml);

  // 6. Référencement : sitemap + robots
  const today = new Date().toISOString().slice(0, 10);
  const indexable = pages.filter((p) => p.id !== '404');
  const urls = LANGS.flatMap((lang) =>
    indexable.map((p) => {
      const alts = LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${siteUrl}${pagePath(l, p)}"/>`).join('');
      return `<url><loc>${siteUrl}${pagePath(lang, p)}</loc><lastmod>${today}</lastmod>${alts}<xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}${pagePath('fr', p)}"/></url>`;
    }),
  );
  await fs.writeFile(
    path.join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
  );
  await fs.writeFile(
    path.join(OUT, 'robots.txt'),
    `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
  );

  // 7. Remplacement atomique de dist/ (le serveur ne voit jamais un site à moitié généré)
  for (let attempt = 0; ; attempt++) {
    await fs.rm(DIST, { recursive: true, force: true });
    try {
      await fs.rename(OUT, DIST);
      break;
    } catch (err) {
      if (attempt >= 3) throw err; // un autre build a publié entre-temps : on réessaie
    }
  }
  log(`✓ ${count} pages, ${Object.keys(photos).length} photos, assets ${version} — ${Math.round(performance.now() - t0)} ms`);
}

/* ───────────────────────── Vérifications de configuration ───────────────────────── */
function validateConfig(center) {
  const problems = [];
  const warn = [];
  if (center.whatsapp != null && !/^[1-9]\d{7,14}$/.test(String(center.whatsapp))) {
    problems.push('center.whatsapp doit contenir uniquement des chiffres au format international (ex. 212612345678).');
  }
  if (!center.whatsapp) (isProd ? problems : warn).push('Numéro WhatsApp non configuré (center.config.js → whatsapp) : la réservation ne peut pas aboutir.');
  if (isProd && !/^https:\/\//.test(center.siteUrl)) problems.push('center.siteUrl doit être en https:// en production.');
  for (const exam of center.exams) {
    if (!center.photos[exam.photo]) problems.push(`Examen ${exam.id} : photo « ${exam.photo} » absente de center.photos.`);
  }
  for (const [slot, p] of Object.entries(center.photos)) {
    if (!existsSync(path.join(PUB, 'images', p.file))) problems.push(`Photo ${slot} : fichier introuvable frontend/public/images/${p.file}`);
    if (p.crop && !(p.crop.w > 0 && p.crop.h > 0 && p.crop.x + p.crop.w <= 100 && p.crop.y + p.crop.h <= 100)) problems.push(`Photo ${slot} : recadrage invalide.`);
  }
  for (const w of warn) console.warn(`[build] ⚠ ${w}`);
  if (problems.length) throw new Error(`Configuration invalide :\n  - ${problems.join('\n  - ')}`);
}

/* ───────────────────────── Photos ───────────────────────── */
async function processPhotos(center, out) {
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    throw new Error('Le module « sharp » est requis pour optimiser les photos : lancez `npm install`.');
  }
  await fs.mkdir(CACHE, { recursive: true });
  await fs.mkdir(path.join(out, 'images'), { recursive: true });

  const result = {};
  for (const [slot, cfg] of Object.entries(center.photos)) {
    const buf = await fs.readFile(path.join(PUB, 'images', cfg.file));
    const key = sha(Buffer.concat([buf, Buffer.from(JSON.stringify({ crop: cfg.crop ?? null, WIDTHS, v: 2 }))]));
    const meta = await sharp(buf).metadata();
    const rotated = (meta.orientation ?? 1) >= 5;
    const W0 = rotated ? meta.height : meta.width;
    const H0 = rotated ? meta.width : meta.height;
    const c = cfg.crop ?? { x: 0, y: 0, w: 100, h: 100 };
    const region = {
      left: Math.round((c.x / 100) * W0),
      top: Math.round((c.y / 100) * H0),
      width: Math.round((c.w / 100) * W0),
      height: Math.round((c.h / 100) * H0),
    };
    const base = () => sharp(buf).rotate().extract(region);
    const W = region.width;
    const H = region.height;

    const widths = [...new Set([...WIDTHS.filter((w) => w < W), Math.min(W, WIDTHS.at(-1))])].sort((a, b) => a - b);
    const variants = [];
    for (const w of widths) {
      const name = `${slot}-${w}-${key}.webp`;
      const cached = path.join(CACHE, name);
      if (!existsSync(cached)) await atomicWrite(cached, (tmp) => base().resize({ width: w }).webp({ quality: 78, effort: 5 }).toFile(tmp));
      await fs.copyFile(cached, path.join(out, 'images', name));
      variants.push({ w, url: `/images/${name}` });
    }

    const ogName = `${slot}-og-${key}.jpg`;
    const ogCached = path.join(CACHE, ogName);
    if (!existsSync(ogCached)) {
      await atomicWrite(ogCached, (tmp) => base().resize({ width: 1200, height: 630, fit: 'cover', position: 'attention' }).jpeg({ quality: 82, mozjpeg: true }).toFile(tmp));
    }
    await fs.copyFile(ogCached, path.join(out, 'images', ogName));

    const lqip = await base().resize({ width: 24 }).webp({ quality: 40 }).toBuffer();
    const preferred = variants.find((v) => v.w >= 1080) ?? variants.at(-1);

    result[slot] = {
      slot,
      w: W,
      h: H,
      variants,
      src: preferred.url,
      og: `/images/${ogName}`,
      lqip: `data:image/webp;base64,${lqip.toString('base64')}`,
      focus: { x: cfg.focus?.x ?? 50, y: cfg.focus?.y ?? 50 },
      hotspots: cfg.hotspots ?? [],
      illustration: Boolean(cfg.illustration),
    };
  }
  return result;
}

/* Écrit un fichier sous un nom temporaire puis le renomme : jamais de fichier à moitié écrit dans le cache. */
async function atomicWrite(file, write) {
  const tmp = `${file}.${process.pid}.tmp`;
  await write(tmp);
  await fs.rename(tmp, file);
}

/* Typographie française : espace fine insécable avant « : ; ! ? » et à l'intérieur des guillemets. */
function frenchTypography(value) {
  if (typeof value === 'string') {
    return value
      .replace(/ ([:;!?»])/g, '\u202F$1')
      .replace(/« /g, '«\u202F');
  }
  if (Array.isArray(value)) return value.map(frenchTypography);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, frenchTypography(v)]));
  return value;
}

/* Minification CSS prudente : commentaires et espaces superflus uniquement. */
function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
