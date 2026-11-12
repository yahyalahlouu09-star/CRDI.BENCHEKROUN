import { makeHandler } from './_handler.js';

/** GET /api/reviews/summary — note et nombre total d'avis renvoyés par Google. */
export default makeHandler({ summary: true });
