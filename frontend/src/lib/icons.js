import { raw } from './html.js';

/** Icônes SVG inline (trait 1.6 px, 24×24), décoratives par défaut (aria-hidden). */
const PATHS = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/>',
  clip: '<path d="M19 11.5l-7.1 7.1a4.5 4.5 0 0 1-6.4-6.4l7.6-7.6a3 3 0 0 1 4.2 4.2l-7.4 7.4a1.5 1.5 0 0 1-2.1-2.1l6.7-6.7"/>',
  doc: '<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5M8.5 12.5h7M8.5 16h5"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L17 7"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.4"/>',
  // Coupe d'imagerie : cercle et lignes de balayage (examens).
  scan: '<circle cx="12" cy="12" r="8.5"/><path d="M7 9.5h10M6 12h12M7 14.5h10"/>',
  chat: '<path d="M4.5 18.5V6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8z"/><path d="M8.5 9.5h7M8.5 12.5h4.5"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.9-3.8 3.9-6 7.5-6s6.6 2.2 7.5 6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4M8 13.5h2.5M13.5 13.5H16M8 17h2.5"/>',
  flag: '<path d="M5.5 21V4M5.5 4.5h11l-2 3.75 2 3.75h-11"/>',
  facebook: '<path d="M14.5 8.5h2.5V5h-2.5A3.5 3.5 0 0 0 11 8.5V11H8.5v3.5H11V21h3.5v-6.5H17l.5-3.5h-3V9a.5.5 0 0 1 .5-.5z"/>',
  youtube: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="4"/><path d="M10.2 9.3v5.4l4.6-2.7z" fill="currentColor"/>',
  home: '<path d="M4 11.5L12 4.5l8 7"/><path d="M6.5 10v9.5h4.25V14.5h2.5v5h4.25V10"/>',
  chevron: '<path d="M7 10l5 5 5-5"/>',
  diamond: '<path d="M7 4.5h10l3.5 5L12 20 3.5 9.5z"/><path d="M3.5 9.5h17M9.5 4.5L8 9.5l4 10.5 4-10.5-1.5-5"/>',
  users: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19.5c.7-3.4 3.2-5.3 6-5.3s5.3 1.9 6 5.3"/><circle cx="16.8" cy="9.3" r="2.6"/><path d="M16.5 14.3c2.3.2 4 1.8 4.5 4.6"/>',
  shield: '<path d="M12 3.5l7 2.8v5.2c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6.3z"/><path d="M8.8 12l2.3 2.3 4.2-4.6"/>',
  heart: '<path d="M12 19.5s-7.5-4.6-7.5-10A4.1 4.1 0 0 1 12 7.3a4.1 4.1 0 0 1 7.5 2.2c0 5.4-7.5 10-7.5 10z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  phone: '<path d="M5 4h3.5l1.6 4.2-2.2 1.4a11 11 0 0 0 6.5 6.5l1.4-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.6A1.5 1.5 0 0 1 5 4z"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="M4 7l8 6 8-6"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="1.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  sunset: '<path d="M4 18h16M7 14.5a5 5 0 0 1 10 0M12 4v3.5M4.9 8.4l1.8 1.3M19.1 8.4l-1.8 1.3"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  // Bulle de conversation avec combiné : pictogramme générique « WhatsApp / message ».
  whatsapp:
    '<path d="M4.2 19.8l1.1-3.9A8.5 8.5 0 1 1 8.4 19z"/><path d="M9.2 8.6c.2-.5.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .5-.1.6l-.5.6c-.1.1-.2.3 0 .5.6 1 1.4 1.8 2.4 2.4.2.1.4.1.5 0l.6-.7c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.3.4.5 0 .6-.3 1.4-1.1 1.7-.7.3-1.7.3-3.5-.6a9.4 9.4 0 0 1-3.5-3.5c-.8-1.5-.9-2.6-.4-3.7z" fill="currentColor" stroke="none"/>',
};

export function icon(name, { label, size = 20, cls = '' } = {}) {
  const a11y = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true" focusable="false"';
  return raw(
    `<svg class="icon icon--${name} ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${PATHS[name]}</svg>`,
  );
}

/** Marque du centre : l'éventail de traits de son logo (dégradé de verts). */
/**
 * Symbole officiel du centre (rayons en trois tons de vert + un trait vert vif), reconstruit en vectoriel
 * d'après le logo fourni. Chaque trait : couleur (d foncé, m moyen, l clair, a accent) puis x1,y1,x2,y2.
 * Le vert foncé suit --logo-dark : il passe en clair sur fond sombre (classe .brand--light, en-tête sur photo).
 */
const LOGO_W = 353;
const LOGO_H = 682;
const LOGO = 'a147,532,124,554 d344,154,343,190 d307,157,314,193 d272,167,286,201 d240,184,260,215 d211,207,237,233 d217,256,188,235 d203,282,170,267 d194,310,159,302 d155,339,190,339 d193,369,158,376 d201,397,168,411 d215,424,185,443 d234,447,208,472 d256,467,236,496 d282,481,268,513 d310,490,303,524 d340,494,340,528 l280,7,292,75 l345,37,345,70 l183,97,194,114 l105,98,153,147 l119,188,90,169 l77,285,43,278 l51,338,70,338 l75,391,7,404 l114,490,57,527 l188,566,149,622 l286,608,272,675 l339,614,339,647 m345,81,344,147 m294,85,306,150 m245,99,270,161 m200,123,236,178 m160,155,206,202 m182,231,127,194 m163,264,102,238 m151,301,87,287 m146,339,82,338 m150,377,86,389 m160,414,100,438 m179,448,124,483 m202,478,156,523 m231,503,195,556 m265,521,240,580 m302,533,288,596 m340,538,339,601';
const LOGO_COLORS = { d: 'var(--logo-dark, #2d493f)', m: '#588e71', l: '#a8d4b9', a: '#79b64e' };

export function logoMark({ size = 36 } = {}) {
  // Petites tailles : traits épaissis (même dessin), sinon ils tomberaient sous le pixel et le logo pâlirait.
  const stroke = size <= 56 ? 15.5 : 10.6;
  const paths = LOGO.split(' ')
    .map((seg) => {
      const [x1, y1, x2, y2] = seg.slice(1).split(',');
      return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${LOGO_COLORS[seg[0]]}"/>`;
    })
    .join('');
  return raw(
    `<svg class="logo-mark" width="${Math.round((size * LOGO_W) / LOGO_H)}" height="${size}" viewBox="0 0 ${LOGO_W} ${LOGO_H}" aria-hidden="true" focusable="false"><g fill="none" stroke-width="${stroke}">${paths}</g></svg>`,
  );
}
