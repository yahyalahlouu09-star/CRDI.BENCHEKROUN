import { html, fmt } from '../lib/html.js';
import { layout } from '../partials/layout.js';
import { pageHero } from './shared.js';

const UPDATED = '2026-11-12';

export default function privacyPage(ctx) {
  const { d, center } = ctx;
  const p = d.privacyPage;
  const date = new Intl.DateTimeFormat(ctx.lang === 'ar' ? 'ar-MA' : ctx.lang === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'long' }).format(
    new Date(`${UPDATED}T12:00:00Z`),
  );

  const body = html`<main id="main">
  ${pageHero(ctx, { crumbs: [[p.eyebrow, null]], eyebrow: p.eyebrow, title: p.title, lead: fmt(p.updated, { date }) })}
  <section class="section--tight">
    <div class="container prose-grid">${p.sections.map(
      ([title, text]) => html`<article class="card">
        <h2 class="card__title">${title}</h2>
        <p class="card__text">${fmt(text, { days: center.retentionDays, rx: center.prescriptionUpload ? p.rxServer : p.rxWhatsApp })}</p>
      </article>`,
    )}</div>
  </section>
</main>`;

  return layout(ctx, {
    bodyClass: 'page-privacy',
    meta: { title: d.meta.privacy.title, description: d.meta.privacy.description },
    body,
  });
}
