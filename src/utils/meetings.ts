import type { MeetingIncome, MeetingIncomeDraft, MeetingRecord, VSLAState } from '../types';

/**
 * One sealed meeting, kept so a period filter can show a real number.
 *
 * The app held only `recentMeetingsCount`, a bare integer, so "how much came
 * in last month" had to be invented. The audit log cannot answer it either:
 * it is capped at 300 entries with free-text details, so older meetings are
 * simply gone. This is the durable, queryable record, written once when the
 * box is closed.
 *
 * Deliberately holds only figures that are actually known at seal time.
 * Per-category income (shares, repayments, welfare, fines) is summed inside
 * the six wizard step handlers into locals that are then discarded, so it
 * cannot be recorded honestly here yet. Cash counted, cash expected and
 * attendance CAN be, so those are what we store rather than guessing.
 *
 * `Upgrade #24`
 */

/**
 * How many meetings to keep. The write-ahead journal stores 12 full copies of
 * the state (see utils/journal.ts), so this array is multiplied by 12 on every
 * single commit. A 10-year-old group at 50 meetings a year is 500 records,
 * which is fine; a corrupt loop must not be able to fill the phone.
 */
export const MAX_MEETINGS = 500;

let counter = 0;
const meetingId = (now: Date): string =>
  `mtg-${now.toISOString().slice(0, 10)}-${now.getTime().toString(36)}-${(counter++).toString(36)}`;

/** Local calendar day, YYYY-MM-DD. A period filter groups on the treasurer's day, not UTC. */
export const meetingDay = (when: Date): string => {
  const y = when.getFullYear();
  const m = String(when.getMonth() + 1).padStart(2, '0');
  const d = String(when.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export interface SealMeetingInput {
  /** Cash the treasurer counted in the metal box. */
  countedCash: number;
  /** boxCashBalance immediately BEFORE the seal overwrites it. */
  expectedCash: number;
  membersCounted: number;
  /** Members present or late, or null when attendance was not recorded. */
  presentCount: number | null;
  minutes?: string;
  cycle: number;
  /** Accumulated by the wizard steps; undefined when no income step ran. */
  income?: MeetingIncome;
  /** Where the seal is recorded. Defaults to now; tests pass a fixed date. */
  when?: Date;
  /**
   * The number this meeting gets. Passed in rather than derived, because the
   * caller has already advanced recentMeetingsCount by the time it seals, and
   * deriving "+1" from that silently numbered every meeting one too high.
   */
  meetingNo?: number;
}

/**
 * Append a sealed meeting. Oldest first, capped, and a no-op on a
 * nonsensical count so a corrupt input cannot poison the history.
 */
export function recordMeeting(state: VSLAState, input: SealMeetingInput): VSLAState {
  const counted = Math.floor(input.countedCash);
  if (!Number.isFinite(counted) || counted < 0) return state;

  const when = input.when ?? new Date();
  const expected = Number.isFinite(input.expectedCash) ? Math.floor(input.expectedCash) : counted;

  const record: MeetingRecord = {
    id: meetingId(when),
    timestamp: when.toISOString(),
    date: meetingDay(when),
    // The seal is what makes it a meeting, so this is the number it lands on.
    meetingNo: Number.isFinite(input.meetingNo)
      ? (input.meetingNo as number)
      : (state.recentMeetingsCount || 0) + 1,
    cycle: Number.isFinite(input.cycle) ? input.cycle : 1,
    countedCash: counted,
    expectedCash: expected,
    variance: counted - expected,
    presentCount: Number.isFinite(input.presentCount as number) ? input.presentCount : null,
    membersCounted: Math.max(0, Math.floor(input.membersCounted) || 0),
    minutes: (input.minutes || '').trim(),
    ...(input.income ? { income: input.income } : {}),
  };

  // Slice from the tail so the newest meetings survive the cap.
  const meetings = [...(state.meetings || []), record].slice(-MAX_MEETINGS);
  const next: VSLAState = { ...state, meetings };
  // The meeting is sealed, so its draft is spent. Leaving it behind would let
  // the next meeting inherit these figures.
  delete next.pendingMeeting;
  return next;
}

/** Oldest first. Tolerates a state saved before this existed. */
export const readMeetings = (state: Pick<VSLAState, 'meetings'>): MeetingRecord[] =>
  Array.isArray(state.meetings) ? state.meetings : [];

export interface MeetingTotals {
  meetings: number;
  countedCash: number;
  expectedCash: number;
  /** Sum of the per-meeting variances. */
  variance: number;
  /** Meetings where the box did not match the app. */
  mismatched: number;
  /** Sum of presentCount, over meetings that recorded attendance. */
  present: number;
  meetingsWithAttendance: number;
  /** What came in, by kind, over the period. Zero for records without income. */
  income: MeetingIncome;
  /** Meetings in the period that actually recorded a breakdown. */
  meetingsWithIncome: number;
}

export const emptyIncome = (): MeetingIncome => ({
  savings: 0,
  welfare: 0,
  repayments: 0,
  fines: 0,
  sales: 0,
});

export const incomeTotal = (income: MeetingIncome): number =>
  income.savings + income.welfare + income.repayments + income.fines + income.sales;

/**
 * Add one wizard step's total to the meeting in progress.
 *
 * Keyed by meeting number on purpose. A treasurer who abandons a meeting
 * half-finished leaves a draft behind; the next meeting has a different
 * number, so this starts a fresh draft instead of adding to the abandoned
 * one. That keeps an abandoned meeting's money out of the next record, which
 * is the failure that would actually cost a group trust.
 */
export function accrueMeeting(state: VSLAState, meetingNo: number, patch: Partial<MeetingIncome>): VSLAState {
  const base = state.pendingMeeting?.meetingNo === meetingNo ? state.pendingMeeting : { meetingNo, ...emptyIncome() };
  return {
    ...state,
    pendingMeeting: {
      meetingNo,
      savings: base.savings + (patch.savings || 0),
      welfare: base.welfare + (patch.welfare || 0),
      repayments: base.repayments + (patch.repayments || 0),
      fines: base.fines + (patch.fines || 0),
      sales: base.sales + (patch.sales || 0),
    },
  };
}

/**
 * Take the accumulated income for this meeting and clear it. Returns undefined
 * when nothing was recorded, so the record simply has no `income` rather than
 * a row of zeros implying the group took nothing in.
 */
export function takeMeetingIncome(state: VSLAState, meetingNo: number): MeetingIncome | undefined {
  const draft = state.pendingMeeting;
  const cleared: VSLAState = { ...state };
  delete cleared.pendingMeeting;
  if (!draft || draft.meetingNo !== meetingNo) return undefined;
  const income: MeetingIncome = {
    savings: draft.savings,
    welfare: draft.welfare,
    repayments: draft.repayments,
    fines: draft.fines,
    sales: draft.sales,
  };
  return incomeTotal(income) > 0 ? income : undefined;
}

export const emptyTotals = (): MeetingTotals => ({
  meetings: 0,
  countedCash: 0,
  expectedCash: 0,
  variance: 0,
  mismatched: 0,
  present: 0,
  meetingsWithAttendance: 0,
  income: emptyIncome(),
  meetingsWithIncome: 0,
});

/**
 * Sum a set of meetings. Returns zeros for an empty set rather than null, so
 * a period with no meetings reads "0" instead of "unknown" — the two are
 * different and only one of them is safe to show a treasurer.
 */
export function meetingTotals(records: MeetingRecord[]): MeetingTotals {
  return records.reduce<MeetingTotals>((acc, m) => {
    // Derived, not read off the record. `variance` is stored for display and
    // for anyone reading a backup, but trusting it means a restored or
    // hand-edited record with a stale field would hide a box that did not
    // match — the one thing a treasurer must never be told is a lie.
    const variance = (m.countedCash || 0) - (m.expectedCash || 0);
    acc.meetings += 1;
    acc.countedCash += m.countedCash;
    acc.expectedCash += m.expectedCash;
    acc.variance += variance;
    if (variance !== 0) acc.mismatched += 1;
    if (m.presentCount !== null) {
      acc.present += m.presentCount;
      acc.meetingsWithAttendance += 1;
    }
    if (m.income) {
      acc.meetingsWithIncome += 1;
      acc.income = {
        savings: acc.income.savings + (m.income.savings || 0),
        welfare: acc.income.welfare + (m.income.welfare || 0),
        repayments: acc.income.repayments + (m.income.repayments || 0),
        fines: acc.income.fines + (m.income.fines || 0),
        sales: acc.income.sales + (m.income.sales || 0),
      };
    }
    return acc;
  }, emptyTotals());
}

export type PeriodKey = 'all' | 'last30' | 'last90' | 'thisCycle' | string;

/** Inclusive-start, exclusive-end window in local days. */
export const periodBounds = (period: PeriodKey, now: Date, cycle: number): { from: string; to: string } | null => {
  const iso = (d: Date) => meetingDay(d);
  if (period === 'all') return null;
  if (period === 'last30' || period === 'last90') {
    const days = period === 'last30' ? 30 : 90;
    const from = new Date(now);
    from.setDate(from.getDate() - days);
    return { from: iso(from), to: iso(now) };
  }
  if (period === 'thisCycle') {
    // Cycle start is not recorded anywhere in the app, so the only honest
    // window is "the meetings stamped with the current cycle". Returning a
    // null range pushes this to an equality filter instead of a date guess.
    void cycle;
    return null;
  }
  return null;
};

/**
 * Filter by period. `thisCycle` compares the stamped cycle integer; the
 * rolling windows compare the local calendar day.
 */
export function meetingsInPeriod(state: Pick<VSLAState, 'meetings' | 'cycle'>, period: PeriodKey, now = new Date()): MeetingRecord[] {
  const all = readMeetings(state);
  if (period === 'all') return all;

  if (period === 'thisCycle') {
    return all.filter((m) => m.cycle === (state.cycle ?? 1));
  }

  const bounds = periodBounds(period, now, state.cycle ?? 1);
  if (!bounds) return all;
  return all.filter((m) => m.date >= bounds.from && m.date <= bounds.to);
}
