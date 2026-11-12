import mongoose from 'mongoose';
import logger from '../utils/logger.js';

// Anti-injection NoSQL : tout objet `{ $… }` venant d'une requête est neutralisé dans les filtres.
// Les filtres construits par le serveur avec des opérateurs utilisent `mongoose.trusted(...)`.
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

export async function connectDb(uri) {
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB déconnecté'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnecté'));
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 10,
    autoIndex: true,
  });
  logger.info({ db: mongoose.connection.name }, 'MongoDB connecté');
}

export const disconnectDb = () => mongoose.disconnect();
