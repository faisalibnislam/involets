/* What a Vercel build runs (package.json's vercel-build).
 *
 * The Convex functions in convex/ are deployed by GitHub now
 * (.github/workflows/convex.yml), so the deploy key need not be in Vercel's
 * environment, where the live API could read it. While it still is, this
 * build deploys them too, first, as it always did; once it is removed from
 * Vercel that step is skipped, as it always was for a preview.
 *
 * Then a check that the version is the same everywhere and well formed
 * (scripts/version.mjs --check), the desk's modules, compiled ahead of time (scripts/build-app.mjs), and
 * the extension zip, as before. */
import { spawnSync } from 'node:child_process';

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: process.env });
  if (r.status !== 0) process.exit(r.status || 1);
}

if (process.env.CONVEX_DEPLOY_KEY) {
  console.log('==> Convex functions');
  run('npx', ['convex', 'deploy', '--yes']);
} else {
  console.log('==> No CONVEX_DEPLOY_KEY: the Convex functions are not deployed by this build');
}
console.log('==> The version, the same everywhere');
run('node', ['scripts/version.mjs', '--check']);
console.log('==> The desk\'s modules, compiled');
run('node', ['scripts/build-app.mjs']);
console.log('==> The extension');
run('node', ['scripts/build-extension.mjs']);
