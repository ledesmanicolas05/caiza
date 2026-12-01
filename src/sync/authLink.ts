/** Path the email sign-in link sends the user back to (caiza://auth). */
export const AUTH_PATH = 'auth';

export type AuthRedirect =
  | { kind: 'session'; accessToken: string; refreshToken: string }
  | { kind: 'error'; message: string }
  | null;

/**
 * Reads the sign-in result Supabase appends to the email link's redirect
 * (`caiza://auth#access_token=…&refresh_token=…`, or `#error=…`). Null for any other URL.
 */
export function parseAuthRedirect(url: string | null | undefined): AuthRedirect {
  if (!url) return null;
  const hashAt = url.indexOf('#');
  const queryAt = url.indexOf('?');
  const raw = hashAt !== -1 ? url.slice(hashAt + 1) : queryAt !== -1 ? url.slice(queryAt + 1) : '';
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (accessToken && refreshToken) return { kind: 'session', accessToken, refreshToken };
  const error = params.get('error_description') ?? params.get('error');
  if (error) return { kind: 'error', message: error };
  return null;
}
