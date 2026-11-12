// Exécuté une seule fois, à la création du volume.
// Crée un utilisateur applicatif limité à readWrite sur SA base (principe du moindre privilège) :
// l'application ne se connecte jamais avec le compte root.
const dbName = process.env.MONGO_APP_DB || 'benchekroun';
const user = process.env.MONGO_APP_USER;
const pwd = process.env.MONGO_APP_PASSWORD;
if (!user || !pwd) throw new Error('MONGO_APP_USER / MONGO_APP_PASSWORD manquants');

db.getSiblingDB(dbName).createUser({
  user,
  pwd,
  roles: [{ role: 'readWrite', db: dbName }],
});
print(`Utilisateur applicatif "${user}" créé sur la base "${dbName}"`);
