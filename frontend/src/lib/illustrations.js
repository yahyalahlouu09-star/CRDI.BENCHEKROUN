import { html, raw } from './html.js';

/**
 * Illustrations des examens qui n'ont pas encore de photo (center.config.js : `photo: null`).
 * Dessin au trait sur un fond menthe, avec les rayons du logo en arrière-plan. Dès qu'une photo est
 * renseignée pour l'examen, elle remplace l'illustration sans autre changement.
 * Couleurs en CSS (.exam-art …) : aucun attribut style, compatible avec la CSP.
 */

/** Rayons du logo : éventail de traits autour du centre du dessin, en filigrane. */
const RAYS = Array.from({ length: 24 }, (_, i) => {
  const a = ((i * 15 - 90) * Math.PI) / 180;
  const r0 = 62;
  const r1 = r0 + (i % 2 ? 10 : 18);
  const p = (r) => `${(120 + Math.cos(a) * r).toFixed(1)} ${(80 + Math.sin(a) * r).toFixed(1)}`;
  return `<path d="M${p(r0)} L${p(r1)}"/>`;
}).join('');

const ART = {
  // Échographie : sonde convexe, câble, et ondes qui partent de la tête de sonde.
  us: `
    <g class="exam-art__waves">
      <path d="M100 104 a28 22 0 0 0 40 0"/>
      <path d="M90 114 a40 30 0 0 0 60 0"/>
      <path d="M80 124 a52 38 0 0 0 80 0"/>
    </g>
    <g class="exam-art__line">
      <path class="exam-art__fill" d="M100 92 q20 10 40 0 l-7 -44 a13 13 0 0 0 -26 0 z"/>
      <path d="M106 62 h28"/>
      <path d="M120 35 c0 -16 26 -14 30 -32"/>
    </g>`,
  // FibroScan : silhouette du foie, sonde posée sur le côté et onde de mesure qui le traverse.
  fibroscan: `
    <g class="exam-art__line">
      <path class="exam-art__fill" d="M84 54 c20 -18 92 -22 118 -4 c8 6 6 20 -4 26 c-22 14 -50 34 -76 40 c-20 4 -44 -6 -50 -24 c-4 -14 2 -30 12 -38 z"/>
      <path d="M150 58 c-8 16 -10 32 -6 50"/>
    </g>
    <g class="exam-art__waves">
      <path d="M100 82 q8 -10 16 0 t16 0 t16 0 t16 0 t16 0"/>
    </g>
    <g class="exam-art__line">
      <rect class="exam-art__fill" x="50" y="70" width="34" height="18" rx="9"/>
      <path d="M50 79 c-18 0 -22 -24 -40 -26"/>
    </g>`,
};

/** Illustration d'un examen (ou un pictogramme générique si aucun dessin n'existe pour lui). */
export function examArt(id, { cls = '' } = {}) {
  const art = ART[id] || '<g class="exam-art__line"><circle cx="120" cy="80" r="40"/><path d="M96 66h48M90 80h60M96 94h48"/></g>';
  return html`<span class="exam-art ${cls}" aria-hidden="true"><svg viewBox="0 0 240 160" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round"><g class="exam-art__rays">${raw(RAYS)}</g>${raw(art)}</svg></span>`;
}
