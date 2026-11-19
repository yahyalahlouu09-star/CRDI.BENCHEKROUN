/**
 * Contrôle d'accès par rôle (RBAC). SEULE source de vérité des droits : le serveur décide toujours à partir du
 * rôle enregistré EN BASE (jamais à partir d'une valeur envoyée par le navigateur).
 *
 *   super_admin  — tout, y compris les comptes administrateurs, l'intégrité du journal et l'intégration Google.
 *   admin        — gestion courante : demandes, ordonnances, suppression, comptes Médecin/Secrétaire, journal.
 *   doctor       — consultation des demandes et des ordonnances, note interne. Aucune gestion de comptes.
 *   secretary    — traitement des demandes (statut, note) et consultation des ordonnances pour orienter l'examen.
 *
 * Pour retirer un droit à un rôle, il suffit de l'enlever de la liste ci-dessous.
 */
export const ROLES = ['super_admin', 'admin', 'doctor', 'secretary'];

export const PERMISSIONS = Object.freeze({
  'requests:read': ['super_admin', 'admin', 'doctor', 'secretary'],
  'requests:update': ['super_admin', 'admin', 'doctor', 'secretary'],
  'requests:delete': ['super_admin', 'admin'],
  'prescriptions:read': ['super_admin', 'admin', 'doctor', 'secretary'],
  'prescriptions:delete': ['super_admin', 'admin'],
  'stats:read': ['super_admin', 'admin', 'doctor', 'secretary'],
  'users:read': ['super_admin', 'admin'],
  'users:manage': ['super_admin', 'admin'],
  'audit:read': ['super_admin', 'admin'],
  'audit:verify': ['super_admin'],
  'quarantine:read': ['super_admin', 'admin'],
  'google:manage': ['super_admin', 'admin'],
});

/** Rôles qu'un compte peut créer / modifier : un administrateur ne touche jamais un compte de même niveau ou supérieur. */
const MANAGEABLE = {
  super_admin: ['super_admin', 'admin', 'doctor', 'secretary'],
  admin: ['doctor', 'secretary'],
  doctor: [],
  secretary: [],
};

export const can = (role, permission) => Boolean(PERMISSIONS[permission]?.includes(role));
export const canManageRole = (actorRole, targetRole) => Boolean(MANAGEABLE[actorRole]?.includes(targetRole));
export const manageableRoles = (actorRole) => [...(MANAGEABLE[actorRole] ?? [])];
export const permissionsOf = (role) => Object.keys(PERMISSIONS).filter((p) => can(role, p));

/** Anciens rôles (avant RBAC à 4 niveaux) → nouveaux rôles. */
export const LEGACY_ROLES = { staff: 'secretary' };
