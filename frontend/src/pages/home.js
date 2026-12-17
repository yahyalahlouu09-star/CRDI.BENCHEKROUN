import { html } from '../lib/html.js';
import { heroVeil, mock } from '../lib/homeArt.js';
import { icon } from '../lib/icons.js';
import { clinicLd, doctorLd, websiteLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { reviewsSection, valuesStrip, visitBand } from './shared.js';

/** Examens mis en avant sur la photo d'accueil (vignettes « imagerie »), dans l'ordre. */
const SHOWCASE = ['mri', 'ct', 'xray', 'mammo', 'us'];

/** « à la *pointe* de la technologie » → le mot entre astérisques en vert vif. */
const accent = (s) => s.split('*').map((part, i) => (i % 2 ? html`<em>${part}</em>` : part));

/**
 * Hall de la maquette sur toute la largeur de l'accueil, sans l'interface d'origine (retirée de l'image).
 * 2372 × 941 : 300 px de fond flou à gauche, la maquette (1672), 400 px à droite (écrans plus larges que 16:9).
 * En arabe, l'image est retournée (le voile passe à droite), l'enseigne restant lisible.
 */
const hallImage = (ctx) => {
  const f = ctx.d.dir === 'rtl' ? 'hall-full-rtl' : 'hall-full';
  return html`<img class="hx__img" src="/images/maquette/${f}.webp" srcset="/images/maquette/${f}.webp 2372w, /images/maquette/${f}@1.5x.webp 3558w" sizes="(min-width: 1180px) 142vw, 250vw" width="2372" height="941" alt="" fetchpriority="high" decoding="async">`;
};

/** Vignettes d'imagerie de la maquette : [fichier, largeur, hauteur]. */
const SCAN = { mri: [480, 288], ct: [480, 288], xray: [450, 288], mammo: [468, 288], us: [468, 288] };

/**
 * Accueil, d'après la maquette validée, en un écran : photo du hall, voile vert forêt au bord courbe vitré
 * (titre, actions), hologramme, cinq examens en cartes vitrées ; dessous, sur fond crème, la carte
 * rendez-vous, la présentation, les chiffres clés et l'IRM ; puis la bande vert forêt (engagements, réseaux).
 * Ensuite : avis Google et bandeau vers la visite virtuelle.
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
      <div class="hx__holo" aria-hidden="true">${mock('hologram', 732, 873)}<span class="hx__holo-scan"></span></div>
    </div>

    <ul class="hx__cards" aria-label="${x.cardsLabel}">${exams.map(
      (e) => html`<li><a class="hx-card" href="${ctx.url({ id: 'exam', exam: e })}">
        <span class="hx-card__scan">${mock(`scan-${e.id}`, SCAN[e.id][0], SCAN[e.id][1])}</span>
        <span class="hx-card__text"><strong>${d.exams[e.id].name}</strong><small>${x.cards[e.id]}</small></span>
        <span class="hx-card__go">${icon('arrow', { size: 18, cls: 'icon--flip' })}</span>
      </a></li>`,
    )}</ul>

    <p class="hx__scroll" aria-hidden="true"><span class="hx__mouse"></span><span>${x.scroll}</span></p>

    <div class="hb">
      <div class="hb__book">
        <span class="hb__cal">${mock('calendar', 510, 435)}</span>
        <div>
          <h2 class="hb__title">${x.bookCard.title}</h2>
          <p class="hb__text">${x.bookCard.text}</p>
          <button class="btn hx-btn hx-btn--dark" type="button" data-book><span>${x.bookCard.cta}</span><span class="btn__arrow">${icon('arrow', { size: 16, cls: 'icon--flip' })}</span></button>
        </div>
      </div>

      <div class="hb__about">
        <p class="hb__eyebrow">${icon('pin', { size: 13 })}<span>${x.about.eyebrow}</span></p>
        <h2 class="hb__name">${x.about.title1} <em>${x.about.title2}</em></h2>
        <p class="hb__text">${x.about.text}</p>
        <a class="hb__more" href="${ctx.url({ id: 'doctor' })}">${x.about.more}${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
      </div>

      <ul class="hb__stats">${x.stats.map(
        ([k, v], i) => html`<li class="hb__stat"><span class="hb__stat-icon">${icon(statIcons[i], { size: 24 })}</span><strong>${k}</strong><span>${v}</span></li>`,
      )}</ul>

      <figure class="hb__media" aria-hidden="true">${mock('mri-room', 764, 444)}</figure>
    </div>

    ${valuesStrip(ctx)}
  </section>

  ${reviewsSection(ctx)}
  ${visitBand(ctx)}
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
