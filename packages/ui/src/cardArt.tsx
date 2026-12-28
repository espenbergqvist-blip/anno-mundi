/**
 * Phase 19 (W13): the drawn pictures of soldiers and buildings on the small tiles and on their
 * hover cards. The drawings are loaded once, when the first one is shown; until then (and offline
 * without them) the plain icons stand in.
 */
import type * as unitArt from './unitArt/index.ts';
import type * as buildingArt from './buildingArt/index.ts';
import { useEffect, useState, type ReactElement } from 'react';
import type { ArtSetting } from './illustrations/settings.ts';
import styles from './ui.module.css';

/** What a picture needs to know of a unit or building, looked up by the app from the game data. */
export interface CardArtSources {
  unit: (id: string) => {
    id: string;
    name: string;
    tags: readonly string[];
    culture: string;
    armour?: number;
  } | null;
}
let sources: CardArtSources = { unit: () => null };
export function setCardArtSources(s: CardArtSources) {
  sources = s;
}

const BY_CULTURE: Readonly<Record<string, ArtSetting>> = {
  latin_west: 'latin',
  iberian: 'iberia',
  norse_gaelic: 'norse',
  gaelic: 'latin',
  brythonic: 'latin',
  slavic_carpathian: 'slavic',
  byzantine_caucasus: 'byzantine',
  caucasian: 'caucasus',
  arab_andalusi: 'egypt',
  andalusi: 'islamic_west',
  berber: 'islamic_west',
  persianate_turkic: 'persia',
  steppe: 'steppe',
  sahelian: 'sahel',
  nile_horn: 'nubia',
  swahili_southern: 'sahel',
  south_asia: 'south_asia',
  east_asia: 'east_asia',
  japanese: 'japan',
  korean: 'korea',
  southeast_asia: 'khmer',
  vietic: 'vietnam',
  malay_javanese: 'malay',
  mesoamerica: 'mesoamerica',
  andes: 'andes',
  americas_oceania: 'mesoamerica',
  polynesian: 'polynesia',
  caribbean_amazonian: 'polynesia',
};
/** The art style of a culture (its own, or its group's). */
export const settingOfCulture = (culture: string, group = ''): ArtSetting =>
  BY_CULTURE[culture] ?? BY_CULTURE[group] ?? 'latin';

type UnitArt = typeof unitArt;
type BuildingArt = typeof buildingArt;

/** A module of drawings, loaded on first use and kept. */
function onDemand<T>(load: () => Promise<T>) {
  let got: T | null = null;
  let under: Promise<T> | null = null;
  return function useIt(): T | null {
    const [, again] = useState(0);
    useEffect(() => {
      if (got) return;
      let live = true;
      under ??= load();
      under.then(
        (m) => {
          got = m;
          if (live) again((n) => n + 1);
        },
        // Offline without the pictures: the plain icons stay, and the next tile tries again.
        () => (under = null),
      );
      return () => {
        live = false;
      };
    }, []);
    return got;
  };
}
const useUnitArt = onDemand<UnitArt>(() => import('./unitArt/index.ts'));
const useBuildingArt = onDemand<BuildingArt>(() => import('./buildingArt/index.ts'));

/** Finished pictures, so that a list redrawn each turn is not drawn anew. */
const drawn = new Map<string, string>();
function uri(key: string, draw: () => string): string {
  let u = drawn.get(key);
  if (!u) {
    if (drawn.size > 600) drawn.clear();
    u = `data:image/svg+xml,${encodeURIComponent(draw())}`;
    drawn.set(key, u);
  }
  return u;
}

const TILE = 32;
const CARD = 240;

export function UnitTile({ unit, icon }: { unit?: string | undefined; icon: ReactElement }) {
  const art = useUnitArt();
  const u = unit ? sources.unit(unit) : null;
  if (!art || !u) return icon;
  return (
    <img
      className={styles.artTile}
      src={uri(`ut:${u.id}`, () => art.unitTileSvg(u, TILE))}
      width={TILE}
      height={TILE}
      alt=""
      draggable={false}
    />
  );
}

export function UnitPicture({ unit }: { unit?: string | undefined }) {
  const art = useUnitArt();
  const u = unit ? sources.unit(unit) : null;
  if (!art || !u) return null;
  return (
    <img
      className={styles.artCard}
      src={uri(`uc:${u.id}`, () => art.unitCardSvg(u, CARD))}
      alt=""
      draggable={false}
    />
  );
}

export interface BuildingSpec {
  id: string;
  name: string;
  category: string;
  level: number;
  setting: ArtSetting;
}
const bkey = (b: BuildingSpec) => `${b.id}:${b.level}:${b.setting}`;

export function BuildingTile({ b, icon }: { b: BuildingSpec; icon: ReactElement }) {
  const art = useBuildingArt();
  if (!art) return icon;
  return (
    <img
      className={styles.artTile}
      src={uri(`bt:${bkey(b)}`, () => art.buildingTileSvg(b, TILE))}
      width={TILE}
      height={TILE}
      alt=""
      draggable={false}
    />
  );
}

export function BuildingPicture({ b }: { b: BuildingSpec }) {
  const art = useBuildingArt();
  if (!art) return null;
  return (
    <img
      className={styles.artCard}
      src={uri(`bc:${bkey(b)}`, () => art.buildingCardSvg(b, CARD))}
      alt=""
      draggable={false}
    />
  );
}
