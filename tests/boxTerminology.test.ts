import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The inline Luganda strings were once invisible to the terminology gate, which
 * only walked the dictionary: the dictionary said "Ebokisi" for the metal box
 * while views still said "sanduuko". Those strings have been rewritten, so no
 * file may use the old word again.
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

  it('no screen or message uses the retired word', () => {
    const hits = srcFiles().filter((file) => /sanduuko/i.test(readFileSync(file, 'utf8')));
    expect(hits).toEqual([]);
    expect(gateOut).toContain('Retired box wording “sanduuko”: 0 use(s)');
  });
});
