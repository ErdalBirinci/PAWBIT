// Builds the PAWBIT Chrome extension (Manifest V3) into apps/extension/dist.
// Usage: node scripts/build.mjs [--watch] [--no-minify]
// Store build: PAWBIT_STORE_API_ORIGIN=https://api.example.com [PAWBIT_STORE_APP_ORIGIN=https://app.example.com] node scripts/build.mjs
import { build, context } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, copyFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(root, '..', '..');
const dist = join(root, 'dist');
const args = new Set(process.argv.slice(2));
const watch = args.has('--watch');
const minify = !args.has('--no-minify');

const engineEntry = join(repoRoot, 'packages', 'engine', 'src', 'index.ts');

function validateHttpsOrigin(raw, label) {
  const value = String(raw || '').trim();
  if (!value) throw new Error(`${label} is required for a store build.`);
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${label} must be a valid URL origin, for example https://api.example.com.`);
  }
  if (url.protocol !== 'https:') throw new Error(`${label} must use https:// for a store build.`);
  if (url.username || url.password) throw new Error(`${label} must not contain a username or password.`);
  if (url.pathname !== '/' && url.pathname !== '') throw new Error(`${label} must be an origin without a path.`);
  if (url.search || url.hash) throw new Error(`${label} must not contain a query string or fragment.`);
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1') {
    throw new Error(`${label} must not be localhost for a store build.`);
  }
  if (host.includes('*')) throw new Error(`${label} must not contain wildcards.`);
  return url.origin;
}

const storeApiRaw = process.env.PAWBIT_STORE_API_ORIGIN;
const storeApiOrigin = storeApiRaw !== undefined && String(storeApiRaw).trim() !== ''
  ? validateHttpsOrigin(storeApiRaw, 'PAWBIT_STORE_API_ORIGIN')
  : null;
const storeAppRaw = process.env.PAWBIT_STORE_APP_ORIGIN;
const storeAppOrigin = storeApiOrigin
  ? (storeAppRaw !== undefined && String(storeAppRaw).trim() !== ''
      ? validateHttpsOrigin(storeAppRaw, 'PAWBIT_STORE_APP_ORIGIN')
      : storeApiOrigin)
  : null;

if (!existsSync(join(root, 'assets', 'icons', 'icon128.png'))) {
  console.log('Icons missing — run `node scripts/gen-icons.mjs` first. Generating now…');
  await import('./gen-icons.mjs');
}

function copyStatic() {
  mkdirSync(dist, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
  if (storeApiOrigin) {
    // Store builds may reach only the production API origin. The local development manifest keeps localhost.
    manifest.host_permissions = [`${storeApiOrigin}/*`];
  }
  writeFileSync(join(dist, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  cpSync(join(root, 'assets', 'icons'), join(dist, 'icons'), { recursive: true });
  cpSync(join(root, 'static'), dist, { recursive: true });
}

if (!watch) {
  rmSync(dist, { recursive: true, force: true });
  copyStatic();
}

/** @type {import('esbuild').BuildOptions} */
const common = {
  bundle: true,
  logLevel: 'info',
  sourcemap: false,
  minify,
  target: ['chrome116'],
  jsx: 'automatic',
  legalComments: 'none',
  // React's production build is always used; bundle size matters for the content script.
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    ...(storeApiOrigin ? { __PAWBIT_DEFAULT_API_BASE__: JSON.stringify(storeApiOrigin) } : {}),
    ...(storeAppOrigin ? { __PAWBIT_DEFAULT_APP_BASE__: JSON.stringify(storeAppOrigin) } : {}),
  },
  alias: { '@pawbit/engine': engineEntry },
  loader: { '.css': 'css', '.png': 'dataurl' },
};

/** @type {import('esbuild').BuildOptions[]} */
const builds = [
  { ...common, entryPoints: [join(root, 'src', 'popup', 'main.tsx')], outfile: join(dist, 'popup.js'), format: 'esm' },
  { ...common, entryPoints: [join(root, 'src', 'sidepanel', 'main.tsx')], outfile: join(dist, 'sidepanel.js'), format: 'esm' },
  { ...common, entryPoints: [join(root, 'src', 'options', 'main.tsx')], outfile: join(dist, 'options.js'), format: 'esm' },
  { ...common, entryPoints: [join(root, 'src', 'background', 'index.ts')], outfile: join(dist, 'background.js'), format: 'esm' },
  { ...common, entryPoints: [join(root, 'src', 'content', 'index.tsx')], outfile: join(dist, 'content.js'), format: 'iife' },
];

if (watch) {
  const contexts = await Promise.all(builds.map((b) => context(b)));
  await Promise.all(contexts.map((c) => c.watch()));
  console.log('Watching extension sources… (reload the extension in chrome://extensions after changes)');
} else {
  for (const b of builds) await build(b);
}

// Verify the manifest and every referenced file exist in dist.
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
const required = new Set([
  manifest.action.default_popup,
  manifest.side_panel.default_path,
  manifest.options_ui.page,
  manifest.background.service_worker,
  ...Object.values(manifest.icons),
]);
const missing = [...required].filter((f) => !existsSync(join(dist, f)));
if (missing.length > 0) {
  console.error('Build verification failed. Missing files:', missing);
  process.exit(1);
}
for (const file of ['popup.js', 'sidepanel.js', 'options.js', 'background.js', 'content.js']) {
  if (!existsSync(join(dist, file))) {
    console.error(`Build verification failed. Missing bundle: ${file}`);
    process.exit(1);
  }
}
if (storeApiOrigin) {
  const hosts = Array.isArray(manifest.host_permissions) ? manifest.host_permissions : [];
  if (hosts.length !== 1 || hosts[0] !== `${storeApiOrigin}/*`) {
    console.error('Build verification failed. Store manifest host_permissions is invalid:', hosts);
    process.exit(1);
  }
  console.log(`Store build API origin: ${storeApiOrigin}`);
  console.log(`Store build website origin: ${storeAppOrigin}`);
}
console.log(`Extension built into ${dist}`);
console.log(
  'dist contents: manifest.json, popup.html/js/css, sidepanel.html/js/css, options.html/js/css, background.js, content.js, icons/icon{16,32,48,128}.png',
);
