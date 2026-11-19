import { Router } from 'express';
import { asyncHandler as h } from '../utils/httpError.js';
import { requirePermission } from '../middleware/auth.js';
import { syncLimiter } from '../middleware/rateLimit.js';
import {
  googleConnect,
  googleDisconnect,
  googleLocations,
  googleSettings,
  googleStatus,
  googleSync,
  listReviews,
  oauthCallback,
  reviewsSummary,
} from '../controllers/reviewsController.js';

/** Public : avis Google en lecture seule (copie en base, aucun appel à Google pendant la visite). */
export const publicReviews = Router();
publicReviews.get('/reviews', h(listReviews));
publicReviews.get('/reviews/summary', h(reviewsSummary));
publicReviews.get('/google/oauth/callback', h(oauthCallback));

/** Administration : permission google:manage (montée derrière requireAuth). */
export const adminGoogle = Router();
adminGoogle.use(requirePermission('google:manage'));
adminGoogle.get('/google', h(googleStatus));
adminGoogle.get('/google/connect', h(googleConnect));
adminGoogle.get('/google/locations', h(googleLocations));
adminGoogle.put('/google/settings', h(googleSettings));
adminGoogle.post('/google/sync', syncLimiter, h(googleSync));
adminGoogle.delete('/google/connection', h(googleDisconnect));
