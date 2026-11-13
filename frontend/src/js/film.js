import { data, fmt, reducedMotion } from './util.js';

/**
 * Visite filmée du centre : la vidéo réelle de l'intérieur du centre, pilotée par le défilement.
 *
 * La section s'ouvre sur l'écran d'accueil du site. Deux modes :
 *  - « scroll » : la section mesure N hauteurs d'écran et son contenu reste épinglé. Sur les premiers tours de
 *    molette, la photo de l'accueil s'approche puis s'efface sur la vidéo ; ensuite, la position de la vidéo suit
 *    le défilement (remonter la page rembobine). GSAP ScrollTrigger mesure la progression et anime ces
 *    mouvements de « caméra » ; la position affichée rattrape la cible en douceur, et on n'envoie jamais une
 *    nouvelle recherche tant que la précédente n'est pas terminée : pas d'embouteillage, même sur une connexion
 *    lente.
 *  - « play » : lecteur avec chapitres et textes synchronisés sur la lecture. Utilisé si le visiteur a demandé
 *    moins d'animations ou l'économie de données, si `film.mobile` vaut 'play' sur un petit écran, si GSAP n'a
 *    pas pu être chargé — et automatiquement quand l'appareil n'arrive pas à suivre en mode « scroll »
 *    (recherches dans la vidéo trop lentes, mesurées en continu).
 *
 * Chargement : seules les métadonnées (durée, dimensions) sont chargées d'abord. La mise en mémoire de la
 * vidéo ne commence qu'à la première intention du visiteur (défilement, lecture, chapitre) ou, à défaut,
 * quelques secondes après le chargement complet de la page.
 *
 * La vidéo est un fichier MP4 servi par le site (élément <video> natif) : un lecteur YouTube intégré ne permet
 * pas ce pilotage image par image.
 */

/* Découpage du parcours (part du défilement de la section) : l'accueil s'efface, puis la vidéo se déroule. */
const HERO_OUT = 0.076; // l'écran d'accueil a disparu
const VIDEO_FROM = 0.06; // la vidéo commence à avancer
const VIDEO_TO = 0.965; // dernière image ; ensuite, fondu vers la suite de la page
const clamp01 = (n) => Math.min(Math.max(n, 0), 1);

export async function initFilm() {
  const root = document.querySelector('[data-film]');
  if (!root) return;

  const $ = (sel) => root.querySelector(sel);
  const video = $('[data-film-video]');
  const t = data.film ?? {};
  const scenes = JSON.parse(root.dataset.scenes || '[]');
  const captions = [...root.querySelectorAll('[data-film-caption]')];
  const captionsEl = $('[data-film-captions]');
  const hud = $('[data-film-hud]');
  const fill = $('[data-film-fill]');
  const bufferedEl = $('[data-film-buffered]');
  const ticksEl = $('[data-film-ticks]');
  const toggle = $('[data-film-toggle]');
  const startLinks = [...root.querySelectorAll('[data-film-play]')];
  const statusText = $('[data-film-status-text]');
  const hero = $('[data-film-hero]');
  const heroMedia = $('[data-film-hero-media]');
  const heroText = $('[data-film-hero-text]');
  const stage = $('[data-film-stage]');
  const screen = $('[data-film-screen]');
  const flash = $('[data-film-flash]');
  const scan = $('[data-film-scan]');
  const ambient = $('[data-film-ambient]');
  const poster = $('.film__poster');

  const mq = (q) => window.matchMedia(q).matches;
  const small = mq('(max-width: 959px)');
  const touch = mq('(hover: none), (pointer: coarse)');
  const portrait = window.matchMedia('(max-aspect-ratio: 4/5)'); // la vidéo occupe alors le haut de l'écran (film.css)
  const rtl = document.documentElement.dir === 'rtl';
  const saveData = Boolean(navigator.connection?.saveData);
  let mode = reducedMotion() || saveData || ((small || touch) && root.dataset.mobileMode !== 'scroll') ? 'play' : 'scroll';

  video.controls = false;
  root.style.setProperty('--film-screens', root.dataset.screens || '6');
  hud.hidden = false;

  /* ── État : chargement, erreur ── */
  let statusTimer;
  function setStatus(kind) {
    clearTimeout(statusTimer);
    if (kind === 'loading') {
      // Un court délai évite de faire clignoter l'indicateur pour une recherche quasi instantanée.
      statusTimer = setTimeout(() => {
        statusText.textContent = t.loading ?? '';
        root.classList.add('is-loading');
      }, 450);
    } else {
      root.classList.remove('is-loading');
      if (!root.classList.contains('is-error')) statusText.textContent = '';
    }
  }

  let failed = false;
  let teardown = () => {};
  function fail() {
    if (failed) return;
    failed = true;
    clearTimeout(statusTimer);
    teardown();
    // Retour à la version simple : écran d'accueil, image d'attente, message et liste des lieux de la visite.
    root.classList.remove('is-loading', 'film--scroll', 'film--play', 'is-started', 'is-playing', 'is-ending');
    root.classList.add('is-plain', 'is-error');
    statusText.textContent = t.error ?? '';
    hud.hidden = true;
  }

  // Format non pris en charge (H.264 dans un MP4) : inutile d'essayer.
  if (!video.canPlayType?.('video/mp4; codecs="avc1.42E01E"') && !video.canPlayType?.('video/mp4')) return fail();
  video.addEventListener('error', fail);
  // La vidéo commence à charger avant ce script : une erreur a pu survenir avant l'écoute ci-dessus.
  if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) return fail();

  // Version allégée pour les petits écrans (ne charge, là encore, que les métadonnées).
  if (small && root.dataset.srcMobile) video.src = root.dataset.srcMobile;

  /* ── Mise en mémoire de la vidéo, à la première intention ── */
  let buffering = false;
  function startBuffering() {
    if (buffering || failed) return;
    buffering = true;
    video.preload = 'auto';
    // Certains navigateurs ne chargent les images qu'une fois la lecture demandée : lecture puis pause immédiate.
    if (mode === 'scroll' && video.readyState < 2) {
      video.play().then(() => mode === 'scroll' && video.pause()).catch(() => {});
    }
  }
  window.addEventListener('scroll', startBuffering, { passive: true, once: true });
  root.addEventListener('pointerdown', startBuffering, { once: true });
  if (document.readyState === 'complete') setTimeout(startBuffering, 2500);
  else window.addEventListener('load', () => setTimeout(startBuffering, 2500), { once: true });

  video.addEventListener('progress', showBuffered);
  video.addEventListener('waiting', () => setStatus('loading'));
  video.addEventListener('seeking', () => setStatus('loading'));
  for (const ev of ['seeked', 'canplay', 'playing', 'pause']) video.addEventListener(ev, () => setStatus());
  // Première image disponible : elle remplace l'image d'attente (identique) en fondu.
  // (Elle peut déjà être là : le navigateur commence à charger la vidéo avant ce script.)
  if (video.readyState >= 2) root.classList.add('has-frame');
  else video.addEventListener('loadeddata', () => root.classList.add('has-frame'), { once: true });

  function showBuffered() {
    if (!duration || !video.buffered.length) return;
    // Plage en mémoire autour de la position courante.
    let end = 0;
    for (let i = 0; i < video.buffered.length; i++) {
      if (video.buffered.start(i) <= video.currentTime + 0.5) end = Math.max(end, video.buffered.end(i));
    }
    bufferedEl.style.transform = `scaleX(${Math.min(end / duration, 1)})`;
  }
  const isBuffered = (time) => {
    for (let i = 0; i < video.buffered.length; i++) {
      if (video.buffered.start(i) <= time && time <= video.buffered.end(i)) return true;
    }
    return false;
  };

  /* ── Halo (écran vertical) : l'image courante redessinée en 32 × 18 px sous la vidéo ── */
  const ambientCtx = ambient?.getContext('2d', { alpha: false }) ?? null;
  let lastPaint = 0;
  function paint(source = video) {
    if (!ambientCtx || !portrait.matches) return;
    const now = performance.now();
    if (source === video && now - lastPaint < 60) return; // 16 images/s suffisent à un halo
    lastPaint = now;
    try {
      ambientCtx.drawImage(source, 0, 0, ambient.width, ambient.height);
    } catch {
      /* image pas encore décodée : le halo reste sur la précédente */
    }
  }
  const paintPoster = () => video.readyState < 2 && poster?.complete && poster.naturalWidth && paint(poster);
  paintPoster();
  poster?.addEventListener('load', paintPoster, { once: true });
  for (const ev of ['loadeddata', 'seeked', 'timeupdate']) video.addEventListener(ev, () => video.readyState >= 2 && paint());
  portrait.addEventListener?.('change', () => (video.readyState >= 2 ? paint() : paintPoster()));

  /* ── Lieux de la visite ── */
  let duration = 0;
  let active = -1;
  let onSceneChange = () => {};
  const ticks = [];
  const sceneAt = (time) => {
    let i = 0;
    while (i + 1 < scenes.length && scenes[i + 1].at <= time + 0.05) i++;
    return i;
  };
  function showScene(i) {
    if (i === active) return;
    const previous = active;
    active = i;
    captions.forEach((c, k) => c.classList.toggle('is-active', k === i));
    ticks.forEach((b, k) => {
      b.classList.toggle('is-done', k < i);
      if (k === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    if (previous !== -1) onSceneChange(i, previous);
  }
  function hideScenes() {
    if (active === -1) return;
    active = -1;
    captions.forEach((c) => c.classList.remove('is-active'));
  }

  let goTo = () => {};
  function buildTicks() {
    ticksEl.replaceChildren(
      ...scenes.map((s, i) => {
        const li = document.createElement('li');
        li.style.setProperty('--at', String(Math.min(s.at / duration, 1)));
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'film__tick';
        btn.setAttribute('aria-label', fmt(t.goTo ?? '{name}', { name: s.name }));
        const label = document.createElement('span');
        label.className = 'film__tick-label';
        label.textContent = s.name;
        label.setAttribute('aria-hidden', 'true');
        btn.append(label);
        btn.addEventListener('click', () => goTo(i));
        li.append(btn);
        ticks.push(btn);
        return li;
      }),
    );
  }

  let onReady = () => {};
  function onMeta() {
    duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) return fail();
    // Un lieu placé après la fin de la vidéo (horodatages à régler) est ignoré plutôt que de casser la visite.
    while (scenes.length > 1 && scenes.at(-1).at >= duration) {
      scenes.pop();
      captions.pop()?.remove();
    }
    ticks.length = 0;
    buildTicks();
    root.classList.add('is-ready');
    onReady();
  }
  if (video.readyState >= 1) onMeta();
  else video.addEventListener('loadedmetadata', onMeta, { once: true });

  // « Commencer la visite » et « Défiler » (écran d'accueil) : l'action dépend du mode.
  let begin = () => {};
  for (const a of startLinks) {
    a.addEventListener('click', (e) => {
      if (failed) return; // version simple : le lien mène au lecteur vidéo
      e.preventDefault();
      begin();
    });
  }

  /* ════════════ Mode « play » : lecteur avec chapitres ════════════ */
  function setupPlay() {
    mode = 'play';
    root.classList.remove('film--scroll', 'is-ending');
    root.classList.add('film--play');
    toggle.hidden = false;
    const setToggle = () => {
      const paused = video.paused;
      toggle.setAttribute('aria-label', paused ? t.resume ?? '' : t.pause ?? '');
      toggle.classList.toggle('is-paused', paused);
    };
    function start() {
      startBuffering();
      root.classList.add('is-started', 'is-playing');
      video.play()?.catch(() => {
        // Lecture refusée par le navigateur : on rend la main au lecteur natif.
        video.controls = true;
      });
    }
    begin = start;
    toggle.onclick = () => (video.paused ? start() : video.pause());
    video.addEventListener('play', setToggle);
    video.addEventListener('pause', setToggle);
    video.addEventListener('ended', () => {
      root.classList.add('is-ended');
      setToggle();
    });
    video.addEventListener('timeupdate', () => {
      if (!duration || mode !== 'play') return;
      fill.style.transform = `scaleX(${video.currentTime / duration})`;
      if (root.classList.contains('is-started')) showScene(sceneAt(video.currentTime));
      showBuffered();
    });
    goTo = (i) => {
      video.currentTime = scenes[i].at;
      root.classList.remove('is-ended');
      if (video.paused) start();
      showScene(i);
    };
    setToggle();
  }

  if (mode === 'play') return setupPlay();

  /* ════════════ Mode « scroll » : la vidéo suit le défilement (GSAP ScrollTrigger) ════════════ */
  let gsap;
  let ScrollTrigger;
  try {
    ({ gsap, ScrollTrigger } = await loadGsap());
  } catch {
    return failed ? undefined : setupPlay();
  }
  if (failed) return;
  gsap.registerPlugin(ScrollTrigger);
  root.classList.add('film--scroll');

  const shown = { time: 0 }; // position affichée, qui rattrape la cible en douceur
  let progress = 0;
  let seekStart = 0;
  const seekSamples = [];
  let degraded = false;

  // La vidéo ne reçoit une nouvelle position que si la précédente recherche est terminée.
  function seek() {
    if (!duration || video.seeking) return;
    if (Math.abs(video.currentTime - shown.time) < 1 / 45) return;
    seekStart = isBuffered(shown.time) ? performance.now() : 0; // on ne mesure que le décodage, pas le réseau
    video.currentTime = shown.time;
  }
  function onSeeked() {
    if (mode !== 'scroll') return;
    if (seekStart) {
      seekSamples.push(performance.now() - seekStart);
      if (seekSamples.length > 16) seekSamples.shift();
      // Appareil qui n'arrive pas à suivre : recherches à plus de 220 ms en moyenne → lecteur classique.
      if (seekSamples.length >= 12 && seekSamples.reduce((a, b) => a + b, 0) / seekSamples.length > 220) return degrade();
    }
    showBuffered();
    seek();
  }
  video.addEventListener('seeked', onSeeked);

  const chase = gsap.quickTo(shown, 'time', {
    duration: 0.55,
    ease: 'power3.out',
    onUpdate() {
      seek();
      if (progress > VIDEO_FROM) showScene(sceneAt(shown.time));
    },
  });

  function update(p) {
    progress = p;
    root.classList.toggle('is-started', p > 0.045);
    root.classList.toggle('is-ending', p > 0.975);
    const v = clamp01((p - VIDEO_FROM) / (VIDEO_TO - VIDEO_FROM)); // part de la vidéo parcourue
    fill.style.transform = `scaleX(${v})`;
    if (!duration) return;
    chase(v * Math.max(duration - 0.05, 0));
    if (p <= VIDEO_FROM) hideScenes();
  }

  const trigger = ScrollTrigger.create({
    trigger: root,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => update(self.progress),
    onRefresh: (self) => update(self.progress),
  });
  onReady = () => update(trigger.progress);

  // « Caméra » : on s'approche de la photo de l'accueil, qui s'efface sur la vidéo (elle commence au même
  // endroit) ; la vidéo se pose ; à la toute fin, elle s'éloigne et laisse place à la suite de la page.
  const camera = gsap
    .timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.5 } })
    .to(heroText, { yPercent: -5, opacity: 0, duration: 0.04, ease: 'power1.in' }, 0)
    .to(heroMedia, { scale: 1.5, duration: HERO_OUT, ease: 'power2.in' }, 0)
    .to(heroMedia, { opacity: 0, duration: 0.04 }, HERO_OUT - 0.04)
    .set(hero, { visibility: 'hidden' }, HERO_OUT)
    .fromTo(stage, { scale: 1.12, opacity: 1 }, { scale: 1, opacity: 1, duration: 0.07, ease: 'power2.out' }, 0.025)
    .to(stage, { scale: 1.04, opacity: 0.1, duration: 0.03, ease: 'power1.in' }, 0.97);

  // Changement de lieu : bref fondu et ligne de balayage.
  const scanTravel = 100 / 0.22 + 10;
  onSceneChange = (i, previous) => {
    if (mode !== 'scroll' || Math.abs(i - previous) !== 1) return;
    const forward = (i > previous) !== rtl;
    gsap.fromTo(flash, { opacity: 0.4 }, { opacity: 0, duration: 0.7, ease: 'power2.out', overwrite: true });
    gsap.fromTo(
      scan,
      { xPercent: forward ? -100 : scanTravel - 100, opacity: 1, scaleX: forward ? 1 : -1 },
      { xPercent: forward ? scanTravel - 100 : -100, opacity: 0, duration: 0.9, ease: 'power2.inOut', overwrite: true },
    );
  };

  // Profondeur : au pointeur (ordinateur), l'image et les textes glissent légèrement en sens contraires.
  let removeParallax = () => {};
  if (!touch && !small) {
    const opts = { duration: 0.9, ease: 'power3.out' };
    const imgX = gsap.quickTo(screen, 'xPercent', opts);
    const imgY = gsap.quickTo(screen, 'yPercent', opts);
    const txtX = gsap.quickTo(captionsEl, 'x', opts);
    const txtY = gsap.quickTo(captionsEl, 'y', opts);
    const onMove = (e) => {
      if (progress <= 0 || progress >= 1 || portrait.matches) return;
      const dx = e.clientX / window.innerWidth - 0.5;
      const dy = e.clientY / window.innerHeight - 0.5;
      imgX(-dx * 1.6);
      imgY(-dy * 1.6);
      txtX(dx * 10);
      txtY(dy * 6);
    };
    root.addEventListener('pointermove', onMove, { passive: true });
    removeParallax = () => root.removeEventListener('pointermove', onMove);
  }

  const travel = () => root.offsetHeight - window.innerHeight;
  const topOf = () => root.getBoundingClientRect().top + window.scrollY;
  const scrollToProgress = (p) => window.scrollTo({ top: topOf() + p * travel(), behavior: 'smooth' });
  goTo = (i) => {
    startBuffering();
    // Juste après le début du lieu — et, pour le premier, une fois l'écran d'accueil effacé.
    const v = duration ? (scenes[i].at + 0.15) / duration : 0;
    scrollToProgress(Math.max(VIDEO_FROM + v * (VIDEO_TO - VIDEO_FROM), HERO_OUT + 0.008));
  };
  begin = () => goTo(0);

  teardown = () => {
    video.removeEventListener('seeked', onSeeked);
    camera.scrollTrigger?.kill();
    camera.kill();
    trigger.kill();
    removeParallax();
    const animated = [hero, heroMedia, heroText, stage, screen, captionsEl, flash, scan];
    gsap.killTweensOf([shown, ...animated]);
    gsap.set(animated, { clearProps: 'all' });
  };

  /* Bascule automatique vers le lecteur classique quand l'appareil ne suit pas. */
  function degrade() {
    if (degraded || failed) return;
    degraded = true;
    const resumeAt = shown.time;
    const rect = root.getBoundingClientRect();
    const inside = rect.top <= 0 && rect.bottom > 0;
    teardown();
    teardown = () => {};
    setupPlay();
    root.classList.add('is-started');
    // La section passe de N écrans à un seul : on replace le visiteur sur la visite, là où il en était.
    if (inside) window.scrollTo({ top: topOf(), behavior: 'auto' });
    ScrollTrigger.refresh();
    video.currentTime = resumeAt;
    showScene(sceneAt(resumeAt));
  }

  update(trigger.progress);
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
