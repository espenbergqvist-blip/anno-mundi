/**
 * Short words for writing the dress tables (`dressWest.ts`, `dressEast.ts`): dyed cloth, and a plain
 * but whole dress for a people whose own has not been worked out yet.
 */
import type { RGB } from './geometry.ts';
import type { Dress, Garment, MountDress, Outfit } from './dress.ts';
import {
  BRONZE,
  darker,
  LEATHER,
  MAIL,
  paint,
  realm,
  skin,
  type Paint,
  type Surface,
} from './sculpt.ts';
import type { BeastName } from './skeleton.ts';

/** Cloth of this colour, a little different on every man. */
export const dyed = (r: number, g: number, b: number, surface: Surface = 'cloth'): Paint =>
  paint([r, g, b], surface, 'cloth');
/** Knee, mid-shin and ankle: centimetres above the ground. */
export const HEM = { hip: 84, thigh: 66, knee: 50, shin: 30, ankle: 14 } as const;

export const BELT = darker(LEATHER, 0.8);
export const tunic = (p: Paint, more: Partial<Garment> = {}): Garment => ({
  paint: p,
  hem: HEM.knee,
  sleeve: 'long',
  belt: BELT,
  ...more,
});

export const HORSE_COATS: readonly RGB[] = [
  [94, 60, 40],
  [54, 44, 38],
  [138, 84, 50],
  [158, 154, 148],
  [76, 52, 38],
];
/** The mounts of a people with no horses of its own kind. */
export const MOUNTS: Readonly<Record<BeastName, MountDress>> = {
  horse: { size: 0.96, coats: HORSE_COATS, harness: ['saddle', 'bridle', 'breastStrap', 'cloth'] },
  camel: { size: 1, coats: HORSE_COATS, harness: [] },
  elephant: { size: 0.95, coats: HORSE_COATS, harness: [] },
  engine: { size: 1, coats: HORSE_COATS, harness: [] },
};

/** One dress for all ranks and years, from a few words. To be replaced, people by people. */
export function plainDress(o: {
  cloth: Paint;
  skin: readonly [RGB, RGB];
  hair?: readonly RGB[];
  /** Headgear of common men, and of those in armour. */
  soft: readonly string[];
  hard: readonly string[];
  shield?: string;
  hem: number;
  armour?: 'mail' | 'lamellar' | 'quilt';
  /** Bare above the waist. */
  bare?: boolean;
  feet?: Outfit['feet'];
  beards?: readonly string[];
  weapons?: Dress['weapons'];
  mounts?: Partial<Record<BeastName, MountDress>>;
}): Dress {
  const legs: Outfit['legs'] =
    o.bare || o.hem > 40
      ? { paint: o.bare ? skin() : darker(o.cloth, 0.7), cut: 'close' }
      : { paint: skin(), cut: 'bare' };
  const feet = o.feet ?? 'shoes';
  const shirt: Garment = { paint: o.cloth, hem: o.hem, sleeve: 'long', belt: BELT };
  const base: readonly Garment[] = o.bare ? [{ ...shirt, waist: true, belt: realm() }] : [shirt];
  const shell: Garment =
    o.armour === 'mail'
      ? { paint: MAIL, hem: 62, sleeve: 'half', thick: 1, belt: BELT }
      : o.armour === 'lamellar'
        ? {
            paint: paint([112, 104, 92], 'lamellar'),
            hem: 64,
            sleeve: 'none',
            thick: 1.6,
            belt: BELT,
          }
        : {
            paint: paint([196, 184, 158], 'quilt', 'cloth'),
            hem: 78,
            sleeve: 'half',
            thick: 2,
            belt: BELT,
          };
  const armoured = o.armour ? [...base, shell] : base;
  const arms = o.shield ? { shield: o.shield } : {};
  const beards = o.beards ?? ['none', 'short', 'stubble', 'none'];
  const levy: Outfit = { layers: base, legs, feet, heads: o.soft, beards, over: ['sash'], ...arms };
  const line: Outfit = {
    layers: armoured,
    legs,
    feet,
    heads: o.hard,
    beards,
    over: ['sash'],
    ...arms,
  };
  return {
    skin: o.skin,
    hair: o.hair ?? [
      [38, 29, 24],
      [52, 38, 30],
    ],
    starts: [],
    periods: [
      {
        levy,
        light: { ...levy, heads: o.soft },
        line,
        heavy: line,
        elite: { ...line, over: ['cloak'] },
      },
    ],
    mounts: { ...MOUNTS, ...o.mounts },
    ...(o.weapons ? { weapons: o.weapons } : {}),
  };
}
export { BRONZE };
