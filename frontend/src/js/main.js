import { reducedMotion } from './util.js';
import { initTour } from './tour.js';
import { initBooking } from './booking.js';
import { initFilm } from './film.js';
import { initRating, initReviews } from './reviews.js';

document.documentElement.classList.add('js');

/* ── En-tête : opaque après le premier défilement ── */
function initHeader() {
  const header = document.querySelector('[data-header]');
  if (!header) return;
  // Au-dessus de la visite filmée, l'en-tête reste transparent (comme sur une photo d'ouverture).
  const film = document.querySelector('[data-film]');
  const update = () =>
    header.classList.toggle('is-scrolled', window.scrollY > 24 && !(film && film.getBoundingClientRect().bottom > header.offsetHeight));
  update();
  window.addEventListener('scroll', update, { passive: true });
}

/* ── Menu mobile ── */
function initMenu() {
  const burger = document.querySelector('[data-burger]');
  const menu = document.querySelector('[data-mobile-menu]');
  if (!burger || !menu) return;
  const set = (open) => {
    burger.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    document.documentElement.classList.toggle('menu-open', open);
    if (open) menu.querySelector('a, button')?.focus();
  };
  burger.addEventListener('click', () => set(burger.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a, [data-book]')) set(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      set(false);
      burger.focus();
    }
  });
  window.matchMedia('(min-width: 1100px)').addEventListener('change', (e) => e.matches && set(false));
}

/* ── Apparitions au défilement, en cascade pour les éléments voisins ── */
function initReveal() {
  const items = [...document.querySelectorAll('[data-reveal]')];
  if (!('IntersectionObserver' in window) || reducedMotion()) {
    items.forEach((n) => n.classList.add('is-in'));
    return;
  }
  const siblings = new Map();
  for (const n of items) {
    const i = siblings.get(n.parentElement) ?? 0;
    siblings.set(n.parentElement, i + 1);
    if (i) n.style.setProperty('--reveal-delay', `${Math.min(i, 5) * 90}ms`);
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  items.forEach((n) => io.observe(n));
  // Le dialogue de discussion WhatsApp (aperçu) s'anime à son entrée.
  document.querySelectorAll('.chat').forEach((n) => io.observe(n));
}

/* ── Choix de langue mémorisé (cookie fonctionnel, lu par le serveur sur « / ») ── */
function initLang() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-lang]');
    if (!a) return;
    document.cookie = `lang=${a.dataset.lang}; path=/; max-age=31536000; samesite=lax`;
  });
}

/* ── Bouton flottant « Rendez-vous » : visible après le premier écran ── */
function initFab() {
  const fab = document.querySelector('[data-fab]');
  if (!fab) return;
  const footer = document.querySelector('.site-footer');
  let footerVisible = false;
  if (footer && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      footerVisible = e.isIntersecting;
      update();
    }).observe(footer);
  }
  const threshold = () => (document.body.classList.contains('has-hero') ? window.innerHeight * 0.7 : 280);
  function update() {
    fab.classList.toggle('is-visible', window.scrollY > threshold() && !footerVisible);
  }
  update();
  window.addEventListener('scroll', update, { passive: true });
}

/* ── Parallaxe légère (visuel d'accueil + cadres marqués data-parallax) ── */
function initParallax() {
  if (reducedMotion()) return;
  const heroMedia = document.querySelector('.hero__media');
  const frames = [...document.querySelectorAll('[data-parallax] > img')];
  if (!heroMedia && !frames.length) return;
  frames.forEach((img) => (img.style.scale = '1.12'));
  let ticking = false;
  const run = () => {
    ticking = false;
    const vh = window.innerHeight;
    if (heroMedia && window.scrollY < vh * 1.2) heroMedia.style.transform = `translate3d(0, ${window.scrollY * 0.28}px, 0)`;
    for (const img of frames) {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      const p = (r.top + r.height / 2 - vh / 2) / vh; // -0.5 … 0.5 environ
      img.style.translate = `0 ${(-p * 40).toFixed(1)}px`;
    }
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(run);
      }
    },
    { passive: true },
  );
  run();
}

/* ── Sommaire des pages examen : section courante ── */
function initToc() {
  const links = [...document.querySelectorAll('.article__toc a')];
  if (!links.length || !('IntersectionObserver' in window)) return;
  const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        links.forEach((a) => a.classList.remove('is-current'));
        byId.get(e.target.id)?.classList.add('is-current');
      }
    },
    { rootMargin: '-30% 0px -60% 0px' },
  );
  byId.forEach((_a, id) => {
    const section = document.getElementById(id);
    if (section) io.observe(section);
  });
}

initHeader();
initMenu();
initReveal();
initLang();
initFab();
initParallax();
initToc();
initTour();
initFilm().catch(() => {});
initReviews();
initRating();
initBooking();
