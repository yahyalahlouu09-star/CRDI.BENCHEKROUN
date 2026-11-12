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
export function logoMark({ size = 36 } = {}) {
  const bars = [
    ['M30.9 18.8L28.3 8.3', '#9fd8b0'],
    ['M27.4 20.3L22.4 10.7', '#86cc9c'],
    ['M24.4 22.6L17.2 14.5', '#6dbf88'],
    ['M22.2 25.7L13.2 19.6', '#4fae6f'],
    ['M20.7 29.2L10.5 25.4', '#36975a'],
    ['M20.2 33L9.4 31.6', '#25804a'],
    ['M20.7 36.8L10 38', '#1d6a3e'],
    ['M22.2 40.3L12.2 44.2', '#1d5c3a'],
    ['M24.4 43.4L15.8 49.6', '#1d6a3e'],
    ['M27.4 45.7L20.5 54', '#25804a'],
    ['M30.9 47.2L26.1 56.8', '#36975a'],
  ];
  return raw(
    `<svg class="logo-mark" width="${Math.round((size * 30) / 54)}" height="${size}" viewBox="6 6 30 54" aria-hidden="true" focusable="false"><g stroke-linecap="round" stroke-width="3.4">${bars
      .map(([d, c]) => `<path d="${d}" stroke="${c}"/>`)
      .join('')}</g></svg>`,
  );
}
