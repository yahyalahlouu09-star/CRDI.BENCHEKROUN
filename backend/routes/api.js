import { Router } from 'express';
import mongoose from 'mongoose';
import { asyncHandler as h } from '../utils/httpError.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { apiLimiter, loginLimiter, requestLimiter } from '../middleware/rateLimit.js';
import { noStore, sameOriginOnly } from '../middleware/security.js';
import { apiNotFound } from '../middleware/error.js';
import { createRequest } from '../controllers/requests.js';
import { changePassword, login, logout, me } from '../controllers/auth.js';
import { deleteRequest, getRequest, listRequests, stats, updateRequest } from '../controllers/adminRequests.js';
import { createUser, listAudit, listUsers, setUserPassword, updateUser } from '../controllers/users.js';

const api = Router();
api.use(noStore, apiLimiter, sameOriginOnly);

/* ── Public ─────────────────────────────────────────────── */
api.get('/health', (_req, res) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'degraded' });
});
api.post('/requests', requestLimiter, h(createRequest));

/* ── Authentification ───────────────────────────────────── */
api.post('/auth/login', loginLimiter, h(login));
api.post('/auth/logout', requireAuth({ allowPasswordChange: true }), h(logout));
api.get('/auth/me', requireAuth({ allowPasswordChange: true }), me);
api.post('/auth/password', loginLimiter, requireAuth({ allowPasswordChange: true }), h(changePassword));

/* ── Administration (secrétariat + administrateurs) ─────── */
const admin = Router();
admin.use(requireAuth());
admin.get('/stats', h(stats));
admin.get('/requests', h(listRequests));
admin.get('/requests/:id', h(getRequest));
admin.patch('/requests/:id', h(updateRequest));
admin.delete('/requests/:id', requireRole('admin'), h(deleteRequest));
admin.get('/users', requireRole('admin'), h(listUsers));
admin.post('/users', requireRole('admin'), h(createUser));
admin.patch('/users/:id', requireRole('admin'), h(updateUser));
admin.post('/users/:id/password', requireRole('admin'), h(setUserPassword));
admin.get('/audit', requireRole('admin'), h(listAudit));
api.use('/admin', admin);

api.use(apiNotFound);

export default api;
