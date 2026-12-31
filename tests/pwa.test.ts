import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { installWayFor } from '../src/utils/install';

const manifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
const png = (path: string) => {
  const head = fs.readFileSync(path);
  return `${head.readUInt32BE(16)}x${head.readUInt32BE(20)}`;
};

describe('installing on a phone', () => {
  it('has real PNG icons at the sizes it declares', () => {
    for (const icon of manifest.icons.filter((i: any) => i.type === 'image/png')) {
      expect(png(`public${icon.src}`)).toBe(icon.sizes);
    }
    expect(manifest.icons.some((i: any) => i.purpose === 'maskable' && i.type === 'image/png')).toBe(true);
    expect(png('public/apple-touch-icon.png')).toBe('180x180');
  });

  it('lets people zoom', () => {
    expect(fs.readFileSync('app.html', 'utf8')).not.toMatch(/user-scalable=no|maximum-scale/);
  });

  it('offers the way that works on each browser', () => {
    expect(installWayFor('Mozilla/5.0 (Linux; Android 13) Chrome/130', 5, true)).toBe('prompt');
    expect(installWayFor('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari', 5, false)).toBe('ios');
    expect(installWayFor('Mozilla/5.0 (Linux; Android 13; wv) Chrome/130', 5, false)).toBe('browser');
    expect(installWayFor('Mozilla/5.0 (Macintosh) Safari', 0, false)).toBeNull();
  });

  it('keeps the landing page out of the saved app', () => {
    const sw = fs.readFileSync('public/sw.js', 'utf8');
    expect(sw).toContain('if (isApp(url.pathname))');
    expect(sw).toContain("const PRECACHE = [];");
  });
});
