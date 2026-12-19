// Build a self-contained API bundle for shared hosts (for example alwaysdata's free Node.js plan).
// The output contains every dependency (express and zod included) plus the SQL migrations.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'apps/server/release/alwaysdata');

rmSync(outDir, { recursive: true, force: true });
mkdirSync(resolve(outDir, 'apps/server/dist'), { recursive: true });

await build({
  entryPoints: [resolve(root, 'apps/server/src/index.ts')],
  outfile: resolve(outDir, 'apps/server/dist/server.mjs'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: false,
  banner: {
    js: `import { createRequire as __pwCreateRequire } from 'node:module'; const require = __pwCreateRequire(import.meta.url);`,
  },
  logLevel: 'info',
});

cpSync(resolve(root, 'apps/server/migrations'), resolve(outDir, 'apps/server/migrations'), { recursive: true });
console.log(`Standalone API bundle ready: ${outDir}`);
