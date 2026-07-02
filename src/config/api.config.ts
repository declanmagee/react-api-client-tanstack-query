/**
 * Behavioural configuration for the API layer.
 * Tune per-app without touching the client implementation.
 */
export const apiConfig = {
  /** Hard timeout for any single request. */
  defaultTimeoutMs: 30_000,

  /** Max automatic retries for *retryable* query errors (see errors.ts). */
  maxQueryRetries: 2,

  /** How long query data is considered fresh before a background refetch. */
  defaultStaleTimeMs: 30_000,

  /** How long inactive query data stays in cache before garbage collection. */
  defaultGcTimeMs: 5 * 60_000,
} as const;
