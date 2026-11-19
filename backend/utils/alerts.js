import env from '../config/env.js';
import logger from './logger.js';

/**
 * Alertes de sécurité : ligne de journal de niveau « alert » + (facultatif) message vers un webhook HTTPS
 * (Slack, Discord, Teams, n8n…). Aucune donnée patient n'est envoyée : type d'événement, référence technique,
 * e-mail du compte concerné éventuellement. Anti-rafale : une même alerte au plus une fois par 5 minutes.
 */
const recent = new Map();
const WINDOW = 5 * 60 * 1000;

export function securityAlert(event, details = {}) {
  logger.alert({ event, ...details }, 'Alerte de sécurité');
  if (!env.ALERT_WEBHOOK_URL || env.isTest) return;
  const key = `${event}:${details.target ?? ''}`;
  const now = Date.now();
  if (recent.get(key) > now - WINDOW) return;
  recent.set(key, now);
  if (recent.size > 500) recent.clear();
  const text = `[Centre Benchekroun] Alerte sécurité : ${event}${details.target ? ` (${details.target})` : ''}${details.actor ? ` — compte ${details.actor}` : ''}`;
  fetch(env.ALERT_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, content: text }),
    signal: AbortSignal.timeout(5000),
    redirect: 'error',
  }).catch((err) => logger.warn({ reason: err.name }, 'Webhook d’alerte injoignable'));
}
