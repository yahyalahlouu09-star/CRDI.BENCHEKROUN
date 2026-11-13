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
  exams: [
    { id: 'mri', slug: { fr: 'irm', ar: 'mri', en: 'mri' }, photo: 'mri', equipment: 'GE SIGNA Prime', technique: 'MRI' },
    { id: 'mammo', slug: { fr: 'mammographie', ar: 'mammography', en: 'mammography' }, photo: 'mammo', equipment: 'GE', technique: 'XRay' },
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
    ct: {
      file: 'scanner.jpg',
      enhance: true,
      focus: { x: 62, y: 62 },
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
    },
    care: {
      file: 'salle-soins.jpg',
      enhance: true,
      focus: { x: 55, y: 62 },
    },
    // Première image de la visite filmée (vue aérienne du bâtiment) : affichée pendant le chargement de la vidéo.
    // Après un changement de vidéo : `npm run video:prepare` la régénère.
    tourOpening: {
      file: 'visite-ouverture.jpg',
      focus: { x: 42, y: 45 },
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
    'home.hero': 'reception', //          plein écran, sous le titre (paysage, très grand)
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
    // Page médecin
    'doctor.portrait': 'doctor', //       portrait en arche, en tête de page
    'doctor.band': 'reception:panorama', // bandeau panoramique sous le parcours (format 2:1)
    // Page contact
    'contact.hero': 'reception:desk', //  en tête de page (portrait en arche)
    'contact.side': 'building', //        sous la carte (portrait)
  },

  /**
   * Visite en photos (page d'accueil, tant que `film.src` est vide) : ordre des scènes.
   * Chaque scène a sa photo (`placements` → 'tour.<scène>') et ses textes (`home.tour.scenes.<scène>`
   * dans les fichiers de traduction). Retirer une ligne retire la scène.
   */
  tour: ['building', 'reception', 'ct', 'mri', 'xray', 'mammo', 'panoramic', 'care', 'doctor'],

  /**
   * ─── VISITE FILMÉE ─────────────────────────────────────────────────────────
   * Une seule vidéo continue du centre, pilotée par le défilement : la page s'ouvre sur sa première image
   * (l'extérieur), chaque tour de molette avance dans le centre, remonter la page rembobine.
   *
   * Tant que `src` vaut null, la page d'accueil garde la visite en photos (rien n'est cassé ni vide).
   *
   * METTRE LA VIDÉO EN LIGNE :
   *   1. préparer le fichier : `npm run video:prepare -- chemin/vers/visite.mov`
   *      (nécessite ffmpeg — `brew install ffmpeg`). Le script produit, dans frontend/public/videos/ :
   *        - visite.mp4        1920 px, une image clé toutes les 6 images : défilement image par image fluide ;
   *        - visite-mobile.mp4 1280 px, plus léger, pour les téléphones ;
   *      et affiche la durée de la vidéo, utile pour régler `scenes` ci-dessous ;
   *   2. renseigner `src` (et `srcMobile`) ci-dessous ;
   *   3. caler les `scenes` sur la vidéo (secondes) ; leurs textes sont dans frontend/src/i18n/*.js
   *      (rubrique `home.film.scenes.<id>`) ;
   *   4. `npm run build`.
   */
  film: {
    /** Fichier dans frontend/public/videos/ (MP4 H.264). null = visite en photos. */
    src: 'visite.mp4',
    /** Version allégée pour les écrans de moins de 960 px (facultatif). */
    srcMobile: 'visite-mobile.mp4',
    /** Image affichée pendant le chargement : idéalement la première image de la vidéo (photo ou emplacement). */
    poster: 'tourOpening',
    /**
     * Présentation de la vidéo :
     *   'framed' — dans un écran en perspective, sur un halo de lumière tiré de l'image. À utiliser tant que
     *              la vidéo fait moins de 1280 px de large (c'est le cas du fichier actuel, 640 × 360 à l'origine) :
     *              étirée en plein écran, elle serait floue ;
     *   'full'   — plein écran, bord à bord. À choisir dès que le fichier d'origine est en HD (1280 px ou plus).
     */
    display: 'framed',
    /** Longueur du parcours au défilement, en hauteurs d'écran pour toute la vidéo (environ 1 écran par 12 s). */
    scrollScreens: 12,
    /**
     * Mode sur téléphone et tablette : 'scroll' (même expérience que sur ordinateur, avec le fichier allégé)
     * ou 'play' (lecture classique avec chapitres). En mode 'scroll', un appareil qui n'arrive pas à suivre
     * (recherches dans la vidéo trop lentes) bascule tout seul sur la lecture classique.
     * Les visiteurs qui ont activé « réduire les animations » ou l'économie de données ont toujours la lecture classique.
     */
    mobile: 'scroll',
    /**
     * Moments de la vidéo (en secondes) où s'affichent les textes de la visite, dans l'ordre chronologique.
     * Chaque texte reste affiché jusqu'au moment suivant. Pour ajouter un moment : une ligne ici
     * + ses textes `home.film.scenes.<id>` dans les trois fichiers de traduction.
     */
    scenes: [
      { id: 'building', at: 0 },
      { id: 'reception', at: 8.1 },
      { id: 'path', at: 23.45 },
      { id: 'ct', at: 47.75 },
      { id: 'xray', at: 85.35 },
      { id: 'mri', at: 98.9 },
      { id: 'mammo', at: 108.4 },
      { id: 'ultrasound', at: 116.6 },
      { id: 'panoramic', at: 123.4 },
      { id: 'doctor', at: 141.3 },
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
