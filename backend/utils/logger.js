/**
 * Journal JSON minimal (une ligne par événement, lisible par tout collecteur de logs).
 * Ne jamais y écrire de donnée patient (nom, téléphone, remarque).
 */
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = LEVELS[process.env.LOG_LEVEL] ?? (process.env.NODE_ENV === 'test' ? LEVELS.error : LEVELS.info);

function write(level, a, b) {
  if (LEVELS[level] < threshold) return;
  const [fields, msg] = typeof a === 'string' ? [{}, a] : [a ?? {}, b];
  const line = JSON.stringify({ t: new Date().toISOString(), level, msg, ...fields });
  (level === 'error' || level === 'warn' ? process.stderr : process.stdout).write(line + '\n');
}

export default {
  debug: (a, b) => write('debug', a, b),
  info: (a, b) => write('info', a, b),
  warn: (a, b) => write('warn', a, b),
  error: (a, b) => write('error', a, b),
};
