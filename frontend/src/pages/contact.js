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
  const tileIcon = (name) => html`<span class="ctile__icon">${icon(name, { size: 20 })}</span>`;

  const body = html`<main id="main">
  ${pageHero(ctx, { crumbs: [[d.nav.contact, null]], eyebrow: p.eyebrow, title: p.title, lead: p.lead })}

  <section class="section--tight">
    <div class="container contact-grid">
      <div class="glass contact-card" data-reveal>
        <h2 class="ctiles__title">${p.infoTitle}</h2>
        <ul class="ctiles">
          <li class="ctile ctile--wide ctile--key">${tileIcon('pin')}<div class="ctile__body"><span class="ctile__k">${d.common.address}</span><span class="ctile__v">${a.street}</span><span class="ctile__sub">${[a.postalCode, d.common.fez].filter(Boolean).join(' ')}</span></div></li>
          <li class="ctile ctile--wide">${tileIcon('flag')}<div class="ctile__body"><span class="ctile__k">${p.landmarkTitle}</span><span class="ctile__v ctile__v--text">${p.landmark}</span></div></li>
          ${tel ? html`<li><a class="ctile ctile--link" href="tel:${tel}">${tileIcon('phone')}<div class="ctile__body"><span class="ctile__k">${d.common.phone}</span><span class="ctile__v" dir="ltr">${center.phone}</span></div>${icon('arrow', { size: 16, cls: 'icon--flip ctile__go' })}</a></li>` : ''}
          ${wa ? html`<li><a class="ctile ctile--link ctile--wa" href="${wa}" target="_blank" rel="noopener">${tileIcon('whatsapp')}<div class="ctile__body"><span class="ctile__k">${d.common.whatsapp}</span><span class="ctile__v">${p.waDirect}</span></div>${icon('arrow', { size: 16, cls: 'icon--flip ctile__go' })}</a></li>` : ''}
          <li class="ctile ctile--wide">${tileIcon('clock')}<div class="ctile__body"><span class="ctile__k">${p.slotsTitle}</span>
            <span class="ctile__hours"><span class="ctile__slot"><b>${d.periods.morning.label}</b>${d.periods.morning.hint}</span><span class="ctile__slot"><b>${d.periods.afternoon.label}</b>${d.periods.afternoon.hint}</span></span></div></li>
          ${center.instagram ? html`<li class="ctile-wrap--wide"><a class="ctile ctile--link ctile--ig" href="${center.instagram}" target="_blank" rel="noopener">${tileIcon('instagram')}<div class="ctile__body"><span class="ctile__k">${d.common.instagram}</span><span class="ctile__v" dir="ltr">${d.common.instagramHandle}</span></div>${icon('arrow', { size: 16, cls: 'icon--flip ctile__go' })}</a></li>` : ''}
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
