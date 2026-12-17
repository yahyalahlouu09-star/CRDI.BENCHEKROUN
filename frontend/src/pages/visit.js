import { html } from '../lib/html.js';
import { breadcrumbLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { film } from './film.js';
import { mapFrame, reviewsSection } from './shared.js';

/**
 * Visite virtuelle : la vidéo réelle du centre, pilotée par le défilement (pages/film.js + js/film.js).
 * Page à part, avec son propre style immersif (feuille visit.css, en-tête transparent sur la vidéo).
 */
export default function visitPage(ctx) {
  const { d } = ctx;
  const home = ctx.url({ id: 'home' });
  return layout(ctx, {
    theme: 'visit',
    bodyClass: 'page-home page-visit has-hero has-film',
    meta: {
      title: d.meta.visit.title,
      description: d.meta.visit.description,
      ogImage: 'tourOpening',
      jsonLd: [breadcrumbLd(ctx, [[d.meta.siteName, home], [d.nav.visit, ctx.url(ctx.page)]])],
    },
    body: html`<main id="main">
${film(ctx, { reviews: reviewsSection(ctx), map: mapFrame(ctx, { cls: 'map--dark' }) })}
</main>`,
  });
}
