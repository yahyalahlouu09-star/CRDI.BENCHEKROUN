#!/usr/bin/env node
/**
 * Développement : régénère le site à chaque modification ET redémarre l'API quand le backend change.
 * Un seul processus parent : Ctrl+C arrête proprement les deux (aucun processus orphelin).
 */
import { spawn } from 'node:child_process';

const children = [
  spawn(process.execPath, ['frontend/build.js', '--watch'], { stdio: 'inherit' }),
  spawn(
    process.execPath,
    ['--watch-path=backend', '--watch-path=center.config.js', '--env-file-if-exists=.env', 'backend/server.js'],
    { stdio: 'inherit' },
  ),
];

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) if (c.exitCode === null) c.kill('SIGTERM');
  setTimeout(() => process.exit(code), 1500).unref();
}
for (const c of children) c.on('exit', (code) => !stopping && stop(code ?? 1));
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
