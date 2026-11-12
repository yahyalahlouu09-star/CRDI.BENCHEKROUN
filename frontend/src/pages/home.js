import { html, fmt, get, lines } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { photo, photoData, isFullBleed, illustrationBadge } from '../lib/photo.js';
import { clinicLd, doctorLd, websiteLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { mapFrame } from './shared.js';
import { film } from './film.js';

const pad = (n) => String(n).padStart(2, '0');

function eyebrow(n, text, cls = '') {
  return html`<p class="eyebrow ${cls}"><span class="eyebrow__n">${pad(n)}</span><span>${text}</span></p>`;
}

/** Bouton d'action d'un repère ou d'une scène : réservation (tiroir) ou lien vers une page. */
function action(ctx, link, label, { primary = false, exam } = {}) {
  const cls = primary ? 'btn btn--primary' : 'btn btn--glass';
  if (link === 'book') {
    return html`<button class="${cls}" type="button" data-book${exam ? html` data-exam="${exam}"` : ''}>${icon('whatsapp', { size: 18 })}<span>${label}</span></button>`;
  }
  return html`<a class="${cls}" href="${link}"><span>${label}</span>${icon('arrow', { size: 18, cls: 'icon--flip' })}</a>`;
}

function hotspots(ctx, ref) {
  const slot = photoData(ctx, ref).id;
  const hs = photoData(ctx, ref).hotspots;
  return hs.map((h, i) => {
    const t = get(ctx.d.home, h.label); // ex. 'tour.hs.mri' → d.home.tour.hs.mri
    if (!t) throw new Error(`Texte de repère introuvable : home.${h.label}`);
    const id = `hs-${slot}-${i}`;
    const examId = h.link.startsWith('exam:') ? h.link.slice(5) : null;
    const exam = examId && ctx.center.exams.find((e) => e.id === examId);
    const cta = exam
      ? html`<a class="hotspot__cta" href="${ctx.url({ id: 'exam', exam })}">${t.cta}${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>`
      : html`<a class="hotspot__cta" href="#rendez-vous">${t.cta}${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>`;
    return html`<div class="hotspot" data-hotspot data-x="${h.x}" data-y="${h.y}">
      <button class="hotspot__dot" type="button" aria-expanded="false" aria-controls="${id}"><span class="sr-only">${fmt(ctx.d.home.tour.hotspot, { name: t.title })}</span></button>
      <div class="hotspot__card" id="${id}" role="group" aria-label="${t.title}" hidden><strong>${t.title}</strong><p>${t.text}</p>${cta}</div>
    </div>`;
  });
}

function scenes(ctx) {
  const { d, center } = ctx;
  const sc = d.home.tour.scenes;
  // Scènes dans l'ordre de center.config.js → tour. Boutons : examen publié → demande + page de l'examen ;
  // bâtiment → contact ; médecin → page du médecin ; autre lieu → demande de rendez-vous.
  const list = (center.tour ?? []).map((key) => {
    if (!sc[key]) throw new Error(`Texte manquant : home.tour.scenes.${key} (${ctx.lang})`);
    const exam = center.exams.find((e) => e.id === key);
    const actions = exam
      ? [[ctx.url({ id: 'exam', exam }), sc[key].cta, {}]]
      : key === 'building'
        ? [[ctx.url({ id: 'contact' }), sc.building.cta, {}]]
        : key === 'doctor'
          ? [[ctx.url({ id: 'doctor' }), sc.doctor.cta, {}]]
          : [];
    return { key, actions, place: `tour.${key}` };
  });
  const total = pad(list.length);

  return html`${list.map((s, i) => {
    // Photo en basse définition et sans repère : présentée en arche sur un fond flou tiré d'elle-même,
    // plutôt qu'étirée. Une photo HD qui la remplace repasse automatiquement en plein cadre.
    const framed = !isFullBleed(ctx, s.place) && !photoData(ctx, s.place).hotspots.length;
    return html`<article class="scene" id="scene-${s.key}" data-scene="${s.key}" data-name="${sc[s.key].name}" aria-labelledby="scene-${s.key}-title">
      <figure class="scene__figure scene__figure--${s.key}${framed ? ' scene__figure--framed' : ''}" data-figure>
        ${framed ? photo(ctx, s.place, { sizes: '30vw', cls: 'scene__backdrop', alt: '' }) : ''}
        ${photo(ctx, s.place, { sizes: framed ? '(min-width: 960px) 30vw, 70vw' : '(min-width: 960px) 58vw, 100vw', cls: 'scene__img' })}
        ${hotspots(ctx, s.place)}
        ${illustrationBadge(ctx, s.place)}
      </figure>
      <div class="scene__text">
        <p class="scene__index"><span>${pad(i + 1)}</span><span class="scene__total">/ ${total}</span><span class="scene__name">${sc[s.key].name}</span></p>
        <h3 class="scene__title" id="scene-${s.key}-title">${sc[s.key].title}</h3>
        <p class="scene__lead">${sc[s.key].text}</p>
        <dl class="meta">${sc[s.key].meta.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
        <div class="scene__actions">${s.actions.map(([link, label, opts]) => action(ctx, link, label, opts))}</div>
      </div>
    </article>`;
  })}`;
}

/**
 * Avis Google : contenu chargé par le navigateur (frontend/src/js/reviews.js) depuis /api/reviews, copie en base
 * des avis renvoyés par l'API Google Business Profile. Aucun avis n'est écrit dans la page : sans données
 * réelles, la section n'affiche que le lien vers la page Google officielle (ou disparaît).
 */
function reviewsSection(ctx, eyebrowHtml) {
  const { d, center } = ctx;
  const r = d.home.reviews;
  const link = center.googleReviewsUrl;
  return html`<section class="section reviews" id="avis" aria-labelledby="reviews-title" data-reviews${link ? html` data-fallback="${link}"` : ''} hidden>
    <div class="container">
      <div class="reviews__head">
        <div>
          ${eyebrowHtml}
          <h2 class="section-title" id="reviews-title">${r.title}</h2>
          <p class="section-lead">${r.lead}</p>
        </div>
        <div class="reviews__score" data-reviews-score hidden>
          <p class="reviews__avg"><span data-reviews-avg></span><small>${r.outOf}</small></p>
          <span class="stars stars--lg" data-reviews-stars aria-hidden="true"><span class="stars__fill"></span></span>
          <p class="reviews__count" data-reviews-count></p>
        </div>
      </div>
      <div class="reviews__body" data-reviews-body aria-live="polite" aria-busy="true">
        <div class="reviews__track reviews__track--skeleton" aria-hidden="true">${[1, 2, 3].map(() => html`<div class="review review--skeleton"><span></span><span></span><span></span><span></span></div>`)}</div>
        <p class="sr-only">${r.loading}</p>
      </div>
      <div class="reviews__foot" data-reviews-foot hidden>
        <div class="reviews__nav" data-reviews-nav hidden>
          <button class="icon-btn" type="button" data-reviews-prev aria-label="${r.prev}">${icon('arrow', { size: 18, cls: 'icon--flip reviews__prev-icon' })}</button>
          <button class="icon-btn" type="button" data-reviews-next aria-label="${r.next}">${icon('arrow', { size: 18, cls: 'icon--flip' })}</button>
        </div>
        <p class="reviews__source" data-reviews-source>${r.source}</p>
        <div class="reviews__links">
          <a class="btn btn--line btn--sm" href="${link ?? '#'}" target="_blank" rel="noopener" data-reviews-all${link ? '' : html` hidden`}><span>${r.all}</span>${icon('external', { size: 16 })}</a>
          <a class="btn btn--ghost btn--sm" href="#" target="_blank" rel="noopener" data-reviews-write hidden><span>${r.write}</span>${icon('external', { size: 16 })}</a>
        </div>
      </div>
    </div>
  </section>`;
}

export default function home(ctx) {
  const { d, center } = ctx;
  const h = d.home;

  const heroHtml = html`  <section class="hero" aria-labelledby="hero-title">
    <div class="hero__media">
      ${photo(ctx, 'home.hero', { sizes: '100vw', cls: 'hero__img', eager: true, priority: true })}
      <div class="hero__shade" aria-hidden="true"></div>
      <div class="hero__scan" aria-hidden="true"></div>
      <div class="hero__grid" aria-hidden="true"></div>
    </div>
    <div class="container hero__content">
      <p class="eyebrow eyebrow--light hero__eyebrow">${h.hero.eyebrow}</p>
      <h1 class="display hero__title" id="hero-title"><span class="hero__line">${h.hero.title1}</span> <em class="hero__line">${h.hero.title2}</em></h1>
      <p class="hero__lead">${h.hero.lead}</p>
      <div class="hero__actions">
        <a class="btn btn--glass btn--lg" href="#visite"><span>${h.hero.tour}</span>${icon('arrowDown', { size: 18 })}</a>
        <a class="btn btn--primary btn--lg" href="#contact">${icon('phone', { size: 18 })}<span>${h.hero.contact}</span></a>
      </div>
    </div>
    <div class="container hero__foot">
      <dl class="hero__facts">${h.hero.facts.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
      <a class="hero__scroll" href="#centre"><span>${h.hero.scroll}</span><span class="hero__scroll-line" aria-hidden="true"></span></a>
    </div>
  </section>`;

  const introHtml = html`  <section class="section intro" id="centre" aria-labelledby="intro-title">
    <div class="container intro__grid">
      <div class="intro__text">
        ${eyebrow(1, h.intro.eyebrow)}
        <h2 class="statement" id="intro-title" data-reveal>${h.intro.statement}</h2>
        <p class="intro__body" data-reveal>${h.intro.text}</p>
        <ol class="pillars">${h.intro.pillars.map(
          ([k, v], i) => html`<li class="pillars__item" data-reveal><span class="pillars__n">${pad(i + 1)}</span><h3 class="pillars__title">${k}</h3><p>${v}</p></li>`,
        )}</ol>
      </div>
      <figure class="intro__figure compo" data-reveal>
        <div class="compo__stage">
          <div class="frame frame--arch compo__main" data-parallax>${photo(ctx, 'home.intro', { sizes: '(min-width: 960px) 30vw, 72vw' })}${illustrationBadge(ctx, 'home.intro')}</div>
          <div class="frame compo__detail">${photo(ctx, 'home.introDetail', { sizes: '(min-width: 960px) 16vw, 42vw' })}${illustrationBadge(ctx, 'home.introDetail')}</div>
          <span class="compo__arc" aria-hidden="true"></span>
        </div>
        <figcaption class="caption compo__caption">${h.intro.caption}</figcaption>
      </figure>
    </div>
  </section>`;

  const tourHtml = html`  <section class="tour" id="visite" aria-labelledby="tour-title" data-tour>
    <div class="container tour__head">
      ${eyebrow(2, h.tour.eyebrow, 'eyebrow--light')}
      <h2 class="section-title section-title--light" id="tour-title" data-reveal>${h.tour.title}</h2>
      <p class="tour__lead" data-reveal>${h.tour.lead}</p>
    </div>
    <div class="container tour__body">
      <div class="tour__stage" data-stage hidden>
        <div class="stage__frame" data-stage-frame></div>
        <div class="stage__scan" aria-hidden="true" data-stage-scan></div>
        <div class="stage__hud">
          <p class="stage__count" aria-hidden="true"><span data-stage-n>01</span><span class="stage__sep"></span><span data-stage-name></span></p>
        </div>
        <ol class="stage__rail" aria-label="${h.tour.progress}" data-rail></ol>
      </div>
      <div class="tour__scenes">${scenes(ctx)}</div>
    </div>
  </section>`;

  const body = html`<main id="main">
${ctx.film ? html`${film(ctx)}
${introHtml}` : html`${heroHtml}
${introHtml}
${tourHtml}`}

  <section class="section exams" id="examens" aria-labelledby="exams-title">
    <div class="container">
      <div class="section-head">
        ${eyebrow(3, h.exams.eyebrow)}
        <h2 class="section-title" id="exams-title" data-reveal>${h.exams.title}</h2>
        <p class="section-lead" data-reveal>${h.exams.lead}</p>
      </div>
      <div class="exam-grid">${center.exams.map((e) => {
        const href = ctx.url({ id: 'exam', exam: e });
        return html`<article class="exam-card" data-reveal>
          <a class="exam-card__media" href="${href}" tabindex="-1" aria-hidden="true">${photo(ctx, e.photo, { sizes: '(min-width: 960px) 44vw, 92vw' })}</a>
          <div class="exam-card__body">
            <p class="exam-card__equip">${e.equipment}</p>
            <h3 class="exam-card__title"><a href="${href}">${d.exams[e.id].name}</a></h3>
            <p class="exam-card__long">${d.exams[e.id].long}</p>
            <p class="exam-card__text">${d.exams[e.id].short}</p>
            <div class="exam-card__actions">
              <a class="btn btn--line btn--sm" href="${href}"><span>${d.common.discover}</span>${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
            </div>
          </div>
        </article>`;
      })}</div>
      <div class="exams__other" data-reveal>
        <p>${h.exams.other}</p>
        <a class="btn btn--line" href="#rendez-vous"><span>${h.exams.otherCta}</span>${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
      </div>
    </div>
  </section>

  <section class="section equip" id="equipements" aria-labelledby="equip-title">
    <div class="container">
      <div class="section-head">
        ${eyebrow(4, h.equipment.eyebrow)}
        <h2 class="section-title" id="equip-title" data-reveal>${h.equipment.title}</h2>
        <p class="section-lead" data-reveal>${h.equipment.lead}</p>
      </div>
      <ol class="equip-grid">${h.equipment.items.map((it, i) => {
        const exam = center.exams.find((e) => e.id === it.id);
        return html`<li class="equip-card" data-reveal>
          <p class="equip-card__head"><span class="equip-card__n">${pad(i + 1)}</span><span class="equip-card__name">${it.name}</span></p>
          <h3 class="equip-card__tagline">${it.tagline}</h3>
          <p class="equip-card__text">${it.text}</p>
          <ul class="equip-card__points">${it.points.map((pt) => html`<li>${icon('check', { size: 16 })}<span>${pt}</span></li>`)}</ul>
          ${exam ? html`<a class="btn btn--line btn--sm equip-card__link" href="${ctx.url({ id: 'exam', exam })}"><span>${h.equipment.more}</span>${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>` : ''}
        </li>`;
      })}</ol>
    </div>
  </section>

  <section class="section commit" id="engagements" aria-labelledby="commit-title">
    <div class="container">
      <div class="section-head">
        ${eyebrow(5, h.commitments.eyebrow)}
        <h2 class="section-title" id="commit-title" data-reveal>${h.commitments.title}</h2>
      </div>
      <ol class="commit-list">${h.commitments.items.map(
        ([k, v], i) => html`<li class="commit-list__item" data-reveal><span class="commit-list__n">${i + 1}</span><div><h3 class="commit-list__title">${k}</h3><p>${v}</p></div></li>`,
      )}</ol>
    </div>
  </section>

  ${reviewsSection(ctx, eyebrow(6, h.reviews.eyebrow))}

  <section class="section how" id="rendez-vous" aria-labelledby="how-title">
    <div class="container how__grid">
      <div class="how__text">
        ${eyebrow(7, h.how.eyebrow)}
        <h2 class="section-title" id="how-title" data-reveal>${h.how.title}</h2>
        <ol class="steps">${h.how.steps.map(
          ([k, v], i) => html`<li class="steps__item" data-reveal><span class="steps__n">${i + 1}</span><div><h3 class="steps__title">${k}</h3><p>${v}</p></div></li>`,
        )}</ol>
        <div class="slots" data-reveal>
          <p class="slots__title">${h.how.slots}</p>
          <div class="slots__grid">${['morning', 'afternoon'].map(
            (p) => html`<div class="slot">${icon(p === 'morning' ? 'sun' : 'sunset', { size: 22 })}<span class="slot__label">${d.periods[p].label}</span><span class="slot__hint">${d.periods[p].hint}</span></div>`,
          )}</div>
        </div>
        <p class="notice" data-reveal>${icon('clock', { size: 18 })}<span>${h.how.notice}</span></p>
        <button class="btn btn--primary btn--lg" type="button" data-book>${icon('whatsapp')}<span>${d.common.bookCta}</span></button>
      </div>
      <figure class="chat" aria-label="${h.how.preview}" data-reveal>
        <div class="chat__phone">
          <div class="chat__bar"><span class="chat__avatar" aria-hidden="true">CB</span><span class="chat__who">${d.meta.siteName}<small>WhatsApp</small></span></div>
          <div class="chat__thread">
            <p class="chat__bubble chat__bubble--out">${lines(h.how.previewBody)}</p>
            <p class="chat__bubble chat__bubble--in">${h.how.previewReply}</p>
          </div>
        </div>
        <figcaption class="caption">${h.how.preview}</figcaption>
      </figure>
    </div>
  </section>

  <section class="section doctor-teaser" aria-labelledby="doctor-title">
    <div class="container doctor-teaser__grid">
      <figure class="doctor-teaser__figure" data-reveal>
        <div class="frame frame--portal">${photo(ctx, 'home.doctor', { sizes: '(min-width: 960px) 30vw, 70vw' })}</div>
      </figure>
      <div class="doctor-teaser__text">
        ${eyebrow(8, h.doctor.eyebrow)}
        <h2 class="display doctor-teaser__name" id="doctor-title" data-reveal>${center.doctor.name}</h2>
        <p class="doctor-teaser__role" data-reveal>${h.doctor.role} — ${h.doctor.specialty}</p>
        <p class="doctor-teaser__body" data-reveal>${h.doctor.text}</p>
        <ul class="chips" data-reveal>${h.doctor.areas.map((a) => html`<li>${a}</li>`)}</ul>
        <div class="actions" data-reveal>
          <a class="btn btn--line" href="${ctx.url({ id: 'doctor' })}"><span>${h.doctor.more}</span>${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
        </div>
      </div>
    </div>
  </section>

  <section class="section access" id="contact" aria-labelledby="access-title">
    <div class="container access__grid">
      <div class="access__text">
        ${eyebrow(9, h.access.eyebrow, 'eyebrow--light')}
        <h2 class="section-title section-title--light" id="access-title" data-reveal>${h.access.title}</h2>
        <p class="access__lead" data-reveal>${h.access.text}</p>
        <ul class="info-list info-list--light" data-reveal>
          <li>${icon('pin')}<div><span class="info-list__k">${d.common.address}</span><span class="info-list__v">${[center.address.street, [center.address.postalCode, d.common.fez].filter(Boolean).join(' ')].filter(Boolean).join(', ')}</span></div></li>
          <li>${icon('clock')}<div><span class="info-list__k">${h.how.slots}</span><span class="info-list__v">${d.periods.morning.label} ${d.periods.morning.hint} · ${d.periods.afternoon.label} ${d.periods.afternoon.hint}</span></div></li>
          ${center.phone ? html`<li>${icon('phone')}<div><span class="info-list__k">${d.common.phone}</span><a class="info-list__v" href="tel:${center.phone.replace(/\s+/g, '')}" dir="ltr">${center.phone}</a></div></li>` : ''}
          ${center.instagram ? html`<li>${icon('instagram')}<div><span class="info-list__k">${d.common.instagram}</span><a class="info-list__v" href="${center.instagram}" target="_blank" rel="noopener" dir="ltr">${d.common.instagramHandle}</a></div></li>` : ''}
        </ul>
        ${mapFrame(ctx, { cls: 'map--mini map--dark' })}
        <div class="actions" data-reveal>
          <button class="btn btn--primary" type="button" data-book>${icon('whatsapp', { size: 18 })}<span>${d.common.bookCta}</span></button>
          ${center.phone ? html`<a class="btn btn--glass" href="tel:${center.phone.replace(/\s+/g, '')}">${icon('phone', { size: 18 })}<span>${d.common.call}</span> <span dir="ltr">${center.phone}</span></a>` : ''}
          ${center.instagram ? html`<a class="btn btn--glass" href="${center.instagram}" target="_blank" rel="noopener">${icon('instagram', { size: 18 })}<span>${d.common.instagram}</span></a>` : ''}
          <a class="btn btn--glass" href="${ctx.url({ id: 'contact' })}"><span>${h.access.more}</span>${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
          ${center.address.mapsUrl ? html`<a class="btn btn--glass" href="${center.address.mapsUrl}" target="_blank" rel="noopener"><span>${d.common.directions}</span>${icon('external', { size: 16 })}</a>` : ''}
        </div>
      </div>
      <figure class="access__figure" data-reveal>
        <div class="frame frame--tall">${photo(ctx, 'home.access', { sizes: '(min-width: 960px) 36vw, 90vw' })}${illustrationBadge(ctx, 'home.access')}</div>
      </figure>
    </div>
  </section>
</main>`;

  return layout(ctx, {
    bodyClass: ctx.film ? 'page-home has-hero has-film' : 'page-home has-hero',
    meta: {
      title: d.meta.home.title,
      description: d.meta.home.description,
      ogImage: 'home.hero',
      jsonLd: [clinicLd(ctx), doctorLd(ctx), websiteLd(ctx)],
    },
    body,
  });
}
