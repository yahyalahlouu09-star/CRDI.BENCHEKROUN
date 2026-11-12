import { html } from '../lib/html.js';
import { photo, illustrationBadge } from '../lib/photo.js';
import { breadcrumbLd, doctorLd } from '../lib/seo.js';
import { icon } from '../lib/icons.js';
import { layout } from '../partials/layout.js';
import { breadcrumb, ctaBand } from './shared.js';

export default function doctorPage(ctx) {
  const { d, center } = ctx;
  const p = d.doctorPage;
  const home = ctx.url({ id: 'home' });
  const bio = center.doctor.bio?.[ctx.lang];

  const body = html`<main id="main">
  <section class="page-hero page-hero--doctor" aria-labelledby="page-title">
    <div class="container page-hero__grid page-hero__grid--doctor">
      <figure class="page-hero__figure">
        <div class="frame frame--portal frame--reveal">${photo(ctx, 'doctor.portrait', { sizes: '(min-width: 960px) 34vw, 80vw', eager: true, priority: true })}</div>
      </figure>
      <div class="page-hero__text">
        ${breadcrumb(ctx, [[d.nav.homeShort, home], [d.nav.doctor, null]])}
        <p class="eyebrow">${p.eyebrow}</p>
        <h1 class="display page-hero__title" id="page-title">${center.doctor.name}</h1>
        <p class="page-hero__role">${d.home.doctor.role} — ${d.home.doctor.specialty}</p>
        <p class="page-hero__lead">${p.lead}</p>
        <div class="actions">
          <button class="btn btn--primary btn--lg" type="button" data-book>${icon('whatsapp')}<span>${d.common.bookCta}</span></button>
        </div>
      </div>
    </div>
  </section>

  <section class="section article" aria-label="${center.doctor.name}">
    <div class="container article__grid article__grid--single">
      <div class="article__body">
        <section class="article__section" data-reveal>
          <h2 class="article__title"><span class="mono">01</span>${p.roleTitle}</h2>
          ${p.roleText.map((t) => html`<p>${t}</p>`)}
        </section>
        <section class="article__section" data-reveal>
          <h2 class="article__title"><span class="mono">02</span>${p.areasTitle}</h2>
          <ul class="chips chips--lg">${d.home.doctor.areas.map((a) => html`<li>${a}</li>`)}</ul>
        </section>
        ${
          bio
            ? html`<section class="article__section" data-reveal>
          <h2 class="article__title"><span class="mono">03</span>${p.bioTitle}</h2>
          ${bio.split(/\n{2,}/).map((block) => {
            const items = block.split('\n');
            return items.every((l) => /^\s*-\s/.test(l))
              ? html`<ul class="bullets">${items.map((l) => html`<li>${l.replace(/^\s*-\s+/, '')}</li>`)}</ul>`
              : html`<p>${block}</p>`;
          })}
        </section>`
            : ''
        }
      </div>
    </div>
  </section>

  <section class="band" aria-label="${p.bandCaption}">
    <figure class="container band__figure" data-reveal>
      <div class="frame band__frame">${photo(ctx, 'doctor.band', { sizes: '(min-width: 1280px) 1200px, 100vw' })}${illustrationBadge(ctx, 'doctor.band')}</div>
      <figcaption class="caption band__caption"><span class="band__line" aria-hidden="true"></span>${p.bandCaption}</figcaption>
    </figure>
  </section>

  ${ctaBand(ctx, { title: p.ctaTitle, text: p.ctaText })}
</main>`;

  return layout(ctx, {
    bodyClass: 'page-doctor',
    meta: {
      title: d.meta.doctor.title,
      description: d.meta.doctor.description,
      ogImage: 'doctor.portrait',
      jsonLd: [doctorLd(ctx), breadcrumbLd(ctx, [[d.meta.siteName, home], [center.doctor.name, ctx.url(ctx.page)]])],
    },
    body,
  });
}
