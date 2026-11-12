import { existsSync } from 'node:fs';
import env from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { initCrypto } from './utils/crypto.js';
import logger from './utils/logger.js';
import { createApp, DIST } from './app.js';

initCrypto({ encryptionKey: env.DATA_ENCRYPTION_KEY, hashSecret: env.HASH_SECRET });
await connectDb(env.MONGODB_URI);

if (!existsSync(DIST)) logger.warn('frontend/dist introuvable : lancez `npm run build` pour générer le site.');

const server = createApp().listen(env.PORT, () => {
  logger.info(`Serveur prêt sur http://localhost:${env.PORT}`);
});
server.headersTimeout = 30_000;
server.requestTimeout = 30_000;

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, 'Arrêt en cours…');
  server.close(async () => {
    await disconnectDb();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => logger.error({ reason: String(reason) }, 'unhandledRejection'));
