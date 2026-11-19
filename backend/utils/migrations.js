import User from '../models/User.js';
import logger from './logger.js';

/**
 * Migrations idempotentes exécutées au démarrage :
 *  - ancien rôle « staff » → « secretary » ;
 *  - s'il n'existe aucun super administrateur, le plus ancien administrateur actif le devient
 *    (il devra configurer la double authentification à sa prochaine connexion).
 */
export async function runMigrations() {
  const coll = User.collection;
  const staff = await coll.updateMany({ role: 'staff' }, { $set: { role: 'secretary' } });
  if (staff.modifiedCount) logger.info({ count: staff.modifiedCount }, 'Migration : rôle staff → secretary');

  if (!(await coll.countDocuments({ role: 'super_admin', active: true }))) {
    const first = await coll.find({ role: 'admin', active: true }).sort({ createdAt: 1 }).limit(1).next();
    if (first) {
      await coll.updateOne({ _id: first._id }, { $set: { role: 'super_admin' }, $inc: { tokenVersion: 1 } });
      logger.info({ role: 'super_admin' }, 'Migration : premier administrateur promu super administrateur');
    }
  }
}
