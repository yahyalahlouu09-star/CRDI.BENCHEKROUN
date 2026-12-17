import { photoData } from './photo.js';
/**
 * Données structurées Schema.org (JSON-LD) pour le référencement local à Fès.
 * Seules les informations renseignées dans center.config.js sont publiées : rien n'est inventé.
 */
const DAY_MAP = { Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday', Su: 'Sunday' };

export function clinicLd(ctx) {
  const { center, siteUrl, d } = ctx;
  const a = center.address;
  const ld = {
    '@context': 'https://schema.org',
    '@type': ['MedicalClinic', 'DiagnosticLab'],
    '@id': `${siteUrl}/#clinic`,
    name: center.name,
    description: d.meta.home.description,
    url: `${siteUrl}${ctx.url({ id: 'home' })}`,
    image: `${siteUrl}${photoData(ctx, 'home.hero').og}`,
    logo: `${siteUrl}/favicon.svg`,
    medicalSpecialty: 'Radiography',
    inLanguage: ['fr', 'ar', 'en'],
    address: {
      '@type': 'PostalAddress',
      addressLocality: a.city,
      addressCountry: a.country,
      ...(a.street ? { streetAddress: a.street } : {}),
      ...(a.postalCode ? { postalCode: a.postalCode } : {}),
    },
    areaServed: { '@type': 'City', name: a.city },
    availableService: center.exams.map((e) => ({
      '@type': 'ImagingTest',
      name: d.exams[e.id].long,
      imagingTechnique: e.technique,
      url: `${siteUrl}${ctx.url({ id: 'exam', exam: e })}`,
    })),
    employee: { '@id': `${siteUrl}/#doctor` },
  };
  if (a.geo) ld.geo = { '@type': 'GeoCoordinates', latitude: a.geo.lat, longitude: a.geo.lng };
  if (a.mapsUrl) ld.hasMap = a.mapsUrl;
  if (center.phone) ld.telephone = center.phone;
  if (center.instagram) ld.sameAs = [center.instagram];
  if (center.email) ld.email = center.email;
  if (center.openingHours) {
    ld.openingHoursSpecification = center.openingHours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.days.map((x) => DAY_MAP[x]),
      opens: h.opens,
      closes: h.closes,
    }));
  }
  return ld;
}

export function doctorLd(ctx) {
  const { center, siteUrl, d } = ctx;
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${siteUrl}/#doctor`,
    name: center.doctor.name,
    jobTitle: d.home.doctor.role,
    description: d.meta.doctor.description,
    image: `${siteUrl}${photoData(ctx, 'doctor.portrait').og}`,
    url: `${siteUrl}${ctx.url({ id: 'doctor' })}`,
    worksFor: { '@id': `${siteUrl}/#clinic` },
  };
}

export function examLd(ctx, exam) {
  const { siteUrl, d } = ctx;
  return {
    '@context': 'https://schema.org',
    '@type': 'ImagingTest',
    name: d.exams[exam.id].long,
    alternateName: d.exams[exam.id].name,
    description: d.examPage[exam.id].lead,
    imagingTechnique: exam.technique,
    url: `${siteUrl}${ctx.url({ id: 'exam', exam })}`,
    image: `${siteUrl}${photoData(ctx, exam.photo || 'about.hero').og}`,
    provider: { '@id': `${siteUrl}/#clinic` },
  };
}

export function breadcrumbLd(ctx, items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: `${ctx.siteUrl}${path}`,
    })),
  };
}

export function websiteLd(ctx) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${ctx.siteUrl}/#website`,
    name: ctx.center.name,
    url: `${ctx.siteUrl}/`,
    inLanguage: ctx.lang,
    publisher: { '@id': `${ctx.siteUrl}/#clinic` },
  };
}
