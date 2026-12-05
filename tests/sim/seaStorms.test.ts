import { describe, expect, it } from 'vitest';
import {
  MAP_COLS,
  TERRAIN_ID,
  TILES_PER_DEG,
  TOP_LAT,
} from '../../packages/sim/src/data/mapFormat.ts';
import { harbourTile, seaStorms } from '../../packages/sim/src/military/fleets.ts';
import type { GameState } from '../../packages/sim/src/state.ts';
import { testGame, testWorld } from '../../packages/sim/src/testing/fixtures.ts';

/** Phase 17b (owner request N6): storms at sea. */
const T = (c: number, r: number) => r * MAP_COLS + c;
/** The tile at a latitude and longitude (whole degrees). */
const at = (lat: number, lon: number) =>
  T((lon + 180) * TILES_PER_DEG, (TOP_LAT - lat) * TILES_PER_DEG - 1);

// Coastal water at 21°N 155°W, open ocean beside it, and open ocean in the Arabian Sea (15°N 65°E).
const COAST = T(100, 203);
const OPEN = T(102, 203);
const MONSOON = at(15, 65);
const world = (() => {
  const w = testWorld();
  const terrain = new Uint8Array(w.map!.terrain);
  // The fleet tests' channel of sea along row 203, which gives the towns harbours.
  for (let c = 96; c <= 134; c++) terrain[T(c, 203)] = TERRAIN_ID.coastal_water;
  terrain[OPEN] = TERRAIN_ID.deep_ocean;
  terrain[MONSOON] = TERRAIN_ID.deep_ocean;
  return { ...w, map: { ...w.map!, terrain } };
})();

const fleetAt = (
  tile: number,
  ships = 4,
  carrying: GameState['fleets'][string]['carrying'] = null,
) => ({
  id: 'f1',
  owner: 'alpha',
  tile,
  ships: Array.from({ length: ships }, () => ({ unit: 'lw_ship', men: 100 })),
  movement: 0,
  carrying,
});

function storms(tile: number, turns: number, pacing: 1 | 2 = 2): { hits: number; summer: number } {
  const base = testGame(world);
  let hits = 0;
  let summer = 0;
  for (let turn = 0; turn < turns; turn++) {
    const s: GameState = {
      ...base,
      meta: { ...base.meta, turn, pacing },
      fleets: { f1: fleetAt(tile) },
    };
    if (seaStorms(world, s).events.length) {
      hits++;
      if (turn % 2 === 0) summer++;
    }
  }
  return { hits, summer };
}

describe('storms at sea (N6)', () => {
  it('are rare near the coast and more common on the open ocean', () => {
    const coast = storms(COAST, 4000).hits;
    const open = storms(OPEN, 4000).hits;
    // 0.4% and 2.5% a half-year: about 16 and 100 in 4,000 turns.
    expect(coast).toBeGreaterThan(3);
    expect(coast).toBeLessThan(40);
    expect(open).toBeGreaterThan(60);
    expect(open).toBeLessThan(150);
    expect(open).toBeGreaterThan(coast * 3);
  });

  it('come three times as often in the summer monsoon', () => {
    const { hits, summer } = storms(MONSOON, 4000);
    const winter = hits - summer;
    expect(summer).toBeGreaterThan(winter * 2);
  });

  it('are twice as likely in a one-year turn', () => {
    expect(storms(OPEN, 4000, 1).hits).toBeGreaterThan(storms(OPEN, 4000, 2).hits * 1.4);
  });

  it('are deterministic and leave the turn’s random stream alone', () => {
    const base = testGame(world);
    const s: GameState = {
      ...base,
      meta: { ...base.meta, turn: 7 },
      fleets: { f1: fleetAt(OPEN) },
    };
    const a = seaStorms(world, s);
    const b = seaStorms(world, s);
    expect(b).toEqual(a);
    expect(a.state.rng).toEqual(s.rng);
  });

  it('sink ships, drown crews and troops aboard; a fleet with no ships left is gone', () => {
    const base = testGame(world);
    const army = {
      id: 'a1',
      owner: 'alpha',
      tile: OPEN,
      units: [{ unit: 'lw_spear', men: 120, exp: 0 }],
      captain: { command: 1 },
      general: null,
      landed: false,
      movement: 0,
    };
    // Always a storm: a world whose open-ocean storms are certain.
    const sure = { ...world, army: { ...world.army, stormChanceBp: [10000, 10000] } };
    const s: GameState = { ...base, fleets: { f1: fleetAt(OPEN, 8, army) } };
    const r = seaStorms(sure, s);
    const e = r.events[0]!;
    expect(e.type).toBe('FleetStorm');
    if (e.type !== 'FleetStorm') return;
    const f = r.state.fleets['f1'];
    if (e.lostAll) expect(f).toBeUndefined();
    else {
      expect(f!.ships.length).toBe(8 - e.sunk);
      for (const ship of f!.ships) expect(ship.men).toBe(85);
      // The soldiers lose 15% and the share of the fleet that sank.
      const share = 1500 + Math.trunc((e.sunk * 10000) / 8);
      expect(f!.carrying!.units[0]!.men).toBe(120 - Math.trunc((120 * share) / 10000));
    }
    const all = { ...sure, army: { ...sure.army, stormSinkBp: 10000 } };
    const gone = seaStorms(all, s);
    expect(gone.state.fleets['f1']).toBeUndefined();
    expect(gone.events[0]).toMatchObject({ lostAll: true, sunk: 8, troopsLost: 120 });
  });

  it('spare a fleet in a harbour of its realm, not a foreign one', () => {
    const base = testGame(world);
    const sure = { ...world, army: { ...world.army, stormChanceBp: [10000, 10000] } };
    const h = harbourTile(world, 'dd')!;
    expect(h).not.toBeNull();
    const owner = base.settlements['dd']!.owner;
    const stranger = owner === 'alpha' ? 'beta' : 'alpha';
    const home: GameState = { ...base, fleets: { f1: { ...fleetAt(h), owner } } };
    expect(seaStorms(sure, home).events).toEqual([]);
    const away: GameState = { ...base, fleets: { f1: { ...fleetAt(h), owner: stranger } } };
    expect(seaStorms(sure, away).events.length).toBe(1);
  });
});
