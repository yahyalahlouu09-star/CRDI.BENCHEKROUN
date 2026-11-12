import { data, fmt, reducedMotion } from './util.js';

/**
 * Visite immersive du centre.
 * Sans JS : chaque scène affiche sa propre photo (contenu complet et indexable).
 * Avec JS : les photos rejoignent une « scène » fixe ; le texte défile à côté (ou dessous sur mobile)
 * et chaque changement d'espace est révélé par un balayage lumineux, comme une acquisition d'imagerie.
 */
export function initTour() {
  const tour = document.querySelector('[data-tour]');
  if (!tour || !('IntersectionObserver' in window)) return;

  const stage = tour.querySelector('[data-stage]');
  const frame = tour.querySelector('[data-stage-frame]');
  const scan = tour.querySelector('[data-stage-scan]');
  const railEl = tour.querySelector('[data-rail]');
  const countEl = tour.querySelector('[data-stage-n]');
  const nameEl = tour.querySelector('[data-stage-name]');
  const scenes = [...tour.querySelectorAll('[data-scene]')];
  if (!scenes.length) return;

  // 1. Les figures rejoignent la scène fixe.
  const figures = scenes.map((scene, i) => {
    const fig = scene.querySelector('[data-figure]');
    fig.dataset.index = String(i);
    frame.append(fig);
    return fig;
  });
  stage.hidden = false;
  tour.classList.add('is-enhanced');

  // 2. Rail de progression (boutons accessibles).
  const rail = scenes.map((scene, i) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', fmt(data.tour?.goTo ?? '{name}', { name: scene.dataset.name }));
    btn.addEventListener('click', () => scene.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' }));
    li.append(btn);
    railEl.append(li);
    return btn;
  });

  // Les photos de la visite sont chargées dès que la section approche (transitions sans attente).
  new IntersectionObserver(
    ([e], obs) => {
      if (!e.isIntersecting) return;
      frame.querySelectorAll('img[loading="lazy"]').forEach((img) => (img.loading = 'eager'));
      obs.disconnect();
    },
    { rootMargin: '100% 0px' },
  ).observe(tour);

  let current = -1;
  let prevTimer;

  function activate(i, { instant = false } = {}) {
    if (i === current) return;
    const dir = i > current ? 'down' : 'up';
    const prev = figures[current];
    frame.dataset.dir = dir === 'up' ? 'up' : '';
    figures.forEach((f) => f.classList.remove('is-prev'));
    if (prev && !instant) prev.classList.add('is-prev');
    prev?.classList.remove('is-active');
    figures[i].classList.add('is-active');
    clearTimeout(prevTimer);
    prevTimer = setTimeout(() => prev?.classList.remove('is-prev'), 1200);

    if (!instant && !reducedMotion()) {
      scan.classList.remove('is-scanning');
      scan.dataset.dir = dir;
      void scan.offsetWidth; // relance l'animation
      scan.classList.add('is-scanning');
    }

    scenes.forEach((s, k) => s.classList.toggle('is-active', k === i));
    rail.forEach((b, k) => {
      b.classList.toggle('is-done', k < i);
      if (k === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    countEl.textContent = String(i + 1).padStart(2, '0');
    nameEl.textContent = scenes[i].dataset.name;
    closeHotspots();
    current = i;
    placeHotspots(figures[i]);
  }

  // 3. Scène active = celle qui traverse la bande de lecture de l'écran.
  const desktop = window.matchMedia('(min-width: 960px)');
  let io;
  function observe() {
    io?.disconnect();
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) activate(scenes.indexOf(e.target));
      },
      { rootMargin: desktop.matches ? '-48% 0px -48% 0px' : '-66% 0px -26% 0px' },
    );
    scenes.forEach((s) => io.observe(s));
  }
  observe();
  desktop.addEventListener('change', observe);
  activate(0, { instant: true });

  // 4. Repères positionnés sur l'image recadrée (object-fit: cover + point focal).
  function placeHotspots(fig) {
    const spots = fig.querySelectorAll('[data-hotspot]');
    if (!spots.length) return;
    const img = fig.querySelector('.scene__img');
    const bw = fig.clientWidth;
    const bh = fig.clientHeight;
    const nw = Number(img.getAttribute('width'));
    const nh = Number(img.getAttribute('height'));
    if (!bw || !bh || !nw || !nh) return;
    const scale = Math.max(bw / nw, bh / nh);
    const dw = nw * scale;
    const dh = nh * scale;
    const ox = (bw - dw) * (Number(img.dataset.fx) / 100);
    const oy = (bh - dh) * (Number(img.dataset.fy) / 100);
    spots.forEach((spot) => {
      const x = ox + (Number(spot.dataset.x) / 100) * dw;
      const y = oy + (Number(spot.dataset.y) / 100) * dh;
      spot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      spot.classList.toggle('is-out', x < 20 || x > bw - 20 || y < 20 || y > bh - 60);
      spot.classList.toggle('hotspot--flip', x > bw * 0.55);
      spot.classList.toggle('hotspot--up', y > bh * 0.55);
    });
  }
  new ResizeObserver(() => current >= 0 && placeHotspots(figures[current])).observe(frame);

  function closeHotspots(except) {
    frame.querySelectorAll('[data-hotspot]').forEach((spot) => {
      if (spot === except) return;
      spot.querySelector('.hotspot__dot').setAttribute('aria-expanded', 'false');
      spot.querySelector('.hotspot__card').hidden = true;
    });
  }
  frame.addEventListener('click', (e) => {
    const dot = e.target.closest('.hotspot__dot');
    if (!dot) return;
    const spot = dot.closest('[data-hotspot]');
    const open = dot.getAttribute('aria-expanded') !== 'true';
    closeHotspots(spot);
    dot.setAttribute('aria-expanded', String(open));
    spot.querySelector('.hotspot__card').hidden = !open;
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-hotspot]')) closeHotspots();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = frame.querySelector('.hotspot__dot[aria-expanded="true"]');
    if (open) {
      closeHotspots();
      open.focus();
    }
  });
}
