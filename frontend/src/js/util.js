/** Données de la page, injectées au build dans un bloc JSON (aucun script inline : CSP stricte). */
const el = document.getElementById('app-data');
export const data = el ? JSON.parse(el.textContent) : {};

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const fmt = (str, vars = {}) => String(str).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

export { normalizePhone } from './phone.js';

/** Message WhatsApp prérempli, dans la langue du visiteur. */
// Le lien WhatsApp ne transporte que du texte : il indique si l'ordonnance a été déposée sur le site ('server'),
// si le patient l'envoie dans la conversation ('whatsapp'), ou s'il n'y en a pas.
export function buildWhatsAppMessage(req, ref, prescription = null) {
  const { wa, exams, lang } = data;
  const sep = lang === 'fr' ? ' : ' : ': ';
  const lines = [wa.hello, ''];
  if (ref) lines.push(`${wa.ref}${sep}${ref}`);
  lines.push(`${wa.exam}${sep}${exams[req.exam]}`);
  lines.push(`${wa.name}${sep}${req.name}`);
  lines.push(`${wa.phone}${sep}${req.phone}`);
  lines.push(`${wa.date}${sep}${formatDate(req.date)}`);
  if (req.note) lines.push(`${wa.note}${sep}${req.note}`);
  // Lien vers la fiche dans l'administration : il ne donne accès à rien sans la connexion de l'équipe.
  const rx =
    prescription === 'server' && ref
      ? `${wa.prescriptionYes}\n${wa.prescriptionLink} ${location.origin}/admin/#/r/${ref}`
      : prescription === 'whatsapp'
        ? wa.prescriptionWa
        : wa.prescriptionNo;
  lines.push(`${wa.prescription}${sep}${rx}`);
  return lines.join('\n');
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Dates proposées pour un rendez-vous : d'aujourd'hui (date locale) à 90 jours. */
export function dateRange() {
  const today = new Date();
  const max = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 90);
  return { min: iso(today), max: iso(max) };
}

/** « jeudi 18 décembre 2026 », dans la langue du visiteur (chiffres latins, comme au Maroc). */
export function formatDate(value) {
  if (!value) return '';
  const locale = { fr: 'fr-FR', ar: 'ar-MA', en: 'en-GB' }[data.lang] ?? 'fr-FR';
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', numberingSystem: 'latn', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
}

export function whatsappUrl(text) {
  if (!data.whatsapp) return null;
  return `https://wa.me/${data.whatsapp}?text=${encodeURIComponent(text)}`;
}
