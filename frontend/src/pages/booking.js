import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { breadcrumbLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { bookButton, pageHero, waDirectUrl } from './shared.js';

/** Rendez-vous : les trois étapes, le choix de l'examen et les moyens de contact. Le formulaire s'ouvre en fenêtre. */
export default function bookingPage(ctx) {
  const { d, center } = ctx;
  const p = d.bookingPage;
  const h = d.home.how;
  const wa = waDirectUrl(ctx);
  const tel = center.phone ? center.phone.replace(/\s+/g, '') : null;
  const exams = [...center.exams.map((e) => e.id), 'other'];

  const body = html`<main id="main">
  ${pageHero(ctx, {
    crumbs: [[d.nav.book, null]],
    eyebrow: p.eyebrow,
    title: p.title,
    lead: p.lead,
    extra: html`<div class="hx__actions">
      ${bookButton(ctx)}
      ${tel ? html`<a class="btn hx-btn hx-btn--ghost" href="tel:${tel}"><span dir="ltr">${center.phone}</span><span class="btn__arrow btn__arrow--light">${icon('phone', { size: 16 })}</span></a>` : ''}
    </div>`,
  })}

  <section class="section--tight" aria-labelledby="steps-title">
    <div class="container">
      <h2 class="sr-only" id="steps-title">${h.title}</h2>
      <ol class="steps">${h.steps.map(
        ([k, v], i) => html`<li class="card" data-reveal><span class="steps__n">${i + 1}</span><h3 class="card__title">${k}</h3><p class="card__text">${v}</p></li>`,
      )}</ol>
    </div>
  </section>

  <section class="section--tight">
    <div class="container booking-grid">
      <div class="glass booking-box" data-reveal>
        <h2 class="card__title">${p.pickTitle}</h2>
        <p class="card__text">${p.pickText}</p>
        <div class="pick">${exams.map(
          (id) => html`<button class="pick__item" type="button" data-book data-exam="${id}">${d.exams[id].name}${icon('arrow', { size: 16, cls: 'icon--flip' })}</button>`,
        )}</div>
      </div>
      <div class="glass booking-box" data-reveal>
        <h2 class="card__title">${p.goodTitle}</h2>
        <p class="notice">${icon('clock', { size: 18 })}<span>${h.notice}</span></p>
        ${wa ? html`<a class="btn btn--wa btn--block" href="${wa}" target="_blank" rel="noopener">${icon('whatsapp', { size: 18 })}<span>${p.waDirect}</span></a>` : ''}
      </div>
    </div>
  </section>
</main>`;

  return layout(ctx, {
    bodyClass: 'page-booking',
    meta: {
      title: d.meta.booking.title,
      description: d.meta.booking.description,
      ogImage: 'home.hero',
      jsonLd: [breadcrumbLd(ctx, [[d.meta.siteName, ctx.url({ id: 'home' })], [d.nav.book, ctx.url(ctx.page)]])],
    },
    body,
  });
}
