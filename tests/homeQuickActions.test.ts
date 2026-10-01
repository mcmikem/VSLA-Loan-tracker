import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const home = () => read('src/views/HomeView.tsx');
const css = () => read('src/index.css');

describe('the four things you do during a meeting are one tap away', () => {
  it('puts the quick-action strip in BOTH home branches', () => {
    const src = home();
    // Simple mode is the default home and early-returns before the full
    // officer layout, so a strip living only in the full branch is
    // effectively unreachable. Both branches need one.
    expect(src.match(/aria-label=\{str\('During the meeting', 'Mu lukiiko'\)\}/g)).toHaveLength(2);
  });

  it('simple mode covers lending and welfare, the two gaps in its 3 steps', () => {
    const src = home();
    // simple mode early-returns; the full officer layout starts at the invite banner
    const simpleBranch = src.slice(src.indexOf('if (simpleMode)'), src.indexOf('Group Identity & Invite Code'));
    expect(simpleBranch.length).toBeGreaterThan(1000);
    // the 3 giant steps already own meeting, members and approvals
    expect(simpleBranch).toContain("id: 'new_loan' as ScreenId");
    expect(simpleBranch).toContain("id: 'welfare_fund' as ScreenId");
    // and must not duplicate the two the giant steps already show
    expect(simpleBranch).not.toMatch(/id: 'meeting_wizard' as ScreenId, icon:/);
    expect(simpleBranch).not.toMatch(/id: 'member_passbook' as ScreenId, icon:/);
  });

  it('keeps every icon inside the self-hosted subset, and hidden from screen readers', () => {
    for (const icon of ['play_circle', 'payments', 'real_estate_agent', 'emergency']) {
      expect(home()).toContain(`icon: '${icon}'`);
    }
    // a ligature icon otherwise announces "real estate agent" to a screen reader
    const iconSpans: string[] =
      home().match(/<span className="material-symbols-outlined text-\[22px\][\s\S]*?\{a\.icon\}[\s\S]*?<\/span>/g) ?? [];
    const mine = iconSpans.filter((t) => t.includes('{a.icon}'));
    expect(mine).toHaveLength(2);
    for (const tag of mine) {
      expect(tag).toContain('aria-hidden="true"');
    }
  });

  it('tiles are big enough to hit without looking', () => {
    expect(home().match(/min-h-\[64px\] flex flex-col items-center/g)).toHaveLength(2);
  });
});

describe('elder mode raises the tap-target floor instead of capping it', () => {
  it('puts the 44px button floor in a layer that Tailwind utilities can beat', () => {
    const sheet = css();
    // Unlayered, `.elder-mode button` outranks every @layer rule, so it beat
    // each deliberate min-h-[Npx] and clamped 13 buttons on the default home:
    // the bottom nav at 48px and the three giant steps at 72px.
    const layerStart = sheet.indexOf('@layer components {');
    expect(layerStart).toBeGreaterThan(-1);
    const rule = sheet.indexOf('.elder-mode button');
    expect(rule).toBeGreaterThan(layerStart);
    // ...and it must be closed before the sunlight block, i.e. actually inside
    expect(sheet.indexOf('.sunlight-mode', rule)).toBeGreaterThan(rule);
    const open = sheet.slice(0, layerStart).lastIndexOf('{');
    const close = sheet.indexOf('}', sheet.indexOf('}', rule));
    expect(close).toBeGreaterThan(rule);
    expect(open).toBeLessThan(layerStart);
  });
});
