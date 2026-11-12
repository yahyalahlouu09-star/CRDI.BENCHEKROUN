/** Erreur métier avec code HTTP et code machine stable (le front traduit le code, jamais le message). */
export class HttpError extends Error {
  constructor(status, code, details) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** Enveloppe un contrôleur async pour transmettre ses erreurs au gestionnaire central. */
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
