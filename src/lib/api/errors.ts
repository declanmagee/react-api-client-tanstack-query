/**
 * Error taxonomy for the API layer.
 *
 * Every failure from the http client is one of three typed errors:
 *
 *  - HttpError     → the server responded with a non-2xx status
 *  - TimeoutError  → the request exceeded its timeout budget
 *  - NetworkError  → the request never completed (offline, DNS, CORS…)
 *
 * Cancellation (AbortError) is deliberately NOT wrapped — it is re-thrown
 * as-is so TanStack Query recognises it and silently discards the result
 * instead of treating it as a failure.
 */

export abstract class ApiError extends Error {
  abstract readonly kind: 'http' | 'network' | 'timeout';

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class HttpError extends ApiError {
  readonly kind = 'http';

  constructor(
    public readonly status: number,
    /** Parsed response body (JSON object, text, or undefined). */
    public readonly body: unknown,
    public readonly url: string,
    public readonly method: string,
  ) {
    super(extractServerMessage(body) ?? `Request failed with status ${status}`);
  }

  get isClientError(): boolean {
    return this.status >= 400 && this.status < 500;
  }

  get isServerError(): boolean {
    return this.status >= 500;
  }
}

export class NetworkError extends ApiError {
  readonly kind = 'network';

  constructor(url: string, options?: ErrorOptions) {
    super(`Network request to ${url} failed. Check your connection.`, options);
  }
}

export class TimeoutError extends ApiError {
  readonly kind = 'timeout';

  constructor(url: string, timeoutMs: number) {
    super(`Request to ${url} timed out after ${timeoutMs}ms.`);
  }
}

/* ------------------------------------------------------------------ */
/* Type guards & helpers                                               */
/* ------------------------------------------------------------------ */

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isHttpError(error: unknown): error is HttpError {
  return error instanceof HttpError;
}

/** True for the caller-initiated cancellations TanStack Query performs. */
export function isCancellation(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Retry policy: transient failures only.
 * Never retry 4xx — the request itself is wrong and retrying won't fix it.
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof NetworkError || error instanceof TimeoutError) return true;
  if (error instanceof HttpError) {
    return error.isServerError || error.status === 408 || error.status === 429;
  }
  return false;
}

/** A safe, user-presentable message for any thrown value. */
export function getErrorMessage(error: unknown): string {
  if (isApiError(error)) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}

/** Supports RFC 7807 problem+json (`title`/`detail`) and common `message` shapes. */
function extractServerMessage(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  const b = body as Record<string, unknown>;
  for (const key of ['detail', 'message', 'title', 'error'] as const) {
    if (typeof b[key] === 'string' && b[key]) return b[key] as string;
  }
  return undefined;
}
