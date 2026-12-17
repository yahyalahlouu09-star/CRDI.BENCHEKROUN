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

const MAPS_QUERY = 'Health Plaza, Rue Al Hoceima, Rond-point Bouremana, Atlas, 30010 Fès, Maroc';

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
  phone: '+212 5 35 93 19 09',
  email: null,

  /**
   * Avis Google — lien officiel vers les avis du centre (Google Maps ou fiche Google), affiché aux patients
   * (« Voir tous les avis sur Google »), et utilisé seul si les avis ne peuvent pas être chargés.
   * Les avis eux-mêmes viennent de l'API Google Business Profile : voir README → « Avis Google ».
   */
  googleReviewsUrl: null,

  /** Page Instagram du centre (null = masquée). */
  instagram: 'https://www.instagram.com/crdibenchekroun/',
  /** Pages Facebook et YouTube du centre (icônes de la bande « Suivez-nous » de l'accueil). `null` = non affichées. */
  facebook: null,
  youtube: null,

  address: {
    street: 'Health Plaza, RDC — Rue Al Hoceima, rond-point Bouremana, Atlas',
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
  // `photo` : facultatif. Sans photo, la fiche affiche une illustration verte de l'examen (frontend/src/lib/illustrations.js).
  // `equipment` : facultatif (appareil affiché sous le titre de la fiche).
  exams: [
    { id: 'mri', slug: { fr: 'irm', ar: 'mri', en: 'mri' }, photo: 'mri', equipment: 'GE SIGNA Prime', technique: 'MRI' },
    { id: 'ct', slug: { fr: 'scanner', ar: 'ct-scan', en: 'ct-scan' }, photo: 'ct', equipment: 'GE', technique: 'CT' },
    { id: 'xray', slug: { fr: 'radiographie', ar: 'x-ray', en: 'x-ray' }, photo: 'xray', equipment: 'GE', technique: 'XRay' },
    { id: 'mammo', slug: { fr: 'mammographie', ar: 'mammography', en: 'mammography' }, photo: 'mammo', equipment: 'GE', technique: 'XRay' },
    { id: 'us', slug: { fr: 'echographie', ar: 'ultrasound', en: 'ultrasound' }, photo: null, equipment: null, technique: 'Ultrasound' },
    { id: 'panoramic', slug: { fr: 'panoramique-dentaire', ar: 'dental-panoramic', en: 'dental-panoramic' }, photo: 'panoramic:machine', equipment: null, technique: 'XRay' },
    { id: 'fibroscan', slug: { fr: 'fibroscan', ar: 'fibroscan', en: 'fibroscan' }, photo: null, equipment: 'FibroScan', technique: 'Ultrasound' },
    { id: 'interv', slug: { fr: 'radiologie-interventionnelle', ar: 'interventional-radiology', en: 'interventional-radiology' }, photo: 'care', equipment: null, technique: 'CT' },
  ],

  /**
   * ─── PHOTOS ────────────────────────────────────────────────────────────────
   * Deux tables : `photos` (les fichiers disponibles) et `placements` (où chacun apparaît).
   *
   * AJOUTER OU REMPLACER UNE PHOTO — sans toucher au code ni au design :
   *   1. déposer le fichier dans frontend/public/images/ (JPG, PNG ou WEBP, la plus grande définition possible) ;
   *   2. le déclarer ci-dessous dans `photos` (ou changer le `file` d'une photo existante) ;
   *   3. le placer : dans `placements`, mettre son nom en face de l'emplacement voulu ;
   *   4. `npm run build` : tailles optimisées (WebP), aperçu flouté et image de partage sont générés automatiquement.
   *
   * Réglages d'une photo :
   *   - `focus`  : point qui reste visible quand l'image est recadrée par le design (en % largeur / hauteur) ;
   *   - `crop`   : zone conservée du fichier d'origine (en %), pour retirer un élément indésirable ;
   *   - `views`  : recadrages nommés tirés de la même photo, utilisables comme photos à part entière
   *                (« reception:lounge ») — pour montrer plusieurs plans réels d'un même lieu ;
   *   - `hotspots` : repères interactifs de la visite (position en % de l'image recadrée) ;
   *   - `alt`    : texte alternatif par langue { fr, ar, en } (sinon : fichiers de traduction, rubrique `photos`) ;
   *   - `illustration: true` : affiche un badge « Illustration ». Obligatoire pour toute image qui n'est pas
   *     une photographie réelle du centre ; à retirer quand une vraie photo la remplace.
   *
   * Basse définition : une photo de moins de 900 px de large (après recadrage) n'est jamais étirée dans
   * les grandes scènes de la visite : elle y est présentée en arche, sur un fond flou tiré d'elle-même.
   * Une photo haute définition qui la remplace passe automatiquement en plein cadre.
   */
  photos: {
    // Accueil (photo verticale) : comptoir en bois sous l'arche et l'enseigne du centre. Image principale de la page d'accueil.
    welcome: {
      file: 'accueil.webp',
      enhance: true,
      focus: { x: 55, y: 38 },
    },
    // L'enseigne du centre au-dessus du comptoir, vue de face : bande paysage rognée dans « accueil.webp »,
    // agrandie ×4 par IA (Real-ESRGAN) pour rester nette dans le grand cadre vitré de l'arrivée de la visite.
    welcomeWide: {
      file: 'accueil-large.webp',
      focus: { x: 55, y: 45 },
    },
    // Enseigne éclairée sur le mur courbe de l'accueil (photo verticale). Recadrage : retire le petit logo
    // incrusté en haut de l'image d'origine et les fauteuils du premier plan.
    signLit: {
      file: 'enseigne.webp',
      enhance: true,
      crop: { x: 0, y: 9, w: 100, h: 69 },
      focus: { x: 45, y: 50 },
    },
    reception: {
      file: 'reception.webp',
      // Recadrage : retire le patient visible en bas à gauche de la photo d'origine.
      crop: { x: 12, y: 0, w: 88, h: 93 },
      focus: { x: 40, y: 50 },
      hotspots: [{ x: 26, y: 46, link: 'book', label: 'tour.hs.reception' }],
      views: {
        // Salon d'attente : chaises, plante et mur courbe (cadrage vertical).
        lounge: { crop: { x: 52, y: 8, w: 48, h: 85 }, focus: { x: 50, y: 60 } },
        // Comptoir d'accueil et enseigne complète.
        desk: { crop: { x: 6, y: 14, w: 42, h: 62 }, focus: { x: 50, y: 45 } },
        // Hall sans l'enseigne (bois, horloge, plante, salon) : fond de l'accueil, à droite du titre.
        hall: { crop: { x: 34, y: 0, w: 66, h: 100 }, focus: { x: 30, y: 45 } },
        // Panorama : enseigne, comptoir et salon d'attente sur une seule bande (format 2:1).
        panorama: { crop: { x: 10, y: 15, w: 90, h: 60 }, focus: { x: 45, y: 50 } },
      },
    },
    mri: {
      file: 'irm.jpg',
      enhance: true,
      focus: { x: 52, y: 58 },
      hotspots: [{ x: 50, y: 52, link: 'exam:mri', label: 'tour.hs.mri' }],
    },
    mammo: {
      file: 'mammographie.jpg',
      enhance: true,
      // Recadrage : retire le carton visible sur le bord gauche.
      crop: { x: 3, y: 0, w: 97, h: 100 },
      focus: { x: 40, y: 45 },
      hotspots: [{ x: 47, y: 30, link: 'exam:mammo', label: 'tour.hs.mammo' }],
    },
    sign: {
      file: 'logo.webp',
      crop: { x: 0, y: 8, w: 100, h: 52 },
      focus: { x: 45, y: 45 },
    },
    building: {
      file: 'facade.jpg',
      enhance: true,
      // Même prise de vue que l'image précédente, marquée « Contenu généré par l'IA » : présentée comme
      // illustration. Retirer cette ligne seulement s'il s'agit d'une photographie réelle non retouchée.
      illustration: true,
      crop: { x: 0, y: 4, w: 100, h: 88 },
      focus: { x: 50, y: 36 },
    },
    // Devanture du centre au rez-de-chaussée du Health Plaza (rognée dans la photo de la façade, puis agrandie
    // ×4 par IA — Real-ESRGAN — pour la netteté ; le petit texte du panneau du logo, illisible à la source, est adouci).
    storefront: {
      file: 'devanture.webp',
      // La photo d'origine porte la mention « Contenu généré par l'IA » : présentée comme illustration.
      illustration: true,
      focus: { x: 42, y: 45 },
      alt: {
        fr: 'Devanture du Centre Benchekroun au rez-de-chaussée du Health Plaza, sous l’enseigne « Radiologie diagnostique interventionnelle »',
        ar: 'واجهة مركز بنشقرون في الطابق الأرضي لمبنى هيلث بلازا، تحت لافتة « الأشعة التشخيصية والتداخلية »',
        en: 'The Centre Benchekroun storefront on the ground floor of Health Plaza, under its “Diagnostic and Interventional Radiology” sign',
      },
    },
    ct: {
      file: 'scanner.jpg',
      enhance: true,
      focus: { x: 62, y: 62 },
      views: {
        // Le plafond lumineux aux fleurs de cerisier (bandeau panoramique).
        ceiling: { crop: { x: 24, y: 0, w: 76, h: 28 }, focus: { x: 55, y: 45 } },
      },
    },
    xray: {
      file: 'radiographie.jpg',
      enhance: true,
      focus: { x: 42, y: 58 },
    },
    panoramic: {
      file: 'panoramique.jpg',
      enhance: true,
      focus: { x: 40, y: 50 },
      views: {
        // L'appareil panoramique seul, puis la porte de la salle avec son enseigne et son miroir.
        machine: { crop: { x: 0, y: 22, w: 56, h: 62 }, focus: { x: 60, y: 45 } },
        sign: { crop: { x: 56, y: 12, w: 44, h: 60 }, focus: { x: 50, y: 40 } },
      },
    },
    care: {
      file: 'salle-soins.jpg',
      enhance: true,
      focus: { x: 55, y: 62 },
    },
    // Première image de la visite filmée (le comptoir d'accueil et l'enseigne) : affichée sous la vidéo pendant son chargement.
    // Après un changement de vidéo : `npm run video:prepare` la régénère.
    tourOpening: {
      file: 'visite-ouverture.jpg',
      focus: { x: 60, y: 45 },
    },
    // La même image, au cadrage vertical des téléphones.
    tourOpeningMobile: {
      file: 'visite-ouverture-mobile.jpg',
      focus: { x: 50, y: 45 },
    },
    doctor: {
      file: 'doctor.jpg',
      // Recadrage : retire la bande blanche floue en bas de la photo d'origine.
      crop: { x: 0, y: 0, w: 100, h: 91 },
      focus: { x: 64, y: 38 },
    },
  },

  /**
   * EMPLACEMENTS — quelle photo apparaît où. Valeur : nom d'une photo (« mri ») ou d'un recadrage (« reception:desk »).
   * Les photos des examens se règlent dans `exams` (champ `photo`).
   * Le format de chaque emplacement est fixé par le design ; `focus` décide de ce qui reste visible.
   */
  placements: {
    // Accueil
    'home.hero': 'reception:hall', //     accueil : photo du hall à droite du titre (sans l'enseigne)
    'home.intro': 'reception:lounge', //  « Le centre » : grande arche (portrait)
    'home.introDetail': 'sign', //        « Le centre » : vignette posée sur l'arche (carré)
    'home.doctor': 'doctor', //           encart médecin (portrait en arche)
    'home.access': 'building', //         « Nous rendre visite » (portrait en arche)
    // Visite en photos de l'accueil, une scène par lieu (ordre : `tour` ci-dessous)
    'tour.building': 'building',
    'tour.reception': 'reception',
    'tour.ct': 'ct',
    'tour.mri': 'mri',
    'tour.xray': 'xray',
    'tour.mammo': 'mammo',
    'tour.panoramic': 'panoramic',
    'tour.care': 'care',
    'tour.doctor': 'doctor',
    // Visite filmée (accueil) : photos posées au premier plan de chaque lieu. « visit.<lieu> » est la photo
    // principale, « visit.<lieu>.detail » une seconde image facultative. Retirer une ligne retire la photo ;
    // un lieu sans photo (l'échographie, tant qu'aucune photo n'est fournie) garde un texte seul sur la vidéo.
    'visit.reception': 'reception',
    'visit.reception.detail': 'sign',
    'visit.path': 'reception:lounge',
    'visit.ct': 'ct',
    'visit.ct.detail': 'ct:ceiling',
    'visit.xray': 'xray',
    'visit.mri': 'mri',
    'visit.mammo': 'mammo',
    'visit.panoramic': 'panoramic:machine',
    'visit.panoramic.detail': 'panoramic:sign',
    'visit.centre': 'care', //            « Le centre » : l'espace de soins…
    'visit.centre.detail': 'reception:desk', //  …et le comptoir d'accueil
    'visit.access': 'building', //        « Nous rendre visite » : la façade
    'visit.entry': 'welcomeWide', //     arrivée (style « photo ») : l'enseigne du centre, de face, dans le cadre en verre
    'visit.arrival': 'reception:panorama', // arrivée (style « panel ») : photo de l'accueil dans le panneau vitré
    // Page « Le centre »
    'about.hero': 'signLit', //           en tête de page (portrait) : l'enseigne éclairée
    'doctor.portrait': 'doctor', //       portrait du médecin
    'doctor.band': 'reception:panorama', // bandeau panoramique sous le parcours (format 2:1)
    // Page contact
    'contact.hero': 'reception:desk', //  en tête de page (portrait en arche)
    'contact.side': 'storefront', //      sous la carte : la devanture du centre au rez-de-chaussée
  },

  /**
   * Visite en photos (page d'accueil, tant que `film.src` est vide) : ordre des scènes.
   * Chaque scène a sa photo (`placements` → 'tour.<scène>') et ses textes (`home.tour.scenes.<scène>`
   * dans les fichiers de traduction). Retirer une ligne retire la scène.
   */
  tour: ['building', 'reception', 'ct', 'mri', 'xray', 'mammo', 'panoramic', 'care', 'doctor'],

  /**
   * ─── VISITE FILMÉE ─────────────────────────────────────────────────────────
   * La page d'accueil est une seule visite du centre, pilotée par le défilement : la vidéo réelle du centre est
   * le décor de toute la page. On arrive à l'accueil, on traverse les salles, on rencontre le médecin dans son
   * bureau, puis on ressort devant le bâtiment, où apparaissent le centre, l'accès et le rendez-vous.
   *
   * Tant que `src` vaut null, la page d'accueil reprend ses sections classiques (rien n'est cassé ni vide).
   *
   * CHANGER LA VIDÉO (par exemple pour le fichier HD d'origine) :
   *   1. `npm run video:montage -- chemin/vers/video-du-centre.mp4` (nécessite ffmpeg — `brew install ffmpeg`).
   *      Le script garde les plans utiles (liste en tête de scripts/montage-visite.js), produit la vidéo paysage,
   *      la vidéo verticale recadrée pour téléphone et les deux images d'ouverture, puis affiche `duration` et
   *      `scenes` à recopier ci-dessous ;
   *   2. `npm run build`.
   * Les textes des lieux sont dans frontend/src/i18n/*.js (rubrique `home.film.scenes.<id>`).
   */
  film: {
    /** Fichier dans frontend/public/videos/ (MP4 H.264). null = page d'accueil classique. */
    src: 'visite.mp4',
    /** Version verticale (3:4), recadrée plan par plan, pour les écrans tenus debout. */
    srcMobile: 'visite-mobile.mp4',
    /** Images affichées pendant le chargement : la première image de chaque vidéo. */
    poster: 'tourOpening',
    posterMobile: 'tourOpeningMobile',
    /** Nom affiché en grand à l'arrivée et à la fin de la visite. */
    title: 'Health Fes Plaza',
    /**
     * Style de l'arrivée (premier écran, avant que la visite ne commence au défilement) :
     *   'cinema'  — texte, boutons et bandeau des examens posés sur la vidéo plein écran ;
     *   'panel'   — panneau d'accueil sur le côté, la vidéo visible à côté, qui s'ouvre au défilement ;
     *   'mosaic'  — titre et mosaïque de cartes (examens en photo, médecin, horaires) sur la vidéo ;
     *   'photo'   — seulement une photo de l'accueil dans un cadre en verre, sur la vidéo : elle s'efface
     *               au défilement et la visite continue (photo : `placements` → « visit.entry »).
     * Pour comparer sans rien changer ici : ajouter ?hero=cinema, ?hero=panel, ?hero=mosaic ou ?hero=photo à l'adresse.
     */
    hero: 'photo',
    /** Fin du plan d'arrivée (secondes) : jusque-là, seuls le nom et la phrase d'accueil sont à l'écran. */
    introUntil: 2.4,
    /** Rythme de la visite : hauteur de défilement (en % d'écran) par seconde de vidéo. Plus grand = plus lent. */
    pace: 10,
    /** Durée de la vidéo (secondes), donnée par `npm run video:montage`. */
    duration: 71.9,
    /**
     * Moments de la vidéo (secondes), dans l'ordre. Jusqu'à `doctor`, chaque moment est un lieu de la visite, avec
     * son texte (`home.film.scenes.<id>`). `doctor` (le bureau du médecin), `building` (la façade) et `evening`
     * (le bâtiment vu de loin, le soir) sont obligatoires : ils règlent les scènes du médecin, de la sortie et de la fin.
     */
    scenes: [
      { id: 'reception', at: 0 },
      { id: 'path', at: 5.67 },
      { id: 'ct', at: 12 },
      { id: 'xray', at: 27 },
      { id: 'mri', at: 34 },
      { id: 'mammo', at: 40.6 },
      { id: 'ultrasound', at: 47.6 },
      { id: 'panoramic', at: 53.1 },
      { id: 'doctor', at: 61.4 },
      { id: 'building', at: 65.88 },
      { id: 'evening', at: 70.82 },
    ],
  },

  /**
   * Ordonnance jointe par le patient :
   *   true  → déposée chiffrée sur le serveur du centre ; le message WhatsApp contient un lien vers la fiche
   *           de la demande dans l'administration (connexion de l'équipe obligatoire). Si l'API est injoignable
   *           (site publié sans serveur, panne), le site bascule tout seul sur l'option ci-dessous.
   *   false → le patient l'envoie lui-même dans la conversation WhatsApp, juste après le message.
   * Données de santé : autorisation préalable de la CNDP requise avant la mise en service (loi 09-08).
   */
  prescriptionUpload: true,

  /** Durée de conservation des demandes de rendez-vous avant suppression automatique (jours). */
  retentionDays: 180,
};
