import express, { Router } from 'express';
import mongoose from 'mongoose';
import { asyncHandler as h } from '../utils/httpError.js';
import { requireAuth, requirePendingSession, requirePermission as can } from '../middleware/auth.js';
import { apiLimiter, loginLimiter, mfaLimiter, requestLimiter, uploadLimiter } from '../middleware/rateLimit.js';
import { noStore, sameOriginOnly } from '../middleware/security.js';
import { apiNotFound } from '../middleware/error.js';
import { createRequest, publicConfig } from '../controllers/requests.js';
import { deletePrescription, readPrescription, uploadPrescription } from '../controllers/prescriptions.js';
import { ACCEPTED_MIME, MAX_BYTES } from '../utils/prescriptionFile.js';
import { adminGoogle, publicReviews } from './reviews.js';
import {
  changePassword, listSessions, login, logout, logoutAll, me, mfaDisable, mfaEnable, mfaSetup,
  regenerateRecoveryCodes, revokeSession, verifyMfa,
} from '../controllers/auth.js';
import { deleteRequest, getRequest, listRequests, stats, updateRequest } from '../controllers/adminRequests.js';
import {
  createUser, listAudit, listQuarantine, listUsers, resetUserMfa, revokeUserSessions, setUserPassword, updateUser, verifyAudit,
} from '../controllers/users.js';

const api = Router();
api.use(noStore, apiLimiter, sameOriginOnly);

/* ── Public ─────────────────────────────────────────────── */
api.get('/health', (_req, res) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'degraded' });
});
api.get('/config', publicConfig);
api.post('/requests', requestLimiter, h(createRequest));
// Ordonnance facultative : fichier brut (pas de multipart), 10 Mo au plus, jeton à usage unique obligatoire.
api.post(
  '/requests/:ref/prescription',
  uploadLimiter,
  express.raw({ type: ACCEPTED_MIME, limit: MAX_BYTES }),
  h(uploadPrescription),
);

// Avis Google (lecture de la copie en base) et retour de connexion OAuth.
api.use(publicReviews);

/* ── Authentification ───────────────────────────────────── */
api.post('/auth/login', loginLimiter, h(login));
// Double authentification : session « en attente » uniquement (mot de passe déjà vérifié).
api.post('/auth/mfa/verify', mfaLimiter, requirePendingSession('mfa'), h(verifyMfa));
api.get('/auth/mfa/setup', requirePendingSession('mfa_setup', 'full'), h(mfaSetup));
api.post('/auth/mfa/enable', mfaLimiter, requirePendingSession('mfa_setup', 'full'), h(mfaEnable));
api.post('/auth/mfa/disable', mfaLimiter, requireAuth(), h(mfaDisable));
api.post('/auth/mfa/recovery-codes', mfaLimiter, requireAuth(), h(regenerateRecoveryCodes));
api.post('/auth/logout', requireAuth({ allowPasswordChange: true }), h(logout));
api.post('/auth/logout-all', requireAuth({ allowPasswordChange: true }), h(logoutAll));
api.get('/auth/me', requireAuth({ allowPasswordChange: true }), me);
api.get('/auth/sessions', requireAuth(), h(listSessions));
api.delete('/auth/sessions/:id', requireAuth(), h(revokeSession));
api.post('/auth/password', loginLimiter, requireAuth({ allowPasswordChange: true }), h(changePassword));

/* ── Administration : chaque route exige une permission précise (config/roles.js) ── */
const admin = Router();
admin.use(requireAuth());
admin.get('/stats', can('stats:read'), h(stats));
admin.get('/requests', can('requests:read'), h(listRequests));
admin.get('/requests/:id', can('requests:read'), h(getRequest));
admin.patch('/requests/:id', can('requests:update'), h(updateRequest));
admin.delete('/requests/:id', can('requests:delete'), h(deleteRequest));
admin.get('/requests/:id/prescription', can('prescriptions:read'), h(readPrescription));
admin.delete('/requests/:id/prescription', can('prescriptions:delete'), h(deletePrescription));
admin.get('/users', can('users:read'), h(listUsers));
admin.post('/users', can('users:manage'), h(createUser));
admin.patch('/users/:id', can('users:manage'), h(updateUser));
admin.post('/users/:id/password', can('users:manage'), h(setUserPassword));
admin.delete('/users/:id/mfa', can('users:manage'), h(resetUserMfa));
admin.post('/users/:id/sessions/revoke', can('users:manage'), h(revokeUserSessions));
admin.get('/audit', can('audit:read'), h(listAudit));
admin.get('/audit/verify', can('audit:verify'), h(verifyAudit));
admin.get('/quarantine', can('quarantine:read'), h(listQuarantine));
admin.use(adminGoogle);
api.use('/admin', admin);

api.use(apiNotFound);

export default api;
