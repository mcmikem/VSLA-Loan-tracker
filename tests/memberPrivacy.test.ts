import { describe, expect, it, beforeEach, afterEach } from 'vitest';
// @ts-ignore — plain JS server module
import { forViewer, hashPin, issueSession } from '../lib/_auth.js';
// @ts-ignore
import { saveGroup, loadGroup } from '../lib/_db.js';
// @ts-ignore
import stateHandler from '../api/state.js';
// @ts-ignore
import backupHandler from '../api/backup.js';
// @ts-ignore
import authHandler from '../api/auth.js';

const GID = 'grp-member-privacy';
const person = (id: string, no: string, name: string, phone: string, shares: number) => ({
  id, no, name, initials: name.slice(0, 2), phone, nationalId: `NIN-${id}`, sharesCount: shares,
  sharesTotal: shares * 1000, loanBalance: shares * 500, welfareBalance: 0, stamps: [], ledger: [{ note: `ledger-${id}` }],
});
const account = (id: string, role: string, memberId: string, memberNo: string, phone: string) => ({
  id, role, memberId, memberNo, name: id, phone, nationalId: `NIN-acc-${id}`, pin: hashPin('4321'),
});
const books = () => ({
  groupId: GID,
  groupName: 'Privacy Group',
  boxCashBalance: 9000,
  members: [person('m1', '01', 'Amina', '0700000001', 3), person('m2', '02', 'Brian', '0700000002', 4)],
  availableAccounts: [
    account('sec', 'secretary', 'm0', '00', '0700000009'),
    account('a1', 'member', 'm1', '01', '0700000001'),
    account('a2', 'member', 'm2', '02', '0700000002'),
  ],
  currentUser: account('sec', 'secretary', 'm0', '00', '0700000009'),
  approvals: [{ id: 'p1', memberNo: '01' }, { id: 'p2', memberNo: '02' }],
  fines: [{ id: 'f2', memberNo: '02' }],
  welfareGrants: [{ id: 'w2', memberNo: '02' }],
  notifications: [
    { id: 'n1', audience: 'member', memberNo: '01' },
    { id: 'n2', audience: 'member', memberNo: '02' },
    { id: 'n3', audience: 'officer', memberNo: '01' },
  ],
  auditLog: [{ target: 'Brian 0700000002' }],
  meetings: [{ id: 'mt1', countedCash: 9000, minutes: 'Brian is late paying' }],
  productSales: [{ buyer: 'Brian' }],
  somethingAddedLater: 'private until listed',
});

const res = () => {
  const out: any = { statusCode: 200, body: null };
  out.status = (code: number) => { out.statusCode = code; return out; };
  out.json = (body: unknown) => { out.body = body; return out; };
  out.setHeader = () => out;
  out.end = () => out;
  return out;
};
const req = (method: string, sub: string, role: string, extra: Record<string, unknown> = {}) => ({
  method,
  query: { groupId: GID },
  headers: { authorization: `Bearer ${issueSession({ accountId: sub, groupId: GID, role, name: sub })}` },
  body: {},
  socket: {},
  ...extra,
});

const SECRETS = ['Brian is late', '0700000002', 'NIN-m2', 'NIN-acc-a2', 'ledger-m2', 'somethingAddedLater', '"p2"', '"f2"', '"w2"', '"n2"', '"n3"'];

describe('what a member’s phone is sent', () => {
  beforeEach(async () => {
    process.env.SESSION_SECRET = 'test-secret';
    await saveGroup(GID, books());
  });
  afterEach(() => {
    delete process.env.SESSION_SECRET;
  });

  it('holds their own records and nobody else’s', async () => {
    const out = res();
    await stateHandler(req('GET', 'a1', 'member'), out);
    const sent = JSON.stringify(out.body);
    for (const secret of SECRETS) expect(sent).not.toContain(secret);
    expect(out.body.state.members[0]).toMatchObject({ phone: '0700000001', loanBalance: 1500 });
    expect(out.body.state.approvals.map((a: any) => a.id)).toEqual(['p1']);
    expect(out.body.state.notifications.map((n: any) => n.id)).toEqual(['n1']);
  });

  it('keeps what their screens need: names, officers and group totals', () => {
    const seen = forViewer(books(), { role: 'member', sub: 'a1' });
    expect(seen.members[1]).toMatchObject({ no: '02', name: 'Brian', phone: '', sharesTotal: 0, loanBalance: 0 });
    expect(seen.availableAccounts.map((a: any) => a.id)).toEqual(['sec', 'a1']);
    expect(seen.groupTotals).toEqual({ shares: 7 });
    expect(seen.boxCashBalance).toBe(9000);
  });

  it('gives nobody’s records to a session with no matching account', () => {
    const sent = JSON.stringify(forViewer(books(), { role: 'member', sub: 'gone' }));
    for (const secret of [...SECRETS, '0700000001', '"p1"']) expect(sent).not.toContain(secret);
  });

  it('leaves officers with the full books', async () => {
    const out = res();
    await stateHandler(req('GET', 'sec', 'secretary'), out);
    expect(out.body.state.members[1].phone).toBe('0700000002');
    expect(out.body.state.memberViewOf).toBeUndefined();
  });

  it('refuses to save a member’s partial copy over the books, even from an officer', async () => {
    const partial = forViewer(books(), { role: 'member', sub: 'a1' });
    const out = res();
    await stateHandler(req('POST', 'sec', 'secretary', { body: { state: partial, groupId: GID } }), out);
    expect(out.statusCode).toBe(403);
    expect((await loadGroup(GID)).members[1].phone).toBe('0700000002');

    const restore = res();
    await backupHandler(req('POST', 'sec', 'secretary', { query: { groupId: GID, action: 'restore' }, body: { data: partial } }), restore);
    expect(restore.statusCode).toBe(400);
  });

  it('does not let a member download the books', async () => {
    const out = res();
    await backupHandler(req('GET', 'a1', 'member'), out);
    expect(out.statusCode).toBe(403);
  });

  it('shows no phone or ID numbers on the sign-in list', async () => {
    const out = res();
    await authHandler({ method: 'GET', query: { groupId: GID, action: 'accounts' }, headers: {}, body: {}, socket: {} }, out);
    const sent = JSON.stringify(out.body);
    expect(out.body.accounts).toHaveLength(3);
    expect(sent).not.toContain('07000000');
    expect(sent).not.toContain('NIN-');
    expect(sent).not.toContain('hash:');
  });
});
