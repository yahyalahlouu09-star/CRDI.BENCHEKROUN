/**
 * URLs du site, par langue. Toutes se terminent par « / » (une URL canonique par page).
 *   /fr/  /fr/examens/  /fr/examens/irm/  /fr/le-centre/  /fr/avis/  /fr/visite/  /fr/rendez-vous/  /fr/contact/  /fr/confidentialite/
 *   /en/  /en/exams/    /en/exams/mri/    /en/about/      /en/tour/    /en/appointment/   /en/contact/  /en/privacy/
 *   /ar/  /ar/exams/    /ar/exams/mri/    /ar/about/      /ar/tour/    /ar/appointment/   /ar/contact/  /ar/privacy/
 */
export const LANGS = ['fr', 'ar', 'en'];

const SEG = {
  fr: { exams: 'examens', doctor: 'le-centre', reviews: 'avis', visit: 'visite', booking: 'rendez-vous', contact: 'contact', privacy: 'confidentialite' },
  en: { exams: 'exams', doctor: 'about', reviews: 'reviews', visit: 'tour', booking: 'appointment', contact: 'contact', privacy: 'privacy' },
  ar: { exams: 'exams', doctor: 'about', reviews: 'reviews', visit: 'tour', booking: 'appointment', contact: 'contact', privacy: 'privacy' },
};

/** @param {{id: string, exam?: object}} page */
export function pagePath(lang, page) {
  const s = SEG[lang];
  switch (page.id) {
    case 'home':
      return `/${lang}/`;
    case 'exam':
      return `/${lang}/${s.exams}/${page.exam.slug[lang]}/`;
    case 'exams':
    case 'doctor':
    case 'reviews':
    case 'visit':
    case 'booking':
    case 'contact':
    case 'privacy':
      return `/${lang}/${s[page.id]}/`;
    case '404':
      return `/${lang}/404.html`;
    default:
      throw new Error(`Page inconnue : ${page.id}`);
  }
}

/** Liste de toutes les pages à générer pour une langue. */
export function allPages(center) {
  return [
    { id: 'home' },
    { id: 'exams' },
    ...center.exams.map((exam) => ({ id: 'exam', exam })),
    { id: 'doctor' },
    { id: 'reviews' },
    ...(center.film?.src ? [{ id: 'visit' }] : []),
    { id: 'booking' },
    { id: 'contact' },
    { id: 'privacy' },
    { id: '404' },
  ];
}
