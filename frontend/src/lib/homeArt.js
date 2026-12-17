import { html, raw } from './html.js';

/**
 * Éléments graphiques de l'accueil (décoratifs, aria-hidden).
 * Les visuels « imagerie » (vignettes, hologramme, calendrier, plante) sont des images tirées de la maquette,
 * dans frontend/public/images/maquette/ ; les formes (voile vert en S, silhouette de Fès) sont vectorielles.
 * Couleurs en CSS : aucun attribut style, compatible avec la CSP.
 */

const svg = (viewBox, body, cls = '', ratio = '') =>
  raw(`<svg class="${cls}" viewBox="${viewBox}"${ratio ? ` preserveAspectRatio="${ratio}"` : ''} fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`);

/** Image de la maquette (décorative), avec sa version double définition (agrandie par IA) pour les écrans Retina. */
export const mock = (name, w, h, cls = '') =>
  html`<img class="${cls}" src="/images/maquette/${name}.webp" srcset="/images/maquette/${name}.webp 1x, /images/maquette/${name}@2x.webp 2x" width="${w}" height="${h}" alt="" loading="eager" decoding="async">`;

/**
 * Voile vert forêt au bord courbe en S, avec son reflet vitré (repère : maquette 1672 × 941).
 * Le voile se prolonge à gauche du cadre (x négatifs) : sur un écran plus large que 16:9, il va jusqu'au bord.
 */
export function heroVeil() {
  return svg(
    '0 0 1672 941',
    `<defs>
       <linearGradient id="veil-g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="748" y2="246">
         <stop offset="0" stop-color="#0f2419" stop-opacity="0.97"/>
         <stop offset="0.6" stop-color="#1a3326" stop-opacity="0.9"/>
         <stop offset="1" stop-color="#2a4232" stop-opacity="0.78"/>
       </linearGradient>
       <linearGradient id="ribbon-g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="580">
         <stop offset="0" stop-color="#fff" stop-opacity="0.05"/>
         <stop offset="0.35" stop-color="#fff" stop-opacity="0.32"/>
         <stop offset="1" stop-color="#fff" stop-opacity="0.04"/>
       </linearGradient>
     </defs>
     <path class="veil__shape" fill="url(#veil-g)" d="M-3000 0 H478 C610 60 750 190 748 318 C746 440 660 500 490 548 C320 590 130 604 0 614 H-3000 Z"/>
     <path class="veil__ribbon" fill="url(#ribbon-g)" d="M478 0 H540 C700 70 822 210 812 336 C802 460 680 530 500 580 C600 530 724 460 734 336 C744 210 640 70 478 0 Z"/>
     <path class="veil__edge" d="M520 0 C680 70 792 210 780 336 C768 460 650 530 470 570"/>`,
    'veil',
    'none',
  );
}

/** Silhouette de la médina de Fès (porte, minarets, coupoles), au trait. */
export function fezSkyline() {
  return svg(
    '0 0 300 90',
    `<path d="M0 86 H300"/>
     <path d="M14 86 V40 h14 V86"/><path d="M12 40 h18 M15 40 v-6 h12 v6 M21 34 v-8 M18 26 h6"/><path d="M17 50 h8 M17 62 h8"/>
     <path d="M44 86 V58 h30 V86"/><path d="M50 58 v-5 h4 v5 M58 58 v-5 h4 v5 M66 58 v-5 h4 v5"/>
     <path d="M80 86 V46 h86 V86"/><path d="M80 46 v-6 h6 v6 M92 46 v-6 h6 v6 M104 46 v-6 h6 v6 M116 46 v-6 h6 v6 M128 46 v-6 h6 v6 M140 46 v-6 h6 v6 M152 46 v-6 h6 v6"/>
     <path d="M96 86 V70 a14 14 0 0 1 28 0 V86"/><path d="M98 86 V70 a12 16 0 0 1 24 0"/><path d="M134 86 V74 a8 8 0 0 1 16 0 V86"/>
     <path d="M178 86 V30 h12 V86"/><path d="M176 30 h16 M179 30 v-6 h10 v6 M184 24 v-8"/><circle cx="184" cy="14" r="2"/><path d="M180 44 h8 M180 58 h8"/>
     <path d="M200 86 v-16 a16 16 0 0 1 32 0 v16"/><path d="M216 54 v-5"/>
     <path d="M240 86 V62 h24 V86 M246 70 h4 v6 h-4z M256 70 h4 v6 h-4z"/><path d="M270 86 V52 h10 V86 M268 52 h14"/>`,
    'art-skyline',
  );
}
