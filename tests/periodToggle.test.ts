import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { HomeView } from '../src/views/HomeView';
import type { MeetingRecord, VSLAState } from '../src/types';

/**
 * The period toggle, rendered.
 *
 * The repo has no jsdom and no testing-library, but renderToStaticMarkup
 * needs neither, so the toggle's actual output can be asserted instead of
 * eyeballed in a screenshot. useState renders its initial value, so this
 * covers the default period (this cycle) plus the empty history; the sums
 * for the other three periods are covered in meetings.test.ts.
 */

const meeting = (over: Partial<MeetingRecord> = {}): MeetingRecord => ({
  id: 'm1',
  timestamp: '2026-03-01T16:00:00.000Z',
  date: '2026-03-01',
  meetingNo: 1,
  cycle: 3,
  countedCash: 100_000,
  expectedCash: 100_000,
  variance: 0,
  presentCount: 9,
  membersCounted: 12,
  minutes: '',
  ...over,
});

const render = (props: Partial<React.ComponentProps<typeof HomeView>> = {}) =>
  renderToStaticMarkup(
    React.createElement(HomeView, {
      onNavigate: () => {},
      pendingApprovalsCount: 0,
      boxCashBalance: 250_000,
      loanFundBalance: 0,
      welfareFundBalance: 0,
      simpleMode: false,
      language: 'EN',
      cycle: 3,
      cycleMonth: 4,
      totalCycleMonths: 10,
      ...props,
    })
  );

const section = (html: string) => {
  // the section carries a translated aria-label, so it is found by either
  const start = Math.max(html.indexOf('Savings over a chosen period'), html.indexOf('Eby’okutereka mu kiseera'));
  expect(start, 'the period section must be present').toBeGreaterThan(-1);
  const end = html.indexOf('</section>', start);
  return html.slice(start, end);
};

describe('the period toggle renders real figures', () => {
  it('sums only the meetings in the current cycle by default', () => {
    const html = section(
      render({
        meetings: [
          meeting({ id: 'a', countedCash: 120_000, expectedCash: 120_000 }),
          meeting({ id: 'b', countedCash: 80_000, expectedCash: 85_000 }),
          meeting({ id: 'c', cycle: 2, countedCash: 999_999, expectedCash: 999_999 }),
        ],
      })
    );
    // this cycle: 2 meetings, 200,000 counted. The cycle-2 record is excluded.
    expect(html).toContain('200,000');
    expect(html).not.toContain('999,999');
    expect(html).toContain('aria-pressed="true"');
    // 80,000 against an expected 85,000 is a box that disagreed
    expect(html).toMatch(/1\s*Boxes that did not match/);
  });

  it('marks this cycle as the chosen period', () => {
    const html = section(render({ meetings: [meeting()] }));
    const pressed = [...html.matchAll(/aria-pressed="true"[^>]*>([^<]*)</g)].map((m) => m[1]);
    expect(pressed).toEqual(['This cycle']);
  });

  it('offers all four periods', () => {
    const html = section(render({ meetings: [meeting()] }));
    for (const label of ['This cycle', 'Last 30 days', 'Last 90 days', 'All time']) {
      expect(html).toContain(label);
    }
  });

  it('says nothing is recorded rather than showing UGX 0', () => {
    const html = section(render({ meetings: [] }));
    expect(html).toContain('No meetings recorded yet');
    expect(html).not.toContain('UGX');
  });

  it('renders in Luganda, and says the same thing', () => {
    const html = section(
      render({ language: 'LU', meetings: [meeting({ countedCash: 120_000, expectedCash: 120_000 })] })
    );
    expect(html).toContain('Enziringana eyo');
    expect(html).toContain('120,000');
    expect(html).toContain('Ebokisi');
  });

  it('is not in simple mode, which stays the three Friday steps', () => {
    // The first-run checklist cannot be asserted here: it reads localStorage,
    // which throws in Node, and the catch treats that as "already dismissed".
    const html = render({ simpleMode: true, meetings: [meeting()] });
    expect(html).not.toContain('Savings over a chosen period');
    expect(html).not.toContain('Eby’okutereka mu kiseera');
  });

  it('tolerates a group whose state predates the history', () => {
    // adoptState fills the array in, but the very first paint after an update
    // can still reach the component without it.
    const html = section(render({ meetings: undefined }));
    expect(html).toContain('No meetings recorded yet');
  });
});
describe('what came in, shown by kind', () => {
  const withIncome = (over: Partial<MeetingRecord> = {}) => ({
    ...meeting(),
    countedCash: 200_000,
    expectedCash: 200_000,
    income: { savings: 50_000, welfare: 20_000, repayments: 30_000, fines: 5_000, sales: 15_000 },
    ...over,
  });

  it('lists each kind that took money', () => {
    const html = section(render({ meetings: [withIncome()] }));
    for (const label of ['Shares', 'Welfare', 'Repayments', 'Fines', 'Sales']) {
      expect(html, label).toContain(label);
    }
    expect(html).toContain('50,000');
    expect(html).toContain('15,000');
  });

  it('omits a kind that took nothing rather than showing UGX 0', () => {
    const html = section(
      render({ meetings: [withIncome({ income: { savings: 50_000, welfare: 0, repayments: 0, fines: 0, sales: 0 } })] })
    );
    expect(html).toContain('Shares');
    expect(html).not.toContain('Welfare');
    expect(html).not.toContain('Repayments');
  });

  it('shows no breakdown for meetings recorded before it was captured', () => {
    // Absent income must read as "not recorded", not as "nothing came in".
    const html = section(render({ meetings: [meeting({ countedCash: 200_000, expectedCash: 200_000 })] }));
    expect(html).not.toContain('What came in');
  });

  it('adds up across the meetings in the period', () => {
    const html = section(
      render({
        meetings: [
          withIncome({ id: 'a', income: { savings: 50_000, welfare: 0, repayments: 0, fines: 0, sales: 0 } }),
          withIncome({ id: 'b', income: { savings: 25_000, welfare: 0, repayments: 0, fines: 0, sales: 0 } }),
        ],
      })
    );
    expect(html).toContain('75,000');
  });

  it('is translated, and uses the settled words', () => {
    const html = section(render({ language: 'LU', meetings: [withIncome()] }));
    expect(html).toContain('Ekyaliwo ekigajjo');
    expect(html).toContain('Eby’okutereka');
    expect(html).toContain('Obuyambi');
  });
});
