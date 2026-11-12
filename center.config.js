/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  CENTRE BENCHEKROUN — CONFIGURATION DU CENTRE
 *  C'est le SEUL fichier à modifier pour les coordonnées, le numéro WhatsApp,
 *  les examens publiés et les photos. Après modification : `npm run build`
 *  (puis redémarrer le serveur en production).
 *
 *  Une valeur `null` = information pas encore fournie : la rubrique
 *  correspondante est simplement masquée sur le site.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const MAPS_QUERY = 'Health Plaza, Rond-point, Atlas, 30010 Fès, Maroc';

export default {
  name: 'Centre Benchekroun',
  /** URL publique du site, sans « / » final (sitemap, balises canoniques, Open Graph). */
  siteUrl: 'https://www.centre-benchekroun.ma',

  /**
   * Numéro WhatsApp officiel du centre, au format international, chiffres uniquement.
   * Exemple : '212612345678' pour +212 6 12 34 56 78.
   * ⚠️ Le build de production refuse de se lancer tant qu'il est vide.
   */
  whatsapp: null,

  /** Téléphone fixe affiché (facultatif), ex. '+212 5 35 00 00 00'. */
  phone: null,
  email: null,

  address: {
    street: 'Health Plaza, RDC — Rond-point, Atlas',
    city: 'Fès',
    postalCode: '30010',
    country: 'MA',
    /** Coordonnées GPS exactes (plus précis que la recherche ci-dessous). Ex. { lat: 34.0331, lng: -5.0003 } */
    geo: { lat: 34.027342843302776, lng: -4.994412028835345 },
    /** Recherche utilisée pour la carte Google Maps tant que `geo` n'est pas renseigné. */
    mapsQuery: MAPS_QUERY,
    /** Lien du bouton « Itinéraire » : itinéraire Google Maps vers les coordonnées GPS du centre. */
    mapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=34.027342843302776,-4.994412028835345',
  },

  /** Plages de rendez-vous proposées aux patients (le centre confirme l'heure exacte sur WhatsApp). */
  periods: {
    morning: { from: '09:00' },
    afternoon: { until: '17:00' },
  },

  /**
   * Horaires d'ouverture (référencement local). `null` = non affichés.
   * Format : [{ days: ['Mo','Tu','We','Th','Fr'], opens: '09:00', closes: '17:00' }, …]
   */
  openingHours: null,

  doctor: {
    name: 'Dr Zineb Benchekroun',
    /** Biographie validée par le médecin (fr/ar/en). `null` = rubrique masquée. */
    bio: null,
  },

  /**
   * Examens publiés. L'ordre est celui de l'affichage.
   * Pour ajouter un examen : ajouter une entrée ici + ses textes dans frontend/src/i18n/*.js
   * (clés `exams.<id>` et `examPage.<id>`). `technique` : MRI, CT, XRay, Ultrasound… (référencement Schema.org).
   */
  exams: [
    { id: 'mri', slug: { fr: 'irm', ar: 'mri', en: 'mri' }, photo: 'mri', equipment: 'GE SIGNA Prime', technique: 'MRI' },
    { id: 'mammo', slug: { fr: 'mammographie', ar: 'mammography', en: 'mammography' }, photo: 'mammo', equipment: 'GE', technique: 'XRay' },
  ],

  /**
   * PHOTOS — remplacer une image sans toucher au code :
   *   1. déposer le nouveau fichier dans frontend/public/images/ (JPG, PNG ou WEBP, la plus grande définition possible) ;
   *   2. mettre à jour `file` ci-dessous ;
   *   3. ajuster si besoin `focus` (point qui reste visible quand l'image est recadrée, en % largeur/hauteur),
   *      `crop` (zone conservée, en %) et la position des `hotspots` (en % de l'image recadrée) ;
   *   4. `npm run build` : les tailles optimisées (WebP, plusieurs largeurs) sont générées automatiquement.
   *
   * `illustration: true` affiche un badge « Illustration » : à utiliser pour toute image qui n'est pas
   * une photographie réelle du centre. À retirer quand une vraie photo la remplace.
   */
  photos: {
    reception: {
      file: 'reception.webp',
      // Recadrage : retire le patient visible en bas à gauche de la photo d'origine.
      crop: { x: 12, y: 0, w: 88, h: 93 },
      focus: { x: 40, y: 50 },
      hotspots: [{ x: 26, y: 46, link: 'book', label: 'tour.hs.reception' }],
    },
    mri: {
      file: 'mri.webp',
      focus: { x: 52, y: 58 },
      hotspots: [{ x: 50, y: 52, link: 'exam:mri', label: 'tour.hs.mri' }],
    },
    mammo: {
      file: 'mammo.webp',
      focus: { x: 40, y: 45 },
      hotspots: [{ x: 47, y: 30, link: 'exam:mammo', label: 'tour.hs.mammo' }],
    },
    sign: {
      file: 'logo.webp',
      crop: { x: 0, y: 8, w: 100, h: 52 },
      focus: { x: 45, y: 45 },
    },
    building: {
      file: 'exterior.webp',
      // Image fournie marquée « Contenu généré par l'IA » : présentée comme illustration.
      illustration: true,
      crop: { x: 0, y: 0, w: 100, h: 92 },
      focus: { x: 45, y: 55 },
    },
    doctor: {
      file: 'doctor.webp',
      focus: { x: 57, y: 52 },
    },
  },

  /** Durée de conservation des demandes de rendez-vous avant suppression automatique (jours). */
  retentionDays: 180,
};
