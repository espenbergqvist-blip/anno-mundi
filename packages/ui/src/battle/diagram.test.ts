import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BattleReportView } from '../views.ts';
import { battleFrames, menByFrame, sideGroups } from './diagram.ts';
import { BattleDiagram } from './BattlePage.tsx';

const report = (over: Partial<BattleReportView> = {}): BattleReportView => ({
  title: 'The Battle of the Ford at Serres',
  story: [],
  winnerSide: 'attacker',
  mineWon: null,
  attacker: {
    owner: 'bulgaria',
    name: 'Bulgaria',
    color: '#a33',
    units: [
      { name: 'Spearmen', men: 800, lost: 200, tags: ['spear'] },
      { name: 'Archers', men: 200, lost: 20, tags: ['missile'] },
      { name: 'Horse', men: 300, lost: 60, tags: ['cavalry'] },
    ],
  },
  defender: {
    owner: 'byzantium',
    name: 'Byzantium',
    color: '#639',
    units: [
      { name: 'Infantry', men: 900, lost: 700, tags: [] },
      { name: 'Cataphracts', men: 100, lost: 100, tags: ['cavalry', 'heavy'] },
    ],
  },
  strength: [
    { attacker: 1000, defender: 900 },
    { attacker: 950, defender: 700 },
    { attacker: 900, defender: 420 },
    { attacker: 860, defender: 0 },
  ],
  kind: 'field',
  terrain: 'hills',
  river: true,
  rounds: 3,
  decisive: true,
  outcome: 'retreat',
  events: [
    { kind: 'charge', side: 'attacker', round: 1, caption: 'Bulgaria charges' },
    { kind: 'rout', side: 'defender', round: 3, caption: 'Byzantium breaks and flees' },
  ],
  seed: 42,
  ...over,
});

describe('the battle diagram is played back from the record (Phase 13b)', () => {
  it('has one frame per recorded strength entry: the start and each round', () => {
    const r = report();
    const frames = battleFrames(r);
    expect(frames).toHaveLength(r.strength.length);
    expect(frames).toHaveLength(r.rounds! + 1);
    expect(frames.map((f) => f.round)).toEqual([0, 1, 2, 3]);
  });

  it('starts with every man and ends with exactly the survivors in the record', () => {
    const r = report();
    const frames = battleFrames(r);
    const men = (side: 'attacker' | 'defender') => r[side].units.reduce((n, u) => n + u.men, 0);
    const lost = (side: 'attacker' | 'defender') => r[side].units.reduce((n, u) => n + u.lost, 0);
    expect(frames[0]!.men).toEqual({ attacker: men('attacker'), defender: men('defender') });
    expect(frames.at(-1)!.men).toEqual({
      attacker: men('attacker') - lost('attacker'),
      defender: men('defender') - lost('defender'),
    });
  });

  it('block sizes follow the strength series round by round', () => {
    const r = report();
    const frames = battleFrames(r);
    for (const side of ['attacker', 'defender'] as const) {
      const s = r.strength.map((x) => x[side]);
      const m = frames.map((f) => f.men[side]);
      const sLost = s[0]! - s.at(-1)!;
      const mLost = m[0]! - m.at(-1)!;
      for (let i = 1; i < s.length; i++) {
        // Never grows, and the share of losses so far matches the share of strength lost.
        expect(m[i]!).toBeLessThanOrEqual(m[i - 1]!);
        const want = (s[0]! - s[i]!) / sLost;
        const got = (m[0]! - m[i]!) / mLost;
        expect(Math.abs(got - want)).toBeLessThan(0.02);
      }
      // Block widths shrink with the men.
      const width = (f: (typeof frames)[number]) =>
        f[side].filter((b) => b.kind !== 'missile').reduce((n, b) => n + b.w, 0);
      expect(width(frames.at(-1)!)).toBeLessThan(width(frames[0]!));
    }
  });

  it('does not depend on anything but the record (same record, same frames)', () => {
    expect(battleFrames(report())).toEqual(battleFrames(report()));
    const other = battleFrames(
      report({
        strength: report().strength.map((s, i) => (i === 1 ? { ...s, defender: 880 } : s)),
      }),
    );
    expect(other[1]!.men.defender).toBeGreaterThan(battleFrames(report())[1]!.men.defender);
  });

  it('puts each event on the frame of its round, and the losers falling back at the end', () => {
    const frames = battleFrames(report());
    expect(frames[0]!.events).toEqual([]);
    expect(frames[1]!.events.map((e) => e.kind)).toEqual(['charge']);
    expect(frames[3]!.events.map((e) => e.kind)).toEqual(['rout']);
    expect(frames[3]!.fleeing).toBe('defender');
    expect(frames[2]!.fleeing).toBeNull();
  });

  it('shows the start and the end for a record without a strength series', () => {
    const frames = battleFrames(report({ strength: [], rounds: 5 }));
    expect(frames.map((f) => f.round)).toEqual([0, 5]);
    expect(frames[1]!.events.map((e) => e.kind)).toEqual(['charge', 'rout']);
  });

  it('groups units into kinds of troops and spreads losses by what each lost', () => {
    const g = sideGroups(report().attacker.units);
    expect(g.map((x) => x.kind)).toEqual(['horse', 'foot', 'missile']);
    const m = menByFrame(g, [10, 5, 0]);
    expect(m[0]).toEqual([300, 800, 200]);
    expect(m[1]).toEqual([270, 700, 190]);
    expect(m[2]).toEqual([240, 600, 180]);
  });

  it('draws the plan as an SVG with walls for an assault and a river when there is one', () => {
    const field = renderToStaticMarkup(
      createElement(BattleDiagram, { r: report(), frames: battleFrames(report()), frame: 3 }),
    );
    expect(field).toContain('data-testid="battle-diagram"');
    expect(field).toContain('data-frames="4"');
    expect(field).toContain('Round 3 of 3');
    const assault = report({ kind: 'assault', river: false });
    const svg = renderToStaticMarkup(
      createElement(BattleDiagram, { r: assault, frames: battleFrames(assault), frame: 0 }),
    );
    expect(svg).toContain('Before the battle');
    expect(svg.length).toBeGreaterThan(field.length / 2);
  });
});
