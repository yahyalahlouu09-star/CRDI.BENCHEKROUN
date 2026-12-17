import { html } from '../lib/html.js';
import { breadcrumbLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { ctaBand, pageHero, reviewsSection } from './shared.js';

/**
 * « Avis » : les avis Google du centre, sur leur propre page.
 * Note, nombre d'avis et avis viennent en direct de Google (/api/reviews) ; rien n'est écrit à la main.
 */
export default function reviewsPage(ctx) {
  const { d } = ctx;
  const r = d.home.reviews;
  const home = ctx.url({ id: 'home' });
  const body = html`<main id="main">
  ${pageHero(ctx, { crumbs: [[d.nav.reviews, null]], eyebrow: r.pageEyebrow, title: r.title, lead: r.pageLead })}
  ${reviewsSection(ctx, { standalone: true })}
  ${ctaBand(ctx, { title: d.aboutPage.ctaTitle, text: d.aboutPage.ctaText })}
</main>`;
  return layout(ctx, {
    bodyClass: 'page-reviews',
    meta: {
      title: d.meta.reviews.title,
      description: d.meta.reviews.description,
      ogImage: 'about.hero',
      jsonLd: [breadcrumbLd(ctx, [[d.meta.siteName, home], [d.nav.reviews, ctx.url(ctx.page)]])],
    },
    body,
  });
}
