/** Phase 19 (W10): on the real map, a finished monument is always seen at its town. */
import { gunzipSync } from 'node:zlib';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { decodeMap, FLAG, MAP_COLS, MAP_ROWS, NO_SNOW } from '@anno/sim';
import { buildHeights } from '../packages/render3d/src/heights.ts';
import { settlementModel } from '../packages/render3d/src/settlementModel.ts';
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
  it('each finds its place at its town, near full size', () => {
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
      mountains: new Uint8Array(
        readFileSync(join(root, 'packages/render3d/assets/terrain/mountains.bin')),
      ),
      sites: Object.values(at).map((t) => ({ col: t.col, row: t.row })),
    });
    const towns = new Map((json('data/settlements') as Town[]).map((t) => [t.id, t]));
    const group = new Map(
      (regional as { id: string; group: string }[]).map((c) => [c.id, c.group] as const),
    );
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
});
