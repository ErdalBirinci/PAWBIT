// Waits for the E2E web server to release its SQLite files, then removes the temporary directory.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dbPath = process.argv[2] || path.join(os.tmpdir(), 'pawbit-e2e', 'pawbit-e2e.db');
const tempDir = path.dirname(dbPath);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (let attempt = 0; attempt < 240; attempt++) {
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
    if (!fs.existsSync(tempDir)) process.exit(0);
  } catch {
    /* the server may still hold the database files */
  }
  await sleep(250);
}
process.exit(1);
