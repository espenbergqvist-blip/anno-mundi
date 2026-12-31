/** The towns' signs thin out far away, so that the names of the realms can be read. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Marker, SettlementLook } from '@anno/render';
import { signRole, signShare, TownSigns, type SignRole } from './townSigns.ts';

const town = (tier: number, more: Partial<Marker> = {}, look: Partial<SettlementLook> = {}) => ({
  id: 'x',
  col: 5,
  row: 5,
  label: 'Test',
  color: '#aa3344',
  major: false,
  ...more,
  look: {
    group: 'latin_west',
    culture: 'frankish',
    tier,
    castle: false,
    walls: 2,
    port: false,
    capital: false,
    greatCity: false,
    religion: 'latin_christianity',
    ...look,
  },
});
const ROLES: SignRole[] = ['urgent', 'great', 'own', 'town', 'village'];
const [NEAR, FURTHEST] = [145, 420];

describe('signs of towns far out', () => {
  it('knows which towns matter', () => {
    expect(signRole(town(1))).toBe('village');
    expect(signRole(town(3))).toBe('town');
    expect(signRole(town(2, {}, { castle: true }))).toBe('town');
    expect(signRole(town(5))).toBe('great');
    expect(signRole(town(2, {}, { capital: true }))).toBe('great');
    expect(signRole(town(4, {}, { greatCity: true }))).toBe('great');
    expect(signRole(town(1, { mine: true }))).toBe('own');
    // The player's own capital is a capital first.
    expect(signRole(town(6, { mine: true }, { capital: true }))).toBe('great');
    for (const news of [{ besieged: true }, { mood: 'riot' as const }, { flash: '#ffffff' }])
      expect(signRole(town(1, news))).toBe('urgent');
    expect(signRole(town(1, { mood: 'content' }))).toBe('village');
  });

  it('shows all of them in full from the zoom at which towns carry their names', () => {
    for (const role of ROLES) expect(signShare(role, NEAR)).toBe(1);
  });

  it('leaves out small towns of others at the furthest zoom, and nobody else', () => {
    expect(signShare('village', FURTHEST)).toBe(0);
    expect(signShare('town', FURTHEST)).toBe(0);
    expect(signShare('urgent', FURTHEST)).toBe(1);
    expect(signShare('own', FURTHEST)).toBeGreaterThan(0.4);
    expect(signShare('great', FURTHEST)).toBeGreaterThan(signShare('own', FURTHEST));
  });

  it('shrinks smoothly: never bigger further out, and no jump but the last speck', () => {
    for (const role of ROLES)
      for (let d = NEAR; d < FURTHEST; d++) {
        const [now, next] = [signShare(role, d), signShare(role, d + 1)];
        expect(next).toBeLessThanOrEqual(now);
        if (next > 0) expect(now - next).toBeLessThan(0.02);
        else expect(now).toBeLessThan(0.25);
      }
  });

  it('places signs by their share, and the chosen town in full', () => {
    const signs = new TownSigns();
    const list = [town(1), town(1), town(1, { mine: true }), town(1, { besieged: true })];
    signs.set(list);
    const sizes = () => {
      const fill = signs.group.children[1] as THREE.InstancedMesh;
      const m = new THREE.Matrix4();
      return list.map((_, i) => {
        fill.getMatrixAt(i, m);
        return m.elements[0]!;
      });
    };
    const put = (dist: number, chosen?: number) => signs.place(() => [1, 0, 1], 1, dist, chosen);
    put(NEAR);
    const full = sizes()[0]!;
    expect(sizes()).toEqual([full, full, full, full]);
    put(FURTHEST, 1);
    const far = sizes();
    expect(far[0]).toBe(0);
    expect(far[1]).toBeCloseTo(full, 6);
    expect(far[2]).toBeCloseTo(full * signShare('own', FURTHEST), 6);
    expect(far[3]).toBeCloseTo(full, 6);
    // Another town is chosen, at the same zoom; and all are back near by.
    put(FURTHEST, 0);
    expect(sizes()[0]).toBeCloseTo(full, 6);
    expect(sizes()[1]).toBe(0);
    put(NEAR);
    expect(sizes()).toEqual([full, full, full, full]);
    signs.dispose();
  });
});
