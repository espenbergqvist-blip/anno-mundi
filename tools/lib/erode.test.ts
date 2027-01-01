import { describe, expect, it } from 'vitest';
import { erode, type Country } from './erode.ts';

const W = 48;
const H = 40;
/** A dome with uneven ground on it, and a rim where the water runs away. */
const country = (): Country => {
  const z = new Float32Array(W * H);
  const on = new Uint8Array(W * H);
  for (let i = 0; i < z.length; i++) {
    const [x, y] = [i % W, Math.floor(i / W)];
    const d = Math.hypot(x - W / 2, y - H / 2) / 18;
    on[i] = d < 1 ? 1 : 0;
    z[i] = d < 1 ? 12 * (1 - d) + ((i * 7919) % 97) / 97 : 0;
  }
  return {
    w: W,
    h: H,
    z,
    crest: Float32Array.from(z, (v) => v + 2),
    floor: new Float32Array(W * H),
    steepest: new Float32Array(W * H).fill(1),
    on,
  };
};
const wear = { rounds: 30, cut: 0.16, gather: 0.5, rise: 0.1 };

describe('wearing a country down', () => {
  it('leaves the land outside as it is, and nothing below the floor or over the crest', () => {
    const c = country();
    erode(c, wear);
    c.z.forEach((v, i) => {
      expect(Number.isFinite(v)).toBe(true);
      if (!c.on[i]) expect(v).toBe(0);
      expect(v).toBeGreaterThanOrEqual(-1e-3);
      expect(v).toBeLessThanOrEqual(c.crest[i]! + 1e-3);
    });
  });
  it('gathers the water in a few valleys', () => {
    const c = country();
    const water = erode(c, wear);
    const all = [...water].filter((v) => v > 0).sort((a, b) => b - a);
    expect(all[0]!).toBeGreaterThan(20);
    expect(all[all.length >> 1]!).toBeLessThan(8);
  });
  it('gives the same land every time', () => {
    const [a, b] = [country(), country()];
    erode(a, wear);
    erode(b, wear);
    expect(a.z).toEqual(b.z);
  });
});
