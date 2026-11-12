import { html } from './html.js';

/**
 * <img> responsive pour un emplacement photo de center.config.js.
 * Les variantes WebP (plusieurs largeurs), le point focal et l'aperçu flouté
 * sont générés par build.js : remplacer une photo ne demande aucune modification ici.
 */
export function photo(ctx, slot, { sizes = '100vw', cls = '', eager = false, priority = false, alt } = {}) {
  const p = ctx.photos[slot];
  if (!p) throw new Error(`Photo inconnue : ${slot}`);
  const srcset = p.variants.map((v) => `${v.url} ${v.w}w`).join(', ');
  return html`<img class="ph ph--${slot} ${cls}" src="${p.src}" srcset="${srcset}" sizes="${sizes}" width="${p.w}" height="${p.h}" alt="${
    alt ?? ctx.d.photos[slot]
  }" data-fx="${p.focus.x}" data-fy="${p.focus.y}" ${eager ? html`loading="eager"` : html`loading="lazy"`} decoding="async"${
    priority ? html` fetchpriority="high"` : ''
  }>`;
}

/** Badge « Illustration » pour toute image qui n'est pas une photographie réelle du centre. */
export function illustrationBadge(ctx, slot) {
  if (!ctx.photos[slot]?.illustration) return '';
  return html`<span class="badge-illustration" title="${ctx.d.common.illustrationNote}">${ctx.d.common.illustration}<span class="sr-only"> — ${ctx.d.common.illustrationNote}</span></span>`;
}
