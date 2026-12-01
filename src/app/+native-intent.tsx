import { AUTH_PATH } from '../sync/authLink';

/**
 * The email sign-in link reopens the app at caiza://auth#tokens. SyncProvider reads the tokens;
 * here we only keep the router from showing a "not found" screen for that path.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const isAuthLink = new RegExp(`(^|/)${AUTH_PATH}([/?#]|$)`).test(path) || /access_token=|error_description=/.test(path);
  return isAuthLink ? '/' : path;
}
