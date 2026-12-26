/**
 * Realm emblem engine (Phase 12a, brief v3 Pillar C item 2). Display only: it
 * reads a realm's id, colour, culture, religion and the year, and returns a
 * picture description (`EmblemSpec`) and a standalone SVG string. It never
 * touches game state.
 *
 * Every emblem is drawn here in code: no image files, no downloaded art.
 * The same input always gives the same picture (seeded from a hash of the id;
 * no Math.random, no clocks).
 *
 * Systems, by tradition (see docs/mockups/phase12a/EMBLEMS.md):
 * - Latin Europe before its switch year (1140–1200, per realm): a simple
 *   banner with a cross or plain device in the realm colour. From the switch
 *   year: a coat of arms on a shield that obeys the rule of tincture.
 * - Byzantine, Caucasian, Orthodox Slavic, Nubian and Ethiopian Christian
 *   realms: a banner with a cross in gold (purple and gold for the Greeks).
 * - Steppe peoples: a tamgha-style mark on a banner.
 * - Japan: a mon-style circular crest.
 * - China, Korea, Vietnam, Tibet: an abstract square seal (never characters).
 * - Islamic realms: a geometric roundel (never letters or text).
 * - Elsewhere: a banner with a geometric motif from regional textile and
 *   design traditions. No faces, figures, deities or sacred animals.
 */

// ---------------------------------------------------------------------------
// Types

export interface EmblemInput {
  id: string;
  color: string;
  cultureGroup: string | null;
  region: string | null;
  religion: string;
  year: number;
  /** Optional culture id (e.g. `japanese`, `vietic`), for finer choices inside a group. */
  culture?: string | null;
}

export type EmblemSystem =
  'arms' | 'latin_banner' | 'cross_banner' | 'tamgha' | 'mon' | 'roundel' | 'seal' | 'banner';

export type EmblemShape =
  'shield' | 'banner' | 'swallowtail' | 'gonfanon' | 'pennant' | 'circle' | 'square';

export type TinctureName =
  'or' | 'argent' | 'gules' | 'azure' | 'vert' | 'purpure' | 'sable' | 'tenné' | 'murrey';

export interface Tincture {
  name: TinctureName;
  hex: string;
  kind: 'metal' | 'colour';
}

export type Division =
  'per_pale' | 'per_fess' | 'per_bend' | 'quarterly' | 'paly' | 'barry' | 'chequy';
export type Ordinary =
  'fess' | 'pale' | 'bend' | 'chevron' | 'cross' | 'saltire' | 'chief' | 'bordure';
export type Charge =
  'roundel' | 'annulet' | 'mullet' | 'lozenge' | 'billet' | 'crescent' | 'cross_patee';

export interface Arms {
  field: Tincture;
  division: { kind: Division; second: Tincture } | null;
  ordinary: { kind: Ordinary; tincture: Tincture } | null;
  charges: { kind: Charge; count: 1 | 3; tincture: Tincture; on: 'field' | 'ordinary' } | null;
  /** The arms described in heraldic English, e.g. "Gules, a fess Or". */
  blazon: string;
}

export interface EmblemSpec {
  id: string;
  system: EmblemSystem;
  shape: EmblemShape;
  /** Main colour (the realm colour, or the field tincture for arms). */
  field: string;
  /** Colour of the device drawn on the field. */
  ink: string;
  /** Motif name inside the system (for arms: 'arms'). */
  motif: string;
  /** Small deterministic variant number for extra variety. */
  variant: number;
  /** For tamgha only: the mark as SVG path data in a 100×100 box. */
  mark: string | null;
  /** For arms only. */
  arms: Arms | null;
  /** Plain description for screen readers and tooltips. */
  label: string;
}

// ---------------------------------------------------------------------------
// Deterministic randomness

/** FNV-1a 32-bit string hash. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mulberry32: a small seeded generator returning [0, 1). */
function rngFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length) % items.length]!;
}

/** The year (1140–1200) from which a Latin realm bears a coat of arms. */
export function armsYear(id: string): number {
  return 1140 + (hashString(`${id}:arms-year`) % 61);
}

// ---------------------------------------------------------------------------
// Culture and region rules

/** Culture group → world region (same idea as `GROUP_REGION` in packages/audio). */
export const EMBLEM_GROUP_REGION: Readonly<Record<string, string>> = {
  americas_oceania: 'americas',
  mesoamerica: 'americas',
  andes: 'americas',
  arab_andalusi: 'islamic_west',
  byzantine_caucasus: 'byzantine',
  east_asia: 'east_asia',
  latin_west: 'latin_europe',
  norse_gaelic: 'latin_europe',
  nile_horn: 'sub_saharan_africa',
  persianate_turkic: 'islamic_east',
  sahelian: 'sub_saharan_africa',
  slavic_carpathian: 'eastern_europe',
  south_asia: 'south_asia',
  southeast_asia: 'southeast_asia',
  steppe: 'steppe',
  swahili_southern: 'sub_saharan_africa',
};

const LATIN_GROUPS = new Set(['latin_west', 'norse_gaelic', 'slavic_carpathian']);
const LATIN_REGIONS = new Set(['latin_europe', 'eastern_europe']);
const SEAL_CULTURES = new Set(['chinese', 'korean', 'vietic', 'tibetan']);

function isIslam(religion: string): boolean {
  return religion.endsWith('_islam');
}

function isChristian(religion: string): boolean {
  return (
    religion === 'latin_christianity' ||
    religion === 'reformed_church' ||
    religion === 'eastern_orthodox' ||
    religion === 'miaphysite' ||
    religion === 'church_of_the_east'
  );
}

/**
 * A realm of Latin Europe: Latin Christian and in a European culture group
 * (or, without a group, a European region). Only these ever bear a shield.
 */
export function isLatinRealm(
  input: Pick<EmblemInput, 'cultureGroup' | 'region' | 'religion'>,
): boolean {
  if (input.religion !== 'latin_christianity' && input.religion !== 'reformed_church') return false;
  if (input.cultureGroup) return LATIN_GROUPS.has(input.cultureGroup);
  return input.region !== null && LATIN_REGIONS.has(input.region);
}

/** The culture group, falling back to the culture id when that id is itself a group (e.g. `andes`). */
function groupOf(input: EmblemInput): string | null {
  if (input.cultureGroup) return input.cultureGroup;
  const c = input.culture ?? '';
  return EMBLEM_GROUP_REGION[c] ? c : null;
}

function regionOf(input: EmblemInput): string {
  const g = groupOf(input);
  if (g && EMBLEM_GROUP_REGION[g]) return EMBLEM_GROUP_REGION[g]!;
  return input.region ?? 'unknown';
}

// ---------------------------------------------------------------------------
// Colour helpers (deterministic arithmetic only)

const GOLD = '#dcb75c';
const CREAM = '#f1e8d4';
const DARK_INK = '#231a13';
const FRAME_GOLD = '#c9a24a';
const FRAME_DARK = '#120d09';

const T_OR: Tincture = { name: 'or', hex: '#d9b24a', kind: 'metal' };
const T_ARGENT: Tincture = { name: 'argent', hex: '#eee7d6', kind: 'metal' };
const T_GULES: Tincture = { name: 'gules', hex: '#b0262c', kind: 'colour' };
const T_AZURE: Tincture = { name: 'azure', hex: '#24539e', kind: 'colour' };
const T_VERT: Tincture = { name: 'vert', hex: '#2b7a3e', kind: 'colour' };
const T_PURPURE: Tincture = { name: 'purpure', hex: '#6b3580', kind: 'colour' };
const T_SABLE: Tincture = { name: 'sable', hex: '#1f1b18', kind: 'colour' };
const COLOURS: readonly Tincture[] = [T_GULES, T_AZURE, T_VERT, T_SABLE, T_PURPURE];

type RGB = [number, number, number];

function parseHex(hex: string): RGB {
  let h = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/(.)/g, '$1$1');
  if (!/^[0-9a-f]{6}$/i.test(h)) h = '777777';
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function toHex([r, g, b]: RGB): string {
  const c = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function hsl([r, g, b]: RGB): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
}

function luminance(hex: string): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = parseHex(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function mix(hex: string, toward: RGB, f: number): string {
  const [r, g, b] = parseHex(hex);
  return toHex([r + (toward[0] - r) * f, g + (toward[1] - g) * f, b + (toward[2] - b) * f]);
}

/** Darken a colour until its HSL lightness is at most `maxL`. */
function capLightness(hex: string, maxL: number): string {
  let out = hex;
  for (let i = 0; i < 12 && hsl(parseHex(out)).l > maxL; i++) out = mix(out, [0, 0, 0], 0.12);
  return out;
}

function normalHex(hex: string): string {
  return toHex(parseHex(hex));
}

/** Pick a light ink (gold or cream) if it reads on the field, else a dark one. */
function inkFor(field: string, prefer: 'gold' | 'cream'): string {
  const first = prefer === 'gold' ? GOLD : CREAM;
  const second = prefer === 'gold' ? CREAM : GOLD;
  if (contrast(field, first) >= 2.3) return first;
  if (contrast(field, second) >= 2.3) return second;
  return DARK_INK;
}

/** Plain colour word for labels. */
function colourWord(hex: string): string {
  const { h, s, l } = hsl(parseHex(hex));
  if (l < 0.18) return 'black';
  if (s < 0.14) return l > 0.75 ? 'white' : 'grey';
  if (l > 0.82) return 'pale';
  if (h < 15 || h >= 345) return 'red';
  if (h < 40) return l < 0.4 ? 'brown' : 'orange';
  if (h < 65) return l < 0.38 ? 'olive' : 'gold';
  if (h < 150) return 'green';
  if (h < 195) return 'teal';
  if (h < 255) return 'blue';
  if (h < 300) return 'purple';
  return 'rose';
}

function inkWord(ink: string): string {
  if (ink === GOLD) return 'gold';
  if (ink === CREAM) return 'cream';
  return 'dark';
}

/** The realm colour read as a heraldic tincture. */
export function realmTincture(hex: string): Tincture {
  const rgb = parseHex(hex);
  const { h, s, l } = hsl(rgb);
  const n = normalHex(hex);
  if (l < 0.2 || (s < 0.12 && l < 0.45))
    return { name: 'sable', hex: l < 0.3 ? n : T_SABLE.hex, kind: 'colour' };
  if (s < 0.15 && l > 0.7) return { ...T_ARGENT };
  if (h >= 35 && h <= 65 && l >= 0.45 && s >= 0.45) {
    return { name: 'or', hex: l >= 0.5 ? n : T_OR.hex, kind: 'metal' };
  }
  const shown = capLightness(n, 0.46);
  let name: TinctureName;
  if (h < 18 || h >= 345) name = 'gules';
  else if (h < 50) name = 'tenné';
  else if (h < 170) name = 'vert';
  else if (h < 255) name = 'azure';
  else if (h < 320) name = 'purpure';
  else name = 'murrey';
  return { name, hex: shown, kind: 'colour' };
}

// ---------------------------------------------------------------------------
// Coats of arms

const DIVISIONS: readonly Division[] = [
  'per_pale',
  'per_fess',
  'per_bend',
  'quarterly',
  'paly',
  'barry',
  'chequy',
];
const ORDINARIES: readonly Ordinary[] = [
  'fess',
  'pale',
  'bend',
  'chevron',
  'cross',
  'saltire',
  'chief',
  'bordure',
];
const CHARGED_ORDINARIES: readonly Ordinary[] = ['fess', 'pale', 'bend', 'cross'];
const FIELD_CHARGES_3: readonly Charge[] = [
  'roundel',
  'annulet',
  'mullet',
  'lozenge',
  'billet',
  'crescent',
  'cross_patee',
];
const FIELD_CHARGES_1: readonly Charge[] = [
  'mullet',
  'cross_patee',
  'lozenge',
  'annulet',
  'crescent',
];
const ORDINARY_CHARGES: readonly Charge[] = ['roundel', 'mullet', 'lozenge', 'annulet', 'billet'];

function tName(t: Tincture): string {
  return t.name.charAt(0).toUpperCase() + t.name.slice(1);
}

const DIVISION_WORDS: Record<Division, string> = {
  per_pale: 'Per pale',
  per_fess: 'Per fess',
  per_bend: 'Per bend',
  quarterly: 'Quarterly',
  paly: 'Paly of six',
  barry: 'Barry of six',
  chequy: 'Chequy',
};

const CHARGE_WORDS: Record<Charge, [string, string]> = {
  roundel: ['roundel', 'roundels'],
  annulet: ['annulet', 'annulets'],
  mullet: ['mullet', 'mullets'],
  lozenge: ['lozenge', 'lozenges'],
  billet: ['billet', 'billets'],
  crescent: ['crescent', 'crescents'],
  cross_patee: ['cross patée', 'crosses patée'],
};

function blazonOf(a: Omit<Arms, 'blazon'>): string {
  const F = tName(a.field);
  if (a.division) return `${DIVISION_WORDS[a.division.kind]} ${F} and ${tName(a.division.second)}`;
  const c = a.charges;
  const o = a.ordinary;
  if (o && c && c.on === 'ordinary') {
    const what =
      c.count === 1 ? `a ${CHARGE_WORDS[c.kind][0]}` : `three ${CHARGE_WORDS[c.kind][1]}`;
    return `${F}, on a ${o.kind} ${tName(o.tincture)} ${what} ${tName(c.tincture)}`;
  }
  if (c) {
    const what =
      c.count === 1 ? `a ${CHARGE_WORDS[c.kind][0]}` : `three ${CHARGE_WORDS[c.kind][1]}`;
    if (o) return `${F}, ${what} within a ${o.kind} ${tName(o.tincture)}`;
    return `${F}, ${what} ${tName(c.tincture)}`;
  }
  if (o) return `${F}, a ${o.kind} ${tName(o.tincture)}`;
  return F;
}

function makeArms(rng: () => number, realmHex: string): Arms {
  const field = realmTincture(realmHex);
  const contrastWith = (t: Tincture, avoid: Tincture | null): Tincture => {
    if (t.kind === 'colour') {
      if (avoid?.kind === 'metal') return avoid.name === 'or' ? { ...T_ARGENT } : { ...T_OR };
      return rng() < 0.62 ? { ...T_OR } : { ...T_ARGENT };
    }
    const choices = COLOURS.filter((x) => x.name !== avoid?.name);
    return { ...pick(rng, choices) };
  };
  const other = contrastWith(field, null);
  const roll = rng();
  let body: Omit<Arms, 'blazon'>;
  if (roll < 0.22) {
    body = {
      field,
      division: { kind: pick(rng, DIVISIONS), second: other },
      ordinary: null,
      charges: null,
    };
  } else if (roll < 0.52) {
    body = {
      field,
      division: null,
      ordinary: { kind: pick(rng, ORDINARIES), tincture: other },
      charges: null,
    };
  } else if (roll < 0.72) {
    const kind = pick(rng, CHARGED_ORDINARIES);
    // Charges on the ordinary must contrast with the ordinary, not the field.
    const onIt = contrastWith(other, field.kind === other.kind ? null : field);
    body = {
      field,
      division: null,
      ordinary: { kind, tincture: other },
      charges: {
        kind: pick(rng, ORDINARY_CHARGES),
        count: kind === 'cross' ? 1 : 3,
        tincture: onIt,
        on: 'ordinary',
      },
    };
  } else {
    const count: 1 | 3 = rng() < 0.45 ? 1 : 3;
    const kind = pick(rng, count === 1 ? FIELD_CHARGES_1 : FIELD_CHARGES_3);
    const bordure = count === 1 && rng() < 0.45;
    body = {
      field,
      division: null,
      ordinary: bordure ? { kind: 'bordure', tincture: other } : null,
      charges: { kind, count, tincture: other, on: 'field' },
    };
  }
  return { ...body, blazon: blazonOf(body) };
}

/**
 * True if the arms obey the rule of tincture: nothing of metal on metal or
 * colour on colour. (A field divided between a metal and a colour is allowed.)
 */
export function obeysTinctureRule(a: Arms): boolean {
  if (a.division) {
    if (a.division.second.kind === a.field.kind) return false;
    return a.ordinary === null && a.charges === null;
  }
  if (a.ordinary && a.ordinary.tincture.kind === a.field.kind) return false;
  if (a.charges) {
    const ground = a.charges.on === 'ordinary' ? a.ordinary?.tincture : a.field;
    if (!ground || a.charges.tincture.kind === ground.kind) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Choosing a system

const LATIN_EARLY_DEVICES = [
  'cross',
  'cross',
  'cross_patee',
  'cross_long',
  'saltire',
  'cross_ringed',
  'star',
] as const;
const CROSS_DEVICES = ['cross_patee', 'cross_stepped', 'cross', 'cross_long'] as const;
const MON_MOTIFS = ['hishi', 'kikko', 'igeta', 'ume', 'rings', 'scales'] as const;
const ROUNDEL_MOTIFS = ['star8', 'star8_open', 'rosette', 'knot', 'star8_ring'] as const;
const SEAL_MOTIFS = ['bi', 'diamond', 'frets', 'coin'] as const;

/** Geometric banner motifs per tradition (textile and design patterns only). */
function bannerFamily(
  input: EmblemInput,
  region: string,
): { motifs: readonly string[]; shape: EmblemShape } {
  const culture = input.culture ?? '';
  const g = groupOf(input) ?? '';
  if (culture === 'polynesian') return { motifs: ['tapa', 'tapa_star'], shape: 'banner' };
  if (culture === 'north_american')
    return { motifs: ['step_fret', 'hatched_lozenge'], shape: 'banner' };
  if (g === 'mesoamerica') return { motifs: ['step_fret', 'stepped_band'], shape: 'banner' };
  if (g === 'andes') return { motifs: ['tocapu', 'stepped_band'], shape: 'banner' };
  switch (region) {
    case 'south_asia':
      return { motifs: ['sun', 'lozenge', 'star8'], shape: 'pennant' };
    case 'southeast_asia':
      return { motifs: ['kawung', 'lozenges', 'tumpal'], shape: 'banner' };
    case 'sub_saharan_africa':
      if (g === 'swahili_southern') return { motifs: ['chevrons', 'lozenges'], shape: 'banner' };
      return { motifs: ['bogolan', 'lozenge', 'chevrons'], shape: 'banner' };
    case 'americas':
      return { motifs: ['step_fret', 'hatched_lozenge'], shape: 'banner' };
    case 'latin_europe':
    case 'eastern_europe':
      return { motifs: ['lozenge', 'bars', 'chevrons'], shape: 'swallowtail' };
    default:
      return { motifs: ['lozenge', 'bars'], shape: 'banner' };
  }
}

const MOTIF_WORDS: Record<string, string> = {
  cross: 'a cross',
  cross_patee: 'a flared cross',
  cross_long: 'a long cross',
  cross_stepped: 'a cross on steps',
  cross_ringed: 'a cross in a ring',
  cross_brackets: 'a cross between four steels',
  saltire: 'a saltire',
  star: 'a star',
  hishi: 'four lozenges',
  kikko: 'a hexagon',
  igeta: 'a well-frame',
  ume: 'five round petals',
  bars: 'two bars',
  rings: 'three linked rings',
  scales: 'three triangles',
  star8: 'an eight-pointed star',
  star8_open: 'an open eight-pointed star',
  rosette: 'an interlaced rosette',
  knot: 'an interlaced knot',
  star8_ring: 'an eight-pointed star in a ring',
  bi: 'a ring',
  diamond: 'a lozenge',
  frets: 'key-fret corners',
  coin: 'a square-holed disc',
  tapa: 'bark-cloth bands',
  tapa_star: 'a bark-cloth star',
  step_fret: 'a stepped fret',
  hatched_lozenge: 'a hatched lozenge',
  stepped_band: 'a stepped band',
  tocapu: 'four woven squares',
  sun: 'a rayed disc',
  lozenge: 'a lozenge',
  lozenges: 'five lozenges',
  kawung: 'four ovals',
  tumpal: 'a row of triangles',
  chevrons: 'chevron bands',
  bogolan: 'zigzags and dots',
};

/** Build the emblem description for a realm in a given year. */
export function emblemSpec(raw: EmblemInput): EmblemSpec {
  const input: EmblemInput = { ...raw, cultureGroup: groupOf(raw) };
  const rng = rngFrom(hashString(`${input.id}:emblem`));
  const variant = Math.floor(rng() * 1000);
  const region = regionOf(input);
  const realm = normalHex(input.color);
  const base = { id: input.id, variant, mark: null, arms: null };
  const culture = input.culture ?? '';

  // Latin Europe: banner before the switch year, coat of arms after.
  if (isLatinRealm(input)) {
    if (input.year >= armsYear(input.id)) {
      const arms = makeArms(rng, realm);
      return {
        ...base,
        system: 'arms',
        shape: 'shield',
        field: arms.field.hex,
        ink:
          arms.division?.second.hex ??
          arms.ordinary?.tincture.hex ??
          arms.charges?.tincture.hex ??
          arms.field.hex,
        motif: 'arms',
        arms,
        label: `Coat of arms: ${arms.blazon}`,
      };
    }
    const motif = pick(rng, LATIN_EARLY_DEVICES);
    const shape = pick(rng, ['gonfanon', 'swallowtail', 'banner'] as const);
    const ink = inkFor(realm, rng() < 0.6 ? 'gold' : 'cream');
    return {
      ...base,
      system: 'latin_banner',
      shape,
      field: realm,
      ink,
      motif,
      label: `Banner: ${colourWord(realm)} with ${MOTIF_WORDS[motif]} in ${inkWord(ink)}`,
    };
  }

  // Japan: mon-style crest.
  if (culture === 'japanese') {
    const motif = pick(rng, MON_MOTIFS);
    const ink = inkFor(realm, 'cream');
    return {
      ...base,
      system: 'mon',
      shape: 'circle',
      field: realm,
      ink,
      motif,
      label: `Crest: ${MOTIF_WORDS[motif]} in a ring, ${inkWord(ink)} on ${colourWord(realm)}`,
    };
  }

  // China, Korea, Vietnam, Tibet: abstract square seal.
  if (SEAL_CULTURES.has(culture) || (culture === '' && input.cultureGroup === 'east_asia')) {
    const motif = pick(rng, SEAL_MOTIFS);
    const ink = inkFor(realm, 'cream');
    return {
      ...base,
      system: 'seal',
      shape: 'square',
      field: realm,
      ink,
      motif,
      label: `Seal: ${MOTIF_WORDS[motif]} in ${inkWord(ink)} on ${colourWord(realm)}`,
    };
  }

  // Steppe peoples and steppe-faith dynasties: tamgha-style mark.
  if (region === 'steppe' || input.religion === 'tengri_steppe') {
    const mark = tamghaPath(rng);
    const ink = inkFor(realm, 'gold');
    return {
      ...base,
      system: 'tamgha',
      shape: 'banner',
      field: realm,
      ink,
      motif: 'tamgha',
      mark,
      label: `Banner: a ${inkWord(ink)} tamgha mark on ${colourWord(realm)}`,
    };
  }

  // Islamic realms: geometric roundel, never text.
  if (isIslam(input.religion)) {
    const motif = pick(rng, ROUNDEL_MOTIFS);
    const ink = inkFor(realm, 'gold');
    return {
      ...base,
      system: 'roundel',
      shape: 'circle',
      field: realm,
      ink,
      motif,
      label: `Roundel: ${MOTIF_WORDS[motif]} in ${inkWord(ink)} on ${colourWord(realm)}`,
    };
  }

  // Eastern and African Christian realms: a cross banner.
  if (isChristian(input.religion)) {
    const greek = culture === 'greek';
    let motif: string = pick(rng, CROSS_DEVICES);
    if (greek) motif = input.year >= 1260 ? 'cross_brackets' : 'cross_stepped';
    const ink = greek ? GOLD : inkFor(realm, 'gold');
    return {
      ...base,
      system: 'cross_banner',
      shape: 'banner',
      field: realm,
      ink,
      motif,
      label: `Banner: ${colourWord(realm)} with ${MOTIF_WORDS[motif]} in ${inkWord(ink)}`,
    };
  }

  // Everyone else: a banner with a geometric motif from regional traditions.
  const fam = bannerFamily(input, region);
  const motif = pick(rng, fam.motifs);
  const ink = inkFor(realm, rng() < 0.5 ? 'gold' : 'cream');
  return {
    ...base,
    system: 'banner',
    shape: fam.shape,
    field: realm,
    ink,
    motif,
    label: `Banner: ${colourWord(realm)} with ${MOTIF_WORDS[motif] ?? 'a device'} in ${inkWord(ink)}`,
  };
}

// ---------------------------------------------------------------------------
// Tamgha grammar: a family mark built from a few bold strokes.

function tamghaPath(rng: () => number): string {
  const bases = [
    'M50 26 V72',
    'M50 72 V50 M50 50 L35 28 M50 50 L65 28',
    'M34 72 V42 Q34 26 50 26 Q66 26 66 42 V72',
    'M35 28 V42 Q35 56 50 56 Q65 56 65 42 V28 M50 56 V72',
    'M50 52 V72 M50 24 A14 14 0 1 1 49.9 24 Z',
    'M32 42 Q50 18 68 42 M50 30 V72',
  ];
  const tops = ['', 'M38 38 H62', 'M38 34 L50 24 L62 34', 'M50 18 V24'];
  const bottoms = ['', 'M38 74 H62', 'M50 72 Q50 80 60 80', 'M40 80 Q50 66 60 80'];
  const sides = ['', 'M50 52 H63', 'M50 60 L38 52'];
  const b = Math.floor(rng() * bases.length);
  let d = bases[b]!;
  // Tops only on marks with a free top end.
  if (b === 0 || b === 5) d += ` ${pick(rng, tops)}`;
  if (b === 4) d += ` ${pick(rng, ['', 'M50 15 V24'])}`;
  if (b !== 2) d += ` ${pick(rng, bottoms)}`;
  if (b === 0 || b === 1) d += ` ${pick(rng, sides)}`;
  return d.replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// SVG drawing

const SHAPE_PATH: Record<EmblemShape, string> = {
  shield: 'M14 9 H86 V46 C86 70 70 84 50 93 C30 84 14 70 14 46 Z',
  banner: 'M22 12 H78 V92 H22 Z',
  swallowtail: 'M22 12 H78 V93 L50 74 L22 93 Z',
  gonfanon: 'M22 12 H78 V78 L68.7 93 L59.3 78 L50 93 L40.7 78 L31.3 93 L22 78 Z',
  pennant: 'M23 12 H77 V68 L50 93 L23 68 Z',
  circle: 'M50 8 A42 42 0 1 1 49.99 8 Z',
  square: 'M10 10 H90 V90 H10 Z',
};

/** Centre of the device area for each shape. */
const SHAPE_CENTRE: Record<EmblemShape, [number, number]> = {
  shield: [50, 46],
  banner: [50, 50],
  swallowtail: [50, 44],
  gonfanon: [50, 44],
  pennant: [50, 44],
  circle: [50, 50],
  square: [50, 50],
};

function n(v: number): string {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
}

function poly(points: Array<[number, number]>, fill: string): string {
  return `<polygon points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}" fill="${fill}"/>`;
}

function rect(x: number, y: number, w: number, h: number, fill: string): string {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"/>`;
}

function circle(cx: number, cy: number, r: number, fill: string): string {
  return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"/>`;
}

function ring(cx: number, cy: number, r: number, w: number, stroke: string): string {
  return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="none" stroke="${stroke}" stroke-width="${n(w)}"/>`;
}

function strokePath(d: string, w: number, stroke: string, join = 'miter'): string {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${n(w)}" stroke-linejoin="${join}" stroke-linecap="${join === 'round' ? 'round' : 'butt'}"/>`;
}

function rotated(content: string, deg: number, cx: number, cy: number): string {
  return `<g transform="rotate(${n(deg)} ${n(cx)} ${n(cy)})">${content}</g>`;
}

function star(
  cx: number,
  cy: number,
  r: number,
  points: number,
  inner: number,
  fill: string,
  rot = 0,
): string {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < points * 2; i++) {
    const a = ((i * 180) / points + rot - 90) * (Math.PI / 180);
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return poly(pts, fill);
}

function lozengeAt(cx: number, cy: number, w: number, h: number, fill: string): string {
  return poly(
    [
      [cx, cy - h / 2],
      [cx + w / 2, cy],
      [cx, cy + h / 2],
      [cx - w / 2, cy],
    ],
    fill,
  );
}

function crossPatee(cx: number, cy: number, r: number, fill: string): string {
  const nn = r * 0.17;
  const e = r * 0.52;
  const arm = poly(
    [
      [cx - nn, cy],
      [cx - e, cy - r],
      [cx + e, cy - r],
      [cx + nn, cy],
    ],
    fill,
  );
  return (
    [0, 90, 180, 270].map((d) => rotated(arm, d, cx, cy)).join('') + circle(cx, cy, nn * 1.2, fill)
  );
}

function crescent(cx: number, cy: number, r: number, fill: string): string {
  // Horns up: outer arc below, inner arc offset upward.
  const x0 = cx - r * 0.95;
  const x1 = cx + r * 0.95;
  const y = cy - r * 0.2;
  return `<path d="M${n(x0)} ${n(y)} A${n(r)} ${n(r)} 0 0 0 ${n(x1)} ${n(y)} A${n(r * 1.05)} ${n(r * 0.9)} 0 0 1 ${n(x0)} ${n(y)} Z" fill="${fill}"/>`;
}

function drawCharge(kind: Charge, cx: number, cy: number, r: number, fill: string): string {
  switch (kind) {
    case 'roundel':
      return circle(cx, cy, r, fill);
    case 'annulet':
      return ring(cx, cy, r * 0.75, r * 0.45, fill);
    case 'mullet':
      return star(cx, cy, r * 1.1, 5, 0.42, fill);
    case 'lozenge':
      return lozengeAt(cx, cy, r * 1.4, r * 2.1, fill);
    case 'billet':
      return rect(cx - r * 0.55, cy - r, r * 1.1, r * 2, fill);
    case 'crescent':
      return crescent(cx, cy, r, fill);
    case 'cross_patee':
      return crossPatee(cx, cy, r, fill);
  }
}

function armsBody(a: Arms): string {
  const out: string[] = [rect(0, 0, 100, 100, a.field.hex)];
  if (a.division) {
    const s = a.division.second.hex;
    switch (a.division.kind) {
      case 'per_pale':
        out.push(rect(50, 0, 50, 100, s));
        break;
      case 'per_fess':
        out.push(rect(0, 46, 100, 54, s));
        break;
      case 'per_bend':
        out.push(
          poly(
            [
              [0, 0],
              [100, 100],
              [0, 100],
            ],
            s,
          ),
        );
        break;
      case 'quarterly':
        out.push(rect(50, 0, 50, 46, s), rect(0, 46, 50, 54, s));
        break;
      case 'paly':
        for (const k of [1, 3, 5]) out.push(rect(14 + k * 12, 0, 12, 100, s));
        break;
      case 'barry':
        for (const k of [1, 3, 5]) out.push(rect(0, 9 + k * 14, 100, 14, s));
        break;
      case 'chequy':
        for (let i = 0; i < 5; i++) {
          for (let j = 0; j < 6; j++)
            if ((i + j) % 2 === 1) out.push(rect(14 + i * 14.4, 9 + j * 14.4, 14.4, 14.4, s));
        }
        break;
    }
    return out.join('');
  }
  const o = a.ordinary;
  if (o) {
    const t = o.tincture.hex;
    switch (o.kind) {
      case 'fess':
        out.push(rect(0, 35, 100, 23, t));
        break;
      case 'pale':
        out.push(rect(38.5, 0, 23, 100, t));
        break;
      case 'bend':
        out.push(
          poly(
            [
              [0, -19],
              [100, 81],
              [100, 111],
              [0, 11],
            ],
            t,
          ),
        );
        break;
      case 'chevron':
        out.push(
          poly(
            [
              [50, 30],
              [100, 80],
              [100, 100],
              [50, 50],
              [0, 100],
              [0, 80],
            ],
            t,
          ),
        );
        break;
      case 'cross':
        out.push(rect(40, 0, 20, 100, t), rect(0, 36, 100, 20, t));
        break;
      case 'saltire':
        out.push(
          rotated(rect(-20, 37, 140, 18, t), 45, 50, 46) +
            rotated(rect(-20, 37, 140, 18, t), -45, 50, 46),
        );
        break;
      case 'chief':
        out.push(rect(0, 0, 100, 32, t));
        break;
      case 'bordure':
        out.push(`<path d="${SHAPE_PATH.shield}" fill="none" stroke="${t}" stroke-width="20"/>`);
        break;
    }
  }
  const c = a.charges;
  if (c) {
    let spots: Array<[number, number, number]>;
    if (c.on === 'ordinary' && o) {
      if (o.kind === 'fess')
        spots = [
          [27, 46.5, 7.5],
          [50, 46.5, 7.5],
          [73, 46.5, 7.5],
        ];
      else if (o.kind === 'pale')
        spots = [
          [50, 23, 7.5],
          [50, 46, 7.5],
          [50, 69, 7.5],
        ];
      else if (o.kind === 'bend')
        spots = [
          [31, 27, 7],
          [50, 46, 7],
          [69, 65, 7],
        ];
      else spots = [[50, 46, 7.5]];
    } else if (c.count === 1) {
      spots = [[50, 47, o ? 18 : 22]];
    } else {
      spots = [
        [33, 30, 11],
        [67, 30, 11],
        [50, 64, 11],
      ];
    }
    const rot = c.on === 'ordinary' && o?.kind === 'bend' ? 45 : 0;
    for (const [x, y, r] of spots) {
      const g = drawCharge(c.kind, x, y, r, c.tincture.hex);
      out.push(rot ? rotated(g, rot, x, y) : g);
    }
  }
  return out.join('');
}

/** Crosses and the Latin early devices. */
function crossDevice(motif: string, cx: number, cy: number, r: number, ink: string): string {
  const w = r * 0.42;
  switch (motif) {
    case 'cross':
      return rect(cx - w / 2, cy - r, w, 2 * r, ink) + rect(cx - r, cy - w / 2, 2 * r, w, ink);
    case 'cross_patee':
      return crossPatee(cx, cy, r, ink);
    case 'cross_long': {
      const top = cy - r * 1.05;
      return (
        rect(cx - w / 2, top, w, r * 2.5, ink) + rect(cx - r * 0.8, cy - r * 0.45, r * 1.6, w, ink)
      );
    }
    case 'saltire':
      return rotated(
        rect(cx - w / 2, cy - r * 1.15, w, r * 2.3, ink) +
          rect(cx - r * 1.15, cy - w / 2, r * 2.3, w, ink),
        45,
        cx,
        cy,
      );
    case 'cross_ringed':
      return (
        ring(cx, cy, r * 0.72, r * 0.2, ink) +
        rect(cx - w * 0.4, cy - r * 1.05, w * 0.8, 2.1 * r, ink) +
        rect(cx - r * 1.05, cy - w * 0.4, 2.1 * r, w * 0.8, ink)
      );
    case 'star':
      return star(cx, cy, r * 1.05, 6, 0.45, ink);
    case 'cross_stepped': {
      const sw = r * 0.34;
      const top = cy - r * 1.1;
      return (
        rect(cx - sw / 2, top, sw, r * 1.9, ink) +
        rect(cx - r * 0.7, cy - r * 0.6, r * 1.4, sw, ink) +
        rect(cx - r * 0.55, cy + r * 0.8, r * 1.1, r * 0.22, ink) +
        rect(cx - r * 0.8, cy + r * 1.02, r * 1.6, r * 0.22, ink) +
        rect(cx - r * 1.05, cy + r * 1.24, r * 2.1, r * 0.22, ink)
      );
    }
    case 'cross_brackets': {
      const t = r * 0.26;
      const parts = [
        rect(cx - t / 2, cy - r * 1.05, t, r * 2.1, ink),
        rect(cx - r * 1.05, cy - t / 2, r * 2.1, t, ink),
      ];
      const q = r * 0.58;
      const br = r * 0.27;
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const x = cx + sx * q;
        const y = cy + sy * q;
        // A steel: an arc opening toward the cross.
        const sweep = sx < 0 ? 0 : 1;
        parts.push(
          `<path d="M${n(x)} ${n(y - br)} A${n(br)} ${n(br)} 0 0 ${sweep} ${n(x)} ${n(y + br)}" fill="none" stroke="${ink}" stroke-width="${n(r * 0.15)}" stroke-linecap="round"/>`,
        );
      }
      return parts.join('');
    }
    default:
      return rect(cx - w / 2, cy - r, w, 2 * r, ink) + rect(cx - r, cy - w / 2, 2 * r, w, ink);
  }
}

function monMotif(motif: string, ink: string, field: string): string {
  const cx = 50;
  const cy = 50;
  const parts: string[] = [ring(cx, cy, 33, 5, ink)];
  switch (motif) {
    case 'hishi':
      for (const [dx, dy] of [
        [0, -11],
        [11, 0],
        [0, 11],
        [-11, 0],
      ] as const)
        parts.push(lozengeAt(cx + dx, cy + dy, 15, 15, ink));
      break;
    case 'kikko': {
      const hex = (r: number) =>
        Array.from({ length: 6 }, (_, i): [number, number] => {
          const a = ((i * 60 - 90) * Math.PI) / 180;
          return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        });
      parts.push(poly(hex(22), ink), poly(hex(16), field), poly(hex(9), ink));
      break;
    }
    case 'igeta':
      parts.push(
        rect(cx - 12, cy - 22, 6, 44, ink),
        rect(cx + 6, cy - 22, 6, 44, ink),
        rect(cx - 22, cy - 12, 44, 6, ink),
        rect(cx - 22, cy + 6, 44, 6, ink),
      );
      break;
    case 'ume':
      for (let i = 0; i < 5; i++) {
        const a = ((i * 72 - 90) * Math.PI) / 180;
        parts.push(circle(cx + 13 * Math.cos(a), cy + 13 * Math.sin(a), 9, ink));
      }
      parts.push(circle(cx, cy, 5, field), circle(cx, cy, 2.5, ink));
      break;
    case 'rings':
      for (let i = 0; i < 3; i++) {
        const a = ((i * 120 - 90) * Math.PI) / 180;
        parts.push(ring(cx + 9 * Math.cos(a), cy + 9 * Math.sin(a), 11, 4, ink));
      }
      break;
    case 'scales':
      parts.push(
        poly(
          [
            [cx, cy - 22],
            [cx + 11, cy - 3],
            [cx - 11, cy - 3],
          ],
          ink,
        ),
        poly(
          [
            [cx - 11, cy],
            [cx, cy + 19],
            [cx - 22, cy + 19],
          ],
          ink,
        ),
        poly(
          [
            [cx + 11, cy],
            [cx + 22, cy + 19],
            [cx, cy + 19],
          ],
          ink,
        ),
      );
      break;
  }
  return parts.join('');
}

function roundelMotif(motif: string, variant: number, ink: string, field: string): string {
  const cx = 50;
  const cy = 50;
  const parts: string[] = [ring(cx, cy, 35, 2.4, ink)];
  // An abstract outer band (never letters): small lozenges, dots, or a plain double ring.
  const band = variant % 3;
  if (band === 2) {
    parts.push(ring(cx, cy, 39, 1.6, ink));
  } else {
    for (let i = 0; i < 16; i++) {
      const a = (i * 22.5 * Math.PI) / 180;
      const x = cx + 38.5 * Math.cos(a);
      const y = cy + 38.5 * Math.sin(a);
      parts.push(
        band === 0
          ? rotated(lozengeAt(x, y, 3, 4.6, ink), i * 22.5 + 90, x, y)
          : circle(x, y, 1.7, ink),
      );
    }
  }
  const sq = (s: number, fill: string, deg: number) =>
    rotated(rect(cx - s / 2, cy - s / 2, s, s, fill), deg, cx, cy);
  switch (motif) {
    case 'star8':
      parts.push(
        sq(36, ink, 0),
        sq(36, ink, 45),
        circle(cx, cy, 7, field),
        circle(cx, cy, 3.5, ink),
      );
      break;
    case 'star8_open':
      parts.push(
        sq(38, ink, 0),
        sq(38, ink, 45),
        sq(28, field, 0),
        sq(28, field, 45),
        star(cx, cy, 12, 8, 0.6, ink, 22.5),
      );
      break;
    case 'rosette':
      for (let i = 0; i < 8; i++) {
        const a = (i * 45 * Math.PI) / 180;
        parts.push(ring(cx + 11 * Math.cos(a), cy + 11 * Math.sin(a), 11, 2.6, ink));
      }
      parts.push(circle(cx, cy, 4, ink));
      break;
    case 'knot':
      parts.push(
        rotated(
          `<rect x="${cx - 16}" y="${cy - 16}" width="32" height="32" fill="none" stroke="${ink}" stroke-width="4"/>`,
          45,
          cx,
          cy,
        ),
        `<rect x="${cx - 16}" y="${cy - 16}" width="32" height="32" fill="none" stroke="${ink}" stroke-width="4"/>`,
        ring(cx, cy, 10, 4, ink),
      );
      break;
    case 'star8_ring':
      parts.push(
        ring(cx, cy, 26, 3, ink),
        star(cx, cy, 22, 8, 0.55, ink),
        circle(cx, cy, 6, field),
      );
      break;
  }
  return parts.join('');
}

function sealMotif(motif: string, ink: string, field: string): string {
  const cx = 50;
  const cy = 50;
  const parts: string[] = [
    `<rect x="17" y="17" width="66" height="66" fill="none" stroke="${ink}" stroke-width="4.5"/>`,
  ];
  switch (motif) {
    case 'bi':
      parts.push(ring(cx, cy, 17, 12, ink), circle(cx, cy, 3.5, ink));
      break;
    case 'diamond':
      parts.push(
        lozengeAt(cx, cy, 44, 44, ink),
        lozengeAt(cx, cy, 28, 28, field),
        circle(cx, cy, 6, ink),
      );
      break;
    case 'frets': {
      // Key-fret hooks in each corner, a disc in the middle.
      const hook = 'M25 39 V25 H39 V34 H31 V30';
      for (const deg of [0, 90, 180, 270])
        parts.push(rotated(strokePath(hook, 4, ink), deg, cx, cy));
      parts.push(circle(cx, cy, 10, ink));
      break;
    }
    case 'coin':
      parts.push(circle(cx, cy, 22, ink), rect(cx - 7.5, cy - 7.5, 15, 15, field));
      break;
  }
  return parts.join('');
}

function bannerMotif(motif: string, shape: EmblemShape, ink: string, field: string): string {
  const [cx, cy] = SHAPE_CENTRE[shape];
  const r = 19;
  const parts: string[] = [];
  switch (motif) {
    case 'sun': {
      parts.push(circle(cx, cy, r * 0.55, ink));
      for (let i = 0; i < 12; i++) {
        const a = (i * 30 * Math.PI) / 180;
        const p = (rr: number, da: number): [number, number] => [
          cx + rr * Math.cos(a + da),
          cy + rr * Math.sin(a + da),
        ];
        parts.push(poly([p(r * 0.68, -0.13), p(r * 1.08, 0), p(r * 0.68, 0.13)], ink));
      }
      parts.push(circle(cx, cy, r * 0.25, field));
      break;
    }
    case 'lozenge':
      parts.push(
        lozengeAt(cx, cy, r * 1.5, r * 2.2, ink),
        lozengeAt(cx, cy, r * 0.8, r * 1.2, field),
        lozengeAt(cx, cy, r * 0.32, r * 0.48, ink),
      );
      break;
    case 'lozenges':
      for (const [dx, dy] of [
        [0, 0],
        [-12, -12],
        [12, -12],
        [-12, 12],
        [12, 12],
      ] as const)
        parts.push(lozengeAt(cx + dx, cy + dy, 11, 14, ink));
      break;
    case 'star8':
      parts.push(
        rotated(rect(cx - 13, cy - 13, 26, 26, ink), 0, cx, cy),
        rotated(rect(cx - 13, cy - 13, 26, 26, ink), 45, cx, cy),
        circle(cx, cy, 5, field),
      );
      break;
    case 'kawung':
      for (const deg of [45, 135, 225, 315]) {
        parts.push(
          rotated(
            `<ellipse cx="${cx}" cy="${n(cy - 10)}" rx="6.5" ry="10" fill="${ink}"/>`,
            deg,
            cx,
            cy,
          ),
        );
      }
      parts.push(circle(cx, cy, 2.6, ink));
      break;
    case 'tumpal':
      // A row of tall triangles along the lower border and a lozenge above.
      for (let i = 0; i < 4; i++) {
        const x = 22 + i * 14;
        parts.push(
          poly(
            [
              [x, 92],
              [x + 7, 62],
              [x + 14, 92],
            ],
            ink,
          ),
        );
      }
      parts.push(lozengeAt(cx, 36, 22, 30, ink), lozengeAt(cx, 36, 9, 13, field));
      break;
    case 'chevrons':
      for (const y of [30, 46, 62])
        parts.push(
          strokePath(`M22 ${y + 10} L36 ${y} L50 ${y + 10} L64 ${y} L78 ${y + 10}`, 5, ink),
        );
      break;
    case 'bogolan':
      parts.push(
        strokePath('M22 34 L29 26 L36 34 L43 26 L50 34 L57 26 L64 34 L71 26 L78 34', 4, ink),
      );
      for (let i = 0; i < 5; i++) parts.push(circle(28 + i * 11, 48, 3, ink));
      parts.push(
        strokePath('M22 70 L29 62 L36 70 L43 62 L50 70 L57 62 L64 70 L71 62 L78 70', 4, ink),
      );
      parts.push(rect(22, 80, 56, 3, ink));
      break;
    case 'step_fret': {
      // Stepped fret: a solid staircase joined to a square spiral.
      const s = 4.2;
      const ox = cx - 5 * s;
      const oy = cy - 5 * s;
      const P = (pts: Array<[number, number]>) =>
        pts.map(([x, y]): [number, number] => [ox + x * s, oy + y * s]);
      const stairs = P([
        [0, 10],
        [0, 7.6],
        [2.2, 7.6],
        [2.2, 5.2],
        [4.6, 5.2],
        [4.6, 10],
      ]);
      const spiral = P([
        [3.8, 5.2],
        [3.8, 0.8],
        [9.2, 0.8],
        [9.2, 7.2],
        [6.6, 7.2],
        [6.6, 3.6],
      ]);
      parts.push(
        poly(stairs, ink),
        strokePath(`M${spiral.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L')}`, s * 1.5, ink),
        rect(22, 84, 56, 3.5, ink),
        rect(22, 17, 56, 3, ink),
      );
      break;
    }
    case 'stepped_band':
      parts.push(
        strokePath('M22 60 H30 V52 H38 V44 H46 V36 H54 V44 H62 V52 H70 V60 H78', 5, ink),
        strokePath('M22 76 H30 V70 H38 V64 H46 V58 H54 V64 H62 V70 H70 V76 H78', 3, ink),
        rect(22, 22, 56, 4, ink),
      );
      break;
    case 'tocapu': {
      const s = 17;
      const x0 = cx - s - 1;
      const y0 = cy - s - 1;
      const cells: Array<[number, number]> = [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ];
      cells.forEach(([i, j], k) => {
        const x = x0 + i * (s + 2);
        const y = y0 + j * (s + 2);
        parts.push(rect(x, y, s, s, ink));
        if (k === 0)
          parts.push(
            poly(
              [
                [x + 3, y + s - 3],
                [x + s - 3, y + 3],
                [x + s - 3, y + s - 3],
              ],
              field,
            ),
          );
        if (k === 1) parts.push(circle(x + s / 2, y + s / 2, 4, field));
        if (k === 2)
          parts.push(
            rect(x + 3, y + 3, s / 2 - 3, s / 2 - 3, field),
            rect(x + s / 2, y + s / 2, s / 2 - 3, s / 2 - 3, field),
          );
        if (k === 3) parts.push(lozengeAt(x + s / 2, y + s / 2, s - 6, s - 6, field));
      });
      break;
    }
    case 'hatched_lozenge': {
      parts.push(
        lozengeAt(cx, cy, r * 1.8, r * 2.3, ink),
        lozengeAt(cx, cy, r * 1.4, r * 1.8, field),
      );
      const hatch: string[] = [];
      for (let k = -3; k <= 3; k++)
        hatch.push(`M${n(cx + k * 4 - 12)} ${n(cy + 14)} L${n(cx + k * 4 + 12)} ${n(cy - 14)}`);
      parts.push(
        `<clipPath id="hl"><polygon points="${n(cx)},${n(cy - r * 0.9)} ${n(cx + r * 0.7)},${n(cy)} ${n(cx)},${n(cy + r * 0.9)} ${n(cx - r * 0.7)},${n(cy)}"/></clipPath>`,
      );
      parts.push(`<g clip-path="url(#hl)">${strokePath(hatch.join(' '), 1.6, ink)}</g>`);
      break;
    }
    case 'tapa':
      for (const y of [20, 76]) {
        for (let i = 0; i < 7; i++)
          parts.push(
            poly(
              [
                [22 + i * 8, y + 8],
                [26 + i * 8, y],
                [30 + i * 8, y + 8],
              ],
              ink,
            ),
          );
      }
      parts.push(rect(22, 31, 56, 2.5, ink), rect(22, 71, 56, 2.5, ink));
      parts.push(lozengeAt(cx, 52, 24, 28, ink), lozengeAt(cx, 52, 12, 14, field));
      break;
    case 'tapa_star':
      for (const deg of [0, 90, 180, 270]) {
        parts.push(
          rotated(
            poly(
              [
                [cx - 6, cy - 4],
                [cx, cy - 24],
                [cx + 6, cy - 4],
              ],
              ink,
            ),
            deg,
            cx,
            cy,
          ),
        );
      }
      parts.push(rect(22, 18, 56, 3, ink), rect(22, 84, 56, 3, ink), circle(cx, cy, 3.5, ink));
      break;
    case 'bars':
      parts.push(rect(22, cy - 14, 56, 9, ink), rect(22, cy + 5, 56, 9, ink));
      break;
    default:
      parts.push(lozengeAt(cx, cy, r * 1.4, r * 2, ink));
  }
  return parts.join('');
}

function safeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** The drawing inside the outline, before clipping. */
function body(spec: EmblemSpec): string {
  const { field, ink, motif } = spec;
  const [cx, cy] = SHAPE_CENTRE[spec.shape];
  switch (spec.system) {
    case 'arms':
      return spec.arms ? armsBody(spec.arms) : rect(0, 0, 100, 100, field);
    case 'latin_banner':
      return rect(0, 0, 100, 100, field) + crossDevice(motif, cx, cy, 19, ink);
    case 'cross_banner':
      return (
        rect(0, 0, 100, 100, field) +
        `<path d="M27 17 H73 V87 H27 Z" fill="none" stroke="${ink}" stroke-width="2.4"/>` +
        crossDevice(motif, cx, cy - 2, 18, ink)
      );
    case 'tamgha':
      return rect(0, 0, 100, 100, field) + strokePath(spec.mark ?? '', 7, ink, 'round');
    case 'mon':
      return rect(0, 0, 100, 100, field) + monMotif(motif, ink, field);
    case 'roundel':
      return rect(0, 0, 100, 100, field) + roundelMotif(motif, spec.variant, ink, field);
    case 'seal':
      return rect(0, 0, 100, 100, field) + sealMotif(motif, ink, field);
    case 'banner':
      return rect(0, 0, 100, 100, field) + bannerMotif(motif, spec.shape, ink, field);
  }
}

const HANGING: ReadonlySet<EmblemShape> = new Set(['banner', 'swallowtail', 'gonfanon', 'pennant']);

/**
 * A complete standalone SVG for an emblem. `size` is the pixel size; outlines
 * are thickened at small sizes so the emblem still reads at 24 px.
 */
export function emblemSvg(spec: EmblemSpec, size = 96): string {
  const px = Math.max(8, Math.round(size));
  const unit = 100 / px;
  const goldW = unit * (px <= 40 ? 1 : 1.4);
  const darkW = goldW + unit * (px <= 40 ? 1.4 : 2.2);
  const d = SHAPE_PATH[spec.shape];
  const cid = `em-${safeId(spec.id)}-${spec.system}-${spec.motif}-${spec.variant}-${px}`.replace(
    /_/g,
    '-',
  );
  let inner = body(spec);
  // Local clip ids (hatched lozenge) must be unique per emblem as well.
  inner = inner.replace(/id="hl"/g, `id="${cid}-hl"`).replace(/url\(#hl\)/g, `url(#${cid}-hl)`);
  const rod = HANGING.has(spec.shape)
    ? `<rect x="15" y="6.5" width="70" height="5" rx="2.5" fill="${FRAME_GOLD}" stroke="${FRAME_DARK}" stroke-width="${n(unit * 0.9)}"/>`
    : '';
  const title = escapeXml(spec.label);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 100 100" role="img" aria-label="${title}">` +
    `<title>${title}</title>` +
    `<defs><clipPath id="${cid}"><path d="${d}"/></clipPath></defs>` +
    `<path d="${d}" fill="none" stroke="${FRAME_DARK}" stroke-width="${n(darkW)}" stroke-linejoin="round"/>` +
    `<g clip-path="url(#${cid})">${inner}</g>` +
    `<path d="${d}" fill="none" stroke="${FRAME_GOLD}" stroke-width="${n(goldW)}" stroke-linejoin="round"/>` +
    rod +
    `</svg>`
  );
}
