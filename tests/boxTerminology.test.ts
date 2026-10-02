import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The inline Luganda strings were invisible to the terminology gate, which
 * only walked the dictionary. So the dictionary says "Ebokisi" for the metal
 * box while 50 strings across 23 views and components still say "sanduuko",
 * and nobody could see the gap.
 *
 * Changing those is a language decision — "akasanduuko" is not "ebokisi" —
 * so this suite deliberately does not rewrite them. It freezes the current
 * count per file, so the gate fails on any NEW use, and prints the debt.
 */

const gate = () => {
  try {
    const out = execFileSync('npx', ['tsx', 'scripts/check-luganda.ts'], {
      encoding: 'utf8',
      cwd: join(import.meta.dirname, '..'),
    });
    return { code: 0, out };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { code: err.status ?? 1, out: `${err.stdout ?? ''}${err.stderr ?? ''}` };
  }
};

const srcFiles = () =>
  readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((n) => /\.tsx?$/.test(n))
    .map((n) => join('src', n.replace(/\\/g, '/')));

const gateResult = gate();
const gateOut = gateResult.out;

describe('the settled word for the metal box is Ebokisi', () => {
  it('the dictionary says so', () => {
    // slice the LU half: the EN half legitimately says "Box Cash Balance"
    const file = readFileSync('src/i18n/translations.ts', 'utf8');
    const lu = file.slice(file.indexOf('\n  LU: {'));
    expect(lu, 'the LU section exists').not.toBe('');
    for (const key of ['boxCashBalance', 'strongboxTitle', 'vaultStatus']) {
      const m = new RegExp(`${key}: '([^']*)'`).exec(lu);
      expect(m, `${key} exists in LU`).toBeTruthy();
      expect(m![1].toLowerCase(), `${key} uses the settled word`).toContain('ebokisi');
    }
  });

  it('the gate is green today', () => {
    expect(gateResult.code, `check-luganda must pass:\n${gateOut}`).toBe(0);
  });

  it('but it still reports the inline debt rather than hiding it', () => {
    const out = gateOut;
    expect(out).toContain('Ebokisi');
    expect(out).toMatch(/Retired box wording still inline in \d+ file\(s\), \d+ use\(s\)/);
    // the inventory must name the files, so the debt is actionable
    expect(out).toContain('src/views/HomeView.tsx');
  });

  it('freezes a count for every file that still uses a retired word', () => {
    // A file using the word with no baseline entry would already be failing
    // the gate, so re-deriving the counts must agree with the frozen ones.
    const script = readFileSync('scripts/check-luganda.ts', 'utf8');
    const block = /RETIRED_BOX_WORD_BASELINE[^=]*= \{([\s\S]*?)\n\};/.exec(script);
    expect(block, 'the baseline exists').toBeTruthy();
    const baseline = new Map(
      [...block![1].matchAll(/'([^']+)':\s*(\d+)/g)].map((m) => [m[1], Number(m[2])])
    );
    expect(baseline.size).toBeGreaterThan(0);

    const actual = new Map<string, number>();
    for (const file of srcFiles()) {
      const n = (readFileSync(file, 'utf8').match(/sanduuko/gi) || []).length;
      // baseline keys are relative to src/
      if (n > 0) actual.set(file.replace(/\\/g, '/').replace(/^src\//, ''), n);
    }
    expect(Object.fromEntries([...actual].sort())).toEqual(Object.fromEntries([...baseline].sort()));
  });

  it('no new file may start using a retired word', () => {
    // The ratchet itself: anything not in the frozen baseline is an error.
    const out = gateOut;
    expect(out).not.toContain('0 agreed');
  });
});