/**
 * Gabarits HTML sans dépendance : html`…` échappe AUTOMATIQUEMENT toute valeur interpolée
 * (protection XSS). Seul un fragment produit par html`` ou raw() est inséré tel quel.
 */
class Raw {
  constructor(value) {
    this.value = value;
  }
  toString() {
    return this.value;
  }
}

export const raw = (s) => new Raw(String(s));

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

function render(value) {
  if (value === null || value === undefined || value === false) return '';
  if (value instanceof Raw) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  return escape(value);
}

export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += render(values[i]) + strings[i + 1];
  return new Raw(out);
}

/** Remplace {cle} dans une chaîne traduite. */
export const fmt = (str, vars = {}) => String(str).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

/** Accès à une clé « a.b.c » d'un dictionnaire. */
export const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

/** Texte multiligne → paragraphes / sauts de ligne échappés. */
export const lines = (s) => raw(escape(s).replace(/\n/g, '<br>'));
