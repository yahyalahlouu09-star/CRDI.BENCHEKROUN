# Centre Benchekroun — site & plateforme de rendez-vous

Site du centre de radiologie du Dr Zineb Benchekroun (Fès), en français, arabe et anglais.
Visite immersive du centre, pages examens, et demandes de rendez-vous **par WhatsApp**, avec un espace
d'administration sécurisé pour le secrétariat.

| Couche | Technologies |
| --- | --- |
| Site public | HTML statique généré, CSS, JavaScript natif (aucun framework, aucune dépendance côté navigateur) |
| API | Node.js ≥ 20.12, Express 5, REST |
| Données | MongoDB 8 (Docker, authentification obligatoire), Mongoose |
| Sécurité | sessions serveur en cookie HttpOnly, Argon2id, double authentification TOTP, RBAC 4 rôles, Helmet (CSP stricte), limitation de débit, chiffrement AES-256-GCM, antivirus ClamAV, audit chaîné — voir **[SECURITY.md](SECURITY.md)** |

Dépendances serveur : `express`, `mongoose`, `helmet`, `argon2`, `bcrypt` (lecture des anciens hachages), `qrcode`, `express-rate-limit`, `cookie-parser`, `sharp`.
Outil de build : `sharp` (optimisation des photos). Tests : `node --test`, intégré à Node.

---

## Fonctionnement des rendez-vous

1. Le visiteur choisit l'examen, indique son nom, son téléphone, sa préférence (**matin dès 9h** ou **après-midi jusqu'à 17h**) et une remarque facultative.
2. L'API valide et enregistre la demande (données chiffrées) et renvoie une référence (`BK-7F3K9Q`).
3. WhatsApp s'ouvre avec un message prérempli ; **le patient l'envoie lui-même** au centre.
4. Le secrétariat répond sur WhatsApp et confirme l'heure exacte, puis met à jour le statut dans l'administration.

Le site ne présente jamais une demande comme un rendez-vous confirmé. Si l'API est indisponible, le patient peut
quand même envoyer sa demande sur WhatsApp. Aucun e-mail n'est envoyé, il n'y a pas de créneaux horaires fixes.

---

## Installation (développement)

Prérequis : Node.js 20.12 ou plus, Docker Desktop.

```bash
cp .env.example .env          # puis remplir TOUTES les valeurs (voir ci-dessous)
npm install
npm run db:up                 # MongoDB, accessible uniquement depuis cette machine
npm run admin:create -- prenom.nom@exemple.ma "Prénom Nom"   # premier administrateur
npm run dev                   # génère le site, surveille les fichiers, démarre l'API
```

Site : http://localhost:4000 — Administration : http://localhost:4000/admin/

Générer les secrets de `.env` :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # DATA_ENCRYPTION_KEY
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))" # HASH_SECRET
```

> ⚠️ **`DATA_ENCRYPTION_KEY` chiffre les données patients.** La perdre rend les demandes illisibles.
> Conservez-la dans un coffre-fort de mots de passe, séparément des sauvegardes de la base.

---

## Configurer le centre : un seul fichier

Tout se règle dans **`center.config.js`**, puis `npm run build` (et redémarrage du serveur en production).

| Réglage | Rôle |
| --- | --- |
| `whatsapp` | Numéro WhatsApp officiel, chiffres uniquement (`212612345678`). **Obligatoire en production** : le build refuse de se lancer sans lui. |
| `phone`, `email`, `address`, `openingHours` | Affichés sur le site et publiés pour Google (référencement local). `null` = rubrique masquée. |
| `address.geo`, `address.mapsUrl` | Coordonnées GPS et lien Google Maps : affichent la carte (accueil et contact) et le bouton « Itinéraire ». |
| `doctor.bio` | Biographie validée du médecin (`{ fr, ar, en }`). |
| `exams` | Examens publiés. Pour en ajouter un : une entrée ici + ses textes dans `frontend/src/i18n/*.js`. |
| `siteUrl` | Adresse publique du site (sitemap, liens canoniques, Open Graph). |
| `retentionDays` | Suppression automatique des demandes après N jours (180 par défaut). |

### Remplacer les photos (sans toucher au code)

1. Déposer la nouvelle photo dans `frontend/public/images/` (JPG, PNG ou WebP, la plus grande définition possible).
2. Dans `center.config.js → photos`, mettre à jour `file` pour l'emplacement concerné (`reception`, `mri`, `mammo`, `sign`, `building`, `doctor`).
3. Ajuster si besoin :
   - `focus` : point qui reste visible quand l'image est recadrée (en %) ;
   - `crop` : zone conservée (en %) ;
   - `hotspots` : position des repères lumineux de la visite (en % de l'image recadrée).
4. Retirer `illustration: true` quand une vraie photo remplace une illustration.
5. `npm run build` : les versions WebP en plusieurs largeurs, l'image de partage et l'aperçu flouté sont générés automatiquement.

État actuel des photos :

- `building` (façade) : le fichier fourni porte la mention « Contenu généré par l'IA ». Il est affiché avec un badge « Illustration » en attendant une vraie photo.
- `reception` : recadrée pour retirer un patient visible en bas à gauche.
- `doctor` : 512 px seulement. Elle est présentée en format réduit en attendant un portrait professionnel.

---

## Structure

```
center.config.js          configuration du centre (WhatsApp, coordonnées, examens, photos)
frontend/
  build.js                génère frontend/dist (pages FR/AR/EN, photos, sitemap, admin) — sans framework
  src/pages/              gabarits des pages (accueil + visite, examen, médecin, contact, confidentialité, 404)
  src/partials/           en-tête, pied de page, panneau de demande
  src/i18n/               textes fr.js, ar.js, en.js (mêmes clés, vérifié par les tests)
  src/css/                design system (tokens.css) et styles
  src/js/                 JavaScript du site (modules natifs : visite, demande, interactions)
  src/admin/              espace d'administration (application JavaScript native)
  src/lib/                gabarits avec échappement automatique, routes, référencement (Schema.org)
  public/                 photos originales, polices auto-hébergées, favicon
backend/
  server.js, app.js       démarrage, Express, fichiers statiques
  config/                 variables d'environnement (validées au démarrage), connexion MongoDB
  models/                 User, AppointmentRequest, AuditLog
  validators/             validation stricte des entrées
  middleware/             sécurité (CSP, CSRF), authentification, limitation de débit, erreurs
  controllers/, routes/   API REST
  utils/                  chiffrement, journal d'audit, fuseau horaire, logs
  scripts/admin.js        création / réinitialisation d'un administrateur
  tests/                  tests unitaires + test de bout en bout
docker-compose.yml, docker/   MongoDB avec authentification et utilisateur applicatif limité
_archive/                 ancienne version (React / PHP), conservée pour référence — peut être supprimée
```

### API

| Méthode | Route | Accès |
| --- | --- | --- |
| GET | `/api/health` | public |
| POST | `/api/requests` | public — 5 demandes / heure / IP |
| POST | `/api/auth/login` · `/api/auth/logout` · `/api/auth/password` | connexion (10 essais / 15 min / IP) |
| GET | `/api/auth/me` | connecté |
| GET | `/api/admin/stats` | secrétariat, administrateur |
| GET · PATCH | `/api/admin/requests[/:id]` | secrétariat, administrateur |
| DELETE | `/api/admin/requests/:id` | administrateur |
| GET · POST · PATCH | `/api/admin/users[/:id]`, `POST /api/admin/users/:id/password` | administrateur |
| GET | `/api/admin/audit` | administrateur |
| POST | `/api/auth/mfa/verify` · `/enable` · `/disable` · `/recovery-codes`, GET `/api/auth/mfa/setup` | double authentification |
| GET · DELETE | `/api/auth/sessions[/:id]`, POST `/api/auth/logout-all` | ses propres sessions |
| DELETE | `/api/admin/users/:id/mfa`, POST `/api/admin/users/:id/sessions/revoke` | gestion des comptes |
| GET | `/api/admin/audit/verify` | super administrateur |
| GET | `/api/admin/quarantine` | administrateur |

---

## Administration

- **Rôles** (détail des droits : [SECURITY.md](SECURITY.md) § 2, définis dans `backend/config/roles.js`) :
  - `super_admin` : tout, y compris les comptes administrateurs et la vérification du journal ;
  - `admin` : demandes, ordonnances, suppressions, comptes Médecin/Secrétariat, journal, avis Google ;
  - `doctor` : demandes et ordonnances (lecture), statut et note interne ;
  - `secretary` : demandes (statut, note), lecture des ordonnances ; ni comptes, ni journal, ni suppression.
- **Double authentification** (application TOTP) obligatoire pour les rôles de `MFA_REQUIRED_ROLES`, configurée à la première connexion.
- **Fonctions** :
  - tableau de bord ;
  - recherche (nom, téléphone, référence) et filtres ;
  - statuts : Nouvelle → Confirmée → Terminée / Annulée / Sans suite ;
  - note interne ;
  - bouton « Écrire au patient sur WhatsApp » ;
  - gestion des comptes et journal d'activité.
- **Nouveau compte** : l'administrateur génère un mot de passe temporaire et le transmet de vive voix. Il doit être changé à la première connexion.
- **Mot de passe oublié** (pas d'e-mail) :
  - un administrateur le réinitialise depuis « Comptes » ;
  - pour un administrateur bloqué, sur le serveur : `npm run admin:reset -- email@exemple.ma` ;
  - téléphone de double authentification perdu : « Réinitialiser la 2FA » dans « Comptes », ou `npm run admin:mfa-reset -- email@exemple.ma`.

---

## Sécurité

- **Base de données** :
  - MongoDB démarre avec `--auth` ;
  - le port n'est ouvert que sur `127.0.0.1` ;
  - l'API utilise un utilisateur limité à `readWrite` sur sa seule base, jamais `root`.
- **Données patients** : nom, téléphone, remarque et note interne sont chiffrés en **AES-256-GCM** avant stockage.
  - La recherche par téléphone passe par une empreinte HMAC.
  - Les adresses IP ne sont conservées que sous forme d'empreinte.
- **Rétention** : les demandes sont supprimées automatiquement par MongoDB (index TTL) après `retentionDays` jours. Le journal d'audit est conservé 1 an.
- **Ordonnances** : contrôle du format réel, antivirus ClamAV, réencodage des images, contenu chiffré en base, aucune URL publique, chaque accès journalisé (détails : [SECURITY.md](SECURITY.md) § 5).
- **Authentification** :
  - sessions stockées côté serveur (identifiant aléatoire de 256 bits dans un cookie `HttpOnly`, `SameSite=Strict`, `Secure` et préfixé `__Host-` en production) ;
  - déconnexion après inactivité (`SESSION_IDLE_MINUTES`) et durée maximale (`SESSION_HOURS`) ; déconnexion réelle côté serveur, liste et fermeture des sessions ;
  - double authentification TOTP + codes de secours.
- **Mots de passe** :
  - hachés en Argon2id (anciens hachages bcrypt convertis à la connexion) ;
  - 12 caractères minimum, mots de passe courants refusés, ni nom ni e-mail ;
  - verrouillage progressif après 5 échecs (15 min → 24 h) ;
  - réponse identique que l'e-mail existe ou non.
- **CSRF** : trois protections combinées :
  - cookie `SameSite=Strict` ;
  - vérification de l'en-tête `Origin` ;
  - corps JSON obligatoire.
- **Injections** :
  - validation stricte côté serveur, tout objet reçu à la place d'un texte est rejeté ;
  - `sanitizeFilter` Mongoose ;
  - corps limité à 10 Ko.
- **XSS** :
  - CSP stricte (aucun script ni style inline) ;
  - gabarits à échappement automatique ;
  - l'administration n'insère les données qu'en `textContent`.
- **En-têtes** : Helmet (HSTS en production, anti-iframe, nosniff, Referrer-Policy, Permissions-Policy). Les réponses de l'API sont en `no-store`.
- **Erreurs** : codes génériques, aucun détail technique renvoyé. Les logs ne contiennent aucune donnée patient.

---

## Tests

```bash
npm test             # tests unitaires (validation, chiffrement, traductions, anti-XSS, site généré)
npm run test:e2e     # test de bout en bout contre MongoDB (crée puis supprime ses propres données)
```

Le test de bout en bout démarre sa propre instance de l'API et vérifie notamment :

- la création de demandes et le chiffrement en base ;
- les refus : injection NoSQL, CSRF, JSON invalide ;
- la connexion, la falsification de jeton, les rôles et permissions ;
- le changement de mot de passe obligatoire, le verrouillage, la désactivation et la déconnexion ;
- le journal d'audit.

---

## Mise en production

1. Serveur avec Node.js 20.12+ et Docker. Un nom de domaine en HTTPS.
2. `.env` :
   - `NODE_ENV=production` ;
   - `PUBLIC_ORIGIN=https://www.votre-domaine.ma` ;
   - `TRUST_PROXY=1` (derrière Nginx ou Caddy) ;
   - des secrets **nouveaux** et forts.
3. `center.config.js` : renseigner `whatsapp` et `siteUrl`, et si possible `phone`, `address`, `openingHours`.
4. Installer et lancer :

   ```bash
   npm ci
   npm run db:up
   NODE_ENV=production npm run build
   npm run admin:create -- email@exemple.ma "Nom"
   npm start   # à superviser avec systemd ou pm2
   ```

5. Reverse proxy HTTPS (compression gzip/brotli activée), par exemple avec Caddy :

   ```
   www.votre-domaine.ma {
     encode zstd gzip
     reverse_proxy 127.0.0.1:4000
   }
   ```

6. Sauvegarder chaque jour la base (`mongodump` avec l'utilisateur root) et conserver la clé de chiffrement **ailleurs**.
7. Déclarer le site dans Google Search Console (`/sitemap.xml`) et créer ou mettre à jour la fiche Google Business Profile du centre (même nom, adresse, téléphone que sur le site).

## Avis Google

Deux sources officielles sont possibles. Le site choisit seul : Business Profile si une copie est disponible,
sinon Places, sinon le simple lien `googleReviewsUrl`.

### Option rapide : API Places (New), fonctionne sur Vercel

Cette option donne la **note**, le **nombre total d'avis** et **au plus 5 avis**, choisis par Google par pertinence.
Elle n'exige ni serveur ni demande d'accès : les fonctions Vercel `api/reviews` et `api/reviews/summary` appellent
Google directement.

1. [Google Cloud Console](https://console.cloud.google.com) : créer un projet et **activer la facturation**.
   Places est payant au-delà de l'usage gratuit mensuel ; consulter la tarification de *Place Details — Enterprise + Atmosphere*.
2. Activer **Places API (New)**.
3. *APIs & Services → Credentials → Create credentials → API key*, puis la restreindre à *Places API (New)*
   (*API restrictions*).
4. **Plafonner l'usage** : *Places API (New) → Quotas*, limiter les requêtes par jour (par exemple 300), et créer
   une alerte de budget. Les règles Google interdisent de mettre les avis en cache : chaque affichage de la section
   fait un appel.
5. Trouver l'identifiant de la fiche :

   ```bash
   GOOGLE_PLACES_API_KEY=… npm run places:find -- "Centre Benchekroun radiologie Fès"
   ```

6. Sur **Vercel** : *Project → Settings → Environment Variables*, ajouter `GOOGLE_PLACES_API_KEY` et `GOOGLE_PLACE_ID`
   (Production), puis redéployer. Sur un serveur Express, mettre les mêmes variables dans `.env`.

Le site affiche les attributions exigées par Google : photo, nom et profil de l'auteur ; lien vers chaque avis sur
Google Maps ; mention « Google Maps » et explication de l'ordre des avis. Les réponses du centre ne sont pas fournies
par cette API.

### Option complète : API Google Business Profile


Cette option affiche **tous** les avis avec texte et les **réponses du centre**. Ils sont obtenus par l'API officielle
Google Business Profile. Elle n'utilise ni scraping, ni API non officielle, et n'invente aucun avis.
Tant que l'intégration n'est pas active, la section affiche seulement le lien `googleReviewsUrl` de `center.config.js`
s'il est renseigné ; sinon, elle reste masquée.

**API utilisées** (autorisation OAuth `https://www.googleapis.com/auth/business.manage`) :

| Rôle | Appel |
| --- | --- |
| Comptes | `GET mybusinessaccountmanagement.googleapis.com/v1/accounts` |
| Établissements | `GET mybusinessbusinessinformation.googleapis.com/v1/accounts/{id}/locations?readMask=…` |
| Avis, note moyenne, total | `GET mybusiness.googleapis.com/v4/accounts/{id}/locations/{id}/reviews` (50 par page) |

**Ce que Google exige avant que cela fonctionne** (rien ne peut être contourné côté site) :

1. Une fiche Google Business Profile **vérifiée et active depuis plus de 60 jours**, dont vous êtes propriétaire ou gestionnaire.
2. Un projet **Google Cloud** : noter son *numéro de projet*.
3. **Demander l'accès à l'API** : formulaire de contact Google Business Profile API → *Application for Basic API Access*,
   avec l'adresse e-mail propriétaire ou gestionnaire de la fiche et le numéro de projet. Tant que la demande n'est pas
   acceptée, le quota vaut **0** : l'administration affiche alors « accès à l'API pas encore approuvé ».
4. Après acceptation, activer dans Google Cloud : *My Business Account Management API*, *My Business Business Information API*
   et *Google My Business API* (avis).
5. *APIs & Services → Credentials* : créer un identifiant OAuth de type **Application Web**, avec pour URI de redirection
   autorisée `https://<votre-site>/api/google/oauth/callback`. Configurer l'écran de consentement OAuth.
6. Renseigner sur le serveur `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` et `GOOGLE_REDIRECT_URI` (voir `.env.example`).
7. Dans l'administration, menu **Avis Google** (administrateurs) : *Connecter le compte Google*, puis *Choisir
   l'établissement*. La première synchronisation démarre aussitôt.

**Fonctionnement**

- Les patients ne déclenchent **jamais** d'appel à Google. Le site lit une copie en base (`review_cache`), renouvelée
  automatiquement toutes les `REVIEWS_SYNC_HOURS` heures (12 par défaut) ou à la demande (*Synchroniser maintenant*).
- Les règles de l'API Google limitent la conservation à **30 jours** : la copie expire d'elle-même, et chaque
  synchronisation la remplace entièrement (un avis retiré de Google disparaît du site).
- La note moyenne et le nombre total d'avis sont ceux **fournis par Google**, jamais recalculés. Les avis avec texte sont
  affichés du plus récent au plus ancien, **sans tri ni filtre selon la note**. Aucun avis ne peut être modifié dans
  l'administration ; on peut seulement masquer toute la section.
- Si Google est indisponible (réseau, quota, autorisation retirée), l'erreur est affichée dans l'administration et la
  dernière copie valide reste visible.
- Sécurité : le secret OAuth reste sur le serveur ; le jeton de rafraîchissement est chiffré (AES-256-GCM) en base,
  le jeton d'accès n'est gardé qu'en mémoire. Aucun jeton n'est renvoyé par l'API ni écrit dans les journaux. La connexion
  est protégée par un `state` à usage unique, et chaque action d'administration est journalisée.
- Test sans compte Google : `npm run test:e2e:google`. Il utilise un simulateur local des API Google, au format documenté.

## Hébergement sur Render (le plus simple)

Le site seul est déjà publié sur Vercel, mais **sans serveur** : les demandes ne sont pas enregistrées et le dépôt
d'ordonnance n'est pas possible. Le site bascule alors tout seul sur WhatsApp. Pour activer l'enregistrement,
l'administration et le lien sécurisé vers l'ordonnance, il faut héberger le serveur. Render sert le site, l'API et
l'administration sur une seule adresse HTTPS.

1. **Base de données — MongoDB Atlas** (https://cloud.mongodb.com)
   - créer un cluster dans une région européenne proche (Paris ou Francfort). L'offre gratuite (512 Mo) suffit
     pour les demandes, mais pas pour des mois d'ordonnances : prévoir une offre payante si le dépôt est activé ;
   - *Database Access* : créer un utilisateur avec le rôle « readWrite » sur la base `benchekroun` ;
   - *Network Access* : autoriser `0.0.0.0/0` (Render n'a pas d'adresse IP fixe ; l'accès reste protégé par mot de passe et TLS) ;
   - copier la chaîne de connexion : `mongodb+srv://utilisateur:motdepasse@cluster…/benchekroun?retryWrites=true&w=majority`.
2. **Clé de chiffrement** : la générer sur votre ordinateur et la ranger dans un coffre-fort de mots de passe.

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

3. **Render** (https://render.com) : *New → Blueprint*, choisir ce dépôt GitHub. Render lit `render.yaml` et demande
   `PUBLIC_ORIGIN`, `MONGODB_URI` et `DATA_ENCRYPTION_KEY`. Pour `PUBLIC_ORIGIN`, mettre l'adresse donnée par Render
   (`https://crdi-benchekroun.onrender.com`) ou votre nom de domaine, une fois branché (*Settings → Custom Domains*).
4. **Premier compte administrateur**, depuis votre ordinateur, avec les mêmes valeurs que sur Render :

   ```bash
   cat > .env.render <<'ENV'
   NODE_ENV=production
   PUBLIC_ORIGIN=https://crdi-benchekroun.onrender.com
   MONGODB_URI=mongodb+srv://…
   DATA_ENCRYPTION_KEY=…
   HASH_SECRET=…   # copié depuis Render → Environment
   ENV
   node --env-file=.env.render backend/scripts/admin.js create email@exemple.ma "Nom"
   rm .env.render
   ```

5. **Ouvrir** `https://…/admin/`, se connecter, puis faire une demande de test avec une ordonnance depuis le site Render.

Le site à communiquer aux patients devient alors l'adresse Render (ou votre domaine). Le dépôt d'ordonnance
(`prescriptionUpload: true`) ne doit être utilisé avec de vrais patients qu'après l'autorisation de la CNDP.

## À compléter par le centre

- [ ] Numéro WhatsApp officiel → `center.config.js`
- [ ] Adresse, téléphone, horaires, coordonnées GPS et lien Google Maps
- [ ] Photos professionnelles (façade réelle, salles, équipements, équipe, portrait du médecin)
- [ ] Biographie du médecin
- [ ] **Validation médicale** des textes des pages examens (`frontend/src/i18n/*.js → examPage`) par la radiologue
- [ ] Autres examens réalisés au centre (scanner, échographie…), à ajouter uniquement s'ils sont confirmés

## La page d'accueil : une visite du centre pilotée par le défilement

Quand une vidéo est configurée (`center.config.js` → `film`), toute la page d'accueil est une seule visite : la
vidéo réelle du centre est le décor, fixe, de la page, et le contenu du site défile par-dessus en commandant sa
progression. Code : `frontend/src/pages/film.js` (gabarit), `frontend/src/js/film.js` (moteur),
`frontend/src/css/film.css` (styles).

| Scène | Ce que montre la vidéo | Ce qui apparaît par-dessus |
| --- | --- | --- |
| Arrivée | l'accueil, on entre | le nom (`film.title`), la phrase d'accueil |
| La visite | les salles, une à une | pour chaque lieu, une composition : ses photos réelles et son texte ; pour le scanner, l'IRM, la mammographie et l'échographie : la fiche de l'examen (dépliable), le lien vers sa page et la demande de rendez-vous |
| Le médecin | son bureau (la vidéo ralentit) | sa photo, son nom, sa présentation, ses domaines, rendez-vous |
| Le centre | la façade, de jour | le centre et deux photos (salle de soins, accueil), ses engagements, les avis Google |
| Contact | la façade | la photo de la façade et la carte, adresse, itinéraire, téléphone, WhatsApp, rendez-vous en trois gestes |
| Fin | le bâtiment vu de loin, le soir | le nom, le mot de la fin, le bouton de rendez-vous |

- **Photos des scènes** : chaque lieu de la visite montre ses photos au premier plan, la vidéo du lieu restant
  visible derrière, avec une mise en page propre à chaque lieu (accueil : grande photo et détail de l'enseigne ;
  parcours : bandeau en arche ; scanner : portrait et plafond lumineux ; radiographie : cadre au filet ; IRM :
  photo pleine hauteur ; mammographie : triptyque titre, arche, informations ; panoramique : diptyque). Les
  photos se choisissent dans `center.config.js` → `placements` : `visit.<lieu>` (photo principale),
  `visit.<lieu>.detail` (seconde photo, facultative), `visit.centre`, `visit.centre.detail`, `visit.access`.
  Un lieu sans photo (aujourd'hui l'échographie) garde un texte seul sur la vidéo ; il suffit de déclarer sa
  photo dans `photos` puis `'visit.ultrasound': '<clé>'` pour qu'elle s'affiche, dans un médaillon rond.
- **Vidéo** : un MP4 servi par le site (`frontend/public/videos/`), jamais un lecteur YouTube intégré, qui ne
  permet pas de piloter la vidéo image par image.
- **Montage** : `npm run video:montage -- chemin/vers/video-du-centre.mp4` garde de la vidéo d'origine les plans
  utiles (liste en tête de `scripts/montage-visite.js`), les relie par des fondus, encode la vidéo paysage et la
  vidéo verticale pour téléphone (chaque plan y est recadré sur son sujet), extrait les images d'ouverture et
  affiche `duration` et `scenes` à recopier dans `center.config.js`. Aucun mouvement de caméra n'est ajouté.
- **Définition** : le fichier actuel vient d'une source 640 × 360, agrandie avec soin — l'image reste douce en
  plein écran. Avec l'original HD (même montage que la vidéo YouTube), relancer `video:montage` suffit.
- **Rythme** : `film.pace` (hauteur de défilement par seconde de vidéo). Les passages de lecture ne couvrent que
  deux ou trois secondes de vidéo : elle continue d'avancer, très lentement, derrière le texte.
- **Défilement** : GSAP + ScrollTrigger (dépendance npm `gsap`, copiée dans `dist/assets/…/vendor/` par le build :
  aucun CDN, la CSP stricte reste inchangée).
- **Replis automatiques** : images fixes (une par lieu, sans défilement de la vidéo) si le visiteur a demandé
  moins d'animations ou l'économie de données, ou si l'appareil met trop de temps à afficher les images ;
  contenu sur l'image d'ouverture si la vidéo est illisible ou sans JavaScript.
- **Sans vidéo** (`film.src: null`) : la page d'accueil reprend ses sections classiques.
