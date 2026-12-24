import { describe, it, expect, beforeEach } from 'vitest';
import { clearJournal, journalCommit, recoverUnfinishedCommit } from '../src/utils/journal';
import { hasUnsynced, markSynced, markUnsynced } from '../src/utils/unsynced';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});

describe('the recovery log after a saved commit', () => {
  it('cannot override another phone\u2019s newer records', () => {
    journalCommit('g', { journalSeq: 8, box: 100 });
    clearJournal('g');
    const fromServer = { journalSeq: 2, box: 500 };
    expect(recoverUnfinishedCommit('g', fromServer).state.box).toBe(500);
  });

  it('still recovers a save that never finished', () => {
    const before = { journalSeq: 8, box: 100 };
    journalCommit('g', { ...before, box: 250 }); // the phone dies here
    expect(recoverUnfinishedCommit('g', before).state.box).toBe(250);
  });
});

describe('unsent changes are remembered until the server confirms', () => {
  it('is set and cleared per group', () => {
    markUnsynced('a');
    expect(hasUnsynced('a')).toBe(true);
    expect(hasUnsynced('b')).toBe(false);
    markSynced('a');
    expect(hasUnsynced('a')).toBe(false);
  });
});
