import { describe, it, expect, beforeEach } from 'vitest';
import { loadDraft, draftKey } from '../src/views/MeetingWizardView';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});

describe('meeting drafts are kept per group', () => {
  it('opening another group leaves an unfinished meeting alone', () => {
    store.set(draftKey('real'), JSON.stringify({ v: 2, step: 3, counted: '5000', groupId: 'real' }));
    expect(loadDraft('practice').counted).toBe('');
    expect(loadDraft('real').counted).toBe('5000');
  });

  it('adopts a draft saved under the old shared key, only for its own group', () => {
    store.set('vsla_meeting_draft_v1', JSON.stringify({ v: 2, step: 2, counted: '700', groupId: 'real' }));
    expect(loadDraft('practice').counted).toBe('');
    expect(loadDraft('real').counted).toBe('700');
  });
});
