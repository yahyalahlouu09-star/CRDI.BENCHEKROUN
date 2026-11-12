import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { photo, illustrationBadge } from '../lib/photo.js';
import { breadcrumbLd, clinicLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { breadcrumb, mapFrame, waDirectUrl } from './shared.js';

export default function contactPage(ctx) {
  const { d, center } = ctx;
  const c = d.contactPage;
  const a = center.address;
  const home = ctx.url({ id: 'home' });
  const wa = waDirectUrl(ctx);
  const addressLine = [a.street, [a.postalCode, d.common.fez].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const hours = center.openingHours;

  const body = html`<main id="main">
  <section class="page-hero page-hero--plain" aria-labelledby="page-title">
    <div class="container page-hero__grid">
      <div class="page-hero__text">
        ${breadcrumb(ctx, [[d.nav.homeShort, home], [d.nav.contact, null]])}
        <p class="eyebrow">${c.eyebrow}</p>
        <h1 class="display page-hero__title" id="page-title">${c.title}</h1>
        <p class="page-hero__lead">${c.lead}</p>
      </div>
      <figure class="page-hero__figure page-hero__figure--contact">
        <div class="frame frame--arch frame--reveal">${photo(ctx, 'contact.hero', { sizes: '(min-width: 960px) 30vw, 80vw', eager: true, priority: true })}${illustrationBadge(ctx, 'contact.hero')}</div>
      </figure>
    </div>
  </section>

  <section class="section section--tight contact">
    <div class="container contact__grid">
      <div class="contact__cards">
        <article class="card card--accent" data-reveal>
          <p class="card__icon">${icon('whatsapp', { size: 26 })}</p>
          <h2 class="card__title">${c.waTitle}</h2>
          <p>${c.waText}</p>
          <div class="actions">
            <button class="btn btn--primary" type="button" data-book>${icon('whatsapp', { size: 18 })}<span>${d.common.bookCta}</span></button>
            ${
              wa
                ? html`<a class="btn btn--line" href="${wa}" target="_blank" rel="noopener"><span>${c.waDirect}</span>${icon('external', { size: 16 })}</a>`
                : html`<p class="card__muted">${c.waMissing}</p>`
            }
          </div>
        </article>

        <article class="card" data-reveal>
          <p class="card__icon">${icon('clock', { size: 26 })}</p>
          <h2 class="card__title">${c.slotsTitle}</h2>
          <ul class="slot-list">${['morning', 'afternoon'].map(
            (p) => html`<li><span>${d.periods[p].label}</span><strong>${d.periods[p].hint}</strong></li>`,
          )}</ul>
          <p class="card__muted">${c.slotsText}</p>
          ${
            hours
              ? html`<h3 class="card__sub">${d.common.hours}</h3><ul class="slot-list">${hours.map(
                  (h) => html`<li><span>${h.days.map((x) => d.common.days[x]).join(', ')}</span><strong dir="ltr">${h.opens} – ${h.closes}</strong></li>`,
                )}</ul>`
              : ''
          }
        </article>

        <article class="card" data-reveal>
          <p class="card__icon">${icon('pin', { size: 26 })}</p>
          <h2 class="card__title">${c.findTitle}</h2>
          <ul class="info-list">
            <li>${icon('pin')}<div><span class="info-list__k">${d.common.address}</span><span class="info-list__v">${addressLine || d.common.fez}</span></div></li>
            ${center.phone ? html`<li>${icon('phone')}<div><span class="info-list__k">${d.common.phone}</span><a class="info-list__v" href="tel:${center.phone.replace(/\s+/g, '')}" dir="ltr">${center.phone}</a></div></li>` : ''}
            ${center.instagram ? html`<li>${icon('instagram')}<div><span class="info-list__k">${d.common.instagram}</span><a class="info-list__v" href="${center.instagram}" target="_blank" rel="noopener" dir="ltr">${d.common.instagramHandle}</a></div></li>` : ''}
            ${center.email ? html`<li>${icon('mail')}<div><span class="info-list__k">${d.common.email}</span><a class="info-list__v" href="mailto:${center.email}">${center.email}</a></div></li>` : ''}
          </ul>
          ${center.phone ? html`<a class="btn btn--primary btn--sm" href="tel:${center.phone.replace(/\s+/g, '')}">${icon('phone', { size: 16 })}<span>${d.common.call}</span></a>` : ''}
          ${a.mapsUrl ? html`<a class="btn btn--line btn--sm" href="${a.mapsUrl}" target="_blank" rel="noopener"><span>${d.common.directions}</span>${icon('external', { size: 16 })}</a>` : ''}
        </article>
        <p class="notice notice--alert" data-reveal>${c.emergency}</p>
      </div>

      <div class="contact__visual">
        ${mapFrame(ctx)}
        <figure class="contact__figure" data-reveal>
          <div class="frame frame--tall">${photo(ctx, 'contact.side', { sizes: '(min-width: 960px) 40vw, 92vw' })}${illustrationBadge(ctx, 'contact.side')}</div>
        </figure>
      </div>
    </div>
  </section>
</main>`;

  return layout(ctx, {
    bodyClass: 'page-contact',
    meta: {
      title: d.meta.contact.title,
      description: d.meta.contact.description,
      ogImage: 'contact.hero',
      jsonLd: [clinicLd(ctx), breadcrumbLd(ctx, [[d.meta.siteName, home], [d.nav.contact, ctx.url(ctx.page)]])],
    },
    body,
  });
}
