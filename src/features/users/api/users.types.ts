/**
 * Domain types for the users feature.
 * Keep API contract types beside the api file that owns them.
 */

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'member';
  createdAt: string;
}

export interface UserFilters {
  search?: string;
  role?: User['role'];
  page?: number;
  pageSize?: number;
}

export interface CreateUserInput {
  name: string;
  email: string;
  role: User['role'];
}

export type UpdateUserInput = Partial<CreateUserInput>;

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
