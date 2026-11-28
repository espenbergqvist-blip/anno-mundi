import { describe, expect, it } from 'vitest';
import {
  clampCamera,
  lodFor,
  MAX_PPT,
  panBy,
  screenToTile,
  visibleChunks,
  zoomAt,
  type Camera,
} from './camera.ts';

const world = { cols: 1440, rows: 512 };
const cam = (o: Partial<Camera> = {}): Camera => ({
  cx: 360,
  cy: 128,
  ppt: 8,
  screenW: 1920,
  screenH: 1080,
  ...o,
});

describe('camera', () => {
  it('clamps zoom so the world always fills the screen vertically', () => {
    expect(clampCamera(cam({ ppt: 1 }), world).ppt).toBeCloseTo(1080 / 512);
    expect(clampCamera(cam({ ppt: 500 }), world).ppt).toBe(MAX_PPT);
  });

  it('clamps vertical position and wraps horizontal position', () => {
    const c = clampCamera(cam({ cy: -100, cx: -10 }), world);
    expect(c.cy).toBeCloseTo(1080 / 2 / 8);
    expect(c.cx).toBe(1430);
  });

  it('panning across 180° wraps without a jump', () => {
    let c = cam({ cx: 1438 });
    c = panBy(c, -8 * 4, 0, world); // drag left by 4 tiles → camera moves east
    expect(c.cx).toBeCloseTo(2);
  });

  it('zoomAt keeps the tile under the cursor fixed', () => {
    const c = cam();
    const before = screenToTile(c, 300, 200);
    const z = zoomAt(c, 2, 300, 200, world);
    const after = screenToTile(z, 300, 200);
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
  });

  it('visible chunks tile the seam with no gap or overlap', () => {
    const chunks = visibleChunks(cam({ cx: 0, ppt: 8 }), world).filter((c) => c.cy === 2);
    const wrapped = new Set(chunks.map((ch) => ch.wx));
    expect(wrapped.has(22)).toBe(true); // west of the seam (narrow last chunk)
    expect(wrapped.has(0)).toBe(true); // east of the seam
    const sorted = [...chunks].sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]!.x).toBe(sorted[i - 1]!.x + sorted[i - 1]!.width);
    }
    expect(chunks.find((c) => c.wx === 22)!.width).toBe(1440 - 22 * 64);
  });

  it('chooses level of detail by zoom', () => {
    expect(lodFor(3)).toBe('far');
    expect(lodFor(8)).toBe('mid');
    expect(lodFor(20)).toBe('near');
  });
});
