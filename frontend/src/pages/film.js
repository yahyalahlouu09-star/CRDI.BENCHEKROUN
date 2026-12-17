import { html, fmt } from '../lib/html.js';
import { icon, logoMark } from '../lib/icons.js';
import { photo, photoData, illustrationBadge } from '../lib/photo.js';
import { waDirectUrl } from './shared.js';

const pad = (n) => String(n).padStart(2, '0');

/**
 * Page d'accueil : une seule visite du centre, pilotée par le défilement (frontend/src/js/film.js).
 *
 * La vidéo réelle du centre est le décor, fixe, de toute la page ; le contenu du site défile par-dessus et
 * commande sa progression. Six actes, dans l'ordre du parcours d'un patient :
 *   0. l'arrivée à l'accueil (nom du lieu, phrase d'accueil) ;
 *   1. la visite des salles (un texte discret par lieu ; les examens y sont présentés là où on les voit) ;
 *   2. le bureau du médecin (sa présentation apparaît par-dessus la vidéo du bureau) ;
 *   3. la sortie devant le bâtiment : le centre, ses engagements, les avis Google ;
 *   4. l'accès et le rendez-vous (adresse, carte, téléphone, WhatsApp) ;
 *   5. la fin, à la tombée du soir.
 *
 * Chaque lieu a sa propre composition (.place) : ses vraies photographies et son texte se posent au premier
 * plan pendant que la vidéo du lieu continue derrière. Les photos se choisissent dans center.config.js →
 * `placements` (« visit.<lieu> » et « visit.<lieu>.detail ») ; la mise en page de chaque lieu est dans film.css.
 *
 * Chaque élément `data-seg` couvre un passage de la vidéo (`data-from` → `data-to`, en secondes) : la vidéo
 * avance pendant que cet élément franchit le bas de l'écran. `data-read` marque les passages de lecture, où
 * l'image ralentit et s'assombrit pour laisser lire.
 *
 * Sans JavaScript, tout le contenu reste lisible, sur l'image d'ouverture de la visite.
 */
export function film(ctx, parts) {
  const { d, center, film: f } = ctx;
  const h = d.home;
  const t = h.film;
  const at = (id) => {
    const s = f.scenes.find((x) => x.id === id);
    if (!s) throw new Error(`Visite filmée : le moment « ${id} » manque dans center.config.js → film.scenes.`);
    return s.at;
  };
  const doctorAt = at('doctor');
  const buildingAt = at('building');
  const eveningAt = at('evening');

  // Les lieux de la visite : tout ce qui précède le bureau du médecin.
  const rooms = f.scenes.filter((s) => s.at < doctorAt);
  const steps = rooms.map((s, i) => {
    const txt = t.scenes[s.id];
    if (!txt) throw new Error(`Texte manquant : home.film.scenes.${s.id} (${ctx.lang})`);
    const from = i === 0 ? f.introUntil : s.at;
    const to = i + 1 < rooms.length ? rooms[i + 1].at : doctorAt - 0.2;
    return { ...s, ...txt, from, to, n: pad(i + 1) };
  });
  const total = pad(steps.length);

  // Passages de la vidéo (secondes) pour le médecin, la sortie, la lecture devant le bâtiment et la fin.
  const T = {
    arrive: [doctorAt - 0.2, doctorAt + 1.2],
    doctor: [doctorAt + 1.2, buildingAt - 0.7],
    exit: [buildingAt - 0.7, buildingAt + 1.3],
    centre: [buildingAt + 1.3, buildingAt + 2.4],
    reviews: [buildingAt + 2.4, buildingAt + 3.0],
    contact: [buildingAt + 3.0, eveningAt - 0.6],
    dusk: [eveningAt - 0.6, eveningAt + 0.5], //  le soir tombe (fondu de la façade vers la vue du soir)
    end: [eveningAt + 0.5, f.duration - 0.05],
  };
  const seg = ([from, to], read = false) => html`data-seg data-from="${from.toFixed(2)}" data-to="${to.toFixed(2)}"${read ? html` data-read` : ''}`;

  /* Les examens sont présentés là où on les voit : fiche de l'appareil dans le texte du lieu. */
  const EQUIPMENT = { ct: 'ct', mri: 'mri', mammo: 'mammo', ultrasound: 'us' };
  const stepExtras = (s) => {
    const item = h.equipment.items.find((it) => it.id === EQUIPMENT[s.id]);
    if (!item) return '';
    const exam = center.exams.find((e) => e.id === item.id);
    return html`<ul class="step__points">${item.points.map((pt) => html`<li>${icon('check', { size: 14 })}<span>${pt}</span></li>`)}</ul>
          <details class="step__more">
            <summary>${fmt(h.tour.hotspot, { name: item.name })}</summary>
            <div class="step__sheet"><p class="step__tagline">${item.tagline}</p><p>${item.text}</p></div>
          </details>
          <p class="step__links">
            ${exam ? html`<a class="step__link" href="${ctx.url({ id: 'exam', exam })}">${h.equipment.more}${icon('arrow', { size: 14, cls: 'icon--flip' })}</a>` : ''}
            <button class="step__link" type="button" data-book${exam ? html` data-exam="${exam.id}"` : ''}>${exam ? d.exams[exam.id].bookCta : d.common.bookCta}${icon('arrow', { size: 14, cls: 'icon--flip' })}</button>
          </p>`;
  };

  /* Photographies des compositions : emplacements « visit.… » de center.config.js (absents = pas de photo). */
  const placed = (key) => (center.placements?.[key] ? key : null);
  const shot = (key, cls, sizes) =>
    key ? html`<figure class="shot shot--${cls}">${photo(ctx, key, { sizes })}${illustrationBadge(ctx, key)}</figure>` : '';
  const META = new Set(['xray', 'mri', 'panoramic']); // lieux qui affichent leur fiche technique (textes `home.tour.scenes`)
  const placeMedia = (id) => {
    const main = placed(`visit.${id}`);
    if (!main) return '';
    return html`<div class="place__media">
            ${shot(main, 'a', '(max-aspect-ratio: 4/5) 80vw, 50vw')}
            ${shot(placed(`visit.${id}.detail`), 'b', '(max-aspect-ratio: 4/5) 60vw, 26vw')}
          </div>`;
  };
  const placeMeta = (id) => {
    const meta = META.has(id) && h.tour.scenes[id]?.meta;
    return meta ? html`<dl class="meta place__meta">${meta.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>` : '';
  };
  /* Examens sans fiche d'appareil (radiographie, panoramique) : demande de rendez-vous directe. */
  const placeCta = (id) =>
    !EQUIPMENT[id] && ['xray', 'panoramic'].includes(id) && h.tour.scenes[id]?.cta
      ? html`<p class="step__links"><button class="step__link" type="button" data-book>${h.tour.scenes[id].cta}${icon('arrow', { size: 14, cls: 'icon--flip' })}</button></p>`
      : '';

  const poster = photoData(ctx, f.poster);
  const posterTall = f.posterMobile ? photoData(ctx, f.posterMobile) : null;
  const srcset = (p) => p.variants.map((v) => `${v.url} ${v.w}w`).join(', ');
  const wa = waDirectUrl(ctx);
  const tel = center.phone ? center.phone.replace(/\s+/g, '') : null;
  const building = h.tour.scenes.building;
  /* Arrivée : les examens phares (textes `home.hero.facts`, même ordre), avec photo quand elle existe, et le médecin.
     Le style de l'arrivée (cinema, panel, mosaic) se règle dans center.config.js → film.hero. */
  const FACTS = ['mri', 'ct', 'us', 'mammo'];
  const FACT_PLACE = { mri: 'mri', ct: 'ct', mammo: 'mammo', us: 'ultrasound' };
  const factHref = (id) => {
    const exam = center.exams.find((e) => e.id === id);
    if (exam) return ctx.url({ id: 'exam', exam });
    const step = steps.find((x) => x.id === FACT_PLACE[id]);
    return step ? (step.id === 'ct' ? '#examens' : `#lieu-${step.id}`) : '#examens';
  };
  const factPhoto = (id) => {
    const key = [`visit.${FACT_PLACE[id]}`, `tour.${FACT_PLACE[id]}`].find((k) => center.placements?.[k]);
    return key ? photo(ctx, key, { sizes: '(min-width: 960px) 20vw, 40vw', alt: '' }) : html`<span class="fact__glyph">${icon('scan', { size: 32 })}</span>`;
  };
  const arrivalFacts = html`${h.hero.facts.map(([k, v], i) => {
    const id = FACTS[i] ?? `fact${i}`;
    return html`<li class="fact fact--${id}"><a class="fact__card" href="${factHref(id)}"><span class="fact__media">${factPhoto(id)}</span><span class="fact__text"><span class="fact__k">${k}</span><span class="fact__v">${v}</span></span>${icon('arrow', { size: 16, cls: 'icon--flip fact__go' })}</a></li>`;
  })}<li class="fact fact--doctor"><a class="fact__card" href="${ctx.url({ id: 'doctor' })}"><span class="fact__media">${photo(ctx, 'home.doctor', { sizes: '(min-width: 960px) 20vw, 40vw', alt: '' })}</span><span class="fact__text"><span class="fact__k">${center.doctor.name}</span><span class="fact__v">${h.doctor.role}</span></span>${icon('arrow', { size: 16, cls: 'icon--flip fact__go' })}</a></li>`;
  const acts = [
    ['#visite', t.scenes.reception.name],
    ['#examens', d.nav.visit],
    ['#medecin', d.nav.doctor],
    ['#centre', h.intro.eyebrow],
    ['#contact', d.nav.contact],
    ['#fin', d.nav.book],
  ];

  return html`<div class="world" id="visite" data-film data-src="${f.src.url}"${f.srcMobile ? html` data-src-mobile="${f.srcMobile.url}"` : ''} data-duration="${f.duration}" data-pace="${f.pace}" data-hero="${f.hero ?? 'cinema'}">
  <div class="world__stage" aria-hidden="true" data-film-stage>
    <canvas class="world__ambient" width="32" height="18" data-film-ambient></canvas>
    <div class="world__screen" data-film-screen>
      <picture class="world__poster">
        ${posterTall ? html`<source media="(max-aspect-ratio: 4/5)" srcset="${srcset(posterTall)}" sizes="100vw" width="${posterTall.w}" height="${posterTall.h}">` : ''}
        <img class="ph--${poster.id}" src="${poster.src}" srcset="${srcset(poster)}" sizes="100vw" width="${poster.w}" height="${poster.h}" alt="" loading="eager" decoding="async" fetchpriority="high">
      </picture>
      <video class="world__video" preload="metadata" muted playsinline disablepictureinpicture tabindex="-1" data-film-video></video>
      <div class="world__shade"></div>
    </div>
    <div class="world__dim"></div>
    <div class="world__grain"></div>
    <div class="world__flash" data-film-flash></div>
    <div class="world__scan" data-film-scan></div>
  </div>

  <div class="world__hud" data-film-hud>
    <div class="world__top" aria-hidden="true"></div>
    <nav class="world__rail" aria-label="${t.chapters}">
      <ol>${acts.map(([href, label]) => html`<li><a href="${href}" data-film-act><span>${label}</span></a></li>`)}</ol>
    </nav>
    <div class="world__progress" aria-hidden="true"><span data-film-fill></span></div>
    <button class="world__auto" type="button" data-film-auto hidden>${icon('pause', { size: 16, cls: 'world__auto-pause' })}${icon('play', { size: 16, cls: 'world__auto-play' })}<span data-film-auto-text>${t.play}</span></button>
    <p class="world__status" data-film-status role="status" aria-live="polite"><span class="world__spinner" aria-hidden="true"></span><span data-film-status-text></span></p>
  </div>

  <div class="world__flow">
    <section class="act act--arrival" data-act="0" ${seg([0, f.introUntil])} aria-labelledby="hero-title">
      <div class="act__pin">
        <div class="arrival" data-film-intro>
          <div class="container arrival__grid" data-arrival-panel>
            <div class="arrival__main" data-arrival-main>
              ${placed('visit.arrival') ? html`<figure class="arrival__photo">${photo(ctx, 'visit.arrival', { sizes: '(min-width: 960px) 36vw, 1px', eager: f.hero === 'panel', alt: '' })}<figcaption class="arrival__photo-tag">${t.scenes.reception.name}</figcaption></figure>` : ''}
              <h1 class="intro__title" id="hero-title"><span class="eyebrow eyebrow--light intro__eyebrow">${h.hero.eyebrow}</span> <span class="display intro__name">${f.title}</span></h1>
              <p class="display intro__tagline"><span>${h.hero.title1}</span> <em>${h.hero.title2}</em></p>
              <p class="arrival__lead">${h.hero.lead}</p>
              <div class="actions arrival__actions">
                <button class="btn btn--primary btn--lg" type="button" data-book>${icon('whatsapp', { size: 18 })}<span>${d.common.bookCta}</span></button>
                <a class="btn btn--glass btn--lg" href="#lieu-${steps[0].id}"><span>${h.hero.tour}</span>${icon('arrowDown', { size: 18 })}</a>
              </div>
              <ul class="arrival__info">
                <li>${icon('clock', { size: 16 })}<span>${d.periods.morning.hint} · ${d.periods.afternoon.hint}</span></li>
                ${tel ? html`<li>${icon('phone', { size: 16 })}<a href="tel:${tel}" dir="ltr">${center.phone}</a></li>` : ''}
                <li>${icon('pin', { size: 16 })}<span>${d.common.fez}</span></li>
              </ul>
            </div>
            <ul class="arrival__facts" aria-label="${d.nav.visit}">${arrivalFacts}</ul>
          </div>
          ${placed('visit.entry') ? html`<div class="arrival__entry" aria-hidden="true">
            <figure class="arrival__frame" data-arrival-frame><div class="arrival__frame-in">${photo(ctx, 'visit.entry', { sizes: '(max-aspect-ratio: 4/5) 92vw, 70vw', eager: f.hero === 'photo', priority: f.hero === 'photo', alt: '' })}</div></figure>
            <p class="intro__hint arrival__entry-hint"><span class="intro__hint-line"></span><span data-film-hint>${t.scrollHint}</span></p>
          </div>` : ''}
          <a class="arrival__enter" href="#lieu-${steps[0].id}" aria-hidden="true" tabindex="-1"><span class="arrival__ring"></span><span class="arrival__enter-text">${t.scrollHint}</span>${icon('arrowDown', { size: 20 })}</a>
          <p class="intro__hint arrival__hint" aria-hidden="true"><span class="intro__hint-line"></span><span data-film-hint>${t.scrollHint}</span></p>
        </div>
      </div>
    </section>

    <section class="act act--tour" data-act="1" aria-label="${d.nav.visit}">
      <noscript><video class="world__noscript" src="${f.src.url}" controls preload="none" playsinline aria-label="${t.label}"></video></noscript>
      ${steps.map(
        (s) => html`<article class="step place place--${s.id}" data-place data-len="${(s.to - s.from).toFixed(2)}" ${seg([s.from, s.to])}${s.id === 'ct' ? html` id="examens"` : html` id="lieu-${s.id}"`}>
        <div class="place__comp">
          ${placed(`visit.${s.id}`) ? '' : html`<span class="place__ring" aria-hidden="true"></span>`}
          ${placeMedia(s.id)}
          <div class="place__text">
            <header class="place__head">
              <p class="film__index"><span>${s.n}</span><span class="film__total">/ ${total}</span><span class="film__name">${s.name}</span></p>
              <h2 class="step__title">${s.title}</h2>
            </header>
            <div class="place__body">
              <p class="step__text">${s.text}</p>
              ${placeMeta(s.id)}
              ${stepExtras(s)}
              ${placeCta(s.id)}
            </div>
          </div>
        </div>
      </article>`,
      )}
    </section>

    <section class="act act--doctor" data-act="2" aria-labelledby="doctor-title">
      <div class="step" data-len="${(T.arrive[1] - T.arrive[0]).toFixed(2)}" ${seg(T.arrive)}>
        <div class="step__caption">
          <p class="film__index"><span class="film__name film__name--solo">${t.scenes.doctor.name}</span></p>
          <p class="step__text">${t.scenes.doctor.text}</p>
        </div>
      </div>
      <div class="panel panel--pin" id="medecin" ${seg(T.doctor, true)} data-film-pin>
        <div class="panel__sticky">
          <div class="container doctor">
            <figure class="doctor__figure" data-rise><div class="frame frame--portal">${photo(ctx, 'home.doctor', { sizes: '(min-width: 960px) 24vw, 40vw' })}</div></figure>
            <div class="doctor__text">
              <p class="eyebrow eyebrow--light" data-rise>${h.doctor.eyebrow}</p>
              <h2 class="display doctor__name" id="doctor-title" data-rise>${center.doctor.name}</h2>
              <p class="doctor__role" data-rise>${h.doctor.role} — ${h.doctor.specialty}</p>
              <p class="doctor__body" data-rise>${h.doctor.text}</p>
              <ul class="chips doctor__areas" data-rise>${h.doctor.areas.map((a) => html`<li>${a}</li>`)}</ul>
              <div class="actions" data-rise>
                <button class="btn btn--primary" type="button" data-book>${icon('whatsapp', { size: 18 })}<span>${d.common.bookCta}</span></button>
                <a class="btn btn--glass" href="${ctx.url({ id: 'doctor' })}"><span>${h.doctor.more}</span>${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="act act--centre" data-act="3" aria-labelledby="intro-title">
      <div class="step" data-len="${(T.exit[1] - T.exit[0]).toFixed(2)}" ${seg(T.exit)}>
        <div class="step__caption">
          <p class="film__index"><span class="film__name film__name--solo">${building.name}</span></p>
          <h2 class="step__title">${building.title}</h2>
        </div>
      </div>
      <div class="panel" id="centre" ${seg(T.centre, true)}>
        <div class="container centre">
          <div class="centre__lead">
            <p class="eyebrow eyebrow--light" data-reveal>${h.intro.eyebrow}</p>
            <h2 class="statement centre__statement" id="intro-title" data-reveal>${h.intro.statement}</h2>
            <p class="centre__body" data-reveal>${h.intro.text}</p>
            <p class="centre__address" data-reveal>${icon('pin', { size: 18 })}<span>${building.text}</span></p>
          </div>
          ${
            placed('visit.centre')
              ? html`<div class="collage" data-reveal>
            <figure class="shot shot--a">${photo(ctx, 'visit.centre', { sizes: '(min-width: 960px) 36vw, 88vw' })}${illustrationBadge(ctx, 'visit.centre')}${
              h.tour.scenes.care && center.placements['visit.centre'] === 'care' ? html`<figcaption class="collage__caption">${h.tour.scenes.care.name}</figcaption>` : ''
            }</figure>
            ${shot(placed('visit.centre.detail'), 'b', '(min-width: 960px) 14vw, 36vw')}
          </div>`
              : ''
          }
          <ol class="pillars centre__pillars">${h.intro.pillars.map(
            ([k, v], i) => html`<li class="pillars__item" data-reveal><span class="pillars__n">${pad(i + 1)}</span><h3 class="pillars__title">${k}</h3><p>${v}</p></li>`,
          )}</ol>
          <div class="centre__commit">
            <p class="eyebrow eyebrow--light" data-reveal>${h.commitments.eyebrow}</p>
            <h2 class="centre__title" data-reveal>${h.commitments.title}</h2>
            <ol class="pledges">${h.commitments.items.map(
              ([k, v], i) => html`<li class="pledges__item" data-reveal><span class="pledges__n">${pad(i + 1)}</span><div><h3 class="pledges__title">${k}</h3><p>${v}</p></div></li>`,
            )}</ol>
          </div>
        </div>
      </div>
      <div class="panel panel--reviews" ${seg(T.reviews, true)}>${parts.reviews}</div>
    </section>

    <section class="act act--contact" data-act="4" aria-labelledby="access-title">
      <div class="panel" id="contact" ${seg(T.contact, true)}>
        <div class="container contact">
          <div class="contact__info">
            <p class="eyebrow eyebrow--light" data-reveal>${h.access.eyebrow}</p>
            <h2 class="section-title section-title--light" id="access-title" data-reveal>${h.access.title}</h2>
            <p class="contact__lead" data-reveal>${h.access.text}</p>
            <ul class="info-list info-list--light" data-reveal>
              <li>${icon('pin')}<div><span class="info-list__k">${d.common.address}</span><span class="info-list__v">${[center.address.street, [center.address.postalCode, d.common.fez].filter(Boolean).join(' ')].filter(Boolean).join(', ')}</span></div></li>
              <li>${icon('clock')}<div><span class="info-list__k">${h.how.slots}</span><span class="info-list__v">${d.periods.morning.label} ${d.periods.morning.hint} · ${d.periods.afternoon.label} ${d.periods.afternoon.hint}</span></div></li>
              ${tel ? html`<li>${icon('phone')}<div><span class="info-list__k">${d.common.phone}</span><a class="info-list__v" href="tel:${tel}" dir="ltr">${center.phone}</a></div></li>` : ''}
              ${center.email ? html`<li>${icon('mail')}<div><span class="info-list__k">${d.common.email}</span><a class="info-list__v" href="mailto:${center.email}" dir="ltr">${center.email}</a></div></li>` : ''}
              ${center.instagram ? html`<li>${icon('instagram')}<div><span class="info-list__k">${d.common.instagram}</span><a class="info-list__v" href="${center.instagram}" target="_blank" rel="noopener" dir="ltr">${d.common.instagramHandle}</a></div></li>` : ''}
            </ul>
            <div class="actions" data-reveal>
              ${center.address.mapsUrl ? html`<a class="btn btn--glass" href="${center.address.mapsUrl}" target="_blank" rel="noopener">${icon('pin', { size: 18 })}<span>${d.common.directions}</span>${icon('external', { size: 16 })}</a>` : ''}
              ${tel ? html`<a class="btn btn--glass" href="tel:${tel}">${icon('phone', { size: 18 })}<span>${d.common.call}</span> <span dir="ltr">${center.phone}</span></a>` : ''}
              ${wa ? html`<a class="btn btn--glass" href="${wa}" target="_blank" rel="noopener">${icon('whatsapp', { size: 18 })}<span>WhatsApp</span></a>` : ''}
              <a class="btn btn--glass" href="${ctx.url({ id: 'contact' })}"><span>${h.access.more}</span>${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
            </div>
          </div>
          <div class="contact__visual${placed('visit.access') ? ' contact__visual--photo' : ''}">
            ${placed('visit.access') ? html`<figure class="shot shot--a contact__photo" data-reveal>${photo(ctx, 'visit.access', { sizes: '(min-width: 960px) 26vw, 70vw' })}${illustrationBadge(ctx, 'visit.access')}</figure>` : ''}
            <div class="contact__map">${parts.map}</div>
          </div>

          <div class="contact__booking" id="rendez-vous">
            <div>
              <p class="eyebrow eyebrow--light" data-reveal>${h.how.eyebrow}</p>
              <h2 class="centre__title" data-reveal>${h.how.title}</h2>
              <p class="notice notice--world" data-reveal>${icon('clock', { size: 18 })}<span>${h.how.notice}</span></p>
              <div class="actions" data-reveal>
                <button class="btn btn--primary btn--lg" type="button" data-book>${icon('whatsapp')}<span>${d.common.bookCta}</span></button>
              </div>
              <p class="contact__other" data-reveal>${h.exams.other}</p>
            </div>
            <ol class="steps contact__steps">${h.how.steps.map(
              ([k, v], i) => html`<li class="steps__item" data-reveal><span class="steps__n">${i + 1}</span><div><h3 class="steps__title">${k}</h3><p>${v}</p></div></li>`,
            )}</ol>
          </div>
        </div>
      </div>
    </section>

    <section class="act act--end" data-act="5" aria-labelledby="end-title">
      <div class="end__dusk" ${seg(T.dusk)}></div>
      <div class="end__stay" id="fin" ${seg(T.end)}>
      <div class="act__pin">
        <div class="container end" data-film-end>
          <span class="end__mark" data-rise>${logoMark({ size: 64 })}</span>
          <p class="display end__name" data-rise>${f.title}</p>
          <h2 class="end__title" id="end-title" data-rise>${h.filmEnd.title}</h2>
          <p class="end__text" data-rise>${h.filmEnd.text}</p>
          <div class="actions end__actions" data-rise>
            <button class="btn btn--primary btn--lg" type="button" data-book>${icon('whatsapp')}<span>${d.common.bookCta}</span></button>
            ${wa ? html`<a class="btn btn--glass btn--lg" href="${wa}" target="_blank" rel="noopener">${icon('chat', { size: 18 })}<span>${h.filmEnd.whatsapp}</span></a>` : ''}
          </div>
          <a class="end__replay" href="#visite" data-rise>${icon('arrowUp', { size: 16 })}<span>${h.filmEnd.replay}</span></a>
        </div>
      </div>
      </div>
    </section>
  </div>
</div>`;
}
