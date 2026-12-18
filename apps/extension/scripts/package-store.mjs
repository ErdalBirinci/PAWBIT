// Builds a Chrome Web Store package for a production API origin and zips it.
// Usage: PAWBIT_STORE_API_ORIGIN=https://api.example.com [PAWBIT_STORE_APP_ORIGIN=https://app.example.com] node scripts/package-store.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const releaseDir = join(root, 'release');

function validateHttpsOrigin(raw, label) {
  const value = String(raw || '').trim();
  if (!value) throw new Error(`${label} is required. Example: PAWBIT_STORE_API_ORIGIN=https://api.example.com npm run package:store`);
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${label} must be a valid URL origin, for example https://api.example.com.`);
  }
  if (url.protocol !== 'https:') throw new Error(`${label} must use https://.`);
  if (url.username || url.password) throw new Error(`${label} must not contain a username or password.`);
  if (url.pathname !== '/' && url.pathname !== '') throw new Error(`${label} must be an origin without a path.`);
  if (url.search || url.hash) throw new Error(`${label} must not contain a query string or fragment.`);
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1') {
    throw new Error(`${label} must not be localhost.`);
  }
  if (host.includes('*')) throw new Error(`${label} must not contain wildcards.`);
  return url.origin;
}

let apiOrigin;
let appOrigin;
try {
  apiOrigin = validateHttpsOrigin(process.env.PAWBIT_STORE_API_ORIGIN, 'PAWBIT_STORE_API_ORIGIN');
  const appRaw = process.env.PAWBIT_STORE_APP_ORIGIN;
  appOrigin = appRaw !== undefined && String(appRaw).trim() !== ''
    ? validateHttpsOrigin(appRaw, 'PAWBIT_STORE_APP_ORIGIN')
    : apiOrigin;
} catch (err) {
  console.error(`Store packaging failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}

// 1. Build with the production origin injected into the manifest and default API/website bases.
const build = spawnSync(process.execPath, [join(root, 'scripts', 'build.mjs')], {
  cwd: root,
  env: { ...process.env, PAWBIT_STORE_API_ORIGIN: apiOrigin, PAWBIT_STORE_APP_ORIGIN: appOrigin },
  stdio: 'inherit',
});
if (build.status !== 0) {
  console.error('Store packaging failed: the extension build did not complete.');
  process.exit(build.status || 1);
}

// 2. Validate the store output before zipping it.
const errors = [];
const manifestPath = join(dist, 'manifest.json');
if (!existsSync(manifestPath)) {
  console.error('Store packaging failed: dist/manifest.json is missing.');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const hosts = Array.isArray(manifest.host_permissions) ? manifest.host_permissions : [];
if (hosts.length !== 1 || hosts[0] !== `${apiOrigin}/*`) {
  errors.push(`host_permissions must contain only ${apiOrigin}/* (found: ${JSON.stringify(hosts)})`);
}
for (const h of hosts) {
  if (typeof h !== 'string' || /localhost|127\.0\.0\.1|\[::1\]|<all_urls>|(^|\/\/)\*/.test(h) || !h.startsWith('https://')) {
    errors.push(`host_permissions contains a non-store pattern: ${String(h)}`);
  }
}
if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(String(manifest.version || ''))) {
  errors.push(`manifest version is not valid for the release file name: ${String(manifest.version)}`);
}
const requiredFiles = new Set([
  manifest.action?.default_popup,
  manifest.side_panel?.default_path,
  manifest.options_ui?.page,
  manifest.background?.service_worker,
  'popup.js',
  'sidepanel.js',
  'options.js',
  'background.js',
  'content.js',
  ...Object.values(manifest.icons || {}),
].filter(Boolean));
for (const file of requiredFiles) {
  if (!existsSync(join(dist, String(file)))) errors.push(`required file is missing from dist: ${String(file)}`);
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile()) out.push(full);
    else errors.push(`unexpected non-file entry in dist: ${relative(dist, full)}`);
  }
  return out;
}
const files = existsSync(dist) ? walk(dist).sort() : [];
for (const full of files) {
  const rel = relative(dist, full).split('\\').join('/');
  if (/\.map$/i.test(rel) || /\.tsx?$/i.test(rel) || /(^|\/)node_modules\//.test(rel) || /\.(db|sqlite|env|log)$/i.test(rel) || /(^|\/)\./.test(rel)) {
    errors.push(`unexpected file in dist: ${rel}`);
  }
  const bytes = readFileSync(full);
  if (bytes.length === 0) errors.push(`empty file in dist: ${rel}`);
}
if (manifest.host_permissions === undefined) errors.push('manifest has no host_permissions');

if (errors.length > 0) {
  console.error('Store packaging failed. Validation errors:');
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}

// 3. Minimal ZIP writer (deflate, UTF-8 names, no external dependencies).
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}
const now = new Date();
const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((Math.floor(now.getSeconds() / 2)) & 0x1f);
const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);
const localParts = [];
const centralParts = [];
let offset = 0;
for (const full of files) {
  const rel = relative(dist, full).split('\\').join('/');
  const name = Buffer.from(rel, 'utf8');
  const data = readFileSync(full);
  const compressed = deflateRawSync(data, { level: 9 });
  const useDeflate = compressed.length < data.length;
  const body = useDeflate ? compressed : data;
  const method = useDeflate ? 8 : 0;
  const crc = crc32(data);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6);
  local.writeUInt16LE(method, 8);
  local.writeUInt16LE(dosTime, 10);
  local.writeUInt16LE(dosDate, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(body.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  local.writeUInt16LE(0, 28);
  localParts.push(local, name, body);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x0800, 8);
  central.writeUInt16LE(method, 10);
  central.writeUInt16LE(dosTime, 12);
  central.writeUInt16LE(dosDate, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(body.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt16LE(0, 30);
  central.writeUInt16LE(0, 32);
  central.writeUInt16LE(0, 34);
  central.writeUInt16LE(0, 36);
  central.writeUInt32LE(0, 38);
  central.writeUInt32LE(offset, 42);
  centralParts.push(central, name);
  offset += local.length + name.length + body.length;
}
const centralSize = centralParts.reduce((n, b) => n + b.length, 0);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(0, 4);
eocd.writeUInt16LE(0, 6);
eocd.writeUInt16LE(files.length, 8);
eocd.writeUInt16LE(files.length, 10);
eocd.writeUInt32LE(centralSize, 12);
eocd.writeUInt32LE(offset, 16);
eocd.writeUInt16LE(0, 20);

mkdirSync(releaseDir, { recursive: true });
const zipName = `pawbit-extension-${manifest.version}.zip`;
const zipPath = join(releaseDir, zipName);
const tmpZipPath = `${zipPath}.tmp-${process.pid}`;
try {
  writeFileSync(tmpZipPath, Buffer.concat([...localParts, ...centralParts, eocd]));
  // Atomic replace on the same volume.
  const { renameSync } = await import('node:fs');
  renameSync(tmpZipPath, zipPath);
} catch (err) {
  try {
    if (existsSync(tmpZipPath)) rmSync(tmpZipPath, { force: true });
  } catch {
    /* ignore */
  }
  console.error(`Store packaging failed while writing the zip: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
const zipBytes = readFileSync(zipPath);
const sha256 = createHash('sha256').update(zipBytes).digest('hex');
console.log(`Store package created: ${relative(process.cwd(), zipPath) || zipPath}`);
console.log(`API origin: ${apiOrigin}`);
console.log(`Website origin: ${appOrigin}`);
console.log(`Files: ${files.length}, size: ${zipBytes.length} bytes`);
console.log(`SHA-256: ${sha256}`);
console.log('Before upload: capture the 1280x800 screenshots and finish the store listing/privacy form (docs/CHROME_WEB_STORE_RELEASE.md).');
