// Health check for PAWBIT API. Exits 0 when GET /api/health returns HTTP 200 with { ok: true }.
// Usage: node scripts/healthcheck.mjs [url]
// URL defaults to PAWBIT_HEALTH_URL or http://127.0.0.1:8787/api/health.
// Timeout defaults to HEALTHCHECK_TIMEOUT_MS (5000 ms).
const argUrl = process.argv[2] && !process.argv[2].startsWith('-') ? process.argv[2] : '';
const url = argUrl || process.env.PAWBIT_HEALTH_URL || 'http://127.0.0.1:8787/api/health';
const rawTimeout = process.env.HEALTHCHECK_TIMEOUT_MS || '5000';
const timeoutMs = Number(rawTimeout);

if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
  console.error(`FAIL ${url}: invalid HEALTHCHECK_TIMEOUT_MS: ${rawTimeout}`);
  process.exit(1);
}

const started = Date.now();
try {
  const res = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.status !== 200) {
    throw new Error(`HTTP ${res.status}`);
  }
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('response is not valid JSON');
  }
  if (!data || data.ok !== true) {
    throw new Error('response does not contain ok: true');
  }
  const name = typeof data.name === 'string' && data.name ? data.name : 'pawbit-api';
  const version = typeof data.version === 'string' && data.version ? data.version : 'unknown';
  console.log(`OK ${name} ${version} (${Date.now() - started}ms)`);
} catch (err) {
  const message = err && err.name === 'TimeoutError' ? `timeout after ${timeoutMs}ms` : err?.message || String(err);
  console.error(`FAIL ${url}: ${message}`);
  process.exit(1);
}
