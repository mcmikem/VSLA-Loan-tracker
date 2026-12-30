/**
 * Village money rules — single source of truth for safety thresholds.
 * - Cash-count gaps at/above GAP_TWO_KEY_THRESHOLD need a 2nd officer to seal.
 * - Welfare payouts above WELFARE_FAST_TRACK_CAP must go through the
 *   approvals queue (2 keys); at/below may fast-track single-key in emergency.
 */

/** UGX gap that stops a single officer from sealing the meeting. */
export const GAP_TWO_KEY_THRESHOLD = 50_000;

/** Standard late-payment fine (UGX). Proposed from Reports → Arrears Watch. */
export const LATE_FINE_AMOUNT = 2000;

/** UGX ceiling for single-key emergency welfare payouts. */
export const WELFARE_FAST_TRACK_CAP = 100_000;
export const DEFAULT_LOAN_MINIMUM = 100_000;
export const DEFAULT_BORROW_MULTIPLIER = 3;
export const DEFAULT_MAX_SHARES_PER_MEETING = 5;
export const DEFAULT_REQUIRED_GUARANTORS = 0;
export const DEFAULT_LOAN_RATES = {
  oneMonth: 5,
  twoMonths: 8,
  threeMonths: 10,
};

export function loanRateForTerm(term: string, rates?: Partial<typeof DEFAULT_LOAN_RATES>): number {
  const fallback = DEFAULT_LOAN_RATES;
  if (term === '1 month') return rates?.oneMonth ?? fallback.oneMonth;
  if (term === '2 months') return rates?.twoMonths ?? fallback.twoMonths;
  return rates?.threeMonths ?? fallback.threeMonths;
}

export function groupSharePrice(profile?: { sharePrice?: number; shareClasses?: { id: string; price: number; active?: boolean }[] }): number {
  const activeClass = profile?.shareClasses?.find((shareClass) => shareClass.active !== false);
  return Math.max(0, activeClass?.price ?? profile?.sharePrice ?? 10000);
}

export function sharePurchaseLedgerFields(shareClassId: string, shareClassName: string, shareCount: number, unitPrice: number) {
  return {
    entryType: 'share_purchase' as const,
    shareClassId,
    shareClassName,
    shareCount,
    unitPrice,
  };
}
export const FREE_MEMBER_CAP = 30;
export const PRO_MEMBER_CAP = 500;

export function memberCapForPlan(plan?: string): number {
  if (plan === 'pro') return PRO_MEMBER_CAP;
  if (plan === 'sacco') return 5000;
  return FREE_MEMBER_CAP;
}

/** Cash to hand back when a member overpays a loan. Never negative. */
export function changeDue(entered: number, balance: number): number {
  return Math.max(0, Math.floor(entered || 0) - Math.max(0, Math.floor(balance || 0)));
}

/** Amount actually applied to the loan (capped at balance). */
export function appliedRepayment(entered: number, balance: number): number {
  return Math.min(Math.max(0, Math.floor(entered || 0)), Math.max(0, Math.floor(balance || 0)));
}

export function gapNeedsSecondKey(absDifference: number): boolean {
  return Math.abs(absDifference) >= GAP_TWO_KEY_THRESHOLD;
}

export function welfareNeedsQueue(amount: number): boolean {
  return Math.floor(amount || 0) > WELFARE_FAST_TRACK_CAP;
}

/**
 * Standard constitutional fine reasons. Stored in canonical ENGLISH so
 * records and audits stay consistent; displayed in the user's language.
 */
export const STANDARD_FINE_REASONS: { en: string; lu: string }[] = [
  { en: 'Late arrival', lu: 'Okukerewa' },
  { en: 'Absence', lu: 'Obutajja' },
  { en: 'Phone disruption', lu: 'Essimu' },
  { en: 'No passbook', lu: 'Tewali katabo' },
  { en: 'Late Arrival (>10:15 AM)', lu: 'Okukerewa (>10:15)' },
  { en: 'Absent Without Prior Apology', lu: 'Obutajja awatali nsonga' },
  { en: 'Phone Ringing in Prayer/Meeting', lu: 'Essimu okuvuga mu lukiiko' },
  { en: 'Side Whispering / Disruption', lu: 'Okutaataaganya olukiiko' },
];

/** Display a stored (canonical EN) fine reason in the user's language. */
export function displayFineReason(reason: string, language: string): string {
  if (language !== 'LU') return reason;
  const exact = STANDARD_FINE_REASONS.find((r) => r.en === reason);
  if (exact) return exact.lu;
  // Reasons often carry a free note after ' · ' — translate the known head.
  const sep = ' · ';
  const idx = reason.indexOf(sep);
  if (idx > 0) {
    const head = STANDARD_FINE_REASONS.find((r) => r.en === reason.slice(0, idx));
    if (head) return head.lu + sep + reason.slice(idx + sep.length);
  }
  return reason;
}
