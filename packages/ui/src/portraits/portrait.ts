/**
 * Character portrait engine (Phase 13a, brief v3 Pillar C item 3). Display only: it reads a
 * character's id, sex, age, culture group, faith, rank and the year, and returns a picture
 * description (`PortraitSpec`) and a standalone SVG string. It never touches game state.
 *
 * Every portrait is drawn here in code: no image files, no downloaded or generated art.
 * The same id always gives the same face (seeded from an FNV hash of the id; no Math.random,
 * no clocks). Age changes only hair colour, wrinkles and a few soft proportions, so one
 * character visibly ages across the decades. Dress follows culture group, faith, rank, sex and
 * era (see attire.ts). Traits show subtly (a scar, a heavier face, a sterner brow), never as
 * caricature.
 *
 * Three drawing styles share the same spec:
 * - 'A' manuscript miniature: flat colours, fine dark outlines, a ground in the painting
 *   tradition of the region (gold and diaper for Latin Europe, gold for Byzantium, a blue
 *   lattice for the Islamic world, silk for East Asia, red palm-leaf for South Asia…).
 * - 'B' painterly bust: soft gradients, no outlines, muted palette, gilt oval frame.
 * - 'C' silhouette medallion: a profile in one dark colour on a cream roundel.
 *
 * Skin tones come from a broad, realistic range chosen by region with variation inside each
 * region; facial proportions vary per person and NOT by region, so no group gets a stereotyped
 * face.
 */
import { clamp, hashString, mix, pickOf, pickWeighted, seeded } from './color.ts';
import { chooseAttire, type Dress, type Headwear, type Jewels } from './attire.ts';
import { frontSvg } from './front.ts';
import { profileSvg } from './profile.ts';

export type { Dress, Headwear, Jewels } from './attire.ts';

// ---------------------------------------------------------------------------
// Types

export type Rank = 'ruler' | 'heir' | 'noble' | 'general' | 'agent';
export type PortraitStyle = 'A' | 'B' | 'C';

export interface PortraitInput {
  id: string;
  sex: 'm' | 'f';
  age: number;
  /** One of the 16 culture groups in data/cultures/cultures.json. */
  cultureGroup: string;
  /** Optional regional culture id (data/cultures/regional.json), for finer choices. */
  culture?: string | null;
  religion: string;
  rank: Rank;
  year: number;
  traits?: readonly string[];
}

export type HairStyle =
  'short' | 'chin' | 'shoulder' | 'long' | 'bun' | 'topknot' | 'braids' | 'updo' | 'jp_long';

export type BeardStyle =
  'none' | 'stubble' | 'moustache' | 'droop' | 'goatee' | 'short' | 'full' | 'long' | 'forked';

export interface Skin {
  base: string;
  shade: string;
  light: string;
  lip: string;
  /** Index into the 12-step tone range (0 lightest), for tests and tuning. */
  tone: number;
}

export interface Face {
  hw: number;
  jw: number;
  chinY: number;
  chinW: number;
  eyeY: number;
  eyeDx: number;
  eyeW: number;
  eyeH: number;
  lid: 0 | 1 | 2;
  iris: string;
  browThick: number;
  browArch: number;
  browTilt: number;
  noseKind: 'straight' | 'aquiline' | 'soft' | 'small';
  noseY: number;
  noseW: number;
  mouthY: number;
  mouthW: number;
  lipFull: number;
  smile: number;
  neckW: number;
}

export interface PortraitSpec {
  id: string;
  sex: 'm' | 'f';
  age: number;
  group: string;
  culture: string;
  religion: string;
  rank: Rank;
  year: number;
  region: string;
  skin: Skin;
  face: Face;
  hair: { style: HairStyle; color: string; hairline: number; bald: 0 | 1 | 2 };
  beard: { style: BeardStyle; color: string; length: number };
  /** 0 smooth … 3 deeply lined. */
  wrinkles: 0 | 1 | 2 | 3;
  marks: { scar: boolean; heavy: boolean };
  head: Headwear;
  dress: Dress;
  jewels: Jewels;
}

// ---------------------------------------------------------------------------
// Groups and regions

/** Culture group → painting region (decides the ground and some palettes). */
export const PORTRAIT_GROUP_REGION: Readonly<Record<string, string>> = {
  latin_west: 'latin',
  norse_gaelic: 'latin',
  slavic_carpathian: 'slavic',
  byzantine_caucasus: 'byzantine',
  arab_andalusi: 'islamic',
  persianate_turkic: 'islamic',
  steppe: 'steppe',
  sahelian: 'africa',
  nile_horn: 'africa',
  swahili_southern: 'africa',
  south_asia: 'south_asia',
  east_asia: 'east_asia',
  southeast_asia: 'southeast_asia',
  mesoamerica: 'americas',
  andes: 'americas',
  americas_oceania: 'americas',
};

export const PORTRAIT_GROUPS = Object.keys(PORTRAIT_GROUP_REGION);

/** Default regional culture per group when none is given. */
const DEFAULT_CULTURE: Readonly<Record<string, string>> = {
  latin_west: 'frankish',
  norse_gaelic: 'norse',
  slavic_carpathian: 'east_slavic',
  byzantine_caucasus: 'greek',
  arab_andalusi: 'arab',
  persianate_turkic: 'persian',
  steppe: 'turkic_steppe',
  sahelian: 'mande',
  nile_horn: 'nubian',
  swahili_southern: 'swahili',
  south_asia: 'north_indian',
  east_asia: 'chinese',
  southeast_asia: 'mainland_sea',
  mesoamerica: 'central_mexican',
  andes: 'andean',
  americas_oceania: 'north_american',
};

// Twelve skin tones, lightest to deepest (a broad, realistic range).
const SKIN_TONES = [
  '#f0d5c0',
  '#e6c3a5',
  '#dbb293',
  '#cfa07d',
  '#c08e6a',
  '#ae7b56',
  '#9b6a48',
  '#88593b',
  '#764b31',
  '#643e28',
  '#523220',
  '#43281a',
] as const;

/** Tone range [lowest, highest] by group; a person's tone is drawn inside it. */
const TONE_RANGE: Readonly<Record<string, readonly [number, number]>> = {
  latin_west: [0, 3],
  norse_gaelic: [0, 2],
  slavic_carpathian: [0, 3],
  byzantine_caucasus: [1, 4],
  arab_andalusi: [2, 6],
  persianate_turkic: [2, 5],
  steppe: [2, 5],
  sahelian: [8, 11],
  nile_horn: [6, 10],
  swahili_southern: [7, 11],
  south_asia: [4, 9],
  east_asia: [1, 4],
  southeast_asia: [3, 7],
  mesoamerica: [4, 8],
  andes: [4, 8],
  americas_oceania: [4, 8],
};

const HAIR = {
  black: '#1f1a17',
  nearBlack: '#2c2019',
  darkBrown: '#45301f',
  brown: '#664429',
  auburn: '#7a3f25',
  lightBrown: '#8b6a44',
  darkBlond: '#a6854f',
  blond: '#c3a065',
} as const;

function hairPalette(group: string, culture: string): readonly (readonly [string, number])[] {
  if (group === 'norse_gaelic' || culture === 'finnic' || culture === 'baltic')
    return [
      [HAIR.blond, 3],
      [HAIR.darkBlond, 3],
      [HAIR.lightBrown, 3],
      [HAIR.auburn, 2],
      [HAIR.brown, 2],
      [HAIR.darkBrown, 1],
    ];
  if (group === 'latin_west' || group === 'slavic_carpathian')
    return [
      [HAIR.darkBlond, 2],
      [HAIR.lightBrown, 2],
      [HAIR.brown, 4],
      [HAIR.darkBrown, 4],
      [HAIR.auburn, 1],
      [HAIR.nearBlack, 1],
    ];
  if (group === 'byzantine_caucasus' || group === 'arab_andalusi' || group === 'persianate_turkic')
    return [
      [HAIR.darkBrown, 3],
      [HAIR.nearBlack, 4],
      [HAIR.black, 3],
      [HAIR.brown, 1],
    ];
  return [
    [HAIR.black, 5],
    [HAIR.nearBlack, 4],
    [HAIR.darkBrown, 1],
  ];
}

function irisPalette(group: string): readonly (readonly [string, number])[] {
  if (group === 'norse_gaelic' || group === 'latin_west' || group === 'slavic_carpathian')
    return [
      ['#3b2516', 3],
      ['#5a3a22', 2],
      ['#6b5a2e', 1],
      ['#5c7184', 2],
      ['#4a6a8f', group === 'norse_gaelic' ? 3 : 1],
      ['#5a6e44', 1],
    ];
  if (group === 'byzantine_caucasus' || group === 'persianate_turkic' || group === 'arab_andalusi')
    return [
      ['#3b2516', 5],
      ['#5a3a22', 3],
      ['#6b5a2e', 1],
    ];
  return [
    ['#2e1c10', 5],
    ['#3b2516', 4],
  ];
}

const LID_WEIGHTS: Readonly<Record<string, readonly [number, number, number]>> = {
  east_asia: [25, 30, 45],
  steppe: [30, 35, 35],
  southeast_asia: [40, 35, 25],
  americas: [50, 35, 15],
};

// ---------------------------------------------------------------------------
// Beards and hair by culture

function beardFor(
  group: string,
  culture: string,
  year: number,
  rank: Rank,
  r: () => number,
): BeardStyle {
  const W = (...x: [BeardStyle, number][]) => pickWeighted(r, x);
  switch (group) {
    case 'latin_west':
      if (culture === 'italian' && rank === 'ruler' && r() < 0.5) return 'none';
      if (year < 1150) return W(['full', 3], ['short', 3], ['none', 2], ['moustache', 1]);
      if (year < 1340) return W(['none', 5], ['short', 2], ['stubble', 1]);
      return W(['forked', 2], ['short', 3], ['none', 3]);
    case 'norse_gaelic':
      return W(['full', 4], ['long', 2], ['moustache', 2], ['forked', 1], ['short', 2]);
    case 'slavic_carpathian':
      return W(['droop', 3], ['full', 3], ['short', 2], ['moustache', 2]);
    case 'byzantine_caucasus':
      return W(['full', 5], ['short', 2], ['long', 2], ['forked', 1]);
    case 'arab_andalusi':
    case 'persianate_turkic':
      return culture === 'turko_persian'
        ? W(['droop', 3], ['short', 3], ['full', 2])
        : W(['full', 5], ['short', 3], ['long', 1]);
    case 'steppe':
      return W(['droop', 5], ['goatee', 2], ['moustache', 2], ['short', 1]);
    case 'east_asia':
      if (culture === 'japanese') return W(['goatee', 3], ['moustache', 2], ['none', 3]);
      return W(['goatee', 4], ['moustache', 2], ['long', 1], ['none', 1]);
    case 'south_asia':
      return W(['moustache', 5], ['full', 2], ['short', 2], ['none', 2]);
    case 'southeast_asia':
      return W(['none', 5], ['moustache', 3], ['goatee', 1]);
    case 'sahelian':
    case 'nile_horn':
    case 'swahili_southern':
      return W(['short', 4], ['full', 3], ['none', 2], ['goatee', 1]);
    default:
      return W(['none', 6], ['moustache', 1], ['stubble', 1]);
  }
}

function hairFor(group: string, culture: string, sex: 'm' | 'f', r: () => number): HairStyle {
  if (sex === 'f') {
    if (culture === 'japanese') return 'jp_long';
    if (group === 'east_asia' || culture === 'vietic') return 'updo';
    if (group === 'south_asia' || group === 'southeast_asia') return 'bun';
    if (group === 'steppe' || group === 'slavic_carpathian' || group === 'mesoamerica')
      return 'braids';
    if (group === 'andes' || culture === 'north_american') return 'braids';
    return pickOf(r, ['long', 'long', 'braids'] as const);
  }
  if (culture === 'japanese' || culture === 'chinese' || culture === 'korean') return 'topknot';
  if (culture === 'vietic') return 'topknot';
  if (group === 'steppe') return 'braids';
  if (culture === 'north_american') return 'braids';
  if (culture === 'polynesian') return 'topknot';
  if (group === 'south_asia' || group === 'southeast_asia') return 'topknot';
  if (group === 'norse_gaelic') return pickOf(r, ['shoulder', 'chin', 'shoulder'] as const);
  if (group === 'latin_west' || group === 'slavic_carpathian')
    return pickOf(r, ['short', 'chin', 'chin'] as const);
  if (group === 'mesoamerica' || group === 'andes') return 'chin';
  return pickOf(r, ['short', 'short', 'chin'] as const);
}

// ---------------------------------------------------------------------------
// Spec

export function regionOfGroup(group: string): string {
  return PORTRAIT_GROUP_REGION[group] ?? 'latin';
}

export function portraitSpec(input: PortraitInput): PortraitSpec {
  const group = PORTRAIT_GROUP_REGION[input.cultureGroup] ? input.cultureGroup : 'latin_west';
  const culture = input.culture ?? DEFAULT_CULTURE[group] ?? group;
  const region = regionOfGroup(group);
  const age = clamp(Math.round(input.age), 1, 100);
  const traits = new Set(input.traits ?? []);
  const seed = hashString(input.id);
  // Separate streams so the face never shifts when dress rules change.
  const rf = seeded(seed);
  const rh = seeded(hashString(`${input.id}|hair`));
  const rb = seeded(hashString(`${input.id}|beard`));

  // Skin -------------------------------------------------------------------
  const [lo, hi] = TONE_RANGE[group] ?? [2, 6];
  const tone = lo + Math.floor(rf() * (hi - lo + 1));
  let base: string = SKIN_TONES[clamp(tone, 0, 11)]!;
  if (group === 'east_asia') base = mix(base, '#d8b47c', 0.08);
  const deep = tone >= 8;
  const skin: Skin = {
    base,
    shade: mix(base, '#3a2014', deep ? 0.3 : 0.2),
    light: mix(base, '#fff3e2', deep ? 0.16 : 0.28),
    lip: mix(base, deep ? '#4a1f1c' : '#9c3f38', deep ? 0.25 : 0.32),
    tone,
  };

  // Face proportions (vary per person, not by region) ---------------------
  const heavy = traits.has('glutton') || traits.has('heavy');
  const young = age < 17;
  const old = age >= 62;
  let hw = 12.6 + rf() * 1.4;
  let jw = hw - 1.4 - rf() * 1.9;
  let chinY = 72.6 + rf() * 1.8;
  const chinW = 3.6 + rf() * 2.1;
  if (input.sex === 'f') {
    hw -= 0.5;
    jw -= 0.8;
    chinY -= 0.6;
  }
  if (heavy) {
    hw += 1.1;
    jw += 1.6;
  }
  if (young) {
    jw -= 0.7;
    chinY -= 0.9;
  }
  if (old) {
    jw += 0.4;
    chinY += 0.4;
  }
  const eyeY = 50 + rf() * 0.9;
  const noseY = eyeY + 9.6 + rf() * 1.2;
  const lidW = LID_WEIGHTS[group] ?? LID_WEIGHTS[region] ?? [60, 35, 5];
  const lid = pickWeighted(rf, [
    [0 as const, lidW[0]],
    [1 as const, lidW[1]],
    [2 as const, lidW[2]],
  ]);
  const stern = traits.has('cruel') || traits.has('suspicious') || traits.has('stern');
  const warm = traits.has('generous') || traits.has('cheerful') || traits.has('content');
  const face: Face = {
    hw,
    jw: Math.min(jw, hw - 0.4),
    chinY,
    chinW,
    eyeY,
    eyeDx: 5.3 + rf() * 0.5,
    eyeW: 4.3 + rf() * 0.6 - (traits.has('shrewd') ? 0.1 : 0),
    eyeH: (young ? 2.15 : 1.85) + rf() * 0.4 - (traits.has('shrewd') ? 0.25 : 0),
    lid,
    iris: pickWeighted(rf, irisPalette(group)),
    browThick: (input.sex === 'f' ? 0.65 : 0.95) + rf() * 0.55,
    browArch: 0.5 + rf() * 1.1,
    browTilt: (stern ? 0.9 : 0) + rf() * 0.4 - (traits.has('melancholy') ? 0.6 : 0),
    noseKind: pickWeighted(rf, [
      ['straight', 4],
      ['aquiline', 2],
      ['soft', 3],
      ['small', 2],
    ] as const),
    noseY,
    noseW: 2.3 + rf() * 0.9 - (input.sex === 'f' ? 0.25 : 0),
    mouthY: noseY + 4.8 + rf() * 0.7,
    mouthW: 3.6 + rf() * 1.0 - (input.sex === 'f' ? 0.3 : 0),
    lipFull: 0.8 + rf() * 0.6 + (input.sex === 'f' ? 0.15 : 0),
    smile: warm ? 0.6 : stern ? -0.3 : 0,
    neckW:
      (input.sex === 'f' ? 5.3 : 6.3) +
      rf() * 0.9 +
      (traits.has('robust') || heavy ? 0.9 : 0) -
      (young ? 0.4 : 0),
  };

  // Hair and beard ---------------------------------------------------------
  const hairBase = pickWeighted(rh, hairPalette(group, culture));
  const grey = clamp((age - 36) / 34, 0, 1);
  const hairColor =
    grey <= 0
      ? hairBase
      : mix(hairBase, age >= 72 ? '#e2ded6' : '#b9b4ab', grey * (0.85 + rh() * 0.15));
  const balding = input.sex === 'm' && rh() < 0.4;
  const bald: 0 | 1 | 2 = !balding || age < 42 ? 0 : age < 58 ? 1 : 2;
  const hair = {
    style: hairFor(group, culture, input.sex, rh),
    color: hairColor,
    hairline: 33.5 + rh() * 1.5,
    bald,
  };
  let beardStyle: BeardStyle = 'none';
  if (input.sex === 'm') {
    beardStyle = beardFor(group, culture, input.year, input.rank, rb);
    if (age < 17) beardStyle = 'none';
    else if (age < 21 && beardStyle !== 'none') beardStyle = rb() < 0.5 ? 'stubble' : 'moustache';
  }
  const beardColor = grey <= 0 ? hairBase : mix(hairBase, '#d8d4cc', clamp(grey * 1.1, 0, 1));
  const beard = {
    style: beardStyle,
    color: beardColor,
    length:
      beardStyle === 'long'
        ? 9 + rb() * 4
        : beardStyle === 'full'
          ? 4 + rb() * 3
          : beardStyle === 'forked'
            ? 6 + rb() * 3
            : 2 + rb(),
  };

  const wrinkles: 0 | 1 | 2 | 3 = age < 38 ? 0 : age < 52 ? 1 : age < 66 ? 2 : 3;
  const scar =
    traits.has('scarred') ||
    traits.has('veteran') ||
    ((traits.has('skilled_commander') || traits.has('bold')) && seed % 3 === 0);

  const attire = chooseAttire({
    id: input.id,
    sex: input.sex,
    age,
    group,
    culture,
    region,
    religion: input.religion,
    rank: input.rank,
    year: input.year,
  });

  return {
    id: input.id,
    sex: input.sex,
    age,
    group,
    culture,
    religion: input.religion,
    rank: input.rank,
    year: input.year,
    region,
    skin,
    face,
    hair,
    beard,
    wrinkles,
    marks: { scar, heavy },
    head: attire.head,
    dress: attire.dress,
    jewels: attire.jewels,
  };
}

/**
 * The portrait as a standalone SVG string, `size` pixels wide. Styles A and B are 4:5
 * portrait panels; style C is a round medallion in a square.
 */
export function portraitSvg(spec: PortraitSpec, style: PortraitStyle = 'A', size = 120): string {
  const uid = `pt${hashString(`${spec.id}|${spec.age}|${spec.rank}|${spec.year}|${style}`).toString(36)}`;
  return style === 'C' ? profileSvg(spec, size, uid) : frontSvg(spec, style, size, uid);
}

/** A short plain-English description, for screen readers and tooltips. */
export function portraitLabel(spec: PortraitSpec): string {
  const who = spec.sex === 'f' ? 'woman' : 'man';
  const ageWord =
    spec.age < 18 ? 'young' : spec.age < 40 ? 'adult' : spec.age < 60 ? 'middle-aged' : 'elderly';
  const article = /^[aeiou]/.test(ageWord) ? 'an' : 'a';
  return `Portrait of ${article} ${ageWord} ${who}, ${spec.head.label}, ${spec.dress.label}`;
}
