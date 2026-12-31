/** Phase 19 (W10): on the real map, a finished monument is always seen at its town. */
import { gunzipSync } from 'node:zlib';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { decodeMap, FLAG, MAP_COLS, MAP_ROWS, NO_SNOW } from '@anno/sim';
import { buildHeights } from '../packages/render3d/src/heights.ts';
import { LANDMARKS } from '../packages/render3d/src/landmarks.ts';
import { settlementModel } from '../packages/render3d/src/settlementModel.ts';
import { TownPlan } from '../packages/render3d/src/townPlan.ts';
import regional from '../data/cultures/regional.json';
import meta from '../data/map/tiles.meta.json';

const root = join(import.meta.dirname, '..');
const zipped = (p: string) => new Uint8Array(gunzipSync(readFileSync(join(root, p))));
const json = (dir: string) =>
  (readdirSync(join(root, dir), { recursive: true }) as string[])
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => JSON.parse(readFileSync(join(root, dir, f), 'utf8')) as unknown[]);

interface Town {
  id: string;
  culture: string;
  tier: number;
  type: string;
  wallLevel: number;
  religionShares: Record<string, number>;
}

describe('monuments on the real map', () => {
  const layers = decodeMap(zipped('data/map/tiles.bin.gz'));
  const at = (meta as unknown as { settlements: Record<string, { col: number; row: number }> })
    .settlements;
  const field = buildHeights({
    cols: MAP_COLS,
    rows: MAP_ROWS,
    terrain: layers.terrain,
    flags: layers.flags,
    distLand: layers.distLand,
    terrainKeys: meta.terrain,
    openOceanTens: 40,
    flagBits: { riverEast: FLAG.riverEast, riverSouth: FLAG.riverSouth, coastal: FLAG.coastal },
    snowTier: new Uint8Array(layers.terrain.length),
    region: layers.region,
    noSnow: NO_SNOW,
    equatorRow: 0,
    relief: zipped('data/map/relief.bin.gz'),
    reliefPerTile: 2,
    coast: zipped('packages/render3d/assets/terrain/coast.bin.gz'),
    mountains: zipped('packages/render3d/assets/terrain/mountains.bin.gz'),
    sites: Object.values(at).map((t) => ({ col: t.col, row: t.row })),
  });
  const towns = new Map((json('data/settlements') as Town[]).map((t) => [t.id, t]));
  const group = new Map(
    (regional as { id: string; group: string }[]).map((c) => [c.id, c.group] as const),
  );

  it('each finds its place at its town, near full size', () => {
    const missing: string[] = [];
    const small: string[] = [];
    for (const m of json('data/monuments') as { id: string; settlement: string }[]) {
      const t = towns.get(m.settlement)!;
      const { col, row } = at[m.settlement]!;
      for (const tier of [t.tier, 6]) {
        const model = settlementModel(
          {
            id: t.id,
            col,
            row,
            label: t.id,
            color: '#aa3344',
            major: true,
            look: {
              group: group.get(t.culture) ?? '',
              culture: t.culture,
              tier,
              castle: t.type === 'castle',
              walls: t.wallLevel,
              port: false,
              capital: false,
              greatCity: false,
              religion: Object.keys(t.religionShares).sort()[0] ?? '',
              monument: { id: m.id, stage: 3 },
            },
          },
          field,
          col + 0.5,
          row + 0.5,
          { year: 1450 },
        );
        let placed: { size: number } | undefined;
        model.traverse((o: THREE.Object3D) => {
          placed ??= o.userData['wonder'] as { size: number } | undefined;
        });
        if (!placed) missing.push(`${m.id}@${tier}`);
        else if (placed.size < 0.45) small.push(`${m.id}@${tier}:${placed.size.toFixed(2)}`);
      }
    }
    expect(missing).toEqual([]);
    expect(small).toEqual([]);
  }, 300_000);

  it('every iconic church, mosque and temple is seen at its town, large enough to know', () => {
    const near = vi.spyOn(TownPlan.prototype, 'towards');
    const missing: string[] = [];
    let small = 0;
    let all = 0;
    for (const id of Object.keys(LANDMARKS)) {
      const t = towns.get(id)!;
      const { col, row } = at[id]!;
      const religion = Object.keys(t.religionShares).reduce((a, b) =>
        t.religionShares[b]! > t.religionShares[a]! ? b : a,
      );
      const look = {
        group: group.get(t.culture) ?? '',
        culture: t.culture,
        tier: t.tier,
        castle: t.type === 'castle',
        walls: t.wallLevel,
        port: false,
        capital: false,
        greatCity: false,
        religion,
      };
      for (const year of [1000, 1450]) {
        near.mockClear();
        const mark = { id, col, row, label: id, color: '#aa3344', major: false, look };
        settlementModel(mark, field, col + 0.5, row + 0.5, { year });
        for (const { value } of near.mock.results as { value: { size: number } | null }[]) {
          all++;
          if (!value) missing.push(`${id} ${year}`);
          else if (value.size < 0.6) small++;
        }
      }
    }
    near.mockRestore();
    expect(missing).toEqual([]);
    expect(small / all).toBeLessThan(0.05);
  }, 300_000);
});
