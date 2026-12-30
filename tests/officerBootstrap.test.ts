import { describe, expect, it } from 'vitest';
import { checkOfficerChange, describeOfficerChangeKeys, EMPTY_OFFICER, soloOfficerAdd } from '../src/utils/officers';
import { needsServerPinCheck, verifyOfficerKey } from '../src/utils/dualApproval';
import { UserAccount } from '../src/types';
import { keepUnseenApprovals } from '../lib/_auth.js';

const officer = (id: string, name: string, pin = 'hash:aa:bb'): UserAccount =>
  ({ id, name, pin, role: 'secretary', phone: '', permissions: { canApproveLoans: true } }) as unknown as UserAccount;
const draft = { ...EMPTY_OFFICER, name: 'Second Officer', pin: '8642' };

describe('a new group can reach two officers', () => {
  const alone = officer('a', 'First Officer');

  it('lets the only officer add the next one on their own key', () => {
    expect(soloOfficerAdd('add', [alone])).toBe(true);
    const check = checkOfficerChange({ kind: 'add', actor: alone, accounts: [alone], draft, firstKeyBy: alone.name });
    expect(check.problems).toEqual([]);
  });

  it('does not show a one-officer add as still waiting', () => {
    const record = { id: 'x', at: '', kind: 'add' as const, officerName: 'Second Officer', summary: '', firstKeyBy: 'First Officer', firstKeyAt: '', solo: true };
    expect(describeOfficerChangeKeys(record)).not.toContain('waiting');
  });

  it('still needs a different officer once there are two', () => {
    const two = [alone, officer('b', 'Other Officer')];
    expect(soloOfficerAdd('add', two)).toBe(false);
    expect(soloOfficerAdd('remove', [alone])).toBe(false);
  });
});

describe('PINs this phone cannot check', () => {
  it('sends hashed and blanked PINs to the server', () => {
    expect(needsServerPinCheck(officer('a', 'A'))).toBe(true);
    expect(needsServerPinCheck(officer('a', 'A', ''))).toBe(true);
    expect(needsServerPinCheck(officer('a', 'A', '8642'))).toBe(false);
  });

  it('accepts a server-checked key only for an officer who may approve', () => {
    const member = { ...officer('m', 'M'), permissions: { canApproveLoans: false } } as UserAccount;
    expect(verifyOfficerKey([officer('a', 'A')], 'a', '8642').ok).toBe(false);
    expect(verifyOfficerKey([officer('a', 'A')], 'a', '8642', { serverVerified: true }).ok).toBe(true);
    expect(verifyOfficerKey([member], 'm', '8642', { serverVerified: true, requireApprover: true }).ok).toBe(false);
  });
});

describe('saving from a phone that has not seen a request', () => {
  it('keeps the request and lets the save decide the ones it knows', () => {
    const prev = { approvals: [{ id: 'new', status: 'pending' }, { id: 'old', status: 'pending' }] };
    const next = { approvals: [{ id: 'old', status: 'approved' }] };
    expect(keepUnseenApprovals(next, prev).approvals).toEqual([prev.approvals[0], next.approvals[0]]);
  });
});
