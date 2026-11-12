/**
 * URLs du site, par langue. Toutes se terminent par « / » (une URL canonique par page).
 *   /fr/  /fr/examens/irm/  /fr/medecin/  /fr/contact/  /fr/confidentialite/
 *   /en/  /en/exams/mri/    /en/doctor/   /en/contact/  /en/privacy/
 *   /ar/  /ar/exams/mri/    /ar/doctor/   /ar/contact/  /ar/privacy/
 */
export const LANGS = ['fr', 'ar', 'en'];

const SEG = {
  fr: { exams: 'examens', doctor: 'medecin', contact: 'contact', privacy: 'confidentialite' },
  en: { exams: 'exams', doctor: 'doctor', contact: 'contact', privacy: 'privacy' },
  ar: { exams: 'exams', doctor: 'doctor', contact: 'contact', privacy: 'privacy' },
};

/** @param {{id: string, exam?: object}} page */
export function pagePath(lang, page) {
  const s = SEG[lang];
  switch (page.id) {
    case 'home':
      return `/${lang}/`;
    case 'exam':
      return `/${lang}/${s.exams}/${page.exam.slug[lang]}/`;
    case 'doctor':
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
    ...center.exams.map((exam) => ({ id: 'exam', exam })),
    { id: 'doctor' },
    { id: 'contact' },
    { id: 'privacy' },
    { id: '404' },
  ];
}
