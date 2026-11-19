# Sécurité — Centre Benchekroun

Guide d'exploitation des protections du site (patients) et de l'administration (équipe).
Rapport d'audit détaillé : voir le document « Audit de sécurité » partagé séparément.

> ⚠️ La technique ne suffit pas à rendre le traitement conforme à la loi 09-08 : voir § 9.

## 1. Architecture et données traitées

| Élément | Rôle | Données |
|---|---|---|
| `frontend/` (HTML/CSS/JS généré) | site public + administration | aucune donnée stockée côté navigateur (sauf la langue choisie) |
| `backend/` (Node.js / Express 5 / Mongoose) | API | — |
| MongoDB (Atlas ou Docker local) | stockage | demandes de RDV (nom, téléphone, remarque **chiffrés** AES-256-GCM), ordonnances (**chiffrées**), comptes, sessions, journal d'audit |
| ClamAV (clamd) | antivirus des ordonnances | aucun stockage |

Données de santé : examen demandé, remarque libre, ordonnance. Aucune donnée médicale dans les URL ni dans les journaux.

## 2. Comptes et rôles (RBAC)

Les droits sont définis à un seul endroit : `backend/config/roles.js`. Le serveur décide toujours à partir du rôle **enregistré en base**.

| Permission | Super admin | Admin | Médecin | Secrétariat |
|---|:-:|:-:|:-:|:-:|
| Voir / traiter les demandes | ✓ | ✓ | ✓ | ✓ |
| Ouvrir une ordonnance | ✓ | ✓ | ✓ | ✓ ¹ |
| Supprimer demande / ordonnance | ✓ | ✓ | | |
| Gérer les comptes Médecin / Secrétariat | ✓ | ✓ | | |
| Gérer les comptes Admin / Super admin | ✓ | | | |
| Lire le journal d'audit | ✓ | ✓ | | |
| Vérifier l'intégrité du journal | ✓ | | | |
| Avis Google, quarantaine | ✓ | ✓ | | |

¹ nécessaire pour orienter l'examen ; retirez `secretary` de `prescriptions:read` si le médecin préfère être seul à les lire.

Au premier démarrage après la mise à jour : `staff` → `secretary` ; le plus ancien administrateur devient `super_admin`.

**Créer le premier compte** (accès serveur) : `npm run admin:create -- email@centre.ma "Nom"` (super administrateur).

## 3. Connexion

- Mots de passe : **Argon2id** (64 Mio, t=3). Les anciens hachages bcrypt sont convertis automatiquement à la connexion suivante.
- Politique : 12 caractères minimum (phrase de passe recommandée), pas de mot de passe courant, ni nom ni e-mail.
- **Double authentification TOTP** obligatoire pour `MFA_REQUIRED_ROLES` (par défaut super_admin, admin, doctor ; **recommandé : ajouter secretary**). Configurée à la première connexion (QR code) ; 10 codes de secours à usage unique.
- Brute force : 10 essais / 15 min / IP ; verrouillage du compte après 5 échecs, **progressif** (15 min → 30 min → 1 h … 24 h) ; réponse ralentie après chaque échec ; temps de réponse identique pour un e-mail inconnu.
- Sessions **côté serveur** (collection `sessions`) : cookie `__Host-bk_session` HttpOnly, Secure, SameSite=Strict, sans durée (fermé avec le navigateur) ; nouvel identifiant à chaque étape (anti-fixation) ; déconnexion après `SESSION_IDLE_MINUTES` d'inactivité et au plus tard `SESSION_HOURS` ; un cookie rejoué depuis un autre navigateur ferme la session (alerte).
- « Mon compte » : voir et fermer ses sessions, se déconnecter partout, gérer la 2FA.

**Téléphone perdu** : un administrateur clique « Réinitialiser la 2FA » sur le compte, ou en secours sur le serveur : `npm run admin:mfa-reset -- email@centre.ma`.

## 4. Formulaire de rendez-vous

Pot de miel → 5 demandes / heure / IP → identifiant de soumission unique (pas de doublon sur double clic) → 3 demandes / 24 h / numéro (`MAX_REQUESTS_PER_PHONE_DAY`) → **CAPTCHA adaptatif** Cloudflare Turnstile (facultatif) demandé seulement si l'IP ou le numéro a déjà envoyé une demande récemment. Validation stricte côté serveur (types, longueurs, listes fermées, propriétés inconnues refusées), CSRF (Origin + JSON + SameSite).

## 5. Ordonnances

Liste blanche PDF/JPEG/PNG ; extension + type annoncé + signature binaire doivent concorder ; 10 Mo max ; **antivirus ClamAV** ; images réencodées (métadonnées GPS supprimées, fichiers piégés neutralisés) ; PDF avec contenu actif (JavaScript, Launch, fichiers joints…) refusés ; nom de stockage aléatoire ; contenu **chiffré** en base ; aucune URL publique ; lecture uniquement via l'administration authentifiée, chaque accès journalisé ; suppression automatique avec la demande (`retentionDays`, 180 jours).

Fichier infecté → **quarantaine** chiffrée 30 jours (collection `quarantine`, métadonnées visibles par les administrateurs : `GET /api/admin/quarantine`), alerte, refus.

ClamAV :
- local : `npm run db:up` démarre MongoDB **et** ClamAV ; `.env` → `CLAMAV_HOST=127.0.0.1` ;
- production : service privé `clamav/clamav:stable` (Render « Private Service », ~1,5 Go de RAM) ; `CLAMAV_HOST=<nom interne>` et `CLAMAV_REQUIRED=true` (refus des envois si l'antivirus est indisponible).

## 6. Navigateur

CSP stricte sans `unsafe-inline` ni `unsafe-eval` (seule exception : `challenges.cloudflare.com` si Turnstile est activé), `frame-ancestors 'none'`, HSTS 2 ans en production, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, méthodes HTTP limitées, requêtes malformées rejetées, `Cache-Control: no-store` sur toute l'API. Aucune donnée injectée via `innerHTML`.

## 7. Journaux, audit, alertes

- Journaux applicatifs JSON (stdout/stderr) ; masquage automatique des mots de passe, jetons, noms, téléphones, e-mails, notes et fichiers. Rotation : assurée par l'hébergeur (Render) ou `logrotate`/journald sur un serveur.
- Journal d'audit en base (1 an) : connexions, échecs, verrouillages, 2FA, accès aux ordonnances, changements de statut, comptes. **Chaîné par HMAC** : une modification ou une suppression est détectée (« Journal → Vérifier l'intégrité », super admin). Ne jamais supprimer d'entrées à la main.
- Alertes (`ALERT_WEBHOOK_URL`, Slack/Discord/Teams) : compte verrouillé, 2FA attaquée, vol de session suspecté, fichier en quarantaine, journal altéré, création de super admin.

## 8. MongoDB et sauvegardes

- Authentification obligatoire ; compte applicatif `readWrite` sur sa seule base (jamais root) ; port Docker lié à 127.0.0.1.
- **Atlas** : Network Access = IP de sortie de l'hébergeur uniquement (jamais `0.0.0.0/0`) ; utilisateur applicatif avec rôle `readWrite@benchekroun` ; utilisateur de sauvegarde `read@benchekroun` ; TLS imposé (le serveur refuse de démarrer sans TLS en production) ; activer les sauvegardes Atlas (Cloud Backup) en plus.
- Injection NoSQL : `sanitizeFilter` global + validateurs stricts.
- Sauvegarde chiffrée : `npm run backup` (mongodump → AES-256-GCM, clé `BACKUP_ENCRYPTION_KEY` différente de `DATA_ENCRYPTION_KEY`, rotation `BACKUP_KEEP_DAYS`). Restauration : `npm run backup:restore -- fichier.bkb` (intégrité vérifiée avant toute écriture). **Tester une restauration chaque mois sur une base de test.**
- Clés : `DATA_ENCRYPTION_KEY` et `BACKUP_ENCRYPTION_KEY` dans un coffre-fort de mots de passe, hors du serveur. Les perdre = perdre les données.

Plan de reprise (objectifs indicatifs : perte ≤ 24 h, remise en service ≤ 4 h) : 1) recréer le service depuis GitHub (`render.yaml`) ; 2) restaurer la dernière sauvegarde ; 3) remettre les variables d'environnement depuis le coffre-fort ; 4) `npm run test:e2e` sur la nouvelle instance ; 5) consigner l'incident.

## 9. Loi 09-08 / CNDP — à faire par le responsable du traitement

Le code applique la minimisation, le chiffrement, la traçabilité et la conservation limitée, mais **n'assure pas la conformité à lui seul**. À vérifier avec un juriste ou un DPO :

1. Données de santé = données sensibles : **demande d'autorisation préalable** à la CNDP avant la mise en production (modèle de demande type pour le suivi des patients publié par la CNDP fin 2025).
2. Hébergement hors du Maroc (Render Francfort, MongoDB Atlas, Cloudflare, Google) = **transfert à l'étranger** : autorisation CNDP ou base légale applicable.
3. Mentions d'information (page Confidentialité) : responsable, finalités, destinataires, durée (180 jours), droits d'accès/rectification/opposition, numéro d'autorisation CNDP une fois obtenu.
4. Contrats de sous-traitance avec les hébergeurs ; registre des traitements ; procédure de violation de données.
5. Secret médical : former l'équipe (accès nominatifs, pas de partage de compte, verrouillage des postes).

## 10. Avant la mise en production — checklist

- [ ] `NODE_ENV=production`, `PUBLIC_ORIGIN=https://…`, `TRUST_PROXY=1`
- [ ] secrets générés et stockés hors du dépôt ; `.env` jamais commité
- [ ] `MFA_REQUIRED_ROLES=super_admin,admin,doctor,secretary`
- [ ] ClamAV joignable, `CLAMAV_REQUIRED=true`
- [ ] Atlas : liste d'IP restreinte, TLS, sauvegardes activées, comptes séparés
- [ ] `ALERT_WEBHOOK_URL` configuré ; test d'alerte reçu
- [ ] `npm test` et `npm run test:e2e` verts ; `npm audit --omit=dev` sans vulnérabilité
- [ ] sauvegarde + restauration testées
- [ ] autorisations CNDP obtenues
- [ ] supprimer `_archive/` (anciens `.env` et ancien code PHP) du poste et de tout serveur
