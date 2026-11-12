import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';

/** Fil d'Ariane : [[libellé, url|null], …] — le dernier élément est la page courante. */
export function breadcrumb(ctx, items) {
  return html`<nav class="breadcrumb" aria-label="${ctx.d.nav.breadcrumb}"><ol>${items.map(([label, href]) =>
    href ? html`<li><a href="${href}">${label}</a></li>` : html`<li><span aria-current="page">${label}</span></li>`,
  )}</ol></nav>`;
}

/** Bandeau d'appel à l'action (fond sombre) présent en bas des pages. */
export function ctaBand(ctx, { title, text, exam, label }) {
  return html`<section class="cta-band" aria-labelledby="cta-title">
    <div class="container cta-band__inner" data-reveal>
      <div>
        <h2 class="cta-band__title" id="cta-title">${title}</h2>
        <p class="cta-band__text">${text}</p>
      </div>
      <button class="btn btn--primary btn--lg" type="button" data-book${exam ? html` data-exam="${exam}"` : ''}>${icon('whatsapp')}<span>${label ?? ctx.d.common.bookCta}</span></button>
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
  return q ? `https://www.google.com/maps?q=${encodeURIComponent(q)}&z=16&output=embed` : null;
}

/** Cadre carte Google Maps, affiché directement (chargé à l'approche de la section : loading="lazy"). */
export function mapFrame(ctx, { cls = '' } = {}) {
  const src = mapEmbedUrl(ctx);
  if (!src) return '';
  return html`<div class="map ${cls}" data-reveal>
    <iframe src="${src}" title="${ctx.d.contactPage.mapTitle}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
  </div>`;
}
