import { describe, expect, it } from '@jest/globals';
import { parseAuthRedirect } from '../sync/authLink';

describe('parseAuthRedirect', () => {
  it('reads the session tokens from the link fragment', () => {
    expect(parseAuthRedirect('caiza://auth#access_token=a.b.c&expires_in=3600&refresh_token=r1&token_type=bearer&type=magiclink')).toEqual({
      kind: 'session',
      accessToken: 'a.b.c',
      refreshToken: 'r1',
    });
  });

  it('reports an expired or invalid link', () => {
    expect(parseAuthRedirect('caiza://auth#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')).toEqual({
      kind: 'error',
      message: 'Email link is invalid or has expired',
    });
  });

  it('ignores unrelated URLs', () => {
    expect(parseAuthRedirect('caiza://')).toBeNull();
    expect(parseAuthRedirect('caiza://gastos?x=1')).toBeNull();
    expect(parseAuthRedirect(null)).toBeNull();
  });
});
