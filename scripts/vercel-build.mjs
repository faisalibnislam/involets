/* What a Vercel build runs (package.json's vercel-build).
 *
 * With CONVEX_DEPLOY_KEY in the environment — production only, like every
 * other variable here — the Convex functions in convex/ are deployed first,
 * so the site and the functions it calls go out together. Without it (a
 * preview build) that step is skipped, and the preview has no backend, as
 * it never did.
 *
 * Then the desk's modules, compiled ahead of time (scripts/build-app.mjs), and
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
console.log('==> The desk\'s modules, compiled');
run('node', ['scripts/build-app.mjs']);
console.log('==> The extension');
run('node', ['scripts/build-extension.mjs']);
