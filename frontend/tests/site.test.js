import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fr from '../src/i18n/fr.js';
import ar from '../src/i18n/ar.js';
import en from '../src/i18n/en.js';
import center from '../../center.config.js';
import { html, raw } from '../src/lib/html.js';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');

/** Structure d'un dictionnaire : chemins des clés + longueur des tableaux. */
function shape(obj, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) out.push(`${p}[${v.length}]`, ...v.flatMap((x, i) => (x && typeof x === 'object' ? shape(x, `${p}[${i}]`) : [])));
    else if (v && typeof v === 'object') out.push(...shape(v, p));
    else out.push(p);
  }
  return out.sort();
}

test('traductions : les trois langues ont exactement les mêmes clés', () => {
  const ref = shape(fr);
  for (const [name, dict] of [['ar', ar], ['en', en]]) {
    const s = shape(dict);
    const missing = ref.filter((k) => !s.includes(k));
    const extra = s.filter((k) => !ref.includes(k));
    assert.deepEqual({ missing, extra }, { missing: [], extra: [] }, `écarts dans ${name}.js`);
  }
});

test('traductions : chaque examen publié a ses textes', () => {
  for (const dict of [fr, ar, en]) {
    for (const exam of center.exams) {
      assert.ok(dict.exams[exam.id], `${dict.lang}: exams.${exam.id}`);
      assert.ok(dict.examPage[exam.id], `${dict.lang}: examPage.${exam.id}`);
    }
  }
});

test('gabarits : les valeurs interpolées sont échappées (anti-XSS)', () => {
  const evil = '<img src=x onerror=alert(1)>"\'&';
  assert.equal(String(html`<p title="${evil}">${evil}</p>`), '<p title="&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;">&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;</p>');
  assert.equal(String(html`<div>${raw('<b>ok</b>')}${['<i>', html`<u>x</u>`]}</div>`), '<div><b>ok</b>&lt;i&gt;<u>x</u></div>');
});

test('site généré : pages, référencement et sécurité (après `npm run build`)', { skip: !existsSync(DIST) && 'lancer npm run build' }, () => {
  const pages = ['fr/index.html', 'ar/index.html', 'en/index.html', 'fr/examens/irm/index.html', 'en/exams/mri/index.html', 'fr/le-centre/index.html', 'fr/examens/index.html', 'fr/rendez-vous/index.html', 'fr/contact/index.html', 'fr/confidentialite/index.html', 'fr/404.html', 'admin/index.html'];
  for (const p of pages) assert.ok(existsSync(path.join(DIST, p)), p);

  const home = readFileSync(path.join(DIST, 'fr/index.html'), 'utf8');
  assert.match(home, /<html lang="fr" dir="ltr">/);
  assert.match(home, /<link rel="alternate" hreflang="ar"/);
  assert.match(home, /"@type":\["MedicalClinic","DiagnosticLab"\]/);
  assert.doesNotMatch(home, /<script>(?!\s*$)/, 'aucun script inline exécutable (CSP stricte)');
  assert.doesNotMatch(home, /\sstyle="/, 'aucun style inline (CSP stricte)');
  assert.doesNotMatch(home, /\bon(click|load|error)=/i);

  if (center.film?.src) {
    const visit = readFileSync(path.join(DIST, 'fr/visite/index.html'), 'utf8');
    assert.match(home, /href="\/fr\/visite\/"/, 'accueil : lien vers la visite virtuelle');
    assert.match(visit, /<div class="world" id="visite" data-film data-src="\/videos\/[\w-]+\.mp4"/, 'visite filmée : vidéo servie par le site');
    assert.match(visit, /<video class="world__video" preload="metadata"/, 'vidéo native, métadonnées seules');
    const rooms = center.film.scenes.filter((s) => s.at < center.film.scenes.find((x) => x.id === 'doctor').at);
    assert.equal((visit.match(/ data-place /g) ?? []).length, rooms.length, 'une composition par lieu de la visite');
    assert.ok((visit.match(/<figure class="shot /g) ?? []).length >= 8, 'les photographies du centre sont intégrées aux scènes');
    for (const id of ['examens', 'medecin', 'centre', 'contact', 'rendez-vous', 'fin']) assert.match(visit, new RegExp(` id="${id}"`), `scène #${id}`);
    assert.match(visit, /data-reviews/, 'avis Google réintégrés dans la visite');
    assert.match(visit, /class="map /, 'carte réintégrée dans la visite');
    assert.ok(readdirSync(path.join(DIST, 'assets')).some((v) => existsSync(path.join(DIST, 'assets', v, 'vendor', 'ScrollTrigger.min.js'))), 'GSAP servi par le site');
  }

  const arHome = readFileSync(path.join(DIST, 'ar/index.html'), 'utf8');
  assert.match(arHome, /<html lang="ar" dir="rtl">/);

  const sitemap = readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /\/fr\/examens\/irm\//);
  assert.doesNotMatch(sitemap, /404|admin/);
  assert.match(readFileSync(path.join(DIST, 'robots.txt'), 'utf8'), /Disallow: \/admin\//);

  const images = readdirSync(path.join(DIST, 'images'));
  assert.ok(images.some((f) => f.endsWith('.webp')));
});
