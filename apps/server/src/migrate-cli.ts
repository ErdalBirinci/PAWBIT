import { loadEnv } from './env';
import { openDb } from './db';

const env = loadEnv();
const db = openDb(env.dbPath);
const applied = db.prepare('SELECT name, applied_at FROM _migrations ORDER BY name').all() as { name: string; applied_at: number }[];
// eslint-disable-next-line no-console
console.log(`Database ready at ${env.dbPath}`);
for (const row of applied) {
  // eslint-disable-next-line no-console
  console.log(`  applied ${row.name} at ${new Date(row.applied_at).toISOString()}`);
}
db.close();
