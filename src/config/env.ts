/**
 * Single source of truth for environment variables.
 *
 * - Fails fast at app boot if a required variable is missing, rather than
 *   surfacing as a confusing runtime error deep in the network layer.
 * - Nothing else in the codebase should touch `import.meta.env` directly.
 */

type AppEnv = 'development' | 'staging' | 'production';

function required(key: string): string {
  const value = import.meta.env[key] as string | undefined;
  if (!value) {
    throw new Error(
      `[env] Missing required environment variable "${key}". ` +
        `Check your .env file (see .env.example).`,
    );
  }
  return value;
}

function optional(key: string, fallback: string): string {
  return (import.meta.env[key] as string | undefined) ?? fallback;
}

export const env = {
  /** Base URL of the API, e.g. https://api.example.com — no trailing slash needed. */
  apiBaseUrl: required('VITE_API_BASE_URL'),

  appEnv: optional('VITE_APP_ENV', 'development') as AppEnv,

  isDev: import.meta.env.DEV,
  isProd: import.meta.env.PROD,
} as const;

export type Env = typeof env;
