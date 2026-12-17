import { html } from '../lib/html.js';
import { heroVeil, mock } from '../lib/homeArt.js';
import { icon } from '../lib/icons.js';
import { clinicLd, doctorLd, websiteLd } from '../lib/seo.js';
import { photo } from '../lib/photo.js';
import { bookingForm, layout } from '../partials/layout.js';
import { reviewsSection, valuesStrip, visitBand, waDirectUrl } from './shared.js';

/** Examens mis en avant sur la photo d'accueil (vignettes « imagerie »), dans l'ordre. */
const SHOWCASE = ['mri', 'ct', 'xray', 'mammo', 'us'];

/** « à la *pointe* de la technologie » → le mot entre astérisques en vert vif. */
const accent = (s) => s.split('*').map((part, i) => (i % 2 ? html`<em>${part}</em>` : part));

/**
 * Vraie photo du hall (retouchée) sur toute la largeur de l'accueil : 2372 × 941, scène de 1672 px à partir de
 * x 300 (x 400 en arabe). La photo est placée à droite du voile vert (à gauche en arabe, sans être retournée :
 * l'enseigne reste lisible), prolongée en miroir flouté sur les côtés et fondue dans le crème en bas.
 */
const hallImage = (ctx) => {
  const f = ctx.d.dir === 'rtl' ? 'accueil-hero-rtl' : 'accueil-hero';
  return html`<img class="hx__img" src="/images/maquette/${f}.webp" srcset="/images/maquette/${f}.webp 2372w, /images/maquette/${f}@1.5x.webp 3558w, /images/maquette/${f}@2x.webp 4744w" sizes="(min-width: 1180px) 142vw, 250vw" width="2372" height="941" alt="" fetchpriority="high" decoding="async">`;
};

/** Vignettes d'imagerie de la maquette : [fichier, largeur, hauteur]. */
const SCAN = { mri: [480, 288], ct: [480, 288], xray: [450, 288], mammo: [468, 288], us: [468, 288] };

/**
 * Accueil, d'après la maquette validée, en un écran : photo du hall, voile vert forêt au bord courbe vitré
 * (titre, actions), hologramme, cinq examens en cartes vitrées ; dessous, sur fond crème, la carte
 * rendez-vous, la présentation, les chiffres clés et l'IRM ; puis la bande vert forêt (engagements, réseaux).
 * Ensuite : avis Google et bandeau vers la visite virtuelle.
 */
export default function home(ctx) {
  const { d, center } = ctx;
  const x = d.home.hx;
  const exams = SHOWCASE.map((id) => center.exams.find((e) => e.id === id)).filter(Boolean);
  const statIcons = ['diamond', 'users', 'shield'];
  const body = html`<main id="main">
  <section class="hx" aria-labelledby="hero-title">
    <div class="hx__bg" aria-hidden="true">${hallImage(ctx)}</div>
    ${heroVeil()}
    ${mock('plant', 460, 440, 'hx__plant')}

    <div class="container hx__grid">
      <div class="hx__text">
        <p class="hx__badge"><span class="hx__dot" aria-hidden="true"></span>${x.badge}</p>
        <h1 class="hx__title" id="hero-title"><span class="hx__title-a">${x.title1}</span> <span class="hx__title-b">${accent(x.title2)}</span></h1>
        <p class="hx__lead">${x.lead}</p>
        <div class="hx__actions">
          <button class="btn hx-btn hx-btn--solid" type="button" data-book><span>${x.book}</span><span class="btn__arrow btn__arrow--light">${icon('arrow', { size: 18, cls: 'icon--flip' })}</span></button>
          <a class="btn hx-btn hx-btn--ghost" href="${ctx.film ? ctx.url({ id: 'visit' }) : ctx.url({ id: 'doctor' })}"><span>${x.discover}</span><span class="btn__arrow btn__arrow--light">${icon('play', { size: 14 })}</span></a>
        </div>
      </div>
      <div class="hx__holo" aria-hidden="true">${mock('hologram-3d', 308, 370)}<span class="hx__holo-scan"></span></div>
    </div>

    <ul class="hx__cards" aria-label="${x.cardsLabel}">${exams.map(
      (e) => html`<li><a class="hx-card" href="${ctx.url({ id: 'exam', exam: e })}">
        <span class="hx-card__scan">${mock(`scan-${e.id}`, SCAN[e.id][0], SCAN[e.id][1])}</span>
        <span class="hx-card__text"><strong>${d.exams[e.id].name}</strong><small>${x.cards[e.id]}</small></span>
        <span class="hx-card__go">${icon('arrow', { size: 18, cls: 'icon--flip' })}</span>
      </a></li>`,
    )}</ul>

    <p class="hx__scroll" aria-hidden="true"><span class="hx__mouse"></span><span>${x.scroll}</span></p>

    <div class="hb">
      <div class="hb__book">
        <span class="hb__cal">${mock('calendar', 510, 435)}</span>
        <div>
          <h2 class="hb__title">${x.bookCard.title}</h2>
          <p class="hb__text">${x.bookCard.text}</p>
          <button class="btn hx-btn hx-btn--dark" type="button" data-book><span>${x.bookCard.cta}</span><span class="btn__arrow">${icon('arrow', { size: 16, cls: 'icon--flip' })}</span></button>
        </div>
      </div>

      <div class="hb__about">
        <p class="hb__eyebrow">${icon('pin', { size: 13 })}<span>${x.about.eyebrow}</span></p>
        <h2 class="hb__name">${x.about.title1} <em>${x.about.title2}</em></h2>
        <p class="hb__text">${x.about.text}</p>
        <a class="hb__more" href="${ctx.url({ id: 'doctor' })}">${x.about.more}${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
      </div>

      <ul class="hb__stats">${x.stats.map(
        ([k, v], i) => html`<li class="hb__stat"><span class="hb__stat-icon">${icon(statIcons[i], { size: 24 })}</span><strong>${k}</strong><span>${v}</span></li>`,
      )}</ul>

      <figure class="hb__media" aria-hidden="true">${mock('mri-room', 764, 444)}</figure>
    </div>

    ${valuesStrip(ctx)}
  </section>

  ${editorial(ctx)}

  ${reviewsSection(ctx)}
  ${visitBand(ctx)}
</main>`;

  return layout(ctx, {
    bodyClass: 'page-home',
    meta: {
      title: d.meta.home.title,
      description: d.meta.home.description,
      ogImage: 'home.hero',
      jsonLd: [clinicLd(ctx), doctorLd(ctx), websiteLd(ctx)],
    },
    body,
  });
}

/** Examens présentés en cartes flottantes (sous l'écran d'accueil) : photo réelle de la salle, sinon l'image d'examen. */
const FLOAT_EXAMS = ['mri', 'ct', 'us', 'mammo'];
const pad = (n) => String(n).padStart(2, '0');

/**
 * Sous l'écran d'accueil : quatre chapitres éditoriaux, mis en page de façon asymétrique, numérotés comme
 * un magazine (01 → 04) : le centre (photos réelles), les examens (cartes flottantes décalées), le médecin
 * (bandeau vert forêt), puis la demande de rendez-vous, directement dans la page.
 */
function editorial(ctx) {
  const { d, center } = ctx;
  const h = d.home;
  const it = h.intro;
  const wa = waDirectUrl(ctx);
  const tel = center.phone ? center.phone.replace(/\s+/g, '') : null;
  const items = FLOAT_EXAMS.map((id) => h.equipment.items.find((x) => x.id === id)).filter(Boolean);
  const card = (item, i) => {
    const exam = center.exams.find((e) => e.id === item.id);
    const href = exam ? ctx.url({ id: 'exam', exam }) : ctx.url({ id: 'exams' });
    const media = exam?.photo
      ? photo(ctx, exam.photo, { sizes: '(min-width: 1100px) 22vw, (min-width: 600px) 45vw, 90vw', alt: '' })
      : mock(`scan-${item.id}`, SCAN[item.id]?.[0] ?? 468, 288);
    return html`<li class="fcard fcard--${i + 1}" data-reveal>
      <a class="fcard__in" href="${href}">
        <span class="fcard__media">${media}</span>
        <span class="fcard__num" aria-hidden="true">${pad(i + 1)}</span>
        <span class="fcard__body">
          <strong class="fcard__name">${item.name}</strong>
          <span class="fcard__tag">${item.tagline}</span>
          <span class="fcard__points">${item.points.map((pt) => html`<span>${pt}</span>`)}</span>
          <span class="fcard__more">${h.equipment.more}${icon('arrow', { size: 15, cls: 'icon--flip' })}</span>
        </span>
      </a>
    </li>`;
  };
  return html`<section class="ed ed--centre" aria-labelledby="ed-centre">
    <div class="container ed__grid">
      <div class="ed__media" aria-hidden="true">
        <figure class="ed__photo ed__photo--main" data-reveal="clip">${photo(ctx, 'home.intro', { sizes: '(min-width: 960px) 40vw, 90vw', alt: '' })}</figure>
        <figure class="ed__photo ed__photo--inset" data-reveal="clip">${photo(ctx, 'home.introDetail', { sizes: '(min-width: 960px) 20vw, 45vw', alt: '' })}</figure>
        <p class="ed__caption">${it.caption}</p>
      </div>
      <div class="ed__text">
        <p class="ed__index" data-reveal><span>01</span>${it.eyebrow}</p>
        <h2 class="ed__title" id="ed-centre" data-reveal>${it.title}</h2>
        <p class="ed__statement" data-reveal>${it.statement}</p>
        <p class="ed__body" data-reveal>${it.text}</p>
        <ol class="ed__pillars">${it.pillars.map(([k, v], i) => html`<li data-reveal><span class="ed__pnum">${pad(i + 1)}</span><strong>${k}</strong><span>${v}</span></li>`)}</ol>
        <a class="ed__link" href="${ctx.url({ id: 'doctor' })}" data-reveal>${it.more}${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
      </div>
    </div>
  </section>

  <section class="ed ed--exams" aria-labelledby="ed-exams">
    <div class="container">
      <header class="ed__head">
        <div>
          <p class="ed__index" data-reveal><span>02</span>${h.exams.eyebrow}</p>
          <h2 class="ed__title" id="ed-exams" data-reveal>${h.exams.title}</h2>
        </div>
        <p class="ed__lead" data-reveal>${h.exams.lead}</p>
      </header>
      <ul class="fcards">${items.map(card)}</ul>
      <p class="ed__foot" data-reveal><a class="ed__link" href="${ctx.url({ id: 'exams' })}">${h.doors.exams.cta}${icon('arrow', { size: 16, cls: 'icon--flip' })}</a></p>
    </div>
  </section>

  <section class="ed ed--doctor" aria-labelledby="ed-doctor">
    <div class="container ed__grid ed__grid--doctor">
      <figure class="ed__portrait" data-reveal="clip">${photo(ctx, 'home.doctor', { sizes: '(min-width: 960px) 34vw, 80vw', alt: '' })}</figure>
      <div class="ed__text">
        <p class="ed__index" data-reveal><span>03</span>${h.doctor.eyebrow}</p>
        <h2 class="ed__title" id="ed-doctor" data-reveal>${center.doctor.name}</h2>
        <p class="ed__role" data-reveal>${h.doctor.role} — ${h.doctor.specialty}</p>
        <p class="ed__statement" data-reveal>${h.doctor.text}</p>
        <ul class="ed__chips" data-reveal>${h.doctor.areas.map((a) => html`<li>${a}</li>`)}</ul>
        <a class="ed__link ed__link--light" href="${ctx.url({ id: 'doctor' })}" data-reveal>${h.doctor.more}${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
      </div>
    </div>
  </section>

  <section class="ed ed--book" id="demande" aria-labelledby="ed-book">
    <div class="container ed__grid ed__grid--book">
      <div class="ed__text ed__text--sticky">
        <p class="ed__index" data-reveal><span>04</span>${h.how.eyebrow}</p>
        <h2 class="ed__title" id="ed-book" data-reveal>${h.how.title}</h2>
        <ol class="ed__steps">${h.how.steps.map(([k, v], i) => html`<li data-reveal><span class="ed__pnum">${pad(i + 1)}</span><strong>${k}</strong><span>${v}</span></li>`)}</ol>
        <p class="ed__notice" data-reveal>${icon('clock', { size: 18 })}<span>${h.how.notice}</span></p>
        <p class="ed__direct" data-reveal>
          ${wa ? html`<a class="ed__direct-btn ed__direct-btn--wa" href="${wa}" target="_blank" rel="noopener">${icon('whatsapp', { size: 18 })}<span>${d.common.whatsapp}</span></a>` : ''}
          ${tel ? html`<a class="ed__direct-btn" href="tel:${tel}">${icon('phone', { size: 18 })}<span dir="ltr">${center.phone}</span></a>` : ''}
        </p>
      </div>
      <div class="book-inline" data-booking-inline data-reveal>
        <p class="book-inline__eyebrow">${icon('whatsapp', { size: 16 })}<span>WhatsApp</span></p>
        <h3 class="book-inline__title">${d.booking.title}</h3>
        ${bookingForm(ctx, 'in-')}
      </div>
    </div>
  </section>`;
}
