/**
 * The single fetch wrapper for the entire app.
 *
 * Responsibilities (and nothing more):
 *  - URL construction (base URL + path + query params)
 *  - Header assembly (delegated to headers.ts)
 *  - JSON / FormData body handling
 *  - Timeout + cancellation via composed AbortSignals
 *  - Normalising every failure into the typed errors in errors.ts
 *
 * It knows nothing about React, TanStack Query, or any specific feature.
 */

import { apiConfig } from '@/config/api.config';
import { env } from '@/config/env';
import { buildHeaders } from './headers';
import { HttpError, NetworkError, TimeoutError } from './errors';

export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface RequestOptions {
  /** Query string params — null/undefined values are omitted. */
  params?: QueryParams;
  /** Per-request header overrides. */
  headers?: HeadersInit;
  /**
   * Caller cancellation signal. Pass TanStack Query's `signal` through so
   * unmounts / query invalidations abort in-flight requests for free.
   */
  signal?: AbortSignal;
  /** Overrides apiConfig.defaultTimeoutMs for slow endpoints. */
  timeoutMs?: number;
  /** Set false for public/anonymous endpoints. Defaults to true. */
  auth?: boolean;
}

interface InternalRequestOptions extends RequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

/* ------------------------------------------------------------------ */
/* URL construction                                                    */
/* ------------------------------------------------------------------ */

function buildUrl(path: string, params?: QueryParams): string {
  const base = env.apiBaseUrl.replace(/\/+$/, '');
  const cleanPath = path.replace(/^\/+/, '');
  const url = new URL(`${base}/${cleanPath}`);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

/* ------------------------------------------------------------------ */
/* Response parsing                                                    */
/* ------------------------------------------------------------------ */

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return undefined;
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json') || contentType.includes('+json')) {
    return response.json().catch(() => undefined);
  }

  return response.text().catch(() => undefined);
}

/* ------------------------------------------------------------------ */
/* Core request                                                        */
/* ------------------------------------------------------------------ */

async function request<TResponse>(
  path: string,
  {
    method,
    body,
    params,
    headers,
    signal,
    timeoutMs = apiConfig.defaultTimeoutMs,
    auth = true,
  }: InternalRequestOptions,
): Promise<TResponse> {
  const url = buildUrl(path, params);

  // Compose the caller's signal (cancellation) with a timeout signal.
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const composedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const hasJsonBody = body !== undefined && !isFormData;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: await buildHeaders({ auth, hasJsonBody, extra: headers }),
      body: isFormData
        ? (body as FormData)
        : hasJsonBody
          ? JSON.stringify(body)
          : undefined,
      signal: composedSignal,
    });
  } catch (error) {
    if (error instanceof DOMException) {
      // Timeout budget exceeded.
      if (error.name === 'TimeoutError') throw new TimeoutError(url, timeoutMs);
      // Caller cancellation — re-throw untouched so TanStack Query treats
      // it as a cancellation, not a failure. Never wrap this.
      if (error.name === 'AbortError') throw error;
    }
    throw new NetworkError(url, { cause: error });
  }

  const data = await parseBody(response);

  if (!response.ok) {
    throw new HttpError(response.status, data, url, method);
  }

  return data as TResponse;
}

/* ------------------------------------------------------------------ */
/* Public surface — what feature code actually imports                 */
/* ------------------------------------------------------------------ */

export const api = {
  get: <TResponse>(path: string, options?: RequestOptions) =>
    request<TResponse>(path, { ...options, method: 'GET' }),

  post: <TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: RequestOptions,
  ) => request<TResponse>(path, { ...options, method: 'POST', body }),

  put: <TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: RequestOptions,
  ) => request<TResponse>(path, { ...options, method: 'PUT', body }),

  patch: <TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: RequestOptions,
  ) => request<TResponse>(path, { ...options, method: 'PATCH', body }),

  delete: <TResponse = void>(path: string, options?: RequestOptions) =>
    request<TResponse>(path, { ...options, method: 'DELETE' }),
};
