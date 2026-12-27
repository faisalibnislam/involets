/* convex/ in memory, for node --test: esbuild bundles the functions (they are
   TypeScript with extensionless imports, which Node does not load), and
   convex-test runs them. Nothing here reaches a deployment. */
import { readdirSync, mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export async function loadConvex() {
  const files = readdirSync(path.join(ROOT, 'convex'), { recursive: true })
    .filter((f) => /\.(ts|js)$/.test(f) && !f.endsWith('.d.ts'));
  /* inside the repository, so the packages left external are found */
  const out = mkdtempSync(path.join(ROOT, 'node_modules/.convex-test-'));
  try {
    await build({
      stdin: {
        resolveDir: ROOT,
        contents: `
          import { convexTest } from 'convex-test';
          import schema from './convex/schema';
          export { api, internal } from './convex/_generated/api';
          ${files.includes('lib/money.ts') ? "export * as money from './convex/lib/money';" : ''}
          const modules = {${files.map((f) => `${JSON.stringify('../convex/' + f)}: () => import(${JSON.stringify('./convex/' + f)})`).join(',')}};
          export const start = () => convexTest(schema, modules);`,
      },
      bundle: true, splitting: true, format: 'esm', platform: 'node', packages: 'external', outdir: out, entryNames: 'main',
      outExtension: { '.js': '.mjs' }, logLevel: 'error',
    });
    const mod = await import(pathToFileURL(path.join(out, 'main.mjs')).href);
    return { ...mod, done: () => rmSync(out, { recursive: true, force: true }) };
  } catch (e) {
    rmSync(out, { recursive: true, force: true });
    throw e;
  }
}
