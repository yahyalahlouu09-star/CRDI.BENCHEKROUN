import net from 'node:net';
import env from '../config/env.js';

/**
 * Analyse antivirus par le démon ClamAV (clamd), protocole INSTREAM, sans dépendance externe.
 * Le fichier est envoyé en mémoire par morceaux ; il n'est jamais écrit sur le disque du serveur web.
 *
 * Retourne { status: 'clean' } | { status: 'infected', signature } | { status: 'unavailable', reason }.
 */
const CHUNK = 64 * 1024;

export const clamavConfigured = () => Boolean(env.CLAMAV_HOST);

/** Interprète la réponse de clamd (exportée pour les tests). */
export function parseClamdReply(reply) {
  const text = String(reply).replace(/\0/g, '').trim();
  if (/: OK$/.test(text)) return { status: 'clean' };
  const found = text.match(/: (.+) FOUND$/);
  if (found) return { status: 'infected', signature: found[1].slice(0, 120) };
  return { status: 'unavailable', reason: text.includes('size limit') ? 'size_limit' : 'bad_reply' };
}

export function scanBuffer(buf, { host = env.CLAMAV_HOST, port = env.CLAMAV_PORT, timeoutMs = 30_000 } = {}) {
  if (!host) return Promise.resolve({ status: 'unavailable', reason: 'not_configured' });
  return new Promise((resolve) => {
    const chunks = [];
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };
    const socket = net.createConnection({ host, port }, () => {
      socket.write('zINSTREAM\0');
      for (let i = 0; i < buf.length; i += CHUNK) {
        const part = buf.subarray(i, i + CHUNK);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(part.length);
        socket.write(size);
        socket.write(part);
      }
      socket.write(Buffer.alloc(4)); // fin du flux
    });
    socket.setTimeout(timeoutMs, () => done({ status: 'unavailable', reason: 'timeout' }));
    socket.on('data', (d) => chunks.push(d));
    socket.on('end', () => done(parseClamdReply(Buffer.concat(chunks).toString('utf8'))));
    socket.on('error', (err) => done({ status: 'unavailable', reason: err.code ?? 'error' }));
  });
}
