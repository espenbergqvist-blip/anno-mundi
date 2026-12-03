import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sheet from './treeSheet.json';
import { PHOTO } from './forests.ts';
import { frameOf, VARIANT_NAMES } from './treeImpostors.ts';

describe('photographed trees', () => {
  it('every photographed kind uses variants that exist in the sheet', () => {
    for (const [kind, p] of Object.entries(PHOTO)) {
      expect(p!.variants.length, kind).toBeGreaterThan(0);
      for (const v of p!.variants) expect(VARIANT_NAMES, `${kind}: ${v}`).toContain(v);
      expect(p!.height, kind).toBeGreaterThan(0);
    }
  });
  it('the frame index is consistent with the sheets', () => {
    expect(new Set(VARIANT_NAMES).size).toBe(VARIANT_NAMES.length);
    VARIANT_NAMES.forEach((v, i) => {
      const [row, half, centre] = frameOf(v);
      expect(row).toBe(i);
      expect(half).toBeGreaterThan(0.2);
      expect(centre).toBeGreaterThan(0);
    });
    for (const f of ['trees_colour.webp', 'trees_shape.webp']) {
      const p = join(__dirname, '../assets/trees', f);
      expect(existsSync(p), f).toBe(true);
      expect(statSync(p).size, f).toBeLessThan(2_000_000);
    }
    expect(sheet.frame).toBe(128);
  });
});
