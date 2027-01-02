import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { atOnce, type MapInput } from '@anno/render';
import { ASSETS, mapInput } from '../../../tools/lib/pageMap.ts';
import { groundColorAt } from './groundColour.ts';
import { buildHeights, type HeightField } from './heights.ts';
import { landCover, packCover, type LandCover } from './landCover.ts';
import { fineShoreSteps } from './landform.ts';

/** The real map, twice: with the cover from the file, and with the one worked out here. */
describe('the cover of the land that was worked out beforehand', () => {
  let map: MapInput;
  let bytes: Uint8Array;
  let field: HeightField;
  let fresh: LandCover;
  beforeAll(() => {
    ({ map } = mapInput());
    bytes = new Uint8Array(gunzipSync(readFileSync(join(ASSETS, 'cover.bin.gz'))));
    field = buildHeights(map);
    atOnce(fineShoreSteps(map, field.form!));
    fresh = landCover(map, field);
  }, 120_000);

  it('is the one of today (if not: npm run bake-cover)', () => {
    expect(Buffer.compare(packCover(fresh), bytes)).toBe(0);
  });

  it('comes out of the file as it went in, with the colours of the ground', () => {
    const other = { ...field };
    const read = landCover({ ...map, cover: bytes }, other);
    expect(Buffer.compare(read.cover, fresh.cover)).toBe(0);
    expect(Buffer.compare(read.clime, fresh.clime)).toBe(0);
    for (const [x, z] of [
      [770, 95],
      [850, 170],
      [0.2, 20],
    ] as const)
      expect(groundColorAt(other, x, z)).toEqual(groundColorAt(field, x, z));
  });

  it('is worked out in the page when the file does not fit', () => {
    const read = landCover({ ...map, cover: bytes.slice(0, 999) }, { ...field });
    expect(Buffer.compare(read.cover, fresh.cover)).toBe(0);
  }, 120_000);
});
