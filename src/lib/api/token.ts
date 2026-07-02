/**
 * Token acquisition is abstracted behind an interface so the http client
 * has zero knowledge of *where* tokens come from. Swap the provider per
 * app: MSAL, Auth0, a cookie session, localStorage — the client doesn't care.
 *
 * Register once at app bootstrap:
 *
 *   // main.tsx — MSAL example
 *   setTokenProvider({
 *     getAccessToken: async () => {
 *       const account = msalInstance.getActiveAccount();
 *       if (!account) return null;
 *       const result = await msalInstance.acquireTokenSilent({ scopes, account });
 *       return result.accessToken;
 *     },
 *   });
 */

export interface TokenProvider {
  /** Return a valid access token, or null for anonymous requests. */
  getAccessToken(): Promise<string | null>;
}

const anonymousProvider: TokenProvider = {
  getAccessToken: async () => null,
};

let currentProvider: TokenProvider = anonymousProvider;

export function setTokenProvider(provider: TokenProvider): void {
  currentProvider = provider;
}

export function getTokenProvider(): TokenProvider {
  return currentProvider;
}
