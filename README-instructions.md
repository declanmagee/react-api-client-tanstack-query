# React API Client Layer — Starter Architecture

A reusable, strictly-layered data-fetching architecture for React + TypeScript + TanStack Query (v5). Designed to be dropped into any new app as-is.

## Layer map

```
src/
├── config/
│   ├── env.ts               # Typed env access — fails fast at boot if misconfigured
│   └── api.config.ts        # Timeouts, retry counts, stale/gc times
│
├── lib/
│   ├── api/                 # Framework-agnostic. No React imports anywhere here.
│   │   ├── http-client.ts   # The one fetch wrapper: URLs, bodies, timeout, cancellation
│   │   ├── headers.ts       # Header assembly
│   │   ├── token.ts         # Pluggable TokenProvider (MSAL/Auth0/session — swap freely)
│   │   ├── errors.ts        # HttpError / NetworkError / TimeoutError + guards
│   │   └── index.ts         # Public surface
│   │
│   └── query/
│       └── query-client.ts  # QueryClient factory, global error handling, typed meta
│
├── app/
│   └── providers.tsx        # QueryClientProvider + devtools
│
└── features/
    └── users/               # Template every feature copies
        ├── api/
        │   ├── users.types.ts     # Domain + contract types
        │   ├── users.api.ts       # Thin endpoint functions (only file that imports the client)
        │   └── users.queries.ts   # Query key factory + queryOptions definitions
        └── hooks/
            └── use-users.ts       # What components actually import
```

**The dependency rule:** each layer only imports from the layer below it.

```
component → feature hook → queryOptions → api function → http client → fetch
```

Components never import the http client. Api functions never import React. Enforce this with an ESLint `no-restricted-imports` rule if you want it bulletproof.

## Day-to-day usage

### Reading data

```tsx
function UserList() {
  const [search, setSearch] = useState('');
  const { data, isPending, isError, error, refetch } = useUsers({ search });

  if (isPending) return <Spinner />;
  if (isError) return <ErrorPanel message={getErrorMessage(error)} onRetry={refetch} />;

  return <Table rows={data.items} />;
}
```

Because `users.api.ts` forwards TanStack Query's `signal` into `fetch`, changing `search` **automatically aborts** the in-flight request for the previous value. Unmounting cancels too. Nobody has to think about it.

### Writing data

```tsx
function CreateUserForm() {
  const createUser = useCreateUser();

  const onSubmit = (input: CreateUserInput) =>
    createUser.mutate(input, {
      onSuccess: () => navigate('/users'), // component-local side effects here
    });

  return <Button loading={createUser.isPending} onClick={...}>Create</Button>;
}
```

Success toast and error toast come from the global `MutationCache` — no per-callsite toast plumbing. Opt out per mutation with `meta: { suppressGlobalError: true }` when a form renders its own error state.

### Prefetching / route loaders

`queryOptions` definitions are reusable everywhere:

```ts
// Router loader (React Router or TanStack Router)
await queryClient.ensureQueryData(userQueries.detail(id));

// Hover prefetch
onMouseEnter={() => queryClient.prefetchQuery(userQueries.detail(user.id))}

// Suspense
const { data } = useSuspenseQuery(userQueries.detail(id)); // data is non-nullable
```

## Error handling — the three layers

| Layer | Owns | Where |
|---|---|---|
| Retry policy | Transient failures (network, timeout, 5xx, 408, 429) retry with exponential backoff. 4xx never retries. | `errors.ts` → `isRetryableError`, wired in `query-client.ts` |
| Global caches | Background-refetch failures and mutation failures → toast. | `query-client.ts` (`QueryCache` / `MutationCache`) |
| Component | Initial-load error UI (`isError` branch or an ErrorBoundary with `throwOnError`). | Each component |

The key subtlety: the global `QueryCache.onError` only notifies when `query.state.data !== undefined` — i.e. the user already has data on screen and a background refresh failed. First-load errors belong to the component, which avoids double-reporting.

Every failure is a typed error, so narrowing is trivial:

```ts
if (isHttpError(error) && error.status === 403) { /* show permissions UI */ }
```

Cancellations (`AbortError`) are deliberately re-thrown untouched by the client so TanStack Query silently discards them — they never appear as errors anywhere.

## Bootstrap checklist for a new app

1. Copy `src/config` and `src/lib`, plus `providers.tsx`.
2. Create `.env.local` from `.env.example`.
3. Wire auth in `main.tsx`:

```ts
setTokenProvider({
  getAccessToken: async () => {
    const account = msalInstance.getActiveAccount();
    if (!account) return null;
    const { accessToken } = await msalInstance.acquireTokenSilent({ scopes, account });
    return accessToken;
  },
});
```

4. Wire your toast library: `setNotifier({ error: toast.error, success: toast.success })`.
5. Copy `features/users` as the template for each new feature and rename.

## Deliberate decisions (and how to change them)

- **Native fetch, no axios.** `AbortSignal.timeout` + `AbortSignal.any` cover the historical reasons for axios; one less dependency in every future app. Both are baseline in all evergreen browsers.
- **`refetchOnWindowFocus: false`** as the default — flip it per app (or per query) if you want the always-fresh behaviour; the retry policy already keeps it safe.
- **Mutations never auto-retry** — they aren't guaranteed idempotent. Opt in per-mutation for ones that are.
- **Runtime validation is an optional fourth layer.** If an API is untrusted or contract drift is a real risk, parse in the api function: `return userSchema.parse(await api.get(...))` with zod. It slots in without touching anything else.
- **Adding a second API / base URL:** generalise `http-client.ts` into `createApiClient({ baseUrl })` and export one instance per backend. The rest of the stack is unchanged.

## Dependencies

```
npm i @tanstack/react-query
npm i -D @tanstack/react-query-devtools @tanstack/eslint-plugin-query
```

The ESLint plugin catches exhaustive-deps-style mistakes in query keys — worth enabling from day one.
