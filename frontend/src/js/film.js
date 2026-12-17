import { data, reducedMotion } from './util.js';

/**
 * La visite : page d'accueil pilotée par le défilement (gabarit : pages/film.js, styles : css/film.css).
 *
 * La vidéo du centre est épinglée derrière tout le contenu. Chaque élément `data-seg` du contenu couvre un
 * passage de la vidéo (`data-from` → `data-to`, en secondes) : la vidéo avance pendant que cet élément franchit
 * le bas de l'écran. Les lieux de la visite (.step) sont de longs passages où l'on avance vite ; les passages de
 * lecture (.panel : médecin, centre, accès) ne couvrent que deux ou trois secondes de vidéo, qui continue donc
 * d'avancer, très lentement, derrière le texte. Remonter la page rembobine.
 *
 * GSAP ScrollTrigger mesure le défilement et déclenche les apparitions ; la position affichée de la vidéo
 * rattrape sa cible en douceur, et l'on n'envoie jamais une nouvelle recherche tant que la précédente n'est pas
 * terminée : pas d'embouteillage de requêtes, même sur une connexion lente ou un téléphone modeste.
 *
 * Images fixes (`still`) : si le visiteur a demandé moins d'animations ou l'économie de données, ou si l'appareil
 * met trop de temps à afficher les images en défilant (mesuré en continu), la vidéo ne défile plus : chaque
 * passage montre une image fixe de son lieu. Le parcours et tout le contenu restent identiques.
 *
 * Chargement : seules les métadonnées sont chargées d'abord ; la mise en mémoire commence à la première
 * intention du visiteur (défilement, toucher) ou quelques secondes après le chargement de la page.
 * Écran tenu debout : la vidéo verticale (recadrée plan par plan) remplace la vidéo paysage.
 *
 * La vidéo est un fichier MP4 servi par le site (élément <video> natif) : un lecteur YouTube intégré ne permet
 * pas ce pilotage image par image.
 */
export async function initFilm() {
  const root = document.querySelector('[data-film]');
  if (!root) return;

  const $ = (sel) => root.querySelector(sel);
  const video = $('[data-film-video]');
  const t = data.film ?? {};
  const fill = $('[data-film-fill]');
  const statusText = $('[data-film-status-text]');
  const flash = $('[data-film-flash]');
  const scan = $('[data-film-scan]');
  const ambient = $('[data-film-ambient]');
  const poster = $('.world__poster img');
  const intro = $('[data-film-intro]');
  const actLinks = [...root.querySelectorAll('[data-film-act]')];
  // Style de l'arrivée : réglé dans center.config.js (film.hero) ; ?hero=cinema|panel|mosaic pour comparer.
  const heroParam = new URLSearchParams(location.search).get('hero');
  if (['cinema', 'panel', 'mosaic', 'photo'].includes(heroParam)) root.dataset.hero = heroParam;

  const portrait = window.matchMedia('(max-aspect-ratio: 4/5)'); // écran tenu debout : vidéo verticale (film.css)
  const rtl = document.documentElement.dir === 'rtl';
  let still = reducedMotion() || Boolean(navigator.connection?.saveData);
  let driving = false; // visite automatique : la vidéo joue normalement et la page la suit (pas de recherche image par image)

  root.style.setProperty('--pace', root.dataset.pace || '10');
  for (const el of root.querySelectorAll('[data-len]')) el.style.setProperty('--len', el.dataset.len);

  /* ── État : chargement, erreur ── */
  let statusTimer;
  function setStatus(kind) {
    clearTimeout(statusTimer);
    if (kind === 'loading') {
      // Un court délai évite de faire clignoter l'indicateur pour une recherche quasi instantanée.
      statusTimer = setTimeout(() => {
        statusText.textContent = t.loading ?? '';
        root.classList.add('is-loading');
      }, 500);
    } else {
      root.classList.remove('is-loading');
      statusText.textContent = '';
    }
  }

  let failed = false;
  let teardown = () => {};
  function fail() {
    if (failed) return;
    failed = true;
    clearTimeout(statusTimer);
    teardown();
    // Version simple : le contenu défile sur l'image d'ouverture assombrie (voir film.css, .is-plain).
    root.classList.remove('is-loading', 'is-reading', 'is-composing', 'has-frame');
    root.classList.add('is-plain');
    for (const el of root.querySelectorAll('.is-active, .is-near, .is-on')) el.classList.remove('is-active', 'is-near', 'is-on');
  }

  // Format non pris en charge (H.264 dans un MP4) : inutile d'essayer.
  if (!video.canPlayType?.('video/mp4; codecs="avc1.42E01E"') && !video.canPlayType?.('video/mp4')) return fail();
  video.addEventListener('error', fail);
  const pick = () => (portrait.matches && root.dataset.srcMobile) || root.dataset.src;
  let source = pick();
  video.src = source;

  /* ── Mise en mémoire de la vidéo, à la première intention ── */
  let buffering = false;
  function startBuffering() {
    if (buffering || failed || still) return;
    buffering = true;
    video.preload = 'auto';
    // Certains navigateurs ne chargent les images qu'une fois la lecture demandée : lecture puis pause immédiate.
    if (video.readyState < 2) video.play().then(() => video.pause()).catch(() => {});
  }
  window.addEventListener('scroll', startBuffering, { passive: true, once: true });
  window.addEventListener('pointerdown', startBuffering, { passive: true, once: true });
  if (document.readyState === 'complete') setTimeout(startBuffering, 2500);
  else window.addEventListener('load', () => setTimeout(startBuffering, 2500), { once: true });

  video.addEventListener('waiting', () => setStatus('loading'));
  video.addEventListener('seeking', () => setStatus('loading'));
  for (const ev of ['seeked', 'canplay', 'playing', 'pause']) video.addEventListener(ev, () => setStatus());
  // Première image disponible : elle remplace l'image d'ouverture (identique) en fondu.
  // (Elle peut déjà être là : le navigateur commence parfois à charger avant la fin de ce script.)
  const onFrame = () => video.readyState >= 2 && root.classList.add('has-frame');
  video.addEventListener('loadeddata', onFrame);
  onFrame();

  const isBuffered = (time) => {
    for (let i = 0; i < video.buffered.length; i++) {
      if (video.buffered.start(i) <= time && time <= video.buffered.end(i)) return true;
    }
    return false;
  };

  /* ── Halo (écran vertical) : l'image courante redessinée en 32 × 18 px sous la vidéo ── */
  const ambientCtx = ambient?.getContext('2d', { alpha: false }) ?? null;
  let lastPaint = 0;
  function paint(image = video) {
    if (!ambientCtx || !portrait.matches) return;
    const now = performance.now();
    if (image === video && now - lastPaint < 80) return; // une douzaine d'images par seconde suffit à un halo
    lastPaint = now;
    try {
      ambientCtx.drawImage(image, 0, 0, ambient.width, ambient.height);
    } catch {
      /* image pas encore décodée : le halo reste sur la précédente */
    }
  }
  const paintPoster = () => video.readyState < 2 && poster?.complete && poster.naturalWidth && paint(poster);
  paintPoster();
  poster?.addEventListener('load', paintPoster);
  for (const ev of ['loadeddata', 'seeked']) video.addEventListener(ev, () => video.readyState >= 2 && paint());

  /* ── Les passages : quelle partie de la vidéo correspond à quelle partie de la page ── */
  const segs = [...root.querySelectorAll('[data-seg]')].map((el) => ({
    el,
    from: Number(el.dataset.from),
    to: Number(el.dataset.to),
    read: el.hasAttribute('data-read'),
    act: Number(el.closest('[data-act]')?.dataset.act ?? 0),
    top: 0,
    bottom: 0,
  }));
  // Les lieux qui ont une composition (photos et texte au premier plan, voir film.css).
  const places = segs.filter((s) => s.el.hasAttribute('data-place')).map((s) => ({ seg: s, near: false, on: false, p: -1 }));
  let duration = Number(root.dataset.duration) || 0;
  let top = 0;
  let height = 1;
  function measure() {
    const y = window.scrollY;
    for (const s of segs) {
      const r = s.el.getBoundingClientRect();
      s.top = r.top + y;
      s.bottom = r.bottom + y;
    }
    // Au chargement, le bas de l'écran est déjà dans le premier passage : la vidéo y démarre à sa première image.
    segs[0].top = Math.min(segs[0].top + window.innerHeight, segs[0].bottom - 1);
    const r = root.getBoundingClientRect();
    top = r.top + y;
    height = Math.max(r.height - window.innerHeight, 1);
  }
  /** Passage et instant de la vidéo quand le bas de l'écran est à `ref` (pixels depuis le haut de la page). */
  function locate(ref) {
    let last = null;
    for (const s of segs) {
      if (s.bottom - s.top < 1) continue; // passage absent de la page (avis Google non disponibles)
      if (ref < s.top) return last ? { seg: last, time: last.to } : { seg: s, time: s.from };
      if (ref < s.bottom) return { seg: s, time: s.from + ((s.to - s.from) * (ref - s.top)) / (s.bottom - s.top) };
      last = s;
    }
    return { seg: last ?? segs[0], time: (last ?? segs[0]).to };
  }

  /* ── La vidéo suit sa cible ── */
  const shown = { time: 0 }; // position affichée
  let seekStart = 0;
  const seekSamples = [];
  // Une nouvelle position n'est envoyée que si la recherche précédente est terminée.
  function seek() {
    if (failed || driving || video.seeking || video.readyState < 1) return;
    const target = Math.min(shown.time, Math.max((duration || video.duration || 0) - 0.05, 0));
    if (Math.abs(video.currentTime - target) < 1 / 45) return;
    seekStart = !still && isBuffered(target) ? performance.now() : 0; // on ne mesure que le décodage, pas le réseau
    video.currentTime = target;
  }
  video.addEventListener('seeked', () => {
    if (seekStart) {
      seekSamples.push(performance.now() - seekStart);
      if (seekSamples.length > 16) seekSamples.shift();
      // Appareil qui n'arrive pas à suivre (plus de 220 ms par image en moyenne) : passage aux images fixes.
      if (seekSamples.length >= 12 && seekSamples.reduce((a, b) => a + b, 0) / seekSamples.length > 220) {
        still = true;
        stillSeg = null;
        update();
        return;
      }
    }
    seek();
  });
  video.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(video.duration) && video.duration > 0) duration = Math.min(duration || video.duration, video.duration);
    seek();
  });
  // Rotation de l'écran : l'autre cadrage prend le relais, au même instant.
  portrait.addEventListener?.('change', () => {
    const next = pick();
    if (failed || next === source) return;
    source = next;
    root.classList.remove('has-frame');
    video.src = next;
    if (buffering) video.preload = 'auto';
  });

  /* ── Passage courant : texte du lieu, voile de lecture, scène courante ── */
  let active = null;
  let act = -1;
  let pinned = false;
  let pinManaged = null; // la présentation du médecin, quand son apparition est animée (elle pose alors elle-même le voile)
  let stillSeg = null;
  let chase = (time) => {
    shown.time = time;
    seek();
  };
  let pulse = () => {};
  // Voile de lecture : posé tant qu'un passage de lecture occupe l'écran (du moment où il y entre nettement
  // jusqu'à ce que son dernier tiers en sorte), ou que la présentation du médecin est en place.
  const refreshReading = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const reading = pinned || segs.some((s) => s.read && s.el !== pinManaged && s.bottom - s.top > 1 && s.top < y + vh * 0.88 && s.bottom > y + vh * 0.34);
    root.classList.toggle('is-reading', reading);
  };
  function setActive(seg) {
    if (seg === active) return;
    active?.el.classList.remove('is-active');
    seg.el.classList.add('is-active');
    active = seg;
    refreshReading();
    if (seg.act !== act) {
      const forward = seg.act > act;
      const first = act === -1;
      act = seg.act;
      actLinks.forEach((a, i) => (i === act ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')));
      if (!first) pulse(forward);
    }
  }
  /**
   * Compositions des lieux : préparées à l'approche (leurs photos se chargent alors), à l'écran une fois que
   * l'on est entré dans le lieu (la vidéo seule occupe le premier tiers d'écran), retirées juste avant d'en sortir.
   */
  function composePlaces(ref, vh) {
    let composing = false;
    for (const pl of places) {
      const { top: a, bottom: b } = pl.seg;
      const near = ref > a - vh * 1.2 && ref < b + vh * 0.6;
      if (near !== pl.near) pl.seg.el.classList.toggle('is-near', (pl.near = near));
      const on = near && ref > a + vh * 0.3 && ref < b - vh * 0.06;
      if (on !== pl.on) pl.seg.el.classList.toggle('is-on', (pl.on = on));
      if (!on) continue;
      composing = true;
      // Avancée dans le lieu (0 → 1) : léger glissement des photos dans leur cadre.
      const p = Math.round(((ref - a) / (b - a)) * 200) / 200;
      if (p !== pl.p) pl.seg.el.style.setProperty('--p', String((pl.p = p)));
    }
    root.classList.toggle('is-composing', composing);
  }
  // Clavier, lecteur d'écran : un lien d'un lieu qui n'est pas à l'écran reçoit le focus → on s'y rend.
  function revealFocused(event) {
    if (failed) return;
    const pl = places.find((x) => x.seg.el.contains(event.target));
    if (!pl || pl.on) return;
    const vh = window.innerHeight;
    const span = pl.seg.bottom - pl.seg.top;
    window.scrollTo({ top: Math.round(pl.seg.top + Math.min(span * 0.6, vh * 0.75) - vh), behavior: 'auto' });
  }
  root.addEventListener('focusin', revealFocused);
  function update() {
    if (failed) return;
    const y = window.scrollY;
    const { seg, time } = locate(y + window.innerHeight);
    setActive(seg);
    composePlaces(y + window.innerHeight, window.innerHeight);
    refreshReading();
    fill.style.transform = `scaleX(${Math.min(Math.max((y - top) / height, 0), 1).toFixed(4)})`;
    if (driving) return;
    if (!still) return chase(time);
    // Images fixes : une image par passage (son milieu), changée au passage suivant.
    if (seg !== stillSeg) {
      stillSeg = seg;
      shown.time = (seg.from + seg.to) / 2;
      seek();
    }
  }

  /* ── Visite automatique : elle se déroule seule, sans défilement ──
   * Dans les lieux, la vidéo joue normalement (un peu ralentie pour laisser lire) et la page suit l'image : textes
   * et photos de chaque lieu arrivent au bon moment. Dans les passages de lecture (médecin, centre, avis, accès),
   * la vidéo s'arrête et la page avance doucement, au rythme de lecture. Elle démarre seule quelques secondes après
   * l'arrivée ; un geste du visiteur (molette, glissé, clavier, clic sur un lien) la met en pause, le bouton la
   * reprend. Pas de lecture automatique si le visiteur a demandé moins d'animations ou l'économie de données. */
  function setupAuto() {
    const btn = $('[data-film-auto]');
    const label = $('[data-film-auto-text]');
    if (!btn || still) return;
    const PLACE_RATE = 0.85; //    vitesse de la vidéo dans les lieux
    const ARRIVAL_S = 3.2; //      durée de l'entrée (l'arrivée s'efface)
    const READ_S_PER_SCREEN = 7; // passages de lecture : secondes par hauteur d'écran
    let on = false;
    let ended = false;
    let raf = 0;
    let last = 0;
    let pos = window.scrollY;
    let from = 0; // instant de la vidéo au début du lieu en cours
    const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
    const go = (y) => {
      pos = Math.min(Math.max(y, 0), maxScroll());
      window.scrollTo({ top: Math.round(pos), behavior: 'instant' });
    };
    const refAt = (time) => {
      for (const s of segs) {
        if (s.bottom - s.top < 1) continue;
        if (time < s.to) return s.top + ((s.bottom - s.top) * Math.max(time - s.from, 0)) / (s.to - s.from || 1);
      }
      return segs[segs.length - 1].bottom;
    };
    const setLabel = () => {
      const text = on ? t.pause : ended ? t.replay : window.scrollY > 4 ? t.resume : t.play;
      label.textContent = text ?? '';
      btn.classList.toggle('is-playing', on);
    };
    function drive(seg) {
      driving = true;
      if (gsap) gsap.killTweensOf(shown);
      const { time } = locate(window.scrollY + window.innerHeight);
      from = time;
      if (Math.abs(video.currentTime - time) > 0.2) video.currentTime = time;
      video.playbackRate = PLACE_RATE;
      video.play().catch(() => stop());
      setActive(seg);
    }
    function park() {
      if (!driving) return;
      driving = false;
      video.pause();
      shown.time = video.currentTime;
    }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - (last || now)) / 1000, 0.1);
      last = now;
      const vh = window.innerHeight;
      const ref = window.scrollY + vh;
      const { seg } = locate(ref);
      if (window.scrollY >= maxScroll() - 1 && (!driving || video.ended)) return finish();
      if (seg === segs[0] || seg.read) {
        // Arrivée et passages de lecture : la page avance, la vidéo suit (ou reste posée).
        park();
        const span = seg.bottom - seg.top;
        const speed = seg === segs[0] ? span / ARRIVAL_S : vh / READ_S_PER_SCREEN;
        go(Math.max(pos, window.scrollY) + speed * dt);
        return;
      }
      // Lieux : la vidéo joue, la page suit l'image.
      if (!driving) drive(seg);
      if (video.ended) return finish();
      // Le navigateur a perdu la position (reprise du chargement depuis le début) : on y retourne.
      if (!video.seeking && video.readyState >= 1 && video.currentTime < from - 0.5) video.currentTime = from;
      // La page n'avance qu'avec l'image (pendant un chargement, elle attend) et ne recule jamais.
      const time = video.seeking || video.readyState < 2 ? from : Math.max(video.currentTime, from);
      go(Math.max(refAt(time) - vh, pos));
    }
    function start() {
      if (on || failed) return;
      if (ended) {
        ended = false;
        go(0);
      }
      on = true;
      startBuffering();
      pos = window.scrollY;
      last = 0;
      root.classList.add('is-auto');
      document.documentElement.classList.add('film-auto'); // pas de défilement « doux » pendant la visite automatique
      raf = requestAnimationFrame(frame);
      setLabel();
    }
    function stop() {
      if (!on) return;
      on = false;
      cancelAnimationFrame(raf);
      park();
      root.classList.remove('is-auto');
      document.documentElement.classList.remove('film-auto');
      update();
      setLabel();
    }
    function finish() {
      stop();
      ended = true;
      setLabel();
    }
    btn.hidden = false;
    btn.addEventListener('click', () => (on ? stop() : start()));
    // Le visiteur reprend la main : la visite se met en pause.
    const userScroll = () => on && stop();
    window.addEventListener('wheel', userScroll, { passive: true });
    window.addEventListener('touchmove', userScroll, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key) && !btn.contains(e.target)) userScroll();
    });
    document.addEventListener('pointerdown', (e) => {
      if (on && !btn.contains(e.target) && e.target.closest?.('a, button, summary, input, select, textarea')) stop();
    });
    document.addEventListener('visibilitychange', () => document.hidden && stop());
    window.addEventListener('scroll', () => !on && !driving && setLabel(), { passive: true });

    // Démarrage tout seul, depuis le haut de la page uniquement (pas si l'on arrive sur un chapitre précis).
    if (window.scrollY < 4 && !location.hash) {
      for (const el of root.querySelectorAll('[data-film-hint]')) el.textContent = t.autoHint ?? el.textContent;
      setTimeout(() => window.scrollY < 4 && !document.hidden && !failed && start(), 2600);
    }
    setLabel();
  }

  /* ── Défilement : GSAP ScrollTrigger (ou, s'il n'a pas pu être chargé, un simple écouteur) ── */
  let gsap = null;
  let ScrollTrigger = null;
  try {
    ({ gsap, ScrollTrigger } = await loadGsap());
    gsap.registerPlugin(ScrollTrigger);
  } catch {
    gsap = null;
  }
  if (failed) return;

  let refreshTimer;
  const resized = new ResizeObserver(() => {
    // Le contenu a changé de hauteur (avis Google chargés, fiche d'examen dépliée, rotation de l'écran).
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => (ScrollTrigger ? ScrollTrigger.refresh() : (measure(), update())), 150);
  });

  if (!gsap) {
    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        update();
      });
    };
    const onResize = () => (measure(), update());
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    resized.observe($('.world__flow'));
    teardown = () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      resized.disconnect();
    };
    measure();
    update();
    setupAuto();
    return;
  }

  // La position affichée rattrape la cible en douceur : un grand saut de défilement devient un déplacement fluide.
  chase = gsap.quickTo(shown, 'time', { duration: 0.5, ease: 'power3.out', onUpdate: seek });

  const triggers = [
    ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: update,
      onRefresh: () => (measure(), update()),
    }),
  ];

  // Changement de scène : bref fondu et ligne de balayage.
  const scanTravel = 100 / 0.22 + 10;
  pulse = (forward) => {
    if (still) return gsap.fromTo(flash, { opacity: 0.5 }, { opacity: 0, duration: 0.6, ease: 'power2.out', overwrite: true });
    const ltr = forward !== rtl;
    gsap.fromTo(flash, { opacity: 0.3 }, { opacity: 0, duration: 0.8, ease: 'power2.out', overwrite: true });
    gsap.fromTo(
      scan,
      { xPercent: ltr ? -100 : scanTravel - 100, opacity: 1, scaleX: ltr ? 1 : -1 },
      { xPercent: ltr ? scanTravel - 100 : -100, opacity: 0, duration: 1, ease: 'power2.inOut', overwrite: true },
    );
  };

  const animated = [flash, scan];
  if (!reducedMotion()) {
    // L'arrivée : le nom et la phrase d'accueil s'effacent à mesure que l'on entre.
    // Le panneau glisse hors de l'écran (style « panel ») ; les cartes s'envolent l'une après l'autre (« mosaic »).
    if (intro) {
      const wide = window.matchMedia('(min-width: 960px) and (min-aspect-ratio: 4/5)').matches;
      const style = wide ? root.dataset.hero : 'cinema';
      const tl = gsap.timeline({
        scrollTrigger: { trigger: intro.closest('.act'), start: 'top top', end: 'bottom bottom', scrub: 0.4 },
      });
      if (root.dataset.hero === 'photo') {
        // Une seule photo de l'accueil : elle grandit légèrement et s'efface, la vidéo prend le relais.
        const frame = $('[data-arrival-frame]');
        const hint = $('.arrival__entry-hint');
        animated.push(frame, hint);
        tl.fromTo(frame, { autoAlpha: 1, scale: 1 }, { autoAlpha: 0, scale: 1.12, ease: 'power1.in', duration: 1 }, 0)
          .fromTo(hint, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.3, ease: 'none' }, 0);
      } else if (style === 'panel') {
        const panel = $('[data-arrival-panel]');
        const enter = $('.arrival__enter');
        animated.push(panel, enter);
        tl.fromTo(panel, { xPercent: 0 }, { xPercent: rtl ? 104 : -104, ease: 'power2.in', duration: 1 }, 0)
          .fromTo(enter, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.35, ease: 'none' }, 0);
      } else if (style === 'mosaic') {
        const main = $('[data-arrival-main]');
        const cards = [...root.querySelectorAll('.arrival .fact')];
        animated.push(main, ...cards, intro);
        tl.fromTo(main, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -50, ease: 'power1.in', duration: 0.7 }, 0)
          .fromTo(cards, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -140, ease: 'power2.in', duration: 0.55, stagger: 0.07 }, 0)
          .fromTo(intro, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.3, ease: 'none' }, 0.7);
      } else {
        animated.push(intro);
        tl.fromTo(intro, { autoAlpha: 1, yPercent: 0 }, { autoAlpha: 0, yPercent: -6, ease: 'power1.in', duration: 1 }, 0);
      }
      triggers.push(tl.scrollTrigger);
    }
    // Compositions qui apparaissent élément par élément : la présentation du médecin, la fin.
    const rise = (group, trigger, start, end, onToggle) => {
      const items = [...group.querySelectorAll('[data-rise]')];
      if (!items.length) return;
      animated.push(...items);
      gsap.set(items, { autoAlpha: 0, y: 28 });
      const tl = gsap.timeline({ paused: true }).to(items, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.11 });
      triggers.push(
        ScrollTrigger.create({
          trigger,
          start,
          end,
          onToggle: (self) => {
            if (self.isActive) tl.timeScale(1).play();
            else tl.timeScale(2.2).reverse();
            onToggle?.(self.isActive);
          },
        }),
      );
    };
    const pin = $('[data-film-pin]');
    if (pin) {
      pinManaged = pin;
      // Le médecin : la vidéo de son bureau reste à l'écran, assombrie, pendant que sa présentation se compose.
      rise(pin, pin, 'top 42%', 'bottom 96%', (on) => {
        pinned = on;
        refreshReading();
      });
    }
    const end = $('[data-film-end]');
    if (end) rise(end, end.closest('[data-seg]'), 'top 45%', 'bottom top');
  }

  resized.observe($('.world__flow'));
  teardown = () => {
    resized.disconnect();
    for (const tr of triggers) tr?.kill();
    gsap.killTweensOf([shown, ...animated]);
    gsap.set(animated, { clearProps: 'all' });
  };
  measure();
  update();
  setupAuto();
}

/** GSAP et ScrollTrigger : chargés uniquement sur la page de la visite, depuis notre propre domaine. */
let gsapPromise;
function loadGsap() {
  gsapPromise ??= (async () => {
    const load = (file) =>
      new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = new URL(`../vendor/${file}`, import.meta.url).href;
        s.onload = resolve;
        s.onerror = () => reject(new Error(`chargement impossible : ${file}`));
        document.head.append(s);
      });
    if (!window.gsap) await load('gsap.min.js');
    if (!window.ScrollTrigger) await load('ScrollTrigger.min.js');
    if (!window.gsap || !window.ScrollTrigger) throw new Error('GSAP indisponible');
    return { gsap: window.gsap, ScrollTrigger: window.ScrollTrigger };
  })();
  return gsapPromise;
}
