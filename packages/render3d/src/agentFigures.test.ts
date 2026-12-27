import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  agentLook,
  companyParts,
  dressAgent,
  mergeScene,
  standingParts,
  travellerParts,
} from './agentFigures.ts';
import { DRESS, mergeFigures } from './soldiers.ts';

const KINDS = ['diplomat', 'spy', 'merchant', 'cleric', 'assassin', 'princess', 'other'];
const RED = [160, 40, 40] as const;
const box = (g: THREE.BufferGeometry) =>
  new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
/** The largest value of one part of an attribute. */
const most = (g: THREE.BufferGeometry, name: string, k: number) => {
  const a = g.getAttribute(name);
  let m = 0;
  for (let i = 0; i < a.count; i++) m = Math.max(m, Math.abs(a.getComponent(i, k)));
  return m;
};
const marker = (kind: string, spent = false) => ({
  id: 'agent_1',
  col: 3,
  row: 4,
  color: '#a03030',
  kind,
  spent,
  group: 'latin_west',
});

describe('agents on the 3D map (owner request, 27 December 2026)', () => {
  it('every kind stands on its feet, on the road and at work, in every dress', () => {
    for (const k of KINDS)
      for (const g of [undefined, ...Object.keys(DRESS)])
        for (const b of [
          box(mergeFigures(travellerParts(k, RED, g))),
          box(mergeScene(standingParts(k, RED, g))),
        ]) {
          expect(b.min.y, `${k} ${g}`).toBeGreaterThan(-0.003);
          expect(b.max.y, `${k} ${g}`).toBeGreaterThan(0.08);
          expect(b.max.y, `${k} ${g}`).toBeLessThan(0.14);
        }
  });

  it('legs step on the road; arms and body move while standing', () => {
    for (const k of KINDS) {
      expect(most(mergeFigures(travellerParts(k, RED)), 'gait', 2), k).toBeGreaterThan(0.3);
      const g = mergeScene(standingParts(k, RED));
      expect(most(g, 'act', 2), k).toBeGreaterThan(0);
      expect(most(g, 'body', 2), k).toBeGreaterThan(0);
    }
    // A cleric's raised hand and a merchant's offer are broad gestures.
    for (const k of ['cleric', 'merchant'])
      expect(most(mergeScene(standingParts(k, RED)), 'act', 2)).toBeGreaterThan(0.4);
  });

  it('a cleric has listeners, a merchant a customer and a stall, a diplomat a host', () => {
    const width = (k: string) => {
      const b = box(mergeScene(companyParts(k, 'latin_west')));
      return b.max.z - b.min.z;
    };
    expect(width('cleric')).toBeGreaterThan(0.06);
    expect(width('merchant')).toBeGreaterThan(0.06);
    expect(width('diplomat')).toBeLessThan(0.06);
    for (const k of ['spy', 'assassin']) expect(companyParts(k), k).toEqual([]);
  });

  it('the company is there only while standing and seen from near', () => {
    const o = new THREE.Group();
    dressAgent(o, marker('cleric'));
    const [figure, company] = o.children as THREE.Mesh[];
    const standing = figure!.geometry;
    expect(company!.visible).toBe(true);
    (o.userData['walk'] as (on: boolean) => void)(true);
    expect(company!.visible).toBe(false);
    expect(figure!.geometry).not.toBe(standing);
    // A new look on the way (movement used up) does not stop the walk.
    dressAgent(o, marker('cleric', true));
    expect(o.children[1]!.visible).toBe(false);
    expect(o.userData['look']).toBe(agentLook(marker('cleric', true)));
    (o.userData['walk'] as (on: boolean) => void)(false);
    expect(o.children[1]!.visible).toBe(true);
    (o.userData['near'] as (on: boolean) => void)(false);
    expect(o.children[1]!.visible).toBe(false);
  });
});
