/**
 * Query key factory + queryOptions for the users feature.
 *
 * The key factory gives you surgical cache control:
 *   invalidateQueries({ queryKey: userKeys.all })     → everything users-related
 *   invalidateQueries({ queryKey: userKeys.lists() }) → all lists, any filter
 *   invalidateQueries({ queryKey: userKeys.detail(id) }) → one user
 *
 * `queryOptions()` (TanStack Query v5) makes each definition fully typed and
 * reusable across useQuery, useSuspenseQuery, prefetchQuery, ensureQueryData
 * and route loaders — define once, consume anywhere.
 */

import { queryOptions } from '@tanstack/react-query';
import { usersApi } from './users.api';
import type { UserFilters } from './users.types';

export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filters: UserFilters) => [...userKeys.lists(), filters] as const,
  details: () => [...userKeys.all, 'detail'] as const,
  detail: (id: string) => [...userKeys.details(), id] as const,
};

export const userQueries = {
  list: (filters: UserFilters = {}) =>
    queryOptions({
      queryKey: userKeys.list(filters),
      queryFn: ({ signal }) => usersApi.list(filters, signal),
    }),

  detail: (id: string) =>
    queryOptions({
      queryKey: userKeys.detail(id),
      queryFn: ({ signal }) => usersApi.get(id, signal),
      enabled: Boolean(id),
    }),
};
