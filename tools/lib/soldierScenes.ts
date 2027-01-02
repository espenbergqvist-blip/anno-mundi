/**
 * The fixed scenes by which soldiers on the map are judged (`docs/SOLDIERS_PROMPT.md`, step 1): which
 * armies stand where, and where the camera is. Nothing here depends on chance or on the game's own
 * course, so the same scene is the same picture on every build. Used by `tools/soldier-shots.ts`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unitLook, type AgentMarker, type ArmyMarker } from '@anno/render';
import {
  EMBLEM_GROUP_REGION,
  emblemSpec,
  emblemSvg,
} from '../../packages/ui/src/emblems/emblem.ts';
import { ROOT } from './loadData.ts';
import { DRESSES } from '../../packages/render3d/src/dress.ts';
import { pptAt, tileAt } from './mapPage.ts';

export type Kind = NonNullable<ArmyMarker['kinds']>[number];
export const KINDS: readonly Kind[] = [
  'spear',
  'infantry',
  'archer',
  'cavalry',
  'horseArcher',
  'camel',
  'elephant',
  'siege',
];

/** Armies of a game after some hundred turns (`tools/soldier-late.ts`). */
export interface LateGame {
  turn: number;
  /** The kinds of unit, named once. */
  units: string[];
  /** Column, row, owner, led by the ruling family, and its units as places in `units`. */
  armies: [col: number, row: number, owner: string, royal: 0 | 1, units: number[]][];
}

const json = (...path: string[]) =>
  JSON.parse(readFileSync(join(ROOT, ...path), 'utf8')) as unknown;
const files = (dir: string) =>
  (readdirSync(join(ROOT, dir), { recursive: true }) as string[])
    .filter((f) => f.endsWith('.json'))
    .sort();
const all = (dir: string) => files(dir).flatMap((f) => json(dir, f) as Record<string, unknown>[]);

// ---- realms ----

interface Realm {
  id: string;
  color: string;
  culture: string;
  religion: string;
}
const GROUP_OF = new Map(
  (json('data/cultures/regional.json') as { id: string; group: string }[]).map((c) => [
    c.id,
    c.group,
  ]),
);
const REALMS = new Map((all('data/factions') as unknown as Realm[]).map((f) => [f.id, f]));

/** A realm's colour, culture and emblem as the game gives them to the map. */
export function realm(id: string, year = 1000): Partial<ArmyMarker> {
  const f = REALMS.get(id);
  if (!f) return { color: '#8a8070', group: 'latin_west' };
  const group = GROUP_OF.get(f.culture) ?? f.culture;
  const spec = emblemSpec({
    id,
    color: f.color,
    cultureGroup: group,
    region: EMBLEM_GROUP_REGION[group] ?? null,
    religion: f.religion,
    year,
    culture: f.culture,
  });
  return {
    color: f.color,
    culture: f.culture,
    group,
    emblem: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(emblemSvg(spec, 32))}`,
  };
}

/** One realm for each of the 16 groups of cultures. */
export const PEOPLES: readonly (readonly [group: string, realm: string])[] = [
  ['latin_west', 'normandy'],
  ['norse_gaelic', 'lade'],
  ['slavic_carpathian', 'rus'],
  ['byzantine_caucasus', 'byzantium'],
  ['arab_andalusi', 'fatimids'],
  ['persianate_turkic', 'ghaznavids'],
  ['steppe', 'mongols'],
  ['sahelian', 'ghana'],
  ['nile_horn', 'ethiopia'],
  ['swahili_southern', 'mapungubwe'],
  ['south_asia', 'chola'],
  ['east_asia', 'song'],
  ['southeast_asia', 'srivijaya'],
  ['mesoamerica', 'toltec'],
  ['andes', 'chimor'],
  ['americas_oceania', 'tonga'],
];

// ---- towns, as the map shows them at the start of the game ----

interface TownData {
  id: string;
  name: string;
  lon: number;
  lat: number;
  type: string;
  tier: number;
  culture: string;
  religionShares: Record<string, number>;
  startingBuildings: [string, number][];
  isPort: boolean;
  wallLevel: number;
  isCapital: boolean;
  greatCity: boolean;
}
/** Every town of the year 1000, in sight of the player or not. */
export const townMarkers = (): object[] =>
  (all('data/settlements') as unknown as TownData[]).map((t) => {
    const [col, row] = tileAt(t.lon, t.lat);
    return {
      id: t.id,
      col: Math.floor(col),
      row: Math.floor(row),
      label: t.name,
      color: '#7a3b2e',
      major: t.isCapital || t.greatCity,
      look: {
        group: GROUP_OF.get(t.culture) ?? t.culture,
        culture: t.culture,
        tier: t.tier,
        castle: t.type === 'castle',
        walls: t.wallLevel,
        port: t.isPort,
        capital: t.isCapital,
        greatCity: t.greatCity,
        religion: Object.keys(t.religionShares).reduce((a, b) =>
          t.religionShares[b]! > t.religionShares[a]! ? b : a,
        ),
        buildings: Object.fromEntries(t.startingBuildings),
      },
    };
  });

// ---- armies ----

export type Army = Partial<ArmyMarker> & { col: number; row: number };
/** So many of each kind, in the army's order. */
const mix = (...list: (readonly [Kind, number])[]): Kind[] =>
  list.flatMap(([k, n]) => Array.from({ length: n }, () => k));
/** An army of a realm at a tile, of these troops. */
const army = (
  id: string,
  col: number,
  row: number,
  kinds: readonly Kind[],
  more: Partial<ArmyMarker> = {},
): Army => ({
  ...realm(id),
  col,
  row,
  kinds: [...kinds],
  units: kinds.length,
  spent: false,
  ...more,
});

const LATIN = mix(['spear', 4], ['infantry', 3], ['archer', 2], ['cavalry', 3]);
const SOME: Readonly<Record<string, Kind[]>> = {
  latin: LATIN,
  latin_great: mix(['spear', 6], ['infantry', 5], ['archer', 4], ['cavalry', 4], ['siege', 1]),
  norse: mix(['spear', 3], ['infantry', 5], ['archer', 2]),
  rus: mix(['spear', 5], ['infantry', 2], ['archer', 2], ['cavalry', 3]),
  greek: mix(['spear', 4], ['infantry', 3], ['archer', 3], ['cavalry', 4]),
  arab: mix(['spear', 3], ['archer', 3], ['cavalry', 3], ['camel', 3]),
  horde: mix(['horseArcher', 9], ['cavalry', 3]),
  indian: mix(['spear', 4], ['infantry', 3], ['archer', 3], ['cavalry', 2], ['elephant', 2]),
  malay: mix(['spear', 4], ['infantry', 4], ['archer', 3], ['elephant', 1]),
  song: mix(['spear', 6], ['infantry', 3], ['archer', 5], ['cavalry', 1]),
};

// ---- pictures ----

export type Winter = 'snow' | 'cold';
export interface Shot {
  name: string;
  set: 'ranks' | 'rosters' | 'parade' | 'places' | 'crowds' | 'states' | 'agents';
  /** Middle of the picture (tile column and row) and distance of the camera. */
  at: [number, number];
  dist: number;
  armies: Army[];
  agents?: AgentMarker[];
  selected?: number;
  winter?: Winter;
  siege?: string;
  /** No towns (the parade ground). */
  bare?: boolean;
}

/** The parade ground: level, open grassland with no town near, in the Kazakh steppe. */
const GROUND = tileAt(66, 50.6);
/** The same place as an army's square (it stands in the middle of it). */
const SPOT: [number, number] = [GROUND[0] - 0.5, GROUND[1] - 0.5];
const bandOf = (id: string, kind: Kind, x: number, z: number, units = 4): Army =>
  army(id, SPOT[0] + x, SPOT[1] + z, Array<Kind>(units).fill(kind));

const PARADE: Shot[] = [
  // Each people by itself, close: the eight kinds in two rows.
  ...PEOPLES.map(([group, id]): Shot => ({
    name: `parade_3_${group}`,
    set: 'parade',
    at: GROUND,
    dist: 3,
    bare: true,
    armies: KINDS.map((k, i) =>
      bandOf(id, k, ((i % 4) - 1.5) * 0.7, Math.floor(i / 4) * 1.25 - 0.47),
    ),
  })),
  // Four peoples in a picture: one in each row.
  ...[0, 1, 2, 3].map((q): Shot => ({
    name: `parade_8_${q + 1}`,
    set: 'parade',
    at: GROUND,
    dist: 8,
    bare: true,
    armies: PEOPLES.slice(q * 4, q * 4 + 4).flatMap(([, id], r) =>
      KINDS.map((k, i) => bandOf(id, k, (i - 3.5) * 1.15, (r - 1.6) * 1.35, 6)),
    ),
  })),
  // All sixteen: two peoples in each of eight rows, by kind.
  ...[20, 50, 100].map((dist): Shot => {
    const step = dist * 0.06;
    return {
      name: `parade_${dist}`,
      set: 'parade',
      at: GROUND,
      dist,
      bare: true,
      armies: PEOPLES.flatMap(([, id], p) =>
        KINDS.map((k, i) =>
          bandOf(
            id,
            k,
            ((p % 2) * 8.4 + i - 7.7) * step,
            (Math.floor(p / 2) - 3.9) * step * 1.05,
            8,
          ),
        ),
      ),
    };
  }),
];

/** Four armies at a place: one in the middle, others near and farther off, as in a war. */
const host = (at: readonly [number, number], own: [string, string], foe: [string, string]) => {
  const [c, r] = [Math.floor(at[0]), Math.floor(at[1])];
  return [
    army(own[0], c, r, SOME[own[1]]!),
    army(foe[0], c + 2, r - 1, SOME[foe[1]]!),
    army(own[0], c - 2, r + 2, SOME[own[1]]!.slice(0, 5)),
    army(foe[0], c + 5, r + 2, SOME[foe[1]]!.slice(2)),
    army(own[0], c - 7, r - 4, SOME[own[1]]!.slice(1)),
    army(foe[0], c + 11, r - 7, SOME[foe[1]]!),
  ];
};
const PLACES: Shot[] = (
  [
    ['rhine', 8.3, 48.1, ['normandy', 'latin'], ['burgundy', 'latin_great']],
    ['alps', 8.0, 46.4, ['burgundy', 'latin'], ['normandy', 'latin']],
    ['sahara', 7.5, 26.2, ['fatimids', 'arab'], ['ghana', 'arab']],
    ['steppe', 66, 50.6, ['mongols', 'horde'], ['oghuz', 'horde']],
    ['java', 110.5, -7.3, ['srivijaya', 'malay'], ['chola', 'indian']],
    ['russia', 38.2, 56.6, ['rus', 'rus'], ['mongols', 'horde'], 'cold'],
  ] as const
).flatMap(([name, lon, lat, own, foe, winter]) =>
  [8, 20, 50, 150, 330].map((dist): Shot => ({
    name: `place_${name}_${dist}`,
    set: 'places',
    at: tileAt(lon, lat),
    dist,
    armies: host(tileAt(lon, lat), [...own], [...foe]),
    ...(winter ? { winter } : {}),
  })),
);

/** Open fields in Burgundy, and deep forest in Bohemia, with no town near. */
const PLAIN: [number, number] = [734, 100];
const WOODS: [number, number] = [768, 86];
/** Five armies on squares that touch. */
const five = ([c, r]: [number, number]): Army[] => [
  army('normandy', c - 1, r, SOME['latin_great']!, { holy: 'latin_christianity' }),
  army('byzantium', c, r, SOME['greek']!, { royal: true }),
  army('mongols', c + 1, r, SOME['horde']!),
  army('chola', c, r + 1, SOME['indian']!),
  army('song', c + 1, r + 1, SOME['song']!),
];
const TOWN = tileAt(22.95, 40.64).map(Math.floor) as [number, number];
const SIEGE: Army[] = [
  army('normandy', TOWN[0] - 1, TOWN[1] - 1, SOME['latin_great']!, { holy: 'latin_christianity' }),
  army('normandy', TOWN[0], TOWN[1] - 1, LATIN, { royal: true, holy: 'latin_christianity' }),
  army('burgundy', TOWN[0] + 1, TOWN[1] - 1, LATIN, { holy: 'latin_christianity' }),
  army('rus', TOWN[0] + 1, TOWN[1], SOME['rus']!),
  army('byzantium', TOWN[0] + 3, TOWN[1] - 2, SOME['greek']!, { royal: true }),
];

const LATE = json('tools/lib/soldierLate.json') as LateGame;
interface UnitData {
  id: string;
  tags: string[];
  armour: number;
  culture: string;
}
const UNITS = new Map((all('data/units') as unknown as UnitData[]).map((u) => [u.id, u]));
const groupOf = (culture: string) => GROUP_OF.get(culture) ?? culture;
/** As the app's worker tells the map: whom an army's men are like, and how each unit looks. */
const dressed = (owner: string, units: readonly string[]): Partial<ArmyMarker> => {
  const culture = REALMS.get(owner)?.culture ?? UNITS.get(units[0]!)?.culture ?? '';
  const group = groupOf(culture);
  return { culture, group, looks: units.map((u) => unitLook(UNITS.get(u)!, group)) };
};
/** As `figureKind` in the app's worker. */
function kindOf(unit: string): Kind {
  const tags = UNITS.get(unit)?.tags ?? [];
  const has = (x: string) => tags.includes(x);
  if (has('elephant')) return 'elephant';
  if (has('siege')) return 'siege';
  if (has('camel')) return 'camel';
  if (has('cavalry')) return has('missile') ? 'horseArcher' : 'cavalry';
  if (has('missile')) return 'archer';
  return has('spear') ? 'spear' : 'infantry';
}
/** (Its four hundredth turn, at two turns a year.) */
const LATE_YEAR = 1200;
/** Every army of a late game, all over the world. */
export const lateArmies = (): Army[] =>
  LATE.armies.map(([col, row, owner, royal, units], i) =>
    army(
      owner,
      col,
      row,
      units.map((u) => kindOf(LATE.units[u]!)),
      {
        royal: royal === 1,
        spent: i % 5 === 4,
        year: LATE_YEAR,
        ...dressed(
          owner,
          units.map((u) => LATE.units[u]!),
        ),
      },
    ),
  );
/** Where most armies of the late game stand close together (within ten tiles). */
function thickest(): [number, number] {
  let best: [number, number] = [0, 0];
  let most = 0;
  for (const [c, r] of LATE.armies) {
    const n = LATE.armies.filter((b) => Math.hypot(b[0] - c, b[1] - r) < 10).length;
    if (n > most) [most, best] = [n, [c, r]];
  }
  return best;
}
export const THICK = thickest();

const CROWDS: Shot[] = [
  ...[5, 8, 20, 50].map((dist): Shot => ({
    name: `crowd_five_${dist}`,
    set: 'crowds',
    at: [PLAIN[0] + 0.5, PLAIN[1] + 0.9],
    dist,
    armies: five(PLAIN),
  })),
  ...[8, 20].map((dist): Shot => ({
    name: `crowd_forest_${dist}`,
    set: 'crowds',
    at: [WOODS[0] + 0.5, WOODS[1] + 0.9],
    dist,
    armies: five(WOODS),
  })),
  ...[5, 12, 30].map((dist): Shot => ({
    name: `crowd_siege_${dist}`,
    set: 'crowds',
    at: [TOWN[0] + 0.5, TOWN[1] - 0.3],
    dist,
    armies: SIEGE,
    siege: 'thessaloniki',
  })),
  ...[12, 30, 75, 150, 330].map((dist): Shot => ({
    name: `crowd_late_${dist}`,
    set: 'crowds',
    at: THICK,
    dist,
    armies: lateArmies(),
  })),
];

/** One army on each kind of ground. */
const ONE: readonly (readonly [string, readonly [number, number], string, string, Winter?])[] = [
  ['grass', GROUND, 'normandy', 'latin'],
  ['forest', tileAt(25.5, 46.5), 'normandy', 'latin'],
  ['sand', tileAt(7.5, 26.2), 'fatimids', 'arab'],
  // (Open snow; the places in Russia are snowy forest.)
  ['snow', GROUND, 'rus', 'rus', 'cold'],
];
const STATES: Shot[] = [
  ...ONE.flatMap(([name, at, id, kinds, winter]) =>
    [6, 30].map((dist): Shot => ({
      name: `state_selected_${name}_${dist}`,
      set: 'states',
      at: [at[0], at[1]],
      dist,
      armies: [army(id, Math.floor(at[0]), Math.floor(at[1]), SOME[kinds]!)],
      selected: 0,
      ...(winter ? { winter } : {}),
    })),
  ),
  // The same two realms with and without moves left, a royal leader, a holy war: side by side.
  ...[5, 20, 50].map((dist): Shot => {
    const s = Math.max(1.15, dist * 0.17);
    const row = (id: string, kinds: string, z: number) =>
      (
        [
          {},
          { spent: true },
          { royal: true },
          { royal: true, spent: true },
        ] as Partial<ArmyMarker>[]
      ).map((m, i) => army(id, SPOT[0] + (i - 1.5) * s, SPOT[1] + z * s, SOME[kinds]!, m));
    return {
      name: `state_moves_royal_${dist}`,
      set: 'states',
      at: GROUND,
      dist,
      bare: true,
      armies: [...row('normandy', 'latin', -0.55), ...row('mongols', 'horde', 0.35)],
    };
  }),
  ...[5, 20].map((dist): Shot => {
    const s = Math.max(1.15, dist * 0.17);
    return {
      name: `state_holy_${dist}`,
      set: 'states',
      at: GROUND,
      dist,
      bare: true,
      armies: (
        [
          ['normandy', 'latin', 'latin_christianity'],
          ['fatimids', 'arab', 'shia_islam'],
          ['chola', 'indian', 'hinduism'],
          ['mongols', 'horde', 'tengri_steppe'],
        ] as const
      ).map(([id, kinds, holy], i) =>
        army(id, SPOT[0] + (i - 1.5) * s, SPOT[1], SOME[kinds]!, { holy }),
      ),
    };
  }),
  // A small band, a field army, a strong army and a great host of the same troops.
  ...[5, 20, 50].map((dist): Shot => {
    const s = Math.max(1.15, dist * 0.17);
    return {
      name: `state_size_${dist}`,
      set: 'states',
      at: GROUND,
      dist,
      bare: true,
      armies: [2, 8, 14, 20].map((n, i) =>
        army(
          'normandy',
          SPOT[0] + (i - 1.5) * s,
          SPOT[1],
          Array.from(
            { length: n },
            (_, k): Kind => (['spear', 'infantry', 'archer', 'cavalry'] as const)[k % 4]!,
          ),
        ),
      ),
    };
  }),
  ...(
    [
      ['cold', tileAt(38.2, 56.6), 'rus', 'rus', 'cold'],
      ['sand', tileAt(7.5, 26.2), 'fatimids', 'arab'],
    ] as const
  ).map(([struck, at, id, kinds, winter]): Shot => ({
    name: `state_struck_${struck}_6`,
    set: 'states',
    at: [at[0], at[1]],
    dist: 6,
    armies: [army(id, Math.floor(at[0]), Math.floor(at[1]), SOME[kinds]!, { struck })],
    ...(winter ? { winter } : {}),
  })),
];

const CALLINGS = ['diplomat', 'spy', 'merchant', 'cleric', 'assassin', 'princess'];
/** Agents share the body-building code of the soldiers, and must match them. */
const AGENTS: Shot[] = (
  [
    ['normandy', 'latin_west'],
    ['fatimids', 'arab_andalusi'],
    ['song', 'east_asia'],
    ['ghana', 'sahelian'],
  ] as const
).map(([id, group]): Shot => ({
  name: `agents_4_${group}`,
  set: 'agents',
  at: GROUND,
  dist: 4,
  bare: true,
  armies: [bandOf(id, 'infantry', 2, 0.2)],
  agents: CALLINGS.map((kind, i) => ({
    id: `shot_agent_${i}`,
    col: SPOT[0] + (i % 3) * 1.1 - 1.6,
    row: SPOT[1] + Math.floor(i / 3) * 1.1 - 0.6,
    color: realm(id).color!,
    kind,
    spent: false,
    group,
  })),
}));

export const SHOTS: readonly Shot[] = [...PARADE, ...PLACES, ...CROWDS, ...STATES, ...AGENTS];

// ---- ranks and years ----

type Look = NonNullable<ArmyMarker['looks']>[number];
const LOOKS: readonly (readonly [Look['rank'], Look['wear']])[] = [
  ['levy', 'none'],
  ['regular', 'none'],
  ['regular', 'half'],
  ['regular', 'full'],
  ['elite', 'full'],
];
/**
 * One people in the years in which its dress changes, close: on foot from the villager to the guard
 * (spear, sword, sword, spear, sword), archers of two ranks, and riders of four. Not among `SHOTS`,
 * whose order sets their clocks: asked for by `--set ranks`. `ranks_3_latin_west_1350` and so on.
 */
export const RANKS: readonly Shot[] = PEOPLES.flatMap(([group, id]) =>
  // (Of a people within the group that dresses otherwise, the last of its periods.)
  [
    ...[1000, ...(DRESSES[group]?.starts ?? [])].map((year) => ({ year, culture: '' })),
    ...Object.entries(DRESSES[group]?.swaps ?? {}).map(([culture, d]) => ({
      year: (d.starts ?? DRESSES[group]!.starts).at(-1) ?? 1000,
      culture,
    })),
  ].map(({ year, culture }): Shot => {
    const band = (kind: Kind, l: number, weapon: Look['weapon'], x: number, z: number): Army => ({
      ...bandOf(id, kind, x, z, 3),
      year,
      culture,
      looks: Array.from({ length: 3 }, () => ({ rank: LOOKS[l]![0], wear: LOOKS[l]![1], weapon })),
    });
    return {
      name: `ranks_3_${culture || group}_${year}`,
      set: 'ranks',
      at: GROUND,
      dist: 3,
      bare: true,
      armies: [
        ...([0, 1, 2, 3, 4] as const).map((l) =>
          band(l % 2 ? 'infantry' : 'spear', l, l % 2 ? 'sword' : 'spear', (l - 3) * 0.5, -0.25),
        ),
        band('archer', 0, 'bow', 1, -0.25),
        band('archer', 2, 'crossbow', 1.5, -0.25),
        ...([1, 2, 3, 4] as const).map((l) => band('cavalry', l, 'lance', (l - 2.9) * 0.62, 0.55)),
        band('horseArcher', 1, 'bow', 1.3, 0.55),
      ],
    };
  }),
);

/**
 * What the game itself can show of a people (the parade shows every kind of troop, whether a people
 * has it or not): each land unit its realm can raise, three men of each, in rows of six. Asked for by
 * `--set rosters`: `roster_4_andes`, and a town besieged by its own people: `roster_siege_mesoamerica`.
 */
export const ROSTERS: readonly Shot[] = [
  ...PEOPLES.flatMap(([group, id]) =>
    [
      id,
      ...[...REALMS.values()]
        .filter((r) => groupOf(r.culture) === group)
        .filter((r, i, l) => l.findIndex((o) => o.culture === r.culture) === i)
        .filter(
          (r) =>
            r.culture !== REALMS.get(id)!.culture &&
            (DRESSES[group]?.swaps?.[r.culture] ||
              DRESSES[group]?.swaps?.[REALMS.get(id)!.culture]),
        )
        .map((r) => r.id),
    ].map((realmId): Shot => {
      const own = REALMS.get(realmId)!.culture;
      const units = [...UNITS.values()]
        .filter((u) => !u.tags.includes('naval') && (u.culture === group || u.culture === own))
        .map((u) => u.id)
        .sort();
      const rows = Math.ceil(units.length / 6);
      return {
        name: `roster_4_${group}${realmId === id ? '' : `_${own}`}`,
        set: 'rosters',
        at: GROUND,
        dist: 4,
        bare: true,
        armies: units.map((u, i) => ({
          ...bandOf(
            realmId,
            kindOf(u),
            ((i % 6) - 2.6) * 0.62,
            (Math.floor(i / 6) - (rows - 1) / 2) * 0.72,
            2,
          ),
          ...dressed(realmId, [u, u]),
          year: 1000,
        })),
      };
    }),
  ),
  ...(
    [
      ['mesoamerica', 'tollan'],
      ['andes', 'chanchan'],
    ] as const
  ).flatMap(([group, town]): Shot[] => {
    const t = (all('data/settlements') as unknown as TownData[]).find((x) => x.id === town);
    if (!t) return [];
    const at = tileAt(t.lon, t.lat).map(Math.floor) as [number, number];
    return [
      {
        name: `roster_siege_${group}`,
        set: 'rosters',
        at: [at[0] + 0.5, at[1] + 0.5],
        dist: 5,
        armies: [
          {
            ...army(PEOPLES.find(([g]) => g === group)![1], at[0] - 1, at[1] + 1, [
              'spear',
              'infantry',
              'infantry',
              'archer',
            ]),
          },
        ],
        siege: town,
      },
    ];
  }),
];

// ---- movement ----

export interface Move {
  name: string;
  /** Where the army stands before (tile), and the squares it walks over after that. */
  from: [number, number];
  route: [number, number][];
  army: Partial<ArmyMarker>;
  dist: number;
  /** The first still at this second after the order (or after the clock is stopped), and the step. */
  begin: number;
  step: number;
  /** The camera goes with the army; otherwise it stays at this tile. */
  camera: 'with' | [number, number];
  winter?: Winter;
  /** Twice as much of the land, at half the size (for what trails behind an army). */
  wide?: boolean;
  /** A zoom from `dist` to this distance, with the clock standing still. */
  zoomTo?: number;
}
const G = GROUND.map(Math.floor) as [number, number];
const ALPS = tileAt(8.0, 46.4).map(Math.floor) as [number, number];
const DUNES = tileAt(7.5, 26.2).map(Math.floor) as [number, number];
/** Squares from `from`, step by step (columns, rows). */
const along = (from: [number, number], ...steps: [number, number][]): [number, number][] => {
  let [c, r] = from;
  return steps.map(([dc, dr]) => [(c += dc), (r += dr)]);
};
const east = (n: number) => Array.from({ length: n }, (): [number, number] => [1, 0]);
const normans = { ...army('normandy', 0, 0, LATIN) };
const horde = { ...army('mongols', 0, 0, SOME['horde']!) };
const beasts = {
  ...army('chola', 0, 0, mix(['spear', 3], ['cavalry', 2], ['camel', 2], ['elephant', 2])),
};
export const MOVES: readonly Move[] = [
  ...(
    [
      ['normans', normans],
      ['horde', horde],
      ['beasts', beasts],
    ] as const
  ).flatMap(([who, its]): Move[] => [
    // (Six seconds of standing; half a second of the walk, two steps a soldier takes.)
    {
      name: `stand_${who}`,
      from: G,
      route: [],
      army: its,
      dist: 3,
      begin: 0,
      step: 0.2,
      camera: G,
    },
    {
      name: `march_${who}`,
      from: G,
      route: along(G, ...east(8)),
      army: its,
      dist: 3,
      begin: 1,
      step: 1 / 40,
      camera: 'with',
    },
  ]),
  // (Eight squares take 2.56 seconds.)
  {
    name: 'start_normans',
    from: G,
    route: along(G, ...east(8)),
    army: normans,
    dist: 4,
    begin: 0,
    step: 0.025,
    camera: 'with',
  },
  {
    name: 'stop_normans',
    from: G,
    route: along(G, [-1, 0], [-1, 0], [-1, 0], [0, 1], [0, 1], [0, 1], [-1, 0], [-1, 0]),
    army: normans,
    dist: 4,
    begin: 2.1,
    step: 0.03,
    camera: 'with',
  },
  {
    name: 'turn_normans',
    wide: true,
    from: G,
    route: along(G, [1, 0], [1, 0], [0, 1], [0, 1], [-1, 0], [-1, 0], [-1, -1], [0, -1]),
    army: normans,
    dist: 8,
    begin: 0,
    step: 0.09,
    camera: [G[0] + 1, G[1] + 1],
  },
  {
    name: 'climb_normans',
    from: ALPS,
    route: along(ALPS, [0, -1], [1, -1], [1, 0], [1, 0], [1, -1], [1, 0]),
    army: normans,
    dist: 5,
    begin: 0.1,
    step: 0.06,
    camera: 'with',
  },
  {
    name: 'sand_arabs',
    wide: true,
    from: DUNES,
    route: along(DUNES, ...east(8)),
    army: { ...army('fatimids', 0, 0, SOME['arab']!) },
    dist: 6,
    begin: 0.1,
    step: 0.11,
    camera: 'with',
  },
  {
    name: 'snow_rus',
    wide: true,
    from: G,
    route: along(G, ...east(8)),
    army: { ...army('rus', 0, 0, SOME['rus']!) },
    dist: 6,
    begin: 0.1,
    step: 0.11,
    camera: 'with',
    winter: 'cold',
  },
  {
    name: 'zoom_normans',
    from: G,
    route: [],
    army: normans,
    dist: 3,
    zoomTo: 330,
    begin: 0,
    step: 0,
    camera: G,
  },
];

/** The walks whose feet are measured: one kind each, straight ahead on level ground. */
export const WALKS: readonly { name: string; army: Partial<ArmyMarker>; tiles: number }[] = [
  ...KINDS.map((k) => ({
    name: k,
    army: { ...army(k === 'elephant' ? 'chola' : 'normandy', 0, 0, Array<Kind>(6).fill(k)) },
    tiles: 8,
  })),
  // The speed of a march depends on its length: one square takes a second, twenty take four.
  { name: 'spear_1_tile', army: { ...army('normandy', 0, 0, mix(['spear', 6])) }, tiles: 1 },
  { name: 'spear_20_tiles', army: { ...army('normandy', 0, 0, mix(['spear', 6])) }, tiles: 20 },
  { name: 'cavalry_20_tiles', army: { ...army('normandy', 0, 0, mix(['cavalry', 6])) }, tiles: 20 },
];
export const WALK_FROM = G;

// ---- what is counted ----

export const COUNTS: readonly {
  name: string;
  at: [number, number];
  dist: number;
  armies: Army[];
}[] = [
  ...KINDS.map((k) => ({
    name: `one figure kind: 6 × ${k}`,
    at: GROUND,
    dist: 5,
    armies: [bandOf(k === 'elephant' ? 'chola' : 'normandy', k, 0, 0, 6)],
  })),
  ...(
    [
      ['small band of 2', 'normandy', mix(['spear', 1], ['archer', 1])],
      ['Norman army of 12', 'normandy', LATIN],
      ['Norman host of 20', 'normandy', SOME['latin_great']!],
      ['Mongol horde of 12', 'mongols', SOME['horde']!],
      ['Chola army of 14', 'chola', SOME['indian']!],
      ['Song army of 15', 'song', SOME['song']!],
    ] as const
  ).map(([name, id, kinds]) => ({
    name,
    at: GROUND,
    dist: 5,
    armies: [army(id, SPOT[0], SPOT[1], kinds)],
  })),
  { name: 'five neighbours', at: PLAIN, dist: 8, armies: five(PLAIN) },
  ...[12, 30, 75, 150, 330].map((dist) => ({
    name: `late game, distance ${dist}`,
    at: THICK,
    dist,
    armies: lateArmies(),
  })),
];
export { pptAt };
