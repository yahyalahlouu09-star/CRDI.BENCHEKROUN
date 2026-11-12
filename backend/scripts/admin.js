/**
 * Gestion des comptes en ligne de commande (accès serveur requis) :
 *
 *   npm run admin:create -- email@exemple.ma "Nom affiché"   → crée un administrateur
 *   npm run admin:reset  -- email@exemple.ma                  → nouveau mot de passe + déverrouillage
 *
 * Le mot de passe est demandé de façon masquée (ou lu dans ADMIN_PASSWORD pour un usage automatisé).
 * C'est la procédure de secours quand aucun autre administrateur ne peut réinitialiser le compte.
 */
import bcrypt from 'bcrypt';
import env from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';
import User from '../models/User.js';
import { BCRYPT_ROUNDS } from '../controllers/auth.js';
import { checkPasswordPolicy } from '../validators/user.js';
import { isEmail } from '../validators/common.js';

const [, , command, rawEmail, ...nameParts] = process.argv;
const email = rawEmail?.trim().toLowerCase();
const name = nameParts.join(' ').trim();

function usage(msg) {
  if (msg) console.error(`✗ ${msg}`);
  console.error('Usage :\n  npm run admin:create -- email@exemple.ma "Nom affiché"\n  npm run admin:reset -- email@exemple.ma');
  process.exit(1);
}

function askHidden(prompt) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return usage('Terminal non interactif : définissez ADMIN_PASSWORD.');
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = (ch) => {
      if (ch === '\r' || ch === '\n' || ch === '\u0004') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off('data', onData);
        stdout.write('\n');
        resolve(value);
      } else if (ch === '\u0003') process.exit(130);
      else if (ch === '\u007f') value = value.slice(0, -1);
      else value += ch;
    };
    stdin.on('data', onData);
  });
}

async function readPassword(ctx) {
  let pw = process.env.ADMIN_PASSWORD;
  if (!pw) {
    pw = await askHidden('Mot de passe (12 caractères minimum) : ');
    const again = await askHidden('Confirmer : ');
    if (pw !== again) usage('Les mots de passe ne correspondent pas.');
  }
  const err = checkPasswordPolicy(pw, ctx);
  if (err) usage(`Mot de passe refusé (${err}) : 12 caractères minimum, ni courant, ni basé sur l'e-mail ou le nom.`);
  return pw;
}

if (!['create', 'reset'].includes(command)) usage();
if (!isEmail(email ?? '')) usage('E-mail invalide.');

await connectDb(env.MONGODB_URI);
try {
  if (command === 'create') {
    if (name.length < 2) usage('Indiquez le nom affiché.');
    if (await User.exists({ email })) usage('Un compte existe déjà avec cet e-mail (utilisez admin:reset).');
    const password = await readPassword({ email, name });
    await User.create({ email, name, role: 'admin', passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS) });
    console.log(`✓ Administrateur créé : ${email}`);
  } else {
    const user = await User.findOne({ email });
    if (!user) usage('Aucun compte avec cet e-mail.');
    const password = await readPassword({ email, name: user.name });
    user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    user.tokenVersion += 1;
    user.failedLogins = 0;
    user.lockedUntil = null;
    user.active = true;
    user.mustChangePassword = false;
    user.passwordChangedAt = new Date();
    await user.save();
    console.log(`✓ Mot de passe réinitialisé et compte déverrouillé : ${email}`);
  }
} finally {
  await disconnectDb();
}
