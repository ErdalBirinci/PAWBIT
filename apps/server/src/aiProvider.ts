import type { DB } from './db';
import type { Env } from './env';
import { getAdminSetting } from './domain';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiResult {
  text: string;
  provider: 'external' | 'local-persona';
  model?: string;
  error?: string;
}

/** Build the provider config: admin settings override environment variables. */
export function aiConfig(db: DB, env: Env): { apiKey: string; baseUrl: string; model: string; enabled: boolean } {
  const enabled = getAdminSetting<boolean>(db, 'ai_enabled', true) !== false;
  // Secrets always come from the environment, never from the database.
  return {
    apiKey: env.aiApiKey,
    baseUrl: String(getAdminSetting<string>(db, 'ai_base_url', env.aiBaseUrl)).replace(/\/+$/, ''),
    model: String(getAdminSetting<string>(db, 'ai_model', env.aiModel)),
    enabled,
  };
}

/**
 * Call an OpenAI-compatible chat completion endpoint. Returns null on any failure so the caller
 * can fall back to the labelled local personality engine.
 */
export async function callExternalAi(
  db: DB,
  env: Env,
  messages: ChatMessage[],
): Promise<{ text: string; model: string } | { error: string }> {
  const cfg = aiConfig(db, env);
  if (!cfg.apiKey) return { error: 'not_configured' };
  if (!cfg.enabled) return { error: 'disabled_by_admin' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.aiTimeoutMs);
  try {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        messages,
        temperature: 0.8,
        max_tokens: 160,
        presence_penalty: 0.3,
        frequency_penalty: 0.3,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      return { error: `provider_http_${res.status}: ${body.slice(0, 160)}` };
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[]; model?: string };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) return { error: 'empty_response' };
    return { text, model: data.model || cfg.model };
  } catch (err) {
    return { error: err instanceof Error && err.name === 'AbortError' ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}
