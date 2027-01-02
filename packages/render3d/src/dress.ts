/**
 * What soldiers wear (January 2027; `docs/SOLDIERS_ART_GUIDE.md`): by the owner's group of cultures,
 * by rank and armour, and by the years in which dress changed. This file only says what a dress is
 * and joins the two tables: `dressWest.ts` (with gear of its own in `gearWest.ts`) and `dressEast.ts`
 * (`gearEast.ts`). Pieces that several peoples share are in `gear.ts`, bodies in `bodies.ts`.
 */
import type { UnitRank, UnitWeapon, UnitWear } from '@anno/render';
import type { RGB } from './geometry.ts';
import type { Paint, Sculpt } from './sculpt.ts';
import type { BeastName, Stance } from './skeleton.ts';
import { DRESS_EAST } from './dressEast.ts';
import { DRESS_WEST } from './dressWest.ts';
import { COMMON } from './gear.ts';
import { GEAR_EAST } from './gearEast.ts';
import { GEAR_WEST } from './gearWest.ts';

// ---- what a unit is to look like (the map's marker carries these, see ArmyMarker.looks) ----

export type Rank = UnitRank;
/** How much body armour: none, some, or in full. */
export type Wear = UnitWear;
/** The five looks a period is made of. */
export type LookName = 'levy' | 'light' | 'line' | 'heavy' | 'elite';
export const lookName = (rank: Rank, wear: Wear): LookName =>
  rank === 'elite'
    ? 'elite'
    : wear === 'full'
      ? 'heavy'
      : wear === 'half'
        ? 'line'
        : rank === 'levy'
          ? 'levy'
          : 'light';

export type Weapon = UnitWeapon;
/** How each is held (`skeleton.ts`), on foot and mounted, and whether a shield goes with it. */
export const HELD: Readonly<Record<Weapon, { foot: Stance; ride: Stance; shield: boolean }>> = {
  spear: { foot: 'spear', ride: 'rideLance', shield: true },
  lance: { foot: 'spear', ride: 'rideLance', shield: true },
  broadSpear: { foot: 'spear', ride: 'rideLance', shield: true },
  sword: { foot: 'sword', ride: 'rideSword', shield: true },
  axe: { foot: 'sword', ride: 'rideSword', shield: true },
  mace: { foot: 'sword', ride: 'rideSword', shield: true },
  club: { foot: 'sword', ride: 'rideSword', shield: true },
  edgedClub: { foot: 'sword', ride: 'rideSword', shield: true },
  firePot: { foot: 'sword', ride: 'rideSword', shield: true },
  javelin: { foot: 'javelin', ride: 'rideLance', shield: true },
  spearThrower: { foot: 'javelin', ride: 'rideLance', shield: true },
  sling: { foot: 'free', ride: 'rideSword', shield: false },
  bolas: { foot: 'free', ride: 'rideSword', shield: false },
  bow: { foot: 'bow', ride: 'rideBow', shield: false },
  crossbow: { foot: 'crossbow', ride: 'rideBow', shield: false },
  handgun: { foot: 'crossbow', ride: 'rideBow', shield: false },
  fireLance: { foot: 'pole', ride: 'rideLance', shield: false },
  pike: { foot: 'pole', ride: 'rideLance', shield: false },
  staff: { foot: 'pole', ride: 'rideLance', shield: false },
  flail: { foot: 'twohand', ride: 'rideSword', shield: false },
  tool: { foot: 'pole', ride: 'rideLance', shield: false },
  greatAxe: { foot: 'twohand', ride: 'rideSword', shield: false },
};

// ---- clothes ----

/** A garment: shirt, tunic, coat, robe, surcoat, or body armour made like one. Inner ones first. */
export interface Garment {
  paint: Paint;
  /** Where it ends: centimetres above the ground (knee 48, mid-shin 28, hip 88). */
  hem: number;
  sleeve: 'long' | 'wide' | 'half' | 'none';
  /** Sleeves of another colour or stuff. */
  sleevePaint?: Paint;
  /** How much wider than the body it falls at the hem (1: close, 1.5: a full robe). */
  flare?: number;
  /** Centimetres off the body: 1 thin cloth, 2 to 3 padding. */
  thick?: number;
  belt?: Paint;
  /** A band at the hem. */
  border?: Paint;
  /** Only from the waist down: a wrap, a kilt (the breast is bare, or shows the garment within). */
  waist?: boolean;
  /** Open in front below the belt (riding coats). */
  open?: boolean;
}
/** Everything one soldier wears and carries, apart from his weapon. */
export interface Outfit {
  layers: readonly Garment[];
  /** Pieces over the clothes, by their names in the gear (`pieces`): cloak, sash, mantle, plates. */
  over?: readonly string[];
  legs: { paint: Paint; cut: 'close' | 'loose' | 'bare' };
  feet: 'bare' | 'shoes' | 'boots' | 'sandals' | 'plate';
  /** Up to four kinds of headgear, which the men of one unit share out (`heads`). */
  heads: readonly string[];
  /** Up to four kinds of beard (`beards`), shared out likewise. */
  beards?: readonly string[];
  shield?: string;
  /** What a rider wears otherwise. */
  rider?: Partial<Omit<Outfit, 'rider'>>;
  /** Harness of his mount (`harness`), instead of the mount's ordinary one. */
  harness?: readonly string[];
}
export interface MountDress {
  /** Beside the ordinary animal (horse: 150 cm at the withers). */
  size: number;
  /** How stout: 0.9 slim, 1.1 a pony. */
  stout?: number;
  coats: readonly RGB[];
  harness: readonly string[];
}
/** The dress of one group of cultures. */
export interface Dress {
  /** Lightest and darkest skin, and the colours of hair. */
  skin: readonly [RGB, RGB];
  hair: readonly RGB[];
  /** The years in which dress changed (none: one dress for all five centuries). */
  starts: readonly number[];
  /** One for each period. `light` falls back on `levy`, `heavy` on `elite`. */
  periods: readonly Readonly<
    Partial<Record<LookName, Outfit>> & Record<'levy' | 'line' | 'elite', Outfit>
  >[];
  mounts: Readonly<Record<BeastName, MountDress>>;
  /** Names of weapons as this people makes them (`weapons`), where not the common ones. */
  weapons?: Readonly<Partial<Record<Weapon, string>>>;
  /** Peoples within the group who dress otherwise (`ArmyMarker.culture`). */
  swaps?: Readonly<Record<string, Partial<Omit<Dress, 'swaps'>>>>;
}

// ---- gear ----

/** What a piece of gear may ask about its wearer. */
export interface Wearer {
  group: string;
  outfit: Outfit;
  riding: boolean;
  mount: MountDress | null;
  beast: BeastName | null;
}
/** Models one piece (see `gear.ts` for the spaces: on the head, in a hand, on a bone). */
export type Make = (m: Sculpt, who: Wearer) => void;
/** Gear by name. A name must be in one of the three sets; later sets do not replace earlier ones. */
export interface GearSet {
  heads: Readonly<Record<string, Make>>;
  beards: Readonly<Record<string, Make>>;
  shields: Readonly<Record<string, Make>>;
  weapons: Readonly<Record<string, Make>>;
  pieces: Readonly<Record<string, Make>>;
  harness: Readonly<Record<string, Make>>;
}
const SETS: readonly GearSet[] = [COMMON, GEAR_WEST, GEAR_EAST];
/** A piece of gear by its name (null: nobody has made it, which the tests forbid). */
export const gear = (kind: keyof GearSet, name: string): Make | null =>
  SETS.map((s) => s[kind][name]).find((x) => x) ?? null;

// ---- the two tables, joined ----

export const DRESSES: Readonly<Record<string, Dress>> = { ...DRESS_WEST, ...DRESS_EAST };

const joined = new Map<string, Dress>();
/** How a people dresses: that of the group, with what the regional culture wears otherwise. */
export function dressOf(group: string | undefined, culture?: string): Dress {
  const base = DRESSES[group ?? ''] ?? DRESSES['latin_west']!;
  const swap = culture ? base.swaps?.[culture] : undefined;
  if (!swap) return base;
  const key = `${group}|${culture}`;
  let d = joined.get(key);
  if (!d) joined.set(key, (d = { ...base, ...swap }));
  return d;
}
/** Which of a dress's periods a year falls in. */
export const periodOf = (d: Dress, year: number): number =>
  Math.min(d.periods.length - 1, d.starts.filter((y) => year >= y).length);
/** What somebody of this look wears in a period, on foot or mounted. */
export function outfitOf(d: Dress, period: number, look: LookName, riding: boolean): Outfit {
  const p = d.periods[Math.min(period, d.periods.length - 1)]!;
  const o = p[look] ?? (look === 'light' ? p.levy : p.elite);
  return riding && o.rider ? { ...o, ...o.rider } : o;
}
