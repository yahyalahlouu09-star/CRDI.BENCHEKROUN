import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { layout } from '../partials/layout.js';
import { pageHero } from './shared.js';

export default function notFound(ctx) {
  const { d } = ctx;
  const body = html`<main id="main">
  ${pageHero(ctx, {
    crumbs: [[d.notFound.eyebrow, null]],
    eyebrow: d.notFound.eyebrow,
    title: d.notFound.title,
    lead: d.notFound.text,
    extra: html`<div class="hx__actions"><a class="btn hx-btn hx-btn--solid" href="${ctx.url({ id: 'home' })}"><span>${d.notFound.back}</span><span class="btn__arrow btn__arrow--light">${icon('arrow', { size: 18, cls: 'icon--flip' })}</span></a></div>`,
  })}
</main>`;
  return layout(ctx, {
    bodyClass: 'page-404',
    meta: { title: d.meta.notFound.title, description: d.meta.notFound.description, noindex: true },
    body,
  });
}
