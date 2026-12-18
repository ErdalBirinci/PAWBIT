// Consistent SQLite backup for PAWBIT using SQLite's VACUUM INTO.
// Usage:
//   node scripts/backup-db.mjs [db-path] [--out <dir>] [--keep <n>]
// Defaults: DB_PATH or data/pawbit.db, BACKUP_DIR or data/backups, BACKUP_KEEP or 14.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

function fail(message) {
  console.error(`backup-db: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  let dbPath = null;
  let outDir = null;
  let keep = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--out' || arg === '--keep') {
      const value = argv[++i];
      if (!value || value.startsWith('--')) fail(`missing value for ${arg}`);
      if (arg === '--out') outDir = value;
      else keep = value;
    } else if (arg.startsWith('--out=')) {
      outDir = arg.slice('--out='.length);
    } else if (arg.startsWith('--keep=')) {
      keep = arg.slice('--keep='.length);
    } else if (arg.startsWith('-')) {
      fail(`unknown option: ${arg}`);
    } else if (!dbPath) {
      dbPath = arg;
    } else {
      fail(`unexpected argument: ${arg}`);
    }
  }
  return { dbPath, outDir, keep };
}

function parseKeep(raw) {
  if (raw === null || raw === undefined || raw === '') return 14;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) fail(`--keep / BACKUP_KEEP must be a positive integer, got: ${raw}`);
  return n;
}

function timestampUtc(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}-` +
    `${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`
  );
}

function quoteSqlString(value) {
  return `'${value.replace(/'/g, "''")}'`;
}

function backupPathFor(outDir, sourcePath) {
  const stamp = timestampUtc();
  const base = `pawbit-${stamp}`;
  const sourceResolved = resolve(sourcePath);
  for (let n = 1; n < 10_000; n++) {
    const candidate = join(outDir, n === 1 ? `${base}.db` : `${base}-${n}.db`);
    if (resolve(candidate) === sourceResolved) continue;
    if (!existsSync(candidate)) return candidate;
  }
  fail('could not find a free backup file name');
}

const args = parseArgs(process.argv.slice(2));
const dbPath = resolve(args.dbPath || process.env.DB_PATH || 'data/pawbit.db');
const outDir = resolve(args.outDir || process.env.BACKUP_DIR || 'data/backups');
const keep = parseKeep(args.keep ?? process.env.BACKUP_KEEP ?? null);

if (!existsSync(dbPath)) fail(`database file not found: ${dbPath}`);

let sourceStat;
try {
  sourceStat = statSync(dbPath);
} catch (err) {
  fail(`cannot read database file ${dbPath}: ${err.message}`);
}
if (!sourceStat.isFile()) fail(`database path is not a file: ${dbPath}`);

try {
  mkdirSync(outDir, { recursive: true });
} catch (err) {
  fail(`cannot create backup directory ${outDir}: ${err.message}`);
}

const outPath = backupPathFor(outDir, dbPath);
let sourceDb = null;
let backupDb = null;
try {
  sourceDb = new DatabaseSync(dbPath);
  sourceDb.exec('PRAGMA busy_timeout = 5000;');
  sourceDb.exec(`VACUUM INTO ${quoteSqlString(outPath)}`);
  sourceDb.close();
  sourceDb = null;

  backupDb = new DatabaseSync(outPath, { readOnly: true });
  const integrityRows = backupDb.prepare('PRAGMA integrity_check').all();
  const integrity = integrityRows.map((row) => String(Object.values(row)[0])).join('; ');
  if (integrity !== 'ok') throw new Error(`integrity check failed: ${integrity}`);

  const tables = backupDb
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((row) => String(row.name));
  if (tables.length === 0) throw new Error('backup contains no tables');
  backupDb.close();
  backupDb = null;

  const size = statSync(outPath).size;
  console.log(`Backup created: ${outPath} (${size} bytes, ${tables.length} tables, integrity ok)`);

  // Prune only files created by this script and never the source database.
  const backupPattern = /^pawbit-\d{8}-\d{6}(?:-\d+)?\.db$/;
  const sourceResolved = resolve(dbPath);
  const candidates = readdirSync(outDir)
    .filter((name) => backupPattern.test(name))
    .map((name) => {
      const full = join(outDir, name);
      const st = statSync(full);
      return { full, name, mtimeMs: st.mtimeMs };
    })
    .filter((entry) => entry.full !== sourceResolved)
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));

  const toRemove = candidates.slice(keep);
  for (const entry of toRemove) {
    rmSync(entry.full, { force: true });
    console.log(`Pruned old backup: ${entry.full}`);
  }
} catch (err) {
  try {
    sourceDb?.close();
  } catch {
    /* ignore */
  }
  try {
    backupDb?.close();
  } catch {
    /* ignore */
  }
  // Remove a partial backup created by this run, but never touch the source database.
  try {
    if (outPath && existsSync(outPath) && resolve(outPath) !== resolve(dbPath)) rmSync(outPath, { force: true });
  } catch {
    /* ignore */
  }
  fail(err instanceof Error ? err.message : String(err));
}
