import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { agentLook, agentPeople, dressAgent } from './agentFigures.ts';
import type { Soldier } from './crowd.ts';
import { DRESSES } from './dress.ts';
import { CM } from './sculpt.ts';

const KINDS = ['diplomat', 'spy', 'merchant', 'cleric', 'assassin', 'princess', 'other'];
const marker = (kind: string, spent = false, group = 'latin_west') => ({
  id: 'agent_1',
  col: 3,
  row: 4,
  color: '#a03030',
  kind,
  spent,
  group,
});
const men = (o: THREE.Object3D) => o.userData['men'] as readonly Soldier[];

describe('agents on the 3D map (owner request, 27 December 2026)', () => {
  it('every kind is a sound figure, on the road and at work, in every part of the world', () => {
    for (const k of KINDS)
      for (const g of Object.keys(DRESSES)) {
        const p = agentPeople(marker(k, false, g));
        for (const s of [...p.road, ...p.all]) {
          const shape = s.model.make(2);
          const at = shape.getAttribute('position') as THREE.BufferAttribute;
          const b = new THREE.Box3().setFromBufferAttribute(at);
          expect(b.min.y, `${k} ${g}`).toBeGreaterThan(-32 * CM);
          expect(b.max.y, `${k} ${g}`).toBeGreaterThan(165 * CM);
          expect(b.max.y, `${k} ${g}`).toBeLessThan(215 * CM);
        }
      }
  });

  it('a cleric has listeners, a merchant customers and a stall, a diplomat a host', () => {
    const n = (k: string) => agentPeople(marker(k)).all.length - 1;
    expect([n('cleric'), n('merchant'), n('diplomat'), n('spy'), n('assassin')]).toEqual([
      4, 2, 1, 0, 0,
    ]);
    const o = new THREE.Group();
    dressAgent(o, marker('merchant'));
    expect(o.children).toHaveLength(1);
    // Nobody stands in anybody else.
    for (const k of KINDS) {
      const all = agentPeople(marker(k)).all;
      all.forEach((a, i) =>
        all.slice(i + 1).forEach((b) => {
          expect(Math.hypot(a.x - b.x, a.z - b.z), k).toBeGreaterThan(40 * CM);
        }),
      );
    }
  });

  it('the company is there only while standing and seen from near', () => {
    const o = new THREE.Group();
    dressAgent(o, marker('cleric'));
    expect(men(o)).toHaveLength(5);
    (o.userData['walk'] as (on: boolean) => void)(true);
    expect(men(o)).toHaveLength(1);
    // A new look on the way (movement used up) does not stop the walk.
    dressAgent(o, marker('cleric', true));
    expect(men(o)).toHaveLength(1);
    expect(o.userData['look']).toBe(agentLook(marker('cleric', true)));
    (o.userData['walk'] as (on: boolean) => void)(false);
    expect(men(o)).toHaveLength(5);
    (o.userData['near'] as (on: boolean) => void)(false);
    expect(men(o)).toHaveLength(1);
  });
});
