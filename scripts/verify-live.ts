/**
 * Optional live-service verification for PAWBIT.
 *
 * Run with: npx tsx scripts/verify-live.ts [--to=you@example.com]
 *
 * Checks only services that are configured through environment variables and prints
 * PASS / SKIP / FAIL for each one. Secrets and credentials are never printed.
 * Exit code is nonzero only when a configured service fails.
 */
import { loadEnv, type Env } from '../apps/server/src/env';
import { sendSmtpMail } from '../apps/server/src/email';

type Status = 'PASS' | 'FAIL' | 'SKIP';

interface CheckResult {
  service: string;
  status: Status;
  detail: string;
}

const results: CheckResult[] = [];

function redact(text: string, env: Env): string {
  let out = text.replace(/[\r\n\t]+/g, ' ').trim();
  for (const secret of [env.smtpPass, env.aiApiKey, env.stripeSecretKey, env.stripeWebhookSecret]) {
    if (secret && secret.length >= 3) out = out.split(secret).join('[redacted]');
  }
  // Never echo anything that looks like a bearer/API key even if it came from a server error.
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, '$1[redacted]');
  out = out.replace(/\b(?:sk|rk|pk|whsec)_[A-Za-z0-9_]+/g, '[redacted]');
  return out.slice(0, 220);
}

function errorText(err: unknown, env: Env): string {
  if (err instanceof Error) {
    if (err.name === 'AbortError' || err.name === 'TimeoutError') return 'timeout';
    return redact(err.message || err.name, env);
  }
  return redact(String(err), env);
}

function argValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.slice(2).find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length).trim() : undefined;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function stripeErrorDetail(res: Response, env: Env): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string; code?: string; type?: string } };
    const msg = body.error?.message || body.error?.code || body.error?.type || '';
    return msg ? `${res.status}: ${redact(msg, env)}` : `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

async function checkSmtp(env: Env): Promise<CheckResult> {
  const service = 'SMTP';
  if (env.emailMode !== 'smtp' || !env.smtpHost) {
    return { service, status: 'SKIP', detail: 'EMAIL_MODE=smtp and SMTP_HOST are not set' };
  }
  const to = (argValue('to') || process.env.VERIFY_EMAIL_TO || '').trim();
  if (!to) {
    return { service, status: 'SKIP', detail: 'set --to=<email> or VERIFY_EMAIL_TO to send a test message' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { service, status: 'FAIL', detail: 'target e-mail address looks invalid' };
  }
  const started = Date.now();
  try {
    const timeout = new Promise<never>((_, reject) => {
      const t = setTimeout(() => reject(new Error('SMTP verification timeout')), 25_000);
      t.unref?.();
    });
    await Promise.race([
      sendSmtpMail(
        env,
        to,
        'PAWBIT SMTP verification',
        'This is a verification message from PAWBIT. SMTP delivery is working.',
      ),
      timeout,
    ]);
    return {
      service,
      status: 'PASS',
      detail: `sent test message to ${to} via ${env.smtpHost}:${env.smtpPort} in ${Date.now() - started} ms`,
    };
  } catch (err) {
    return { service, status: 'FAIL', detail: errorText(err, env) };
  }
}

async function checkStripe(env: Env): Promise<CheckResult> {
  const service = 'Stripe';
  if (!env.stripeSecretKey) {
    return { service, status: 'SKIP', detail: 'STRIPE_SECRET_KEY is not set' };
  }
  try {
    const accountRes = await fetchWithTimeout(
      'https://api.stripe.com/v1/account',
      { method: 'GET', headers: { Authorization: `Bearer ${env.stripeSecretKey}` } },
      12_000,
    );
    if (!accountRes.ok) {
      return { service, status: 'FAIL', detail: `account check failed (${await stripeErrorDetail(accountRes, env)})` };
    }
    const account = (await accountRes.json().catch(() => ({}))) as { id?: string };
    const accountNote = account.id ? `account ${String(account.id).slice(0, 32)}` : 'account reachable';
    if (!env.stripePriceId) {
      return { service, status: 'PASS', detail: `${accountNote}; STRIPE_PRICE_ID is not set so checkout stays disabled` };
    }
    const priceRes = await fetchWithTimeout(
      `https://api.stripe.com/v1/prices/${encodeURIComponent(env.stripePriceId)}`,
      { method: 'GET', headers: { Authorization: `Bearer ${env.stripeSecretKey}` } },
      12_000,
    );
    if (!priceRes.ok) {
      return { service, status: 'FAIL', detail: `price check failed (${await stripeErrorDetail(priceRes, env)})` };
    }
    const price = (await priceRes.json().catch(() => ({}))) as { id?: string; active?: boolean; currency?: string; unit_amount?: number };
    return {
      service,
      status: 'PASS',
      detail: `${accountNote}; price ${String(price.id || env.stripePriceId).slice(0, 48)} active=${price.active !== false} ${price.currency || ''} ${price.unit_amount != null ? String(price.unit_amount) : ''}`.trim(),
    };
  } catch (err) {
    return { service, status: 'FAIL', detail: errorText(err, env) };
  }
}

async function checkAi(env: Env): Promise<CheckResult> {
  const service = 'AI';
  if (!env.aiApiKey) {
    return { service, status: 'SKIP', detail: 'AI_API_KEY is not set (local persona engine will be used)' };
  }
  const baseUrl = env.aiBaseUrl.replace(/\/+$/, '');
  const timeoutMs = Number.isFinite(env.aiTimeoutMs) && env.aiTimeoutMs > 0 ? Math.min(env.aiTimeoutMs, 30_000) : 15_000;
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.aiApiKey}`,
        },
        body: JSON.stringify({
          model: env.aiModel,
          messages: [{ role: 'user', content: 'Reply with the single word OK.' }],
          max_tokens: 8,
          temperature: 0,
        }),
      },
      timeoutMs,
    );
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { error?: { message?: string; code?: string } };
        const msg = body.error?.message || body.error?.code || '';
        if (msg) detail += `: ${redact(msg, env)}`;
      } catch {
        /* keep status only */
      }
      return { service, status: 'FAIL', detail };
    }
    const data = (await res.json().catch(() => ({}))) as { choices?: { message?: { content?: string } }[]; model?: string };
    const reply = data.choices?.[0]?.message?.content?.trim() || '';
    if (!reply) return { service, status: 'FAIL', detail: 'provider returned no reply text' };
    return {
      service,
      status: 'PASS',
      detail: `model ${String(data.model || env.aiModel).slice(0, 48)} returned ${reply.length} characters`,
    };
  } catch (err) {
    return { service, status: 'FAIL', detail: errorText(err, env) };
  }
}

async function main(): Promise<void> {
  const env = loadEnv();
  results.push(await checkSmtp(env));
  results.push(await checkStripe(env));
  results.push(await checkAi(env));

  for (const r of results) {
    console.log(`${r.status.padEnd(4)}  ${r.service.padEnd(6)}  ${r.detail}`);
  }
  const failed = results.filter((r) => r.status === 'FAIL');
  const passed = results.filter((r) => r.status === 'PASS');
  const skipped = results.filter((r) => r.status === 'SKIP');
  console.log(`\nSummary: ${passed.length} passed, ${failed.length} failed, ${skipped.length} skipped`);
  process.exitCode = failed.length > 0 ? 1 : 0;
}

main().catch((err) => {
  console.error('verify-live failed unexpectedly:', err instanceof Error ? err.name : 'error');
  process.exitCode = 1;
});
