import { getTokenProvider } from './token';

interface BuildHeadersOptions {
  /** Attach an Authorization header if a token is available. */
  auth: boolean;
  /** Whether the request carries a JSON body (sets Content-Type). */
  hasJsonBody: boolean;
  /** Per-request overrides — always win over defaults. */
  extra?: HeadersInit;
}

/**
 * Builds the final Headers for a request.
 * Precedence: per-request `extra` headers > computed defaults.
 */
export async function buildHeaders({
  auth,
  hasJsonBody,
  extra,
}: BuildHeadersOptions): Promise<Headers> {
  const headers = new Headers(extra);

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  if (hasJsonBody && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (auth && !headers.has('Authorization')) {
    const token = await getTokenProvider().getAccessToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  return headers;
}
