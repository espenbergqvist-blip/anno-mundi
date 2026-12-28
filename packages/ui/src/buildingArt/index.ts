/**
 * Drawn pictures for every building (Phase 19, W13): a small tile and a wide card, drawn in code
 * from the building's id and level and the building manner of the town that owns it. The same
 * building always gives the same picture. Display only; no image files.
 */
import { hashString } from '../portraits/color.ts';
import type { ArtSetting } from '../illustrations/settings.ts';
import { CHAINS, type Draw } from './chains.ts';
import { FOUNDATIONS, LANDMARKS } from './landmarks.ts';
import { UNIQUE_EAST } from './uniqueEast.ts';
import { UNIQUE_WEST } from './uniqueWest.ts';
import { WORSHIP } from './worship.ts';
import { K, lighten, mix, type BuildingArtInput } from './kit.ts';
import { landscape } from './landscape.ts';

export type { ArtSetting, BuildingArtInput };

const DESIGNS: Readonly<Record<string, Draw>> = {
  ...CHAINS,
  ...WORSHIP,
  ...LANDMARKS,
  ...FOUNDATIONS,
  ...UNIQUE_WEST,
  ...UNIQUE_EAST,
};

/** Buildings without a design of their own (added later) borrow the nearest general chain. */
const BORROW: readonly (readonly [RegExp, string])[] = [
  [/wall|fort|castle|burh|citadel|stronghold/, 'walls'],
  [/harbo|port|dock|canoe|ship|landing/, 'ports'],
  [/market|bazaar|fair|merchant|guild/, 'markets'],
  [/mine|mint|smith|works/, 'mines'],
  [/school|academy|learn|scri|univers|madrasa/, 'learning'],
  [/hospital|bath|well|water|pharmacy/, 'health'],
  [/horse|stable|pasture|stud/, 'stables'],
  [/field|farm|terrace|garden|granar|estate/, 'farms'],
  [/road|station|caravan/, 'roads'],
  [/guard|barrack|muster|camp/, 'barracks'],
];
const BY_CATEGORY: Readonly<Record<string, string>> = {
  defence: 'walls',
  economy: 'markets',
  health: 'health',
  learning: 'learning',
  military: 'barracks',
};

export const hasBuildingArt = (id: string): boolean => id in DESIGNS;

function designFor(b: BuildingArtInput): Draw {
  const own = DESIGNS[b.id];
  if (own) return own;
  const words = `${b.id} ${b.name}`.toLowerCase();
  const near = BORROW.find(([re]) => re.test(words))?.[1] ?? BY_CATEGORY[b.category];
  return DESIGNS[near ?? 'core_government']!;
}

/** The calm ground behind a tile, by the kind of building. */
const GROUND: Readonly<Record<string, string>> = {
  government: '#d9c3cf',
  defence: '#c9cdd2',
  economy: '#ecd8a8',
  health: '#c3dee0',
  religion: '#d6d2ea',
  learning: '#cfdcc0',
  military: '#e3c2b2',
  unique: '#c8d9e6',
};

/** A square miniature for the building tiles, readable from about 28 pixels. */
export function buildingTileSvg(b: BuildingArtInput, size = 32): string {
  const k = new K(b, false);
  designFor(b)(k, k.level);
  const sky = GROUND[b.category] ?? GROUND.unique!;
  const earth = mix(k.s.earth, '#e8dcc0', 0.18);
  const top = Math.round(k.land === 'coast' ? 78 : Math.min(78, k.foot + 1));
  const id = `bt${hashString(`${b.id}|${b.level}|${b.setting}`).toString(36)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><clipPath id="${id}"><rect width="100" height="100" rx="9"/></clipPath><g clip-path="url(#${id})"><path d="M0 0h100v100H0z" fill="${sky}"/><circle cx="50" cy="44" r="40" fill="${lighten(sky, 0.4)}"/><path d="M0 ${top}Q50 ${top - 6} 100 ${top}V100H0z" fill="${earth}"/>${k.inked()}</g></svg>`;
}

/** A wide painted picture (2 : 1) of the building in its landscape, for the hover card. */
export function buildingCardSvg(b: BuildingArtInput, width = 240): string {
  const k = new K(b, true);
  designFor(b)(k, k.level);
  const body = landscape(k, k.inked());
  const id = k.pen.id('clip');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" width="${width}" height="${Math.round(width / 2)}" aria-hidden="true"><defs><clipPath id="${id}"><rect width="240" height="120" rx="3"/></clipPath>${k.pen.defs.join('')}</defs><g clip-path="url(#${id})">${body}</g></svg>`;
}
