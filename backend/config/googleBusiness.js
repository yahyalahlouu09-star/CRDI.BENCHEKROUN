/**
 * Google Business Profile — configuration serveur (jamais transmise au navigateur).
 * Toutes ces variables sont FACULTATIVES : sans elles, la section « avis » reste simplement masquée.
 *
 *   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET   identifiants OAuth du projet Google Cloud
 *   GOOGLE_REDIRECT_URI                       https://<site>/api/google/oauth/callback
 *   GOOGLE_REFRESH_TOKEN                      facultatif : sinon, connexion depuis l'administration
 *   GOOGLE_ACCOUNT_ID / GOOGLE_LOCATION_ID    facultatifs : sinon, choix depuis l'administration
 *   REVIEWS_SYNC_HOURS                        intervalle de synchronisation (défaut 12 h)
 */
const v = (name) => process.env[name]?.trim() || null;
const digits = (s) => (s ? String(s).replace(/^(accounts|locations)\//, '') : null);

const hours = Number(process.env.REVIEWS_SYNC_HOURS ?? 12);

export default Object.freeze({
  clientId: v('GOOGLE_CLIENT_ID'),
  clientSecret: v('GOOGLE_CLIENT_SECRET'),
  redirectUri: v('GOOGLE_REDIRECT_URI'),
  refreshToken: v('GOOGLE_REFRESH_TOKEN'),
  accountId: digits(v('GOOGLE_ACCOUNT_ID')),
  locationId: digits(v('GOOGLE_LOCATION_ID')),
  syncHours: Number.isFinite(hours) && hours >= 1 && hours <= 168 ? hours : 12,

  /** Autorisation OAuth requise par toutes les API Business Profile utilisées ici. */
  scope: 'https://www.googleapis.com/auth/business.manage',

  // Adresses des services Google (remplaçables uniquement pour les tests automatisés).
  endpoints: {
    auth: v('GOOGLE_AUTH_URL') ?? 'https://accounts.google.com/o/oauth2/v2/auth',
    token: v('GOOGLE_TOKEN_URL') ?? 'https://oauth2.googleapis.com/token',
    accounts: v('GOOGLE_ACCOUNTS_API') ?? 'https://mybusinessaccountmanagement.googleapis.com/v1',
    locations: v('GOOGLE_LOCATIONS_API') ?? 'https://mybusinessbusinessinformation.googleapis.com/v1',
    reviews: v('GOOGLE_REVIEWS_API') ?? 'https://mybusiness.googleapis.com/v4',
  },

  /** Durée maximale de conservation imposée par les règles Google Business Profile API. */
  cacheMaxDays: 30,
});
