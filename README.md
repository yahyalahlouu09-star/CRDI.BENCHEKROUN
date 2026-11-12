# Centre Benchekroun — site & plateforme de rendez-vous

Site du centre de radiologie du Dr Zineb Benchekroun (Fès), en français, arabe et anglais.
Visite immersive du centre, pages examens, et demandes de rendez-vous **par WhatsApp**, avec un espace
d'administration sécurisé pour le secrétariat.

| Couche | Technologies |
| --- | --- |
| Site public | HTML statique généré, CSS, JavaScript natif (aucun framework, aucune dépendance côté navigateur) |
| API | Node.js ≥ 20.12, Express 5, REST |
| Données | MongoDB 8 (Docker, authentification obligatoire), Mongoose |
| Sécurité | JWT en cookie HttpOnly, bcrypt, Helmet (CSP stricte), limitation de débit, chiffrement AES-256-GCM |

Dépendances serveur : `express`, `mongoose`, `helmet`, `bcrypt`, `jsonwebtoken`, `express-rate-limit`, `cookie-parser`.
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
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))" # HASH_SECRET, JWT_SECRET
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

---

## Administration

- **Rôles** :
  - `admin` : tout ;
  - `staff` (secrétariat) : demandes et tableau de bord, sans gestion des comptes, sans journal, sans suppression.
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
  - pour un administrateur bloqué, sur le serveur : `npm run admin:reset -- email@exemple.ma`.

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
- **Données minimales** : aucun document médical n'est téléversé sur le site. Le patient peut envoyer son ordonnance dans la conversation WhatsApp.
- **Authentification** :
  - JWT signé en HS256, dans un cookie `HttpOnly`, `SameSite=Strict`, `Secure` et préfixé `__Host-` en production ;
  - durée limitée (`SESSION_HOURS`).
  - L'état du compte est vérifié en base à chaque requête : la déconnexion, la désactivation ou le changement de mot de passe révoquent immédiatement les jetons.
- **Mots de passe** :
  - hachés en bcrypt (coût 12) ;
  - 12 caractères minimum, mots de passe courants refusés, ni nom ni e-mail ;
  - verrouillage 15 min après 5 échecs ;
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
   JWT_SECRET=…    # copié depuis Render → Environment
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
