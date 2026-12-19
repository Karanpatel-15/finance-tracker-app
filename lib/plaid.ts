import { Configuration, PlaidApi, PlaidEnvironments } from 'plaid/legacy';

let client: PlaidApi | null = null;

export type PlaidEnvName = 'sandbox' | 'production';
export const plaidEnv = (): PlaidEnvName => (process.env.PLAID_ENV === 'production' ? 'production' : 'sandbox');

/** Each environment has its own secret. PLAID_SECRET is still accepted as a fallback. */
function secretFor(env: PlaidEnvName): string | undefined {
  const specific = env === 'production' ? process.env.PLAID_PRODUCTION_SECRET : process.env.PLAID_SANDBOX_SECRET;
  return specific || process.env.PLAID_SECRET || undefined;
}

export function plaid(): PlaidApi {
  if (client) return client;
  const env = plaidEnv();
  const clientId = process.env.PLAID_CLIENT_ID;
  const secret = secretFor(env);
  if (!clientId || !secret) {
    throw new Error(`PLAID_CLIENT_ID or the ${env} secret is missing in .env (restart the dev server after editing it)`);
  }
  client = new PlaidApi(
    new Configuration({
      basePath: PlaidEnvironments[env],
      baseOptions: { headers: { 'PLAID-CLIENT-ID': clientId, 'PLAID-SECRET': secret } },
    }),
  );
  return client;
}

export interface PlaidErr {
  error_type: string;
  error_code: string;
  request_id?: string;
  display_message?: string | null;
  message?: string;
}

/** Extract only safe fields from an error (never the axios config, which holds API keys). */
export function plaidErr(e: unknown): PlaidErr {
  const d = (e as { response?: { data?: Record<string, unknown> } })?.response?.data;
  if (d && typeof d === 'object') {
    return {
      error_type: String(d.error_type ?? 'UNKNOWN'),
      error_code: String(d.error_code ?? 'UNKNOWN'),
      request_id: d.request_id as string | undefined,
      display_message: (d.display_message as string | null | undefined) ?? null,
    };
  }
  return { error_type: 'APP_ERROR', error_code: 'UNKNOWN', message: (e as Error)?.message ?? 'Unknown error' };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retry transient errors with capped exponential backoff + jitter. */
export async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const p = plaidErr(e);
      const transient =
        p.error_type === 'RATE_LIMIT_EXCEEDED' ||
        ['INSTITUTION_DOWN', 'INSTITUTION_NOT_RESPONDING', 'PRODUCT_NOT_READY'].includes(p.error_code);
      if (!transient || i >= tries - 1) throw e;
      await sleep(Math.min(8000, 500 * 2 ** i) + Math.random() * 300);
    }
  }
}
