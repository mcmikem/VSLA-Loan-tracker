import { describe, expect, it } from 'vitest';
// @ts-ignore — plain JS server module
import { forViewer, hideOtherPins, keepStoredPins, verifyPin } from '../lib/_auth.js';
import { keepKnownPins } from '../src/utils/pin';

const group = () => ({
  groupId: 'grp-a',
  currentUser: { id: 'sec', pin: 'offline1:secret' },
  availableAccounts: [
    { id: 'sec', pin: 'offline1:secret' },
    { id: 'mem', pin: 'hash:aa:bb' },
  ],
  snapshots: [{ id: 's1', data: '{"pin":"offline1:secret"}' }],
});

describe('who gets to see PINs', () => {
  it('sends a member only their own', () => {
    const seen = forViewer(group(), { role: 'member', sub: 'mem' });
    expect(JSON.stringify(seen)).not.toContain('offline1:secret');
    expect(seen.availableAccounts[1].pin).toBe('hash:aa:bb');
  });

  it('leaves officers, and open development, as they were', () => {
    expect(forViewer(group(), { role: 'secretary', sub: 'sec' })).toEqual(group());
    expect(forViewer(group(), null)).toEqual(group());
  });

  it('a blanked copy saved back changes no stored PIN', () => {
    const saved = keepStoredPins(hideOtherPins(group(), 'mem'), group());
    expect(saved.availableAccounts).toEqual(group().availableAccounts);
    expect(saved.currentUser.pin).toBe('offline1:secret');
    expect(saved.snapshots[0].data).toBe(group().snapshots[0].data);
  });

  it('a new PIN still replaces the old one', () => {
    const next = group();
    next.availableAccounts[0].pin = 'offline1:new';
    expect(keepStoredPins(next, group()).availableAccounts[0].pin).toBe('offline1:new');
  });

  it('a blanked PIN cannot be signed in with', () => {
    expect(verifyPin('', '')).toBe(false);
    expect(verifyPin('1234', '')).toBe(false);
  });

  it('a shared phone keeps the officer PINs it already had, for that group only', () => {
    const blanked = hideOtherPins(group(), 'mem');
    expect(keepKnownPins(blanked, group()).availableAccounts[0].pin).toBe('offline1:secret');
    expect(keepKnownPins(blanked, { ...group(), groupId: 'grp-b' }).availableAccounts[0].pin).toBe('');
  });
});
