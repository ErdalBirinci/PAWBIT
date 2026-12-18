import type { z } from 'zod';
import { HttpError } from './http';

export function parseBody<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, issue?.message || 'Invalid request.', 'validation', {
      issues: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  return result.data;
}

export function parseParam(value: string | string[] | undefined, name: string): string {
  if (typeof value !== 'string' || !value) throw new HttpError(400, `Missing ${name}.`, 'validation');
  return value;
}

/** Strip control characters and trim user-entered text. */
export function cleanText(input: string, max = 200): string {
  return input.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
