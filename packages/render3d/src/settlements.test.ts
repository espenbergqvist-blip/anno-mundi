/** Phase 10b: a town's 3D model follows what has been built, and every culture builds a model. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Marker, SettlementLook } from '@anno/render';
import regional from '../../../data/cultures/regional.json';
import { sackRuin, settlementModel } from './settlements.ts';
import type { HeightField } from './heights.ts';

// A flat plain, 40 by 40 tiles, two samples per tile.
const W = 80;
const flat: HeightField = {
  w: W,
  h: W,
  per: 2,
  y: new Float32Array(W * W).fill(0.1),
  water: new Uint8Array(W * W),
};

function vertices(o: THREE.Object3D): number {
  let n = 0;
  o.traverse((c) => {
    if (c instanceof THREE.Mesh)
      n += (c.geometry as THREE.BufferGeometry).attributes.position!.count;
  });
  return n;
}

function town(look: Partial<SettlementLook>): THREE.Object3D {
  const m: Marker = {
    id: 'test_town',
    col: 20,
    row: 20,
    label: 'Test',
    color: '#aa3344',
    major: true,
    look: {
      group: 'latin_west',
      culture: 'frankish',
      tier: 3,
      castle: false,
      walls: 0,
      port: false,
      capital: false,
      greatCity: false,
      religion: 'catholic',
      ...look,
    },
  };
  return settlementModel(m, flat, 20.5, 20.5);
}

describe('settlement models', () => {
  it('grow with farms, markets, roads, walls and military buildings', () => {
    const plain = vertices(town({ buildings: {} }));
    const farmed = vertices(town({ buildings: { farms: 3 } }));
    const traded = vertices(town({ buildings: { farms: 3, markets: 3, roads: 2 } }));
    const walled = vertices(town({ walls: 3, buildings: { farms: 3, markets: 3, roads: 2 } }));
    const armed = vertices(
      town({ walls: 3, buildings: { farms: 3, markets: 3, roads: 2, barracks: 2, stables: 2 } }),
    );
    expect(farmed).toBeGreaterThan(plain);
    expect(traded).toBeGreaterThan(farmed);
    expect(walled).toBeGreaterThan(traded);
    expect(armed).toBeGreaterThan(walled);
  });

  it('show scaffolding while something is being built', () => {
    expect(vertices(town({ buildings: {}, constructing: true }))).toBeGreaterThan(
      vertices(town({ buildings: {} })),
    );
  });

  it('are the same every time for the same town', () => {
    expect(vertices(town({ buildings: { farms: 2 } }))).toBe(
      vertices(town({ buildings: { farms: 2 } })),
    );
  });

  it('build for every regional culture without gaps or broken numbers', () => {
    const list = regional as unknown as { id: string; group: string }[];
    for (const c of list) {
      const o = town({
        group: c.group,
        culture: c.id,
        tier: 4,
        buildings: { farms: 2, markets: 2 },
      });
      expect(vertices(o), c.id).toBeGreaterThan(100);
      o.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        const p = (m.geometry as THREE.BufferGeometry).attributes.position!.array;
        for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) throw new Error(c.id);
      });
    }
  });
});

describe('settlement models by the sea', () => {
  it('leave out details that find no dry place, without broken numbers', () => {
    // An island one tile wide in open water.
    const y = new Float32Array(W * W).fill(-0.05);
    for (let r = 40; r < 42; r++) for (let c = 40; c < 42; c++) y[r * W + c] = 0.1;
    const island: HeightField = { w: W, h: W, per: 2, y, water: new Uint8Array(W * W) };
    const o = settlementModel(
      {
        id: 'isle',
        col: 20,
        row: 20,
        label: 'Isle',
        color: '#335599',
        major: true,
        look: {
          group: 'latin_west',
          culture: 'frankish',
          tier: 4,
          castle: false,
          walls: 1,
          port: true,
          capital: false,
          greatCity: false,
          religion: 'catholic',
          buildings: { farms: 3, markets: 2, barracks: 1, mines: 1, ports: 2 },
        },
      },
      island,
      20.5,
      20.5,
    );
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      const p = (m.geometry as THREE.BufferGeometry).attributes.position!.array;
      for (let i = 0; i < p.length; i++) expect(Number.isFinite(p[i])).toBe(true);
    });
  });
});

describe('landmarks', () => {
  it('Anakena has its moai', () => {
    const look: SettlementLook = {
      group: 'oceania',
      culture: 'polynesian',
      tier: 1,
      castle: false,
      walls: 0,
      port: false,
      capital: false,
      greatCity: false,
      religion: 'polynesian',
    };
    const base = { col: 20, row: 20, label: 'x', color: '#888888', major: false, look };
    expect(vertices(settlementModel({ ...base, id: 'anakena' }, flat, 20.5, 20.5))).toBeGreaterThan(
      vertices(settlementModel({ ...base, id: 'other' }, flat, 20.5, 20.5)),
    );
  });
});

describe('unique buildings on the map (owner request, December 2026)', () => {
  it('every unique chain in the data takes a form; ordinary chains and landmarks do not', async () => {
    const { uniqueKind } = await import('./settlements.ts');
    const fs = await import('node:fs');
    const path = await import('node:path');
    const dir = path.resolve(__dirname, '../../../data/buildings');
    const chains = fs.readdirSync(dir).flatMap(
      (f) =>
        JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as {
          id: string;
          category: string;
        }[],
    );
    for (const c of chains) {
      const kind = uniqueKind(c.id);
      if (c.category === 'unique' && !c.id.startsWith('landmark_'))
        expect(kind, c.id).not.toBeNull();
      else expect(kind, c.id).toBeNull();
    }
  });
});

describe('ruins after a sack (Phase 14a)', () => {
  it('a town is fully ruined when just sacked and rebuilt after eight years', () => {
    expect(sackRuin(undefined)).toBe(0);
    expect(sackRuin(0)).toBe(1);
    expect(sackRuin(4)).toBeCloseTo(0.5);
    expect(sackRuin(8)).toBe(0);
    expect(sackRuin(20)).toBe(0);
  });
});
