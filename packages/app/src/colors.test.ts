/**
 * Phase 12b: the colour-blind palette and patterns. Realms that sit next to each other must either
 * look clearly different under normal vision and the red–green forms of colour blindness, or
 * differ in pattern (method in colourVision.ts).
 */
import { describe, expect, it } from 'vitest';
import { ALIKE_DELTA_E, deltaE, VISIONS, worstDeltaE } from './colourVision.ts';
import {
  colourBlindAssignment,
  factionColor,
  factionPattern,
  PATTERN_COUNT,
  setColourBlind,
} from './colors.ts';
import { factions, settlementById } from './staticData.ts';

describe('colour vision', () => {
  it('simulates the forms of colour blindness sensibly', () => {
    // Red and green, far apart for normal vision, come close for red–green colour blindness.
    expect(deltaE('#d62728', '#2ca02c', 'normal')).toBeGreaterThan(60);
    expect(deltaE('#d62728', '#2ca02c', 'deutan')).toBeLessThan(25);
    expect(deltaE('#d62728', '#2ca02c', 'protan')).toBeLessThan(40);
    // White stays white; a colour is identical to itself under every vision.
    for (const v of VISIONS) {
      expect(deltaE('#ffffff', '#ffffff', v)).toBe(0);
      expect(deltaE('#ffffff', '#000000', v)).toBeGreaterThan(99);
    }
  });
});

describe('colour-blind realm colours and patterns', () => {
  const assigned = colourBlindAssignment();
  const pos = new Map<string, [number, number]>();
  for (const f of factions) {
    const c = settlementById.get(f.capital);
    if (c) pos.set(f.id, [c.lat, c.lon]);
  }
  const near = (id: string, n: number) => {
    const p = pos.get(id)!;
    return [...pos.keys()]
      .filter((o) => o !== id)
      .map((o) => {
        const q = pos.get(o)!;
        const dLon = Math.min(Math.abs(p[1] - q[1]), 360 - Math.abs(p[1] - q[1]));
        return [o, (p[0] - q[0]) ** 2 + dLon ** 2] as const;
      })
      .sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, n)
      .map(([o]) => o);
  };

  it('every realm has a colour and one of the patterns', () => {
    for (const f of factions) {
      const a = assigned.get(f.id)!;
      expect(a.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(a.pattern).toBeGreaterThanOrEqual(0);
      expect(a.pattern).toBeLessThan(PATTERN_COUNT);
    }
    // All patterns are in use.
    expect(new Set([...assigned.values()].map((a) => a.pattern)).size).toBe(PATTERN_COUNT);
  });

  it('the four nearest realms either look clearly different or carry another pattern', () => {
    const confusable: string[] = [];
    let pairs = 0;
    let byColour = 0;
    for (const id of [...pos.keys()].sort()) {
      const a = assigned.get(id)!;
      for (const o of near(id, 4)) {
        const b = assigned.get(o)!;
        pairs++;
        const distinct = a.color !== b.color && worstDeltaE(a.color, b.color) >= ALIKE_DELTA_E;
        if (distinct) byColour++;
        else if (a.pattern === b.pattern) confusable.push(`${id}/${o}`);
      }
    }
    expect(confusable).toEqual([]);
    // Most neighbours are told apart by colour alone.
    expect(byColour / pairs).toBeGreaterThan(0.6);
  });

  it('patterns and safe colours apply only in colour-blind mode', () => {
    const id = factions[0]!.id;
    setColourBlind(false);
    expect(factionPattern(id)).toBeNull();
    expect(factionColor(id)).toBe(factions[0]!.color);
    setColourBlind(true);
    expect(factionPattern(id)).toBe(assigned.get(id)!.pattern);
    expect(factionColor(id)).toBe(assigned.get(id)!.color);
    expect(factionPattern(null)).toBeNull();
    setColourBlind(false);
  });
});
