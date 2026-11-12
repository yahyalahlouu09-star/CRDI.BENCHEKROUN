import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { HttpError } from './httpError.js';

/**
 * Contrôle d'une ordonnance envoyée par un patient.
 *
 * Trois vérifications indépendantes doivent concorder : l'extension du nom de fichier, le type annoncé
 * par le navigateur (Content-Type) et la signature réelle du contenu (premiers octets). Tout le reste
 * (exécutables, archives, SVG, HTML, documents bureautiques…) est refusé.
 *
 * - PDF : refusé s'il contient du contenu actif (JavaScript, lancement d'application, fichiers joints).
 * - Images : réencodées. Les métadonnées (position GPS, appareil…) disparaissent et un fichier « piégé »
 *   (polyglotte) ne survit pas à la conversion.
 */
export const MAX_BYTES = 10 * 1024 * 1024;

export const TYPES = {
  'application/pdf': { ext: ['pdf'], magic: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  'image/jpeg': { ext: ['jpg', 'jpeg'], magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: ['png'], magic: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
};
export const ACCEPTED_MIME = Object.keys(TYPES);

// Noms PDF déclenchant une action : script, lancement, fichier embarqué, formulaire soumis vers l'extérieur.
const PDF_ACTIVE = /\/(JavaScript|JS|Launch|EmbeddedFile|EmbeddedFiles|SubmitForm|ImportData|RichMedia|XFA)\b/;

/** Nom d'origine nettoyé (affiché au secrétariat ; jamais utilisé comme nom de stockage). */
export function cleanName(raw) {
  let name = '';
  try {
    name = decodeURIComponent(String(raw ?? ''));
  } catch {
    name = '';
  }
  name = name
    .replace(/[\\/]/g, '_')
    .replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, '')
    .trim()
    .slice(-120);
  return name || 'ordonnance';
}

/** Vérifie et normalise le fichier. Renvoie { data, mime, size, originalName, storageName }. */
export async function inspectPrescription(buf, declaredType, rawName) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) throw new HttpError(400, 'file_empty');
  if (buf.length > MAX_BYTES) throw new HttpError(413, 'file_too_large');

  const mime = String(declaredType ?? '').split(';')[0].trim().toLowerCase();
  const type = TYPES[mime];
  if (!type) throw new HttpError(415, 'file_type');

  const originalName = cleanName(rawName);
  const ext = originalName.includes('.') ? originalName.split('.').pop().toLowerCase() : '';
  if (!type.ext.includes(ext)) throw new HttpError(415, 'file_type');
  if (!type.magic(buf)) throw new HttpError(415, 'file_type');

  let data = buf;
  if (mime === 'application/pdf') {
    if (PDF_ACTIVE.test(buf.toString('latin1'))) throw new HttpError(415, 'file_unsafe');
  } else {
    try {
      const img = sharp(buf, { limitInputPixels: 60_000_000, failOn: 'error' }).rotate(); // applique l'orientation, puis l'oublie
      data =
        mime === 'image/png'
          ? await img.png({ compressionLevel: 8 }).toBuffer()
          : await img.jpeg({ quality: 92, mozjpeg: true }).toBuffer();
    } catch {
      throw new HttpError(415, 'file_type');
    }
    if (data.length > MAX_BYTES) throw new HttpError(413, 'file_too_large');
  }

  return { data, mime, size: data.length, originalName, storageName: `${randomUUID()}.${type.ext[0]}` };
}
