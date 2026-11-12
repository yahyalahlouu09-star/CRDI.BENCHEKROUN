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
  whatsapp: '212661282651',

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
    /**
     * Biographie validée par le médecin (fr/ar/en). `null` = rubrique masquée.
     * Paragraphes séparés par une ligne vide ; un bloc dont chaque ligne commence par « - » devient une liste.
     * La version française est le texte fourni par le médecin ; les versions anglaise et arabe en sont des traductions.
     */
    bio: {
      fr: `Diplômée de la Faculté de Médecine et de Pharmacie de Fès, le Dr Zineb Benchekroun est médecin radiologue et ancienne médecin interne au service des urgences du CHU Hassan II de Fès. Elle a également enrichi sa formation par plusieurs Diplômes Interuniversitaires (DIU) en collaboration avec l’Université Paris Cité, lui permettant d’approfondir ses compétences et ses connaissances dans différents domaines de l’imagerie médicale.

Animée par la volonté de proposer une prise en charge diagnostique moderne, précise et complète, elle dirige le Centre de Radiologie Diagnostique et Interventionnelle (CRDIB), doté d’un plateau technique complet de dernière génération, entièrement équipé par la marque GE HealthCare.

Le centre propose une large gamme d’examens d’imagerie médicale :

- IRM 1,5 Tesla
- Scanner multibarrettes (TDM)
- Radiographie standard
- Radiographie panoramique dentaire et téléradiographie de profil
- Mammographie
- Échographie générale et spécialisée
- FibroScan

Le CRDIB assure également des explorations radiologiques spécialisées et des actes interventionnels, notamment les opacifications urinaires et digestives, les hystérosalpingographies, ainsi que les biopsies sous guidage échographique ou scanographique.

À travers le CRDIB, le Dr Zineb Benchekroun place la qualité des examens, la précision diagnostique, l’innovation technologique et l’accompagnement du patient au cœur de sa pratique, avec pour objectif d’offrir une médecine radiologique moderne, accessible et répondant aux exigences de qualité et de sécurité.`,

      en: `A graduate of the Faculty of Medicine and Pharmacy of Fez, Dr Zineb Benchekroun is a radiologist and a former intern in the emergency department of Hassan II University Hospital in Fez. She has further extended her training with several inter-university diplomas (DIU) in collaboration with Université Paris Cité, deepening her skills and knowledge across various fields of medical imaging.

Driven by the aim of providing modern, precise and comprehensive diagnostic care, she heads the Centre for Diagnostic and Interventional Radiology (CRDIB), which has a complete, latest-generation technical platform, fully equipped by GE HealthCare.

The centre offers a wide range of medical imaging examinations:

- 1.5 Tesla MRI
- Multi-slice CT scanner
- Standard X-ray
- Dental panoramic X-ray and lateral cephalometric X-ray
- Mammography
- General and specialised ultrasound
- FibroScan

CRDIB also performs specialised radiological examinations and interventional procedures, including urinary and digestive contrast studies, hysterosalpingography, and ultrasound- or CT-guided biopsies.

Through CRDIB, Dr Zineb Benchekroun places examination quality, diagnostic accuracy, technological innovation and patient support at the heart of her practice, with the aim of offering modern, accessible radiology that meets the highest standards of quality and safety.`,

      ar: `تخرّجت الدكتورة زينب بنشقرون من كلية الطب والصيدلة بفاس، وهي طبيبة أخصائية في الأشعة وطبيبة داخلية سابقة بمصلحة المستعجلات بالمركز الاستشفائي الجامعي الحسن الثاني بفاس. وقد عزّزت تكوينها بعدة دبلومات جامعية مشتركة (DIU) بشراكة مع جامعة باريس سيتي، مما مكّنها من تعميق كفاءاتها ومعارفها في مختلف مجالات التصوير الطبي.

وانطلاقًا من حرصها على تقديم تكفّل تشخيصي حديث ودقيق وشامل، تدير الدكتورة مركز الأشعة التشخيصية والتداخلية (CRDIB)، المجهّز بمنصة تقنية متكاملة من الجيل الأحدث، من علامة GE HealthCare بالكامل.

يقدّم المركز مجموعة واسعة من فحوصات التصوير الطبي:

- الرنين المغناطيسي 1,5 تسلا
- السكانير متعدد المقاطع
- الأشعة العادية
- الأشعة البانورامية للأسنان والتصوير الجانبي للجمجمة (Téléradiographie)
- تصوير الثدي (الماموغرافيا)
- الفحص بالصدى العام والمتخصص
- الفيبروسكان (FibroScan)

كما يُجري المركز فحوصات إشعاعية متخصصة وأعمالًا تداخلية، منها التصوير الظليل للمسالك البولية والجهاز الهضمي، وتصوير الرحم والأنابيب، والخزعات الموجّهة بالصدى أو بالسكانير.

ومن خلال المركز، تضع الدكتورة زينب بنشقرون جودة الفحوصات ودقة التشخيص والابتكار التكنولوجي ومرافقة المريض في صميم ممارستها، بهدف تقديم طب أشعة حديث وفي متناول الجميع، يستجيب لمتطلبات الجودة والسلامة.`,
    },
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
      file: 'doctor.jpg',
      // Recadrage : retire la bande blanche floue en bas de la photo d'origine.
      crop: { x: 0, y: 0, w: 100, h: 91 },
      focus: { x: 64, y: 38 },
    },
  },

  /** Durée de conservation des demandes de rendez-vous avant suppression automatique (jours). */
  retentionDays: 180,
};
