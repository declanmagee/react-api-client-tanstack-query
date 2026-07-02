/**
 * The hooks are what components import — components never touch the http
 * client, query keys, or api functions directly.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '../api/users.api';
import { userKeys, userQueries } from '../api/users.queries';
import type { User, UserFilters } from '../api/users.types';

/* ------------------------------- Reads ------------------------------ */

export function useUsers(filters: UserFilters = {}) {
  return useQuery(userQueries.list(filters));
}

export function useUser(id: string) {
  return useQuery(userQueries.detail(id));
}

/* ------------------------------ Writes ------------------------------ */

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: usersApi.create,
    meta: { successMessage: 'User created' },
    onSuccess: () => {
      // Any list, regardless of filters, may now be stale.
      return queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: usersApi.update,
    onSuccess: (updated: User) => {
      // Write the fresh entity straight into the detail cache…
      queryClient.setQueryData(userKeys.detail(updated.id), updated);
      // …and mark lists stale so they refetch in the background.
      return queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: usersApi.remove,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: userKeys.detail(id) });
      return queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}
