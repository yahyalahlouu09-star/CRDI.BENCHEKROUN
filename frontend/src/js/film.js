import { data, fmt, reducedMotion } from './util.js';

/**
 * Visite filmée du centre : une vidéo continue pilotée par le défilement.
 *
 * Deux modes :
 *  - « scroll » (ordinateur) : la section mesure N hauteurs d'écran ; la vidéo reste fixe en plein écran et
 *    sa position suit le défilement (remonter la page rembobine). La position affichée rattrape la cible en
 *    douceur à chaque image (requestAnimationFrame), et on n'envoie jamais une nouvelle recherche tant que
 *    la précédente n'est pas terminée : pas d'embouteillage de requêtes, même sur une connexion lente.
 *  - « play » (téléphone, animations réduites, économie de données, ou réglage `film.mobile`) :
 *    lecteur classique plein écran, avec chapitres et textes synchronisés sur la lecture.
 *
 * Chargement : seules les métadonnées (durée, dimensions) sont chargées d'abord. La mise en mémoire de la
 * vidéo ne commence qu'à la première intention du visiteur (défilement, lecture, chapitre) ou, à défaut,
 * quelques secondes après le chargement complet de la page.
 */
export function initFilm() {
  const root = document.querySelector('[data-film]');
  if (!root) return;

  const $ = (sel) => root.querySelector(sel);
  const video = $('[data-film-video]');
  const t = data.film ?? {};
  const scenes = JSON.parse(root.dataset.scenes || '[]');
  const captions = [...root.querySelectorAll('[data-film-caption]')];
  const hud = $('[data-film-hud]');
  const fill = $('[data-film-fill]');
  const bufferedEl = $('[data-film-buffered]');
  const ticksEl = $('[data-film-ticks]');
  const toggle = $('[data-film-toggle]');
  const playBtn = $('[data-film-play]');
  const statusEl = $('[data-film-status]');
  const statusText = $('[data-film-status-text]');

  const mq = (q) => window.matchMedia(q).matches;
  const small = mq('(max-width: 959px)');
  const touch = mq('(hover: none), (pointer: coarse)');
  const saveData = Boolean(navigator.connection?.saveData);
  const mode = reducedMotion() || saveData || ((small || touch) && root.dataset.mobileMode !== 'scroll') ? 'play' : 'scroll';

  video.controls = false;
  root.classList.add('is-enhanced', `film--${mode}`);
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
      }, 280);
    } else {
      root.classList.remove('is-loading');
      if (!root.classList.contains('is-error')) statusText.textContent = '';
    }
  }

  let failed = false;
  function fail() {
    if (failed) return;
    failed = true;
    clearTimeout(statusTimer);
    // Retour à la version simple : image d'attente, titre, message et liste des étapes de la visite.
    root.classList.remove('is-enhanced', 'is-loading', 'film--scroll', 'film--play', 'is-started', 'is-playing');
    root.classList.add('is-error');
    statusText.textContent = t.error ?? '';
    hud.hidden = true;
    if (playBtn) playBtn.hidden = true;
  }

  // Format non pris en charge (H.264 dans un MP4) : inutile d'essayer.
  if (!video.canPlayType?.('video/mp4; codecs="avc1.42E01E"') && !video.canPlayType?.('video/mp4')) {
    fail();
    return;
  }
  video.addEventListener('error', fail);
  // La vidéo commence à charger avant ce script : une erreur a pu survenir avant l'écoute ci-dessus.
  if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
    fail();
    return;
  }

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
      video.play().then(() => video.pause()).catch(() => {});
    }
  }
  const intent = () => startBuffering();
  window.addEventListener('scroll', intent, { passive: true, once: true });
  root.addEventListener('pointerdown', intent, { once: true });
  if (document.readyState === 'complete') setTimeout(startBuffering, 2500);
  else window.addEventListener('load', () => setTimeout(startBuffering, 2500), { once: true });

  video.addEventListener('progress', showBuffered);
  video.addEventListener('waiting', () => setStatus('loading'));
  video.addEventListener('seeking', () => setStatus('loading'));
  for (const ev of ['seeked', 'canplay', 'playing', 'pause']) video.addEventListener(ev, () => setStatus());
  // Première image disponible : l'image d'attente s'efface en fondu.
  video.addEventListener('loadeddata', () => root.classList.add('has-frame'), { once: true });

  function showBuffered() {
    if (!duration || !video.buffered.length) return;
    // Plage en mémoire autour de la position courante.
    let end = 0;
    for (let i = 0; i < video.buffered.length; i++) {
      if (video.buffered.start(i) <= video.currentTime + 0.5) end = Math.max(end, video.buffered.end(i));
    }
    bufferedEl.style.transform = `scaleX(${Math.min(end / duration, 1)})`;
  }

  /* ── Moments de la visite ── */
  let duration = 0;
  let active = -1;
  const ticks = [];
  const sceneAt = (time) => {
    let i = 0;
    while (i + 1 < scenes.length && scenes[i + 1].at <= time + 0.05) i++;
    return i;
  };
  function showScene(i) {
    if (i === active) return;
    active = i;
    captions.forEach((c, k) => c.classList.toggle('is-active', k === i));
    ticks.forEach((b, k) => {
      b.classList.toggle('is-done', k < i);
      if (k === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
  }
  function hideScenes() {
    if (active === -1) return;
    active = -1;
    captions.forEach((c) => c.classList.remove('is-active'));
  }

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

  function onMeta() {
    duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) return fail();
    // Un moment placé après la fin de la vidéo (horodatages à régler) est ignoré plutôt que de casser la visite.
    while (scenes.length > 1 && scenes.at(-1).at >= duration) {
      scenes.pop();
      captions.pop()?.remove();
    }
    buildTicks();
    root.classList.add('is-ready');
    if (mode === 'scroll') schedule();
  }
  if (video.readyState >= 1) onMeta();
  else video.addEventListener('loadedmetadata', onMeta, { once: true });

  let goTo = () => {};
  let schedule = () => {};

  /* ════════════ Mode « scroll » : la vidéo suit le défilement ════════════ */
  if (mode === 'scroll') {
    let shown = 0;
    let queued = false;
    const travel = () => root.offsetHeight - window.innerHeight;
    const progress = () => {
      const total = travel();
      return total > 0 ? Math.min(Math.max(-root.getBoundingClientRect().top / total, 0), 1) : 0;
    };

    function frame() {
      queued = false;
      if (failed) return;
      const p = progress();
      root.style.setProperty('--p', p.toFixed(4));
      root.classList.toggle('is-started', p > 0.02);
      root.classList.toggle('is-ending', p > 0.97);
      if (!duration) return;

      const target = p * Math.max(duration - 0.04, 0);
      // Rattrapage progressif : un grand saut de défilement devient un mouvement de caméra fluide.
      shown += (target - shown) * 0.22;
      if (Math.abs(target - shown) < 0.008) shown = target;
      if (!video.seeking && Math.abs(video.currentTime - shown) > 0.015) {
        video.currentTime = shown;
      }
      fill.style.transform = `scaleX(${p})`;
      if (p > 0.02) showScene(sceneAt(shown));
      else hideScenes();
      if (shown !== target || video.seeking) schedule();
    }
    schedule = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(frame);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    video.addEventListener('seeked', () => {
      showBuffered();
      schedule();
    });

    goTo = (i) => {
      startBuffering();
      const top = root.getBoundingClientRect().top + window.scrollY;
      // Juste après le début du moment, et au-delà du titre d'ouverture pour le premier.
      const p = Math.max((scenes[i].at + 0.1) / duration, 0.03);
      window.scrollTo({ top: top + p * travel(), behavior: reducedMotion() ? 'auto' : 'smooth' });
    };
    schedule();
    return;
  }

  /* ════════════ Mode « play » : lecture classique avec chapitres ════════════ */
  playBtn.hidden = false;
  toggle.hidden = false;
  const setToggle = () => {
    const paused = video.paused;
    toggle.setAttribute('aria-label', paused ? t.resume ?? '' : t.pause ?? '');
    toggle.classList.toggle('is-paused', paused);
  };
  function start() {
    startBuffering();
    root.classList.add('is-started', 'is-playing');
    const p = video.play();
    p?.catch(() => {
      // Lecture refusée par le navigateur : on rend la main au lecteur natif.
      video.controls = true;
    });
  }
  playBtn.addEventListener('click', start);
  toggle.addEventListener('click', () => (video.paused ? start() : video.pause()));
  video.addEventListener('play', setToggle);
  video.addEventListener('pause', setToggle);
  video.addEventListener('ended', () => {
    root.classList.add('is-ended');
    setToggle();
  });
  video.addEventListener('timeupdate', () => {
    if (!duration) return;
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
