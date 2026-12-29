import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { asSignedInUser, sessionWasRejected } from '../src/utils/api';

describe('a late 401 must not sign out a fresh sign-in', () => {
  it('ignores a refusal of a request sent before signing in', () => {
    expect(sessionWasRejected(null, 'new-token')).toBe(false);
  });
  it('ignores a refusal of an older sign-in', () => {
    expect(sessionWasRejected('old-token', 'new-token')).toBe(false);
  });
  it('drops the sign-in the server actually refused', () => {
    expect(sessionWasRejected('dead', 'dead')).toBe(true);
  });
  it('the group list uses the rule', () => {
    expect(readFileSync('src/App.tsx', 'utf8')).toContain('sessionWasRejected(sentToken, getSessionToken())');
  });
});

describe('the screen belongs to whoever signed in on this phone', () => {
  const token = (sub: string) => `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.y`;
  const shared = {
    currentUser: { id: 'sec', role: 'secretary' },
    availableAccounts: [{ id: 'sec', role: 'secretary' }, { id: 'mem', role: 'member' }],
  };
  it('a member never inherits the secretary from the shared records', () => {
    expect(asSignedInUser(shared, token('mem')).currentUser.role).toBe('member');
  });
  it('leaves the records alone without a sign-in', () => {
    expect(asSignedInUser(shared, null)).toBe(shared);
  });
});
