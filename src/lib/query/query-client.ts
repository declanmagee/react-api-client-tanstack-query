/**
 * Central QueryClient configuration.
 *
 * Error-handling strategy (three layers, each with a distinct job):
 *
 *  1. Retry policy   — transient errors (network / timeout / 5xx / 429)
 *                      retry with exponential backoff; 4xx never retry.
 *  2. Global caches  — background refetch failures and mutation failures
 *                      surface as a toast/notification. Initial-load query
 *                      errors are NOT toasted here, because…
 *  3. Component/UI   — …the component (or an ErrorBoundary via throwOnError)
 *                      owns rendering the initial-load error state.
 */

import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { apiConfig } from '@/config/api.config';
import { getErrorMessage, isRetryableError } from '@/lib/api';

/* ------------------------------------------------------------------ */
/* Typed meta — autocompleted everywhere via module augmentation       */
/* ------------------------------------------------------------------ */

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: {
      /** Overrides the generic message shown on background-refetch failure. */
      errorMessage?: string;
    };
    mutationMeta: {
      /** Skip the global error toast — the caller handles feedback itself. */
      suppressGlobalError?: boolean;
      /** Message to show on success (wire up in the notifier if desired). */
      successMessage?: string;
    };
  }
}

/* ------------------------------------------------------------------ */
/* Pluggable notifier — decouples the query layer from any toast lib   */
/* ------------------------------------------------------------------ */

export interface Notifier {
  error: (message: string) => void;
  success: (message: string) => void;
}

let notifier: Notifier = {
  error: (message) => console.error('[api]', message),
  success: (message) => console.info('[api]', message),
};

/** Call once at bootstrap, e.g. setNotifier({ error: toast.error, success: toast.success }) */
export function setNotifier(next: Notifier): void {
  notifier = next;
}

/* ------------------------------------------------------------------ */
/* Factory                                                             */
/* ------------------------------------------------------------------ */

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        // Only toast when we already have data on screen (a background
        // refetch failed). Initial-load errors render in the component.
        if (query.state.data !== undefined) {
          notifier.error(query.meta?.errorMessage ?? getErrorMessage(error));
        }
      },
    }),

    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        if (mutation.meta?.suppressGlobalError) return;
        notifier.error(getErrorMessage(error));
      },
      onSuccess: (_data, _variables, _context, mutation) => {
        if (mutation.meta?.successMessage) {
          notifier.success(mutation.meta.successMessage);
        }
      },
    }),

    defaultOptions: {
      queries: {
        staleTime: apiConfig.defaultStaleTimeMs,
        gcTime: apiConfig.defaultGcTimeMs,
        retry: (failureCount, error) =>
          failureCount < apiConfig.maxQueryRetries && isRetryableError(error),
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30_000),
        refetchOnWindowFocus: false,
      },
      mutations: {
        // Mutations are not idempotent by default — never auto-retry.
        retry: false,
      },
    },
  });
}
