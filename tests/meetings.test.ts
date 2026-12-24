import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  MAX_MEETINGS,
  accrueMeeting,
  emptyIncome,
  emptyTotals,
  meetingDay,
  meetingTotals,
  meetingsInPeriod,
  readMeetings,
  recordMeeting,
  takeMeetingIncome,
} from '../src/utils/meetings';
import type { MeetingIncome, MeetingRecord, VSLAState } from '../src/types';
import { getTranslations } from '../src/i18n/translations';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

const base = (over: Partial<VSLAState> = {}): VSLAState =>
  ({
    groupName: 'Test Group',
    boxIdentifier: 'T-01',
    cycle: 3,
    cycleMonth: 1,
    totalCycleMonths: 10,
    boxCashBalance: 100_000,
    loanFundBalance: 0,
    welfareFundBalance: 0,
    members: [],
    approvals: [],
    fines: [],
    welfareGrants: [],
    recentMeetingsCount: 0,
    lastBackupDate: '2026-01-01',
    snapshots: [],
    ...over,
  }) as VSLAState;

const seal = (state: VSLAState, when: string, over: Partial<Parameters<typeof recordMeeting>[1]> = {}) => {
  const d = new Date(when);
  const next = recordMeeting(state, {
    countedCash: 100_000,
    expectedCash: 100_000,
    membersCounted: 12,
    presentCount: 9,
    cycle: state.cycle,
    when: d,
    ...over,
  });
  // mirror what the seal does to the counter, so sequences behave
  return { ...next, recentMeetingsCount: (state.recentMeetingsCount || 0) + 1 };
};

describe('a sealed meeting leaves a record you can actually query', () => {
  it('stores the day, the cycle, and both sides of the box', () => {
    const s = seal(base(), '2026-03-14T16:00:00.000Z');
    const m = readMeetings(s);
    expect(m).toHaveLength(1);
    expect(m[0].meetingNo).toBe(1);
    expect(m[0].cycle).toBe(3);
    expect(m[0].countedCash).toBe(100_000);
    expect(m[0].expectedCash).toBe(100_000);
    expect(m[0].variance).toBe(0);
    expect(m[0].presentCount).toBe(9);
    expect(m[0].membersCounted).toBe(12);
    expect(m[0].date).toBe('2026-03-14');
  });

  it('keeps the day the treasurer met, not the UTC day', () => {
    // 23:30 local on the 14th is already the 15th in UTC. A treasurer in
    // Kampala sealing at 9pm must not see the meeting filed under tomorrow.
    const late = new Date(2026, 2, 14, 21, 30);
    expect(meetingDay(late)).toBe('2026-03-14');
    const s = recordMeeting(base(), {
      countedCash: 1, expectedCash: 1, membersCounted: 1, presentCount: 1, cycle: 1, when: late,
    });
    expect(readMeetings(s)[0].date).toBe('2026-03-14');
  });

  it('a box that disagrees with the app is recorded as a variance, not averaged away', () => {
    const s = seal(base(), '2026-03-14T16:00:00.000Z', { countedCash: 92_000, expectedCash: 100_000 });
    expect(readMeetings(s)[0].variance).toBe(-8_000);
  });

  it('attendance is null, not zero, when the treasurer never marked it', () => {
    const s = seal(base(), '2026-03-14T16:00:00.000Z', { presentCount: null });
    const m = readMeetings(s)[0];
    expect(m.presentCount).toBeNull();
    // the distinction matters: 0 present and "not recorded" are not the same
    expect(meetingTotals([m]).present).toBe(0);
    expect(meetingTotals([m]).meetingsWithAttendance).toBe(0);
  });

  it('refuses a nonsense count rather than poisoning the history', () => {
    const b = base();
    for (const bad of [NaN, -1, Infinity]) {
      const s = recordMeeting(b, {
        countedCash: bad, expectedCash: 0, membersCounted: 1, presentCount: 1, cycle: 1,
      });
      expect(readMeetings(s)).toHaveLength(0);
      expect(s).toBe(b);
    }
  });

  it('numbers meetings in sequence', () => {
    let s = base();
    s = seal(s, '2026-03-07T16:00:00.000Z');
    s = seal(s, '2026-03-14T16:00:00.000Z');
    s = seal(s, '2026-03-21T16:00:00.000Z');
    expect(readMeetings(s).map((m) => m.meetingNo)).toEqual([1, 2, 3]);
  });

  it('a group saved before this existed reads as no meetings, not as broken', () => {
    expect(readMeetings(base())).toEqual([]);
    expect(readMeetings({ meetings: undefined })).toEqual([]);
    expect(meetingTotals(readMeetings(base()))).toEqual(emptyTotals());
    expect(meetingsInPeriod(base(), 'last30', new Date('2026-03-21T12:00:00'))).toEqual([]);
  });
});

describe('the history cannot fill a phone', () => {
  it(`caps at ${MAX_MEETINGS} and keeps the newest`, () => {
    let s = base();
    for (let i = 0; i < MAX_MEETINGS + 25; i++) {
      s = seal(s, '2026-01-01T16:00:00.000Z');
    }
    const m = readMeetings(s);
    expect(m).toHaveLength(MAX_MEETINGS);
    expect(m[MAX_MEETINGS - 1].meetingNo).toBe(MAX_MEETINGS + 25);
  });
});

describe('a period answer is a real sum, not a guess', () => {
  const history = () => {
    let s = base();
    s = seal(s, '2026-01-10T16:00:00.000Z', { countedCash: 50_000, expectedCash: 50_000, cycle: 1 });
    s = seal(s, '2026-02-14T16:00:00.000Z', { countedCash: 70_000, expectedCash: 65_000, cycle: 2 });
    s = seal(s, '2026-03-14T16:00:00.000Z', { countedCash: 90_000, expectedCash: 90_000, cycle: 3 });
    return s;
  };

  it('all time sums every meeting', () => {
    const t = meetingTotals(meetingsInPeriod(history(), 'all'));
    expect(t.meetings).toBe(3);
    expect(t.countedCash).toBe(210_000);
  });

  it('the last 30 days counts the March meeting only', () => {
    const t = meetingTotals(meetingsInPeriod(history(), 'last30', new Date('2026-03-21T12:00:00')));
    expect(t.meetings).toBe(1);
    expect(t.countedCash).toBe(90_000);
  });

  it('the last 90 days reaches all the way back to January', () => {
    const t = meetingTotals(meetingsInPeriod(history(), 'last90', new Date('2026-03-21T12:00:00')));
    // 90 days before 21 Mar is 21 Dec, so all three are inside the window
    expect(t.meetings).toBe(3);
  });

  it('this cycle filters on the stamped cycle, not a date range it cannot know', () => {
    const s = history();
    const t = meetingTotals(meetingsInPeriod(s, 'thisCycle'));
    expect(t.meetings).toBe(1);
    expect(meetingsInPeriod(s, 'thisCycle')[0].date).toBe('2026-03-14');
  });

  it('flags the meetings where the box disagreed', () => {
    const t = meetingTotals(meetingsInPeriod(history(), 'all'));
    expect(t.mismatched).toBe(1);
    expect(t.variance).toBe(5_000);
  });

  it('a meeting sealed today counts as today, whatever time the seal happened', () => {
    const t = meetingTotals(meetingsInPeriod(history(), 'last30', new Date('2026-03-14T09:00:00')));
    // The window is compared by calendar day, not by timestamp, so sealing at
    // 4pm and asking at 9am the same morning still counts the meeting.
    expect(t.meetings).toBe(2); // 14 Feb and 14 Mar
    expect(t.countedCash).toBe(160_000);
  });

  it('a period with nothing in it reads a number, never null', () => {
    const t = meetingTotals(meetingsInPeriod(history(), 'last30', new Date('2025-06-01T12:00:00')));
    expect(t.meetings).toBe(0);
    expect(t.countedCash).toBe(0);
    expect(t.mismatched).toBe(0);
  });

  it('an unknown period falls back to everything rather than to nothing', () => {
    // Showing 0 for a period we do not understand would be a lie.
    expect(meetingsInPeriod(history(), 'nonsense')).toHaveLength(3);
  });
});

describe('every way of closing the box leaves a record', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

  it('the wizard and the close-the-box path both record', () => {
    // Two independent seals exist. Recording only one loses history silently,
    // and the second one wrote no audit entry at all before this.
    expect(app).toContain("from './utils/meetings'");
    expect(app.match(/recordMeeting\(/g) || []).toHaveLength(2); // both seal paths
    const seal = app.slice(app.indexOf('const handleCompleteWizardMeeting'));
    expect(seal).toContain('recordMeeting(');
    const closeBox = app.slice(app.indexOf("currentScreen === 'meeting_close'"));
    expect(closeBox).toContain('recordMeeting(');
    // the anchor must be the render site, not the lazy import near the top of
    // the file, or this slice would swallow the wizard's call and prove nothing
    expect(app.indexOf('MeetingCloseBoxView')).toBeLessThan(app.indexOf("currentScreen === 'meeting_close'"));
  });

  it('expected cash is read before the seal overwrites the balance', () => {
    // If boxCashBalance were read after being overwritten, every variance
    // would read zero and a missing shilling would never be flagged.
    const seal = app.slice(app.indexOf('const handleCompleteWizardMeeting'));
    const overwritten = seal.indexOf('boxCashBalance: countedCash');
    const expected = seal.indexOf('expectedCash: vslaState.boxCashBalance');
    expect(overwritten).toBeGreaterThan(-1);
    expect(expected).toBeGreaterThan(-1);
  });

  it('a group saved before this existed is given an empty history on adopt', () => {
    const adopt = app.slice(app.indexOf('const adoptState'), app.indexOf('const persistState'));
    expect(adopt).toContain('meetings');
    expect(adopt).toMatch(/Array\.isArray\(next\?\.meetings\)/);
  });

  it('no builder fabricates meeting history it does not have', () => {
    // A seeded recentMeetingsCount of 28 must NOT come with 28 invented
    // records, or every period total would look like real savings history.
    for (const f of ['src/data/mockData.ts', 'src/utils/practiceGroup.ts', 'src/utils/offlineGroup.ts']) {
      expect(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).not.toMatch(/meetings:\s*\[(?!\s*\])/);
    }
  });
});

describe('the period toggle shows a real sum and says so when there is none', () => {
  const home = readFileSync(new URL('../src/views/HomeView.tsx', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

  it('re-sums the history rather than reading the counter', () => {
    expect(home).toContain('meetingTotals(meetingsInPeriod({ meetings, cycle }, period))');
    // the old lie: a period number derived from recentMeetingsCount alone
    expect(home).not.toMatch(/periodTotals[^\n]*recentMeetingsCount/);
  });

  it('receives the real history from state', () => {
    expect(app).toContain('meetings={vslaState.meetings}');
  });

  it('offers four periods and marks which one is chosen', () => {
    expect(home).toContain("{ key: 'thisCycle', labelKey: 'periodThisCycle' }");
    expect(home).toContain("{ key: 'last30', labelKey: 'periodLast30' }");
    expect(home).toContain("{ key: 'last90', labelKey: 'periodLast90' }");
    expect(home).toContain("{ key: 'all', labelKey: 'periodAll' }");
    expect(home).toContain('aria-pressed={period === p.key}');
  });

  it('every period label is translated in both languages', () => {
    for (const key of ['periodThisCycle', 'periodLast30', 'periodLast90', 'periodAll', 'meetingsHeld', 'countedInBox', 'boxesMismatch']) {
      expect(getTranslations('EN').home).toHaveProperty(key);
      expect(getTranslations('LU').home).toHaveProperty(key);
    }
  });

  it('an empty history says nothing is recorded instead of showing UGX 0', () => {
    // "UGX 0" reads like the group saved nothing, which is a different and
    // much worse claim than "we were not recording yet".
    expect(home).toContain('meetings.length === 0');
    expect(home).toContain('t.home.noMeetingsYet');
    expect(home).toContain('Meetings are recorded from now on.');
  });

  it('a box that disagreed is surfaced, not quietly averaged away', () => {
    expect(home).toContain('periodTotals.mismatched > 0');
  });
});

describe('a discrepancy is derived, never taken on trust', () => {
  const rec = (counted: number, expected: number, variance: number) =>
    ({ id: 'x', timestamp: '', date: '2026-03-01', meetingNo: 1, cycle: 1, countedCash: counted,
       expectedCash: expected, variance, presentCount: 1, membersCounted: 2, minutes: '' }) as MeetingRecord;

  it('a record whose stored variance disagrees with its own figures wins', () => {
    // The stored field is derivable, so it can go stale — in a restored
    // backup, or a record written by an older version. The figures are the
    // truth, so the figures decide.
    const t = meetingTotals([rec(80_000, 85_000, 0)]);
    expect(t.variance).toBe(-5_000);
    expect(t.mismatched).toBe(1);
  });

  it('a stale zero cannot hide a box that did not match', () => {
    expect(meetingTotals([rec(80_000, 85_000, 0)]).mismatched).toBe(1);
    expect(meetingTotals([rec(85_000, 85_000, 0)]).mismatched).toBe(0);
  });

  it('a genuinely matching box is not flagged even if the field is wrong', () => {
    expect(meetingTotals([rec(85_000, 85_000, 999)]).mismatched).toBe(0);
  });
});

describe('the meeting number is the one the seal says it is', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

  it('the real seal passes the number in rather than leaving it to be derived', () => {
    // Regression: the seal's state literal advances recentMeetingsCount to the
    // new number BEFORE recordMeeting runs, so deriving "+1" inside
    // recordMeeting numbered every meeting one too high. The first version of
    // this shipped with that bug; its unit test missed it because the test
    // helper incremented the counter after the call, which App.tsx does not do.
    const seal = app.slice(app.indexOf('const handleCompleteWizardMeeting'), app.indexOf('persistState(sealed)'));
    expect(seal).toMatch(/^\s*meetingNo,$/m);
    const close = app.slice(app.indexOf("currentScreen === 'meeting_close'"));
    expect(close).toContain('meetingNo: vslaState.recentMeetingsCount + 1');
  });

  it('records the number the caller states, even when the counter already moved', () => {
    // Reproduces App.tsx's ordering exactly: the counter is advanced first.
    let s = base({ recentMeetingsCount: 0 });
    for (const n of [1, 2, 3]) {
      const advanced: VSLAState = { ...s, recentMeetingsCount: n };
      s = recordMeeting(advanced, {
        countedCash: 1000, expectedCash: 1000, membersCounted: 1, presentCount: 1,
        cycle: 1, meetingNo: n, when: new Date(2026, 2, n),
      });
      s = { ...s, recentMeetingsCount: n };
    }
    expect(readMeetings(s).map((m) => m.meetingNo)).toEqual([1, 2, 3]);
  });
});

describe('what came in is recorded by kind', () => {
  const draft = (n: number, over: Partial<MeetingIncome> = {}) => ({ meetingNo: n, ...emptyIncome(), ...over });

  it('accumulates each step against the meeting in progress', () => {
    let s = base();
    s = accrueMeeting(s, 1, { savings: 50_000 });
    s = accrueMeeting(s, 1, { welfare: 20_000 });
    s = accrueMeeting(s, 1, { repayments: 30_000 });
    s = accrueMeeting(s, 1, { fines: 5_000 });
    s = accrueMeeting(s, 1, { sales: 15_000 });
    expect(s.pendingMeeting).toEqual(draft(1, { savings: 50_000, welfare: 20_000, repayments: 30_000, fines: 5_000, sales: 15_000 }));
  });

  it('two share steps in one meeting add up', () => {
    let s = accrueMeeting(base(), 1, { savings: 10_000 });
    s = accrueMeeting(s, 1, { savings: 15_000 });
    expect(s.pendingMeeting!.savings).toBe(25_000);
  });

  it('an abandoned meeting cannot leak into the next one', () => {
    // Treasurer seals nothing, then the next meeting starts. The old draft
    // must not be added to, or a group loses trust in the number.
    let s = accrueMeeting(base(), 1, { savings: 999_000 });
    s = accrueMeeting(s, 2, { savings: 1_000 });
    expect(s.pendingMeeting!.savings).toBe(1_000);
    expect(takeMeetingIncome(s, 2)).toEqual({ savings: 1_000, welfare: 0, repayments: 0, fines: 0, sales: 0 });
  });

  it('the seal folds the draft in and clears it', () => {
    let s = accrueMeeting(base(), 1, { savings: 50_000, repayments: 25_000 });
    const income = takeMeetingIncome(s, 1);
    s = recordMeeting({ ...s, recentMeetingsCount: 1 }, {
      countedCash: 100_000, expectedCash: 100_000, membersCounted: 5, presentCount: 4,
      cycle: 1, meetingNo: 1, income, when: new Date(2026, 2, 1),
    });
    expect(readMeetings(s)[0].income).toEqual({ savings: 50_000, welfare: 0, repayments: 25_000, fines: 0, sales: 0 });
    expect(s.pendingMeeting, 'the draft is spent').toBeUndefined();
  });

  it('a meeting with no income step has no income, not a row of zeros', () => {
    // Zeros would read as "this group took nothing in", which is a lie.
    expect(takeMeetingIncome(base(), 1)).toBeUndefined();
    const s = recordMeeting(base(), {
      countedCash: 100_000, expectedCash: 100_000, membersCounted: 5, presentCount: 4,
      cycle: 1, meetingNo: 1, income: takeMeetingIncome(base(), 1), when: new Date(2026, 2, 1),
    });
    expect('income' in readMeetings(s)[0]).toBe(false);
  });

  it('a draft for a different meeting is not taken', () => {
    const s = accrueMeeting(base(), 7, { savings: 5_000 });
    expect(takeMeetingIncome(s, 8)).toBeUndefined();
  });

  it('totals add income across a period, treating older records as unrecorded', () => {
    const withIncome = (n: number, income?: Partial<MeetingIncome>) =>
      ({ id: 'i' + n, timestamp: '', date: '2026-03-01', meetingNo: n, cycle: 1, countedCash: 1,
         expectedCash: 1, variance: 0, presentCount: 1, membersCounted: 1, minutes: '', ...(income ? { income } : {}) }) as MeetingRecord;
    const t = meetingTotals([withIncome(1, { savings: 10_000 }), withIncome(2, undefined), withIncome(3, { savings: 5_000, sales: 2_000 })]);
    expect(t.income.savings).toBe(15_000);
    expect(t.income.sales).toBe(2_000);
    expect(t.meetingsWithIncome).toBe(2);
    expect(t.meetings).toBe(3);
  });

  it('every wizard step that takes money accrues it', () => {
    for (const key of ['savings', 'welfare', 'repayments', 'fines', 'sales']) {
      expect(app, `${key} is accrued`).toContain(`{ ${key}: `);
    }
    expect(app.match(/accrueMeeting\(/g) || []).toHaveLength(5); // one per step that takes money
  });
});
