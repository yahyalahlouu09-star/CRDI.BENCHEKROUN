import { html, fmt } from '../lib/html.js';
import { layout } from '../partials/layout.js';
import { breadcrumb } from './shared.js';

const UPDATED = '2026-11-12';

export default function privacyPage(ctx) {
  const { d, center } = ctx;
  const p = d.privacyPage;
  const date = new Intl.DateTimeFormat(ctx.lang === 'ar' ? 'ar-MA' : ctx.lang === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'long' }).format(
    new Date(`${UPDATED}T12:00:00Z`),
  );

  const body = html`<main id="main">
  <section class="page-hero page-hero--plain" aria-labelledby="page-title">
    <div class="container">
      ${breadcrumb(ctx, [[d.nav.homeShort, ctx.url({ id: 'home' })], [p.eyebrow, null]])}
      <p class="eyebrow">${p.eyebrow}</p>
      <h1 class="display page-hero__title" id="page-title">${p.title}</h1>
      <p class="page-hero__lead">${fmt(p.updated, { date })}</p>
    </div>
  </section>
  <section class="section section--tight article">
    <div class="container article__grid article__grid--single">
      <div class="article__body">${p.sections.map(
        ([title, text], i) => html`<section class="article__section">
          <h2 class="article__title"><span class="mono">${String(i + 1).padStart(2, '0')}</span>${title}</h2>
          <p>${fmt(text, { days: center.retentionDays, rx: center.prescriptionUpload ? p.rxServer : p.rxWhatsApp })}</p>
        </section>`,
      )}</div>
    </div>
  </section>
</main>`;

  return layout(ctx, {
    bodyClass: 'page-privacy',
    meta: { title: d.meta.privacy.title, description: d.meta.privacy.description },
    body,
  });
}
