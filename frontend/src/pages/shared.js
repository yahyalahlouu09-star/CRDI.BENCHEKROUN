import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { fezSkyline, heroVeil, mock } from '../lib/homeArt.js';
import { photo } from '../lib/photo.js';

/** Fil d'Ariane : [[libellé, url|null], …] — le dernier élément est la page courante. */
export function breadcrumb(ctx, items) {
  return html`<nav class="breadcrumb" aria-label="${ctx.d.nav.breadcrumb}"><ol>${items.map(([label, href]) =>
    href ? html`<li><a href="${href}">${label}</a></li>` : html`<li><span aria-current="page">${label}</span></li>`,
  )}</ol></nav>`;
}

/**
 * En-tête des pages intérieures, comme l'accueil : hall de la maquette à droite, voile vert forêt au bord
 * courbe vitré, fil d'Ariane, pastille, titre blanc (mot en <em> en vert vif), introduction, actions,
 * et l'image de la page dans un cadre vitré à repères lumineux.
 */
export function pageHero(ctx, { crumbs, eyebrow, title, lead, media, extra = '' }) {
  return html`<section class="ph-hero${media ? ' ph-hero--media' : ''}" aria-labelledby="page-title">
    <div class="ph-hero__bg" aria-hidden="true">${mock('hall-reel', 1344, 756, 'ph-hero__img')}</div>
    ${heroVeil()}
    <div class="container ph-hero__grid">
      <div class="ph-hero__text">
        ${breadcrumb(ctx, [[ctx.d.nav.homeShort, ctx.url({ id: 'home' })], ...crumbs])}
        ${eyebrow ? html`<p class="hx__badge"><span class="hx__dot" aria-hidden="true"></span>${eyebrow}</p>` : ''}
        <h1 class="ph-hero__title" id="page-title">${title}</h1>
        ${lead ? html`<p class="ph-hero__lead">${lead}</p>` : ''}
        ${extra}
      </div>
      ${media ? html`<div class="ph-hero__media">${media}<span class="ph-hero__corners" aria-hidden="true"></span></div>` : ''}
    </div>
  </section>`;
}

/** Bouton principal façon maquette : pastille vert forêt, flèche dans un rond blanc. */
export function bookButton(ctx, { label, exam, cls = '' } = {}) {
  return html`<button class="btn hx-btn hx-btn--solid ${cls}" type="button" data-book${exam ? html` data-exam="${exam}"` : ''}><span>${label ?? ctx.d.home.hx.book}</span><span class="btn__arrow btn__arrow--light">${icon('arrow', { size: 18, cls: 'icon--flip' })}</span></button>`;
}

/** Bas de page : la carte « rendez-vous » de la maquette (calendrier en relief, titre, bouton). */
export function ctaBand(ctx, { title, text, exam, label }) {
  return html`<section class="section--tight" aria-labelledby="cta-title">
    <div class="container">
      <div class="cta-card" data-reveal>
        <span class="cta-card__cal">${mock('calendar', 410, 400)}</span>
        <div class="cta-card__text">
          <h2 class="cta-card__title" id="cta-title">${title}</h2>
          <p class="cta-card__lead">${text}</p>
        </div>
        <button class="btn hx-btn hx-btn--dark" type="button" data-book${exam ? html` data-exam="${exam}"` : ''}><span>${label ?? ctx.d.common.bookCta}</span><span class="btn__arrow">${icon('arrow', { size: 16, cls: 'icon--flip' })}</span></button>
      </div>
    </div>
  </section>`;
}

/** Bande vert forêt de la maquette : silhouette de Fès, engagements, réseaux sociaux. */
/**
 * Note moyenne Google (étoiles + note + nombre d'avis), lien vers la page « Avis ».
 * Masquée tant que Google n'a pas répondu ; remplie par js/reviews.js (initRating) avec les chiffres de Google.
 */
export function ratingBadge(ctx, cls = '') {
  const r = ctx.d.home.reviews;
  return html`<a class="rating ${cls}" href="${ctx.url({ id: 'reviews' })}" data-rating hidden aria-label="${r.badgeLink}">
    <span class="rating__avg" data-rating-avg></span>
    <span class="rating__side"><span class="stars" data-rating-stars aria-hidden="true"><span class="stars__fill"></span></span><small data-rating-count>${r.badge}</small></span>
  </a>`;
}

export function valuesStrip(ctx) {
  const { center } = ctx;
  const x = ctx.d.home.hx;
  const valueIcons = ['shield', 'clock', 'heart'];
  const socials = [
    ['facebook', center.facebook, 'Facebook'],
    ['instagram', center.instagram, 'Instagram'],
    ['youtube', center.youtube, 'YouTube'],
    ['whatsapp', center.whatsapp && `https://wa.me/${center.whatsapp.replace(/\D/g, '')}`, 'WhatsApp'],
  ].filter(([, url]) => url);
  return html`<section class="strip" aria-label="${x.valuesLabel}">
    <span class="strip__wave" aria-hidden="true"></span>
    <div class="container strip__inner">
      ${fezSkyline()}
      <ul class="strip__values">${x.values.map((v, i) => html`<li>${icon(valueIcons[i], { size: 24 })}<span>${v}</span></li>`)}</ul>
      <div class="strip__follow">
        <span>${x.follow}</span>
        ${socials.map(([ic, url, label]) => html`<a class="strip__social" href="${url}" rel="noopener" target="_blank" aria-label="${label}">${icon(ic, { size: 16 })}</a>`)}
      </div>
    </div>
  </section>`;
}

/** Bandeau vers la visite virtuelle : photo du centre, bouton ▶ et titre. */
export function visitBand(ctx) {
  if (!ctx.film) return '';
  const v = ctx.d.visitBand;
  const href = ctx.url({ id: 'visit' });
  return html`<section class="section--tight" aria-labelledby="visit-band-title">
    <div class="container">
      <a class="visit-band" href="${href}" data-reveal>
        ${photo(ctx, 'tourOpening', { sizes: '(min-width: 1280px) 1200px, 100vw', cls: 'visit-band__img', alt: '' })}
        <span class="visit-band__shade" aria-hidden="true"></span>
        <span class="visit-band__content">
          <span class="eyebrow eyebrow--light">${v.eyebrow}</span>
          <span class="visit-band__title" id="visit-band-title">${v.title}</span>
          <span class="visit-band__text">${v.text}</span>
        </span>
        <span class="play visit-band__play" aria-hidden="true">${icon('play', { size: 24 })}</span>
        <span class="sr-only">${v.cta}</span>
      </a>
    </div>
  </section>`;
}

/**
 * Avis Google : contenu chargé par le navigateur (frontend/src/js/reviews.js) depuis /api/reviews, copie en base
 * des avis renvoyés par Google. Aucun avis n'est écrit dans la page : sans données réelles, la section n'affiche
 * que le lien vers la page Google officielle (ou disparaît).
 */
export function reviewsSection(ctx, { standalone = false } = {}) {
  const { d, center } = ctx;
  const r = d.home.reviews;
  const link = center.googleReviewsUrl;
  // Page « Avis » : le titre est déjà dans l'en-tête de la page ; ici, la note seule au-dessus des avis.
  return html`<section class="section reviews${standalone ? ' reviews--page' : ''}" id="avis"${standalone ? html` aria-label="${r.title}"` : html` aria-labelledby="reviews-title"`} data-reviews${link ? html` data-fallback="${link}"` : ''} hidden>
    <div class="container">
      <div class="reviews__head">
        ${standalone ? '' : html`<div class="section-head">
          <p class="eyebrow">${r.eyebrow}</p>
          <h2 class="section-title" id="reviews-title">${r.title}</h2>
          <p class="section-lead">${r.lead}</p>
        </div>`}
        <div class="reviews__score glass" data-reviews-score hidden>
          <p class="reviews__avg"><span data-reviews-avg></span><small>${r.outOf}</small></p>
          <span class="stars stars--lg" data-reviews-stars aria-hidden="true"><span class="stars__fill"></span></span>
          <p class="reviews__count" data-reviews-count></p>
        </div>
      </div>
      <div class="reviews__body" data-reviews-body aria-live="polite" aria-busy="true">
        <div class="reviews__track reviews__track--skeleton" aria-hidden="true">${[1, 2, 3].map(() => html`<div class="review review--skeleton"><span></span><span></span><span></span><span></span></div>`)}</div>
        <p class="sr-only">${r.loading}</p>
      </div>
      <div class="reviews__foot" data-reviews-foot hidden>
        <div class="reviews__nav" data-reviews-nav hidden>
          <button class="icon-btn" type="button" data-reviews-prev aria-label="${r.prev}">${icon('arrow', { size: 18, cls: 'icon--flip reviews__prev-icon' })}</button>
          <button class="icon-btn" type="button" data-reviews-next aria-label="${r.next}">${icon('arrow', { size: 18, cls: 'icon--flip' })}</button>
        </div>
        <p class="reviews__source" data-reviews-source>${r.source}</p>
        <div class="reviews__links">
          <a class="btn btn--line btn--sm" href="${link ?? '#'}" target="_blank" rel="noopener" data-reviews-all${link ? '' : html` hidden`}><span>${r.all}</span>${icon('external', { size: 16 })}</a>
          <a class="btn btn--ghost btn--sm" href="#" target="_blank" rel="noopener" data-reviews-write hidden><span>${r.write}</span>${icon('external', { size: 16 })}</a>
        </div>
      </div>
    </div>
  </section>`;
}

/** Lien WhatsApp direct (message de courtoisie prérempli), ou null si le numéro n'est pas configuré. */
export function waDirectUrl(ctx) {
  if (!ctx.center.whatsapp) return null;
  return `https://wa.me/${ctx.center.whatsapp}?text=${encodeURIComponent(ctx.d.wa.direct)}`;
}

/** URL d'intégration Google Maps : coordonnées GPS si connues, sinon recherche d'adresse. */
export function mapEmbedUrl(ctx) {
  const a = ctx.center.address;
  const q = a.geo ? `${a.geo.lat},${a.geo.lng}` : a.mapsQuery ?? (a.street ? `${a.street}, ${a.city}` : null);
  // t=h : vue satellite avec les noms de rues (comme dans Google Maps en mode « Satellite »)
  return q ? `https://www.google.com/maps?q=${encodeURIComponent(q)}&t=h&z=17&output=embed` : null;
}

/** Cadre carte Google Maps (chargé à l'approche : loading="lazy"). */
export function mapFrame(ctx, { cls = '' } = {}) {
  const src = mapEmbedUrl(ctx);
  if (!src) return '';
  return html`<div class="map ${cls}" data-reveal>
    <iframe src="${src}" title="${ctx.d.contactPage.mapTitle}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
  </div>`;
}
