import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { photo, illustrationBadge } from '../lib/photo.js';
import { breadcrumbLd, clinicLd, doctorLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { ctaBand, pageHero, reviewsSection } from './shared.js';

/** Salles montrées dans la galerie (photos de center.config.js ; noms : textes `home.tour.scenes`). */
const GALLERY = ['ct', 'mri', 'mammo', 'care'];

/** « Le centre » : le lieu, le médecin (biographie dépliable) et les engagements, en bref. */
export default function aboutPage(ctx) {
  const { d, center } = ctx;
  const p = d.aboutPage;
  const home = ctx.url({ id: 'home' });
  const bio = center.doctor.bio?.[ctx.lang];
  const bioHtml = bio
    ? bio.split(/\n{2,}/).map((block) => {
        const items = block.split('\n');
        return items.every((l) => /^\s*-\s/.test(l))
          ? html`<ul class="checks">${items.map((l) => html`<li>${icon('check', { size: 16 })}<span>${l.replace(/^\s*-\s+/, '')}</span></li>`)}</ul>`
          : html`<p>${block}</p>`;
      })
    : '';

  const body = html`<main id="main">
  ${pageHero(ctx, {
    crumbs: [[d.nav.doctor, null]],
    eyebrow: p.eyebrow,
    title: p.title,
    lead: p.lead,
    media: html`<div class="frame frame--tall about-hero__frame">${photo(ctx, 'about.hero', { sizes: '(min-width: 960px) 36vw, 92vw', eager: true, priority: true })}</div>`,
  })}

  <section class="section--tight">
    <ul class="container pillars">${p.pillars.map(
      ([k, v], i) => html`<li class="card" data-reveal><span class="card__icon">${icon(['scan', 'user', 'check'][i] ?? 'check', { size: 22 })}</span><h2 class="card__title">${k}</h2><p class="card__text">${v}</p></li>`,
    )}</ul>
  </section>

  <section class="section ed--doctor doctor-band" aria-labelledby="doctor-title">
    <div class="container doctor">
      <figure class="doctor__figure" data-reveal>
        <div class="frame frame--tall">${photo(ctx, 'doctor.portrait', { sizes: '(min-width: 960px) 32vw, 80vw' })}</div>
      </figure>
      <div class="doctor__text">
        <p class="eyebrow" data-reveal>${p.doctorEyebrow}</p>
        <h2 class="section-title" id="doctor-title" data-reveal>${center.doctor.name}</h2>
        <p class="doctor__role" data-reveal>${d.home.doctor.role} — ${d.home.doctor.specialty}</p>
        <p class="section-lead" data-reveal>${p.doctorText}</p>
        <ul class="chips" data-reveal>${d.home.doctor.areas.map((a) => html`<li>${a}</li>`)}</ul>
        ${bio ? html`<details class="bio" data-reveal><summary>${p.bioToggle}${icon('plus', { size: 18 })}</summary><div class="bio__body">${bioHtml}</div></details>` : ''}
      </div>
    </div>
  </section>

  <section class="section--tight" aria-labelledby="commit-title">
    <div class="container">
      <div class="commit-wrap">
      <div class="section-head commit-wrap__head">
        <p class="eyebrow">${d.home.commitments.eyebrow}</p>
        <h2 class="section-title" id="commit-title">${d.home.commitments.title}</h2>
      </div>
      <ol class="commit glass">${d.home.commitments.items.map(
        ([k, v], i) => html`<li class="commit__item" data-reveal><span class="commit__n">${String(i + 1).padStart(2, '0')}</span><div><h3 class="commit__title">${k}</h3><p class="commit__text">${v}</p></div></li>`,
      )}</ol>
      </div>
    </div>
  </section>

  <section class="section--tight" aria-labelledby="gallery-title">
    <div class="container">
      <div class="section-head">
        <p class="eyebrow">${p.galleryEyebrow}</p>
        <h2 class="section-title" id="gallery-title">${p.galleryTitle}</h2>
      </div>
      <ul class="gallery">${GALLERY.map(
        (key) => html`<li class="gallery__item" data-reveal>
          <figure class="frame gallery__frame">${photo(ctx, key, { sizes: '(min-width: 960px) 24vw, 46vw' })}${illustrationBadge(ctx, key)}<figcaption class="gallery__cap glass">${d.home.tour.scenes[key].name}</figcaption></figure>
        </li>`,
      )}</ul>
    </div>
  </section>

  ${reviewsSection(ctx)}
  ${ctaBand(ctx, { title: p.ctaTitle, text: p.ctaText })}
</main>`;

  return layout(ctx, {
    bodyClass: 'page-about',
    meta: {
      title: d.meta.doctor.title,
      description: d.meta.doctor.description,
      ogImage: 'about.hero',
      jsonLd: [clinicLd(ctx), doctorLd(ctx), breadcrumbLd(ctx, [[d.meta.siteName, home], [d.nav.doctor, ctx.url(ctx.page)]])],
    },
    body,
  });
}
