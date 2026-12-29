import { describe, expect, it } from 'vitest';
import { keyOf, share } from './e2e-share.ts';

const line = (i: number) => `  [chromium] › file${i % 7}.spec.ts:${i}:1 › test ${i} › part`;

describe('the browser tests shared over machines', () => {
  it('knows a test by its file and name, wherever it stands in the file', () => {
    expect(keyOf('  [chromium-3d] › map.3d.spec.ts:19:1 › the 3D map: select')).toBe(
      'map.3d.spec.ts › the 3D map: select',
    );
  });

  it('puts every test in exactly one share, for any number of machines', () => {
    const lines = Array.from({ length: 74 }, (_, i) => line(i));
    const seconds = Object.fromEntries(
      lines.slice(0, 60).map((l, i) => [keyOf(l), (i * 37) % 200]),
    );
    for (const n of [1, 2, 5, 10, 80]) {
      const all = share(lines, seconds, n);
      expect(all).toHaveLength(n);
      expect(all.flat().sort()).toEqual([...lines].sort());
    }
  });

  it('gives the longest test little company, and the others even loads', () => {
    const lines = Array.from({ length: 21 }, (_, i) => line(i));
    const seconds = Object.fromEntries(lines.map((l, i) => [keyOf(l), i === 0 ? 300 : 30]));
    const all = share(lines, seconds, 4);
    expect(all.find((m) => m.includes(lines[0]!))!.length).toBeLessThanOrEqual(2);
    const sizes = all.map((m) => m.length).sort((a, b) => a - b);
    expect(sizes[3]! - sizes[1]!).toBeLessThanOrEqual(1);
  });
});
