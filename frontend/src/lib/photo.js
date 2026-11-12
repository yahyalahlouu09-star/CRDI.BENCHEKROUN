import { html } from './html.js';

/**
 * Photos du site.
 *
 * Le code ne nomme jamais un fichier : il demande un EMPLACEMENT (« home.hero », « tour.mri »…),
 * que `placements` dans center.config.js relie à une photo (« reception ») ou à un recadrage
 * nommé d'une photo (« reception:lounge »). Remplacer une image = déposer le fichier et changer
 * une ligne de center.config.js : ni le code ni le design ne bougent.
 */

/**
 * En dessous de cette largeur (pixels réels après recadrage), une photo n'est pas étirée en plein
 * cadre dans les grandes scènes : elle est présentée en arche, sur un fond flou tiré d'elle-même.
 * Une photo haute définition qui la remplace repasse automatiquement en plein cadre.
 */
export const FULL_BLEED_MIN_WIDTH = 900;

/** Emplacement ou référence → référence de photo (« home.hero » → « reception »). */
export function resolvePhoto(ctx, ref) {
  const placed = ctx.center.placements?.[ref];
  const key = placed ?? ref;
  if (!ctx.photos[key]) throw new Error(`Photo inconnue : ${ref}${placed ? ` → ${placed}` : ''}`);
  return key;
}

/** Données d'une photo (dimensions, variantes, repères…) à partir d'un emplacement ou d'une référence. */
export const photoData = (ctx, ref) => ctx.photos[resolvePhoto(ctx, ref)];

/** La photo est-elle assez définie pour remplir une grande scène ? */
export const isFullBleed = (ctx, ref) => photoData(ctx, ref).w >= FULL_BLEED_MIN_WIDTH;

/**
 * <img> responsive. Les variantes WebP (plusieurs largeurs), le point focal et l'aperçu flouté
 * sont générés par build.js : remplacer une photo ne demande aucune modification ici.
 */
export function photo(ctx, ref, { sizes = '100vw', cls = '', eager = false, priority = false, alt } = {}) {
  const key = resolvePhoto(ctx, ref);
  const p = ctx.photos[key];
  const srcset = p.variants.map((v) => `${v.url} ${v.w}w`).join(', ');
  return html`<img class="ph ph--${p.id} ${cls}" src="${p.src}" srcset="${srcset}" sizes="${sizes}" width="${p.w}" height="${p.h}" alt="${
    alt ?? photoAlt(ctx, key)
  }" data-fx="${p.focus.x}" data-fy="${p.focus.y}" ${eager ? html`loading="eager"` : html`loading="lazy"`} decoding="async"${
    priority ? html` fetchpriority="high"` : ''
  }>`;
}

/**
 * Texte alternatif : `alt` de la photo dans center.config.js (par langue), sinon la traduction
 * `photos.<ref>` des fichiers i18n, sinon celle de la photo d'origine pour un recadrage.
 */
function photoAlt(ctx, key) {
  const p = ctx.photos[key];
  return p.alt?.[ctx.lang] ?? ctx.d.photos[key] ?? ctx.d.photos[p.source] ?? '';
}

/** Badge « Illustration » pour toute image qui n'est pas une photographie réelle du centre. */
export function illustrationBadge(ctx, ref) {
  if (!photoData(ctx, ref)?.illustration) return '';
  return html`<span class="badge-illustration" title="${ctx.d.common.illustrationNote}">${ctx.d.common.illustration}<span class="sr-only"> — ${ctx.d.common.illustrationNote}</span></span>`;
}
