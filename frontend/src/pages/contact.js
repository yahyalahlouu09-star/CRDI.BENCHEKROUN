import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { photo, illustrationBadge } from '../lib/photo.js';
import { breadcrumbLd, clinicLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { mapFrame, pageHero, waDirectUrl } from './shared.js';

/** Contact et accès : coordonnées, carte, itinéraire. */
export default function contactPage(ctx) {
  const { d, center } = ctx;
  const p = d.contactPage;
  const a = center.address;
  const wa = waDirectUrl(ctx);
  const tel = center.phone ? center.phone.replace(/\s+/g, '') : null;

  const body = html`<main id="main">
  ${pageHero(ctx, { crumbs: [[d.nav.contact, null]], eyebrow: p.eyebrow, title: p.title, lead: p.lead })}

  <section class="section--tight">
    <div class="container contact-grid">
      <div class="glass contact-card" data-reveal>
        <ul class="info-list">
          <li>${icon('pin')}<div><span class="info-list__k">${d.common.address}</span><span class="info-list__v">${[a.street, [a.postalCode, d.common.fez].filter(Boolean).join(' ')].filter(Boolean).join(', ')}</span></div></li>
          <li>${icon('flag')}<div><span class="info-list__k">${p.landmarkTitle}</span><span class="info-list__v">${p.landmark}</span></div></li>
          ${tel ? html`<li>${icon('phone')}<div><span class="info-list__k">${d.common.phone}</span><a class="info-list__v" href="tel:${tel}" dir="ltr">${center.phone}</a></div></li>` : ''}
          ${wa ? html`<li>${icon('whatsapp')}<div><span class="info-list__k">${d.common.whatsapp}</span><a class="info-list__v" href="${wa}" target="_blank" rel="noopener">${p.waDirect}</a></div></li>` : ''}
          <li>${icon('clock')}<div><span class="info-list__k">${p.slotsTitle}</span><span class="info-list__v">${d.periods.morning.label} ${d.periods.morning.hint} · ${d.periods.afternoon.label} ${d.periods.afternoon.hint}</span></div></li>
          ${center.instagram ? html`<li>${icon('instagram')}<div><span class="info-list__k">${d.common.instagram}</span><a class="info-list__v" href="${center.instagram}" target="_blank" rel="noopener" dir="ltr">${d.common.instagramHandle}</a></div></li>` : ''}
        </ul>
        <div class="actions">
          <button class="btn hx-btn hx-btn--dark" type="button" data-book><span>${d.common.bookCta}</span><span class="btn__arrow">${icon('arrow', { size: 16, cls: 'icon--flip' })}</span></button>
          ${a.mapsUrl ? html`<a class="btn btn--line" href="${a.mapsUrl}" target="_blank" rel="noopener">${icon('pin', { size: 18 })}<span>${d.common.directions}</span>${icon('external', { size: 14 })}</a>` : ''}
        </div>
      </div>
      <div class="contact-visual">
        ${mapFrame(ctx)}
        <figure class="frame frame--wide contact-photo" data-reveal>${photo(ctx, 'contact.side', { sizes: '(min-width: 960px) 40vw, 92vw' })}${illustrationBadge(ctx, 'contact.side')}</figure>
      </div>
    </div>
    <div class="container"><p class="notice notice--alert">${icon('phone', { size: 18 })}<span>${p.emergency}</span></p></div>
  </section>
</main>`;

  return layout(ctx, {
    bodyClass: 'page-contact',
    meta: {
      title: d.meta.contact.title,
      description: d.meta.contact.description,
      ogImage: 'contact.side',
      jsonLd: [clinicLd(ctx), breadcrumbLd(ctx, [[d.meta.siteName, ctx.url({ id: 'home' })], [d.nav.contact, ctx.url(ctx.page)]])],
    },
    body,
  });
}
