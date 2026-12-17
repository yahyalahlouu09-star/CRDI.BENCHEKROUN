import { html } from '../lib/html.js';
import { heroVeil, mock } from '../lib/homeArt.js';
import { icon } from '../lib/icons.js';
import { clinicLd, doctorLd, websiteLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { ratingBadge, valuesStrip } from './shared.js';

/** Examens mis en avant sur la photo d'accueil (vignettes « imagerie »), dans l'ordre. */
const SHOWCASE = ['mri', 'ct', 'xray', 'mammo', 'us'];

/** « à la *pointe* de la technologie » → le mot entre astérisques en vert vif. */
const accent = (s) => s.split('*').map((part, i) => (i % 2 ? html`<em>${part}</em>` : part));

/**
 * Vraie photo du hall (retouchée) sur toute la largeur de l'accueil : 2372 × 941, scène de 1672 px à partir de
 * x 300 (x 400 en arabe). La photo est placée à droite du voile vert (à gauche en arabe, sans être retournée :
 * l'enseigne reste lisible), prolongée en miroir flouté sur les côtés et fondue dans le crème en bas.
 */
const hallImage = (ctx) => {
  const f = ctx.d.dir === 'rtl' ? 'accueil-hero-rtl' : 'accueil-hero';
  // Mobile : photo du hall recadrée en portrait (900 × 1300), enseigne à côté du titre (à gauche en arabe)
  const m = ctx.d.dir === 'rtl' ? 'hall-mobile-rtl' : 'hall-mobile';
  return html`<picture><source media="(max-width: 899px)" srcset="/images/maquette/${m}.webp 450w, /images/maquette/${m}@2x.webp 900w" sizes="100vw"><img class="hx__img" src="/images/maquette/${f}.webp" srcset="/images/maquette/${f}.webp 2372w, /images/maquette/${f}@1.5x.webp 3558w, /images/maquette/${f}@2x.webp 4744w" sizes="(min-width: 1180px) 142vw, 250vw" width="2372" height="941" alt="" fetchpriority="high" decoding="async"></picture>`;
};

/** Vignettes d'imagerie de la maquette : [fichier, largeur, hauteur]. */
const SCAN = { mri: [480, 288], ct: [480, 288], xray: [450, 288], mammo: [468, 288], us: [468, 288] };

/**
 * Accueil, d'après la maquette validée, en un écran : photo du hall, voile vert forêt au bord courbe vitré
 * (titre, actions), hologramme, cinq examens en cartes vitrées ; dessous, sur fond crème, la carte
 * rendez-vous, la présentation, les chiffres clés et la salle du scanner ; puis la bande vert forêt (engagements,
 * réseaux). Rien d'autre : chaque section détaillée a sa propre page (le centre, les examens, la visite…).
 */
export default function home(ctx) {
  const { d, center } = ctx;
  const x = d.home.hx;
  const exams = SHOWCASE.map((id) => center.exams.find((e) => e.id === id)).filter(Boolean);
  const statIcons = ['diamond', 'users', 'shield'];
  const body = html`<main id="main">
  <section class="hx" aria-labelledby="hero-title">
    <div class="hx__bg" aria-hidden="true">${hallImage(ctx)}</div>
    ${heroVeil()}
    ${mock('plant', 460, 440, 'hx__plant')}

    <div class="container hx__grid">
      <div class="hx__text">
        <p class="hx__badge"><span class="hx__dot" aria-hidden="true"></span>${x.badge}</p>
        <h1 class="hx__title" id="hero-title"><span class="hx__title-a">${x.title1}</span> <span class="hx__title-b">${accent(x.title2)}</span></h1>
        <p class="hx__lead">${x.lead}</p>
        <div class="hx__actions">
          <button class="btn hx-btn hx-btn--solid" type="button" data-book><span>${x.book}</span><span class="btn__arrow btn__arrow--light">${icon('arrow', { size: 18, cls: 'icon--flip' })}</span></button>
          <a class="btn hx-btn hx-btn--ghost" href="${ctx.film ? ctx.url({ id: 'visit' }) : ctx.url({ id: 'doctor' })}"><span>${x.discover}</span><span class="btn__arrow btn__arrow--light">${icon('play', { size: 14 })}</span></a>
        </div>
      </div>
      <div class="hx__holo" aria-hidden="true">${mock('hologram-3d', 308, 370)}<span class="hx__holo-scan"></span></div>
    </div>

    <div class="hx__exams">
    <div class="hx__exams-head">
      <h2 class="hx__exams-title">${d.nav.examsMenu}</h2>
      <a class="hx__exams-all" href="${ctx.url({ id: 'exams' })}">${d.examsPage.all}${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
    </div>
    <ul class="hx__cards" aria-label="${x.cardsLabel}">${exams.map(
      (e) => html`<li><a class="hx-card" href="${ctx.url({ id: 'exam', exam: e })}">
        <span class="hx-card__scan">${mock(`scan-${e.id}`, SCAN[e.id][0], SCAN[e.id][1])}</span>
        <span class="hx-card__text"><strong>${d.exams[e.id].name}</strong><small>${x.cards[e.id]}</small></span>
        <span class="hx-card__go">${icon('arrow', { size: 18, cls: 'icon--flip' })}</span>
      </a></li>`,
    )}</ul>
    </div>

    <div class="hb">
      <div class="hb__book">
        <span class="hb__cal">${mock('calendar', 410, 400)}</span>
        <div>
          <h2 class="hb__title">${x.bookCard.title}</h2>
          <p class="hb__text">${x.bookCard.text}</p>
          <button class="btn hx-btn hx-btn--dark" type="button" data-book><span>${x.bookCard.cta}</span><span class="btn__arrow">${icon('arrow', { size: 16, cls: 'icon--flip' })}</span></button>
        </div>
      </div>

      <div class="hb__about">
        <figure class="hb__holo" aria-hidden="true">${mock('hologram-3d', 308, 370)}</figure>
        <p class="hb__eyebrow">${icon('pin', { size: 13 })}<span>${x.about.eyebrow}</span></p>
        <h2 class="hb__name">${x.about.title1} <em>${x.about.title2}</em></h2>
        <p class="hb__text">${x.about.text}</p>
        <a class="hb__more" href="${ctx.url({ id: 'doctor' })}"><span class="hb__more-pc">${x.about.more}</span><span class="hb__more-m">${x.discover}</span>${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
        <span class="hb__fes" aria-hidden="true">${mock('fes-skyline', 632, 175)}</span>
      </div>

      <ul class="hb__stats">${x.stats.map(
        ([k, v], i) => html`<li class="hb__stat"><span class="hb__stat-icon">${icon(statIcons[i], { size: 24 })}</span><strong>${k}</strong><span>${v}</span></li>`,
      )}<li class="hb__stat hb__stat--rating">${ratingBadge(ctx, 'rating--band')}</li></ul>

      <figure class="hb__media" aria-hidden="true">${mock('scanner-room', 764, 444)}</figure>
    </div>

    ${valuesStrip(ctx)}
  </section>
</main>`;

  return layout(ctx, {
    bodyClass: 'page-home',
    meta: {
      title: d.meta.home.title,
      description: d.meta.home.description,
      ogImage: 'home.hero',
      jsonLd: [clinicLd(ctx), doctorLd(ctx), websiteLd(ctx)],
    },
    body,
  });
}
