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
  const { wa, exams, periods, lang } = data;
  const sep = lang === 'fr' ? ' : ' : ': ';
  const lines = [wa.hello, ''];
  if (ref) lines.push(`${wa.ref}${sep}${ref}`);
  lines.push(`${wa.exam}${sep}${exams[req.exam]}`);
  lines.push(`${wa.name}${sep}${req.name}`);
  lines.push(`${wa.phone}${sep}${req.phone}`);
  lines.push(`${wa.period}${sep}${periods[req.period]}`);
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

export function whatsappUrl(text) {
  if (!data.whatsapp) return null;
  return `https://wa.me/${data.whatsapp}?text=${encodeURIComponent(text)}`;
}
