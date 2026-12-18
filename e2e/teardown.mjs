// Schedules temporary E2E data cleanup. Playwright runs globalTeardown before it stops the
// web server on some platforms, so a detached helper waits for the files to be released.
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export default async function globalTeardown() {
  const dbPath = process.env.PAWBIT_E2E_DB || path.join(os.tmpdir(), 'pawbit-e2e', 'pawbit-e2e.db');
  const cleanupScript = fileURLToPath(new URL('./cleanup.mjs', import.meta.url));
  const child = spawn(process.execPath, [cleanupScript, dbPath], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
  await new Promise((resolve) => setTimeout(resolve, 400));
}
