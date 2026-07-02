/**
 * Raw API functions for the users feature.
 *
 * Rules of this file:
 *  - One function per endpoint, thin, no business logic.
 *  - Every read accepts an AbortSignal and passes it through — TanStack
 *    Query supplies it, giving automatic cancellation of stale requests.
 *  - This is the ONLY file in the feature that imports the http client.
 */

import { api } from '@/lib/api';
import type {
  CreateUserInput,
  Paginated,
  UpdateUserInput,
  User,
  UserFilters,
} from './users.types';

export const usersApi = {
  list: (filters: UserFilters, signal?: AbortSignal) =>
    api.get<Paginated<User>>('/users', { params: { ...filters }, signal }),

  get: (id: string, signal?: AbortSignal) =>
    api.get<User>(`/users/${id}`, { signal }),

  create: (input: CreateUserInput) => api.post<User, CreateUserInput>('/users', input),

  update: ({ id, input }: { id: string; input: UpdateUserInput }) =>
    api.patch<User, UpdateUserInput>(`/users/${id}`, input),

  remove: (id: string) => api.delete(`/users/${id}`),
};
