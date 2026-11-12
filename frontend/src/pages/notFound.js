import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { layout } from '../partials/layout.js';

export default function notFound(ctx) {
  const { d } = ctx;
  const body = html`<main id="main">
  <section class="page-hero page-hero--plain page-hero--center" aria-labelledby="page-title">
    <div class="container">
      <p class="eyebrow">${d.notFound.eyebrow}</p>
      <h1 class="display page-hero__title" id="page-title">${d.notFound.title}</h1>
      <p class="page-hero__lead">${d.notFound.text}</p>
      <div class="actions">
        <a class="btn btn--primary btn--lg" href="${ctx.url({ id: 'home' })}"><span>${d.notFound.back}</span>${icon('arrow', { size: 18, cls: 'icon--flip' })}</a>
      </div>
    </div>
  </section>
</main>`;
  return layout(ctx, {
    bodyClass: 'page-404',
    meta: { title: d.meta.notFound.title, description: d.meta.notFound.description, noindex: true },
    body,
  });
}
