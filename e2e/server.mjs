// Starts the built PAWBIT server on a temporary SQLite database for Playwright E2E tests.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PAWBIT_E2E_PORT || 8797);
const dbPath = process.env.PAWBIT_E2E_DB || path.join(os.tmpdir(), 'pawbit-e2e', 'pawbit-e2e.db');
const tempDir = path.dirname(dbPath);
const serverEntry = path.join(root, 'apps', 'server', 'dist', 'server.mjs');
const webEntry = path.join(root, 'apps', 'web', 'dist', 'index.html');

for (const [label, file] of [['Server build', serverEntry], ['Web build', webEntry]]) {
  if (!fs.existsSync(file)) {
    console.error(`${label} missing: ${file}. Run "npm run build" before E2E tests.`);
    process.exit(1);
  }
}

fs.rmSync(tempDir, { recursive: true, force: true });
fs.mkdirSync(tempDir, { recursive: true });

const child = spawn(process.execPath, [serverEntry], {
  cwd: root,
  env: {
    ...process.env,
    NODE_ENV: 'development',
    HOST: '127.0.0.1',
    PORT: String(port),
    DB_PATH: dbPath,
    APP_URL: `http://127.0.0.1:${port}`,
    EMAIL_MODE: 'console',
    PAWBIT_DEV_LINKS: '1',
    PAWBIT_DEV_BILLING: '1',
    EXTENSION_ORIGINS: '',
  },
  stdio: ['ignore', 'inherit', 'inherit'],
});

let cleaned = false;
function cleanup() {
  if (cleaned) return;
  cleaned = true;
  try {
    if (child.pid) {
      if (process.platform === 'win32') spawnSync('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' });
      else child.kill('SIGTERM');
    }
  } catch {
    /* ignore */
  }
  try {
    fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    /* globalTeardown retries after this process exits */
  }
}

process.on('SIGTERM', () => {
  cleanup();
  process.exit(0);
});
process.on('SIGINT', () => {
  cleanup();
  process.exit(0);
});
process.on('exit', cleanup);

child.on('exit', (code) => {
  cleanup();
  process.exit(code ?? 0);
});
