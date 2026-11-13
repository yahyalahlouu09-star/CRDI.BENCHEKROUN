import { html } from '../lib/html.js';
import { icon, logoMark } from '../lib/icons.js';
import { photo } from '../lib/photo.js';
import { waDirectUrl } from './shared.js';

const pad = (n) => String(n).padStart(2, '0');

/**
 * Visite filmée : la vidéo réelle de l'intérieur du centre, pilotée par le défilement (frontend/src/js/film.js).
 *
 * La section s'ouvre sur l'écran d'accueil du site (photo de l'accueil, titre, boutons) : c'est le premier plan
 * de la visite. Au défilement, cette image s'approche puis s'efface sur la vidéo, qui commence à l'accueil du
 * centre et avance de salle en salle, en plein écran.
 *
 * Sans JavaScript, la section reste complète : écran d'accueil, lecteur vidéo classique (métadonnées seules au
 * chargement) et liste des lieux. Avec JavaScript, elle devient un parcours épinglé de `scrollScreens` hauteurs
 * d'écran (GSAP ScrollTrigger), ou un lecteur avec chapitres (animations réduites, appareil trop lent).
 */
export function film(ctx, hero) {
  const { d, film: f } = ctx;
  const h = d.home;
  const t = h.film;
  const scenes = f.scenes.map((s, i) => {
    const txt = t.scenes[s.id];
    if (!txt) throw new Error(`Texte manquant : home.film.scenes.${s.id} (${ctx.lang})`);
    return { ...s, ...txt, n: pad(i + 1) };
  });
  const total = pad(scenes.length);

  return html`<section class="film" id="visite" data-film data-screens="${f.scrollScreens}" data-mobile-mode="${f.mobile}"
    data-src="${f.src.url}"${f.srcMobile ? html` data-src-mobile="${f.srcMobile.url}"` : ''}
    data-scenes="${JSON.stringify(scenes.map(({ id, at, name }) => ({ id, at, name })))}"
    aria-labelledby="hero-title">
  <div class="film__sticky" data-film-sticky>
    <div class="hero film__hero" data-film-hero>
      ${hero.media}
      <div class="film__hero-text" data-film-hero-text>
        ${hero.content}
        ${hero.foot}
      </div>
    </div>

    <canvas class="film__ambient" width="32" height="18" aria-hidden="true" data-film-ambient></canvas>
    <div class="film__stage" id="visite-video" data-film-stage>
      <div class="film__screen" data-film-screen>
        ${photo(ctx, f.poster, { sizes: '100vw', cls: 'film__poster', alt: '' })}
        <video class="film__video" src="${f.src.url}" preload="metadata" muted playsinline controls disablepictureinpicture
          aria-label="${t.label}" data-film-video></video>
      </div>
      <div class="film__shade" aria-hidden="true"></div>
      <div class="film__grain" aria-hidden="true"></div>
      <div class="film__flash" aria-hidden="true" data-film-flash></div>
      <div class="film__scan" aria-hidden="true" data-film-scan></div>
    </div>

    <ol class="film__captions" aria-label="${t.chapters}" data-film-captions>
      ${scenes.map(
        (s) => html`<li class="film__caption" data-film-caption data-at="${s.at}">
          <p class="film__index"><span>${s.n}</span><span class="film__total">/ ${total}</span><span class="film__name">${s.name}</span></p>
          <h2 class="film__heading">${s.title}</h2>
          <p class="film__text">${s.text}</p>
        </li>`,
      )}
    </ol>

    <div class="film__hud" data-film-hud hidden>
      <div class="film__rail" role="group" aria-label="${t.progress}">
        <div class="film__track" aria-hidden="true"><span class="film__buffered" data-film-buffered></span><span class="film__fill" data-film-fill></span></div>
        <ol class="film__ticks" data-film-ticks></ol>
      </div>
      <div class="film__controls">
        <button class="film__toggle" type="button" data-film-toggle hidden aria-label="${t.pause}">${icon('pause', { size: 18 })}</button>
        <a class="film__skip" href="#visite-fin">${t.skip}${icon('arrowDown', { size: 16 })}</a>
      </div>
    </div>

    <p class="film__status" data-film-status role="status" aria-live="polite"><span class="film__spinner" aria-hidden="true"></span><span data-film-status-text></span></p>
  </div>
</section>

${filmEnd(ctx)}`;
}

/** Fin de la visite : section rendez-vous. */
function filmEnd(ctx) {
  const { d } = ctx;
  const e = d.home.filmEnd;
  const wa = waDirectUrl(ctx);
  return html`<section class="film-end" id="visite-fin" aria-labelledby="film-end-title">
  <div class="container film-end__inner">
    <p class="eyebrow eyebrow--light" data-reveal>${e.eyebrow}</p>
    <h2 class="display film-end__title" id="film-end-title" data-reveal>${e.title}</h2>
    <p class="film-end__text" data-reveal>${e.text}</p>
    <div class="film-end__actions" data-reveal>
      <button class="film-end__card film-end__card--primary" type="button" data-book>
        <span class="film-end__icon">${icon('whatsapp', { size: 24 })}</span>
        <span class="film-end__label">${d.common.bookCta}</span>
        ${icon('arrow', { size: 18, cls: 'icon--flip film-end__arrow' })}
      </button>
      <a class="film-end__card" href="#examens">
        <span class="film-end__icon">${icon('scan', { size: 24 })}</span>
        <span class="film-end__label">${e.exams}</span>
        ${icon('arrow', { size: 18, cls: 'icon--flip film-end__arrow' })}
      </a>
      <a class="film-end__card" href="${ctx.url({ id: 'doctor' })}">
        <span class="film-end__icon">${logoMark({ size: 22 })}</span>
        <span class="film-end__label">${e.doctor}</span>
        ${icon('arrow', { size: 18, cls: 'icon--flip film-end__arrow' })}
      </a>
      <a class="film-end__card" href="#centre">
        <span class="film-end__icon">${icon('pin', { size: 24 })}</span>
        <span class="film-end__label">${e.centre}</span>
        ${icon('arrowDown', { size: 18, cls: 'film-end__arrow' })}
      </a>
      ${
        wa
          ? html`<a class="film-end__card" href="${wa}" target="_blank" rel="noopener">
        <span class="film-end__icon">${icon('chat', { size: 24 })}</span>
        <span class="film-end__label">${e.whatsapp}</span>
        ${icon('external', { size: 18, cls: 'film-end__arrow' })}
      </a>`
          : ''
      }
    </div>
    <a class="film-end__replay" href="#visite">${icon('arrowUp', { size: 16 })}<span>${e.replay}</span></a>
  </div>
</section>`;
}
