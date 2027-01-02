/**
 * Settlements on the 3D map (Phase 10): small towns built from simple shapes, in the architecture
 * of their culture group, coloured by their regional culture, growing with their size. The main
 * religious building follows the town's faith; capitals have a palace or keep; walls, harbours
 * and the realm's banner show; famous places have their own landmarks (landmarks.ts).
 * Everything is original and generated in code.
 */
import * as THREE from 'three';
import type { Marker, SettlementLook } from '@anno/render';
import { ship, shipKindFor } from './ships.ts';
import { groundAt, heightAt, type HeightField } from './heights.ts';
import { groundColorAt, softGroundColorAt } from './groundColour.ts';
import {
  box,
  cone,
  cyl,
  dome,
  eaveRoof,
  gable,
  hip,
  mergeParts,
  ONION,
  part,
  PRANG,
  SHIKHARA,
  STUPA,
  type RGB,
  cloth,
} from './geometry.ts';
import { riverAt } from './landform.ts';
import { named, S, slot } from './surfaces.ts';
import { RADIUS, TOWN_SCALE } from './townSize.ts';
import { Pen } from './pen.ts';
import { plainer } from './plainer.ts';
import { TownPlan, type Pt } from './townPlan.ts';
import { historyShows, landmarksOf, landmarkYears, wonderFirm, wonderSide } from './landmarks.ts';
import { bedded, PATH, treesOf } from './monuments/ground.ts';
import { MONUMENT_MODELS, monumentParts } from './monuments/index.ts';
import {
  C,
  church,
  domed,
  gompa,
  hall,
  mosque,
  nagara,
  pagoda,
  precinct,
  put,
  templeCourt,
  vimana,
  type Hill,
} from './landmarkKits.ts';
import {
  drawFields,
  drawGround,
  drawGrove,
  drawHarbour,
  drawHouse,
  drawPalm,
  drawPath,
  drawStreets,
  drawTrees,
  drawWalls,
  drawYards,
  familyOf,
  type FieldKind,
} from './townBuild.ts';

type Parts = THREE.BufferGeometry[];

/** Architecture families (one or more per culture group). */
export type Style =
  | 'latin'
  | 'norse'
  | 'slavic'
  | 'byzantine'
  | 'islamic'
  | 'persian'
  | 'steppe'
  | 'sahel'
  | 'nubian'
  | 'ethiopian'
  | 'swahili'
  | 'bantu'
  | 'indian'
  | 'dravidian'
  | 'chinese'
  | 'japanese'
  | 'tibetan'
  | 'seasia'
  | 'meso'
  | 'andes'
  | 'mound'
  | 'pueblo'
  | 'amazonian'
  | 'polynesian'
  | 'aboriginal';

export interface Pal {
  wall: RGB;
  wall2: RGB;
  roof: RGB;
  roof2: RGB;
  stone: RGB;
  wood: RGB;
  dome: RGB;
  accent: RGB;
  ground: RGB;
}

const P = (
  wall: RGB,
  wall2: RGB,
  roof: RGB,
  roof2: RGB,
  stone: RGB,
  wood: RGB,
  domeC: RGB,
  accent: RGB,
  ground: RGB,
): Pal => ({
  // Each slot carries its photographed surface (Phase 14a; see townSurfaces.ts).
  wall: slot('wall', wall),
  wall2: slot('wall', wall2),
  roof: slot('roof', roof),
  roof2: slot('roof', roof2),
  stone: slot('stone', stone),
  wood: slot('wood', wood),
  dome: slot('dome', domeC),
  accent,
  ground,
});

// Colours (sRGB 0–255). Shared tones first.
const LIME: RGB = named([236, 230, 214], S.plaster);
const CREAM: RGB = named([222, 210, 182], S.plaster);
const OCHRE: RGB = named([200, 174, 132], S.plaster);
const MUD: RGB = named([176, 134, 96], S.mud);
const MUD_LIGHT: RGB = named([200, 168, 128], S.mud);
const TERRACOTTA: RGB = named([142, 100, 78], S.tiles);
const SLATE: RGB = named([86, 92, 104], S.slate);
const THATCH: RGB = named([152, 132, 96], S.thatch);
const THATCH_DARK: RGB = named([122, 104, 76], S.thatch);
const TURF: RGB = named([92, 110, 64], S.none);
const LOG: RGB = named([112, 78, 48], S.planks);
const DARK_WOOD: RGB = named([70, 48, 32], S.planks);
const GREY_STONE: RGB = named([150, 146, 138], S.stone);
const SANDSTONE: RGB = named([196, 168, 130], S.stone);
const RED_SANDSTONE: RGB = named([172, 116, 92], S.stone);
const BRICK: RGB = named([158, 116, 92], S.brick);
const LEAD: RGB = [120, 128, 136];
const GOLD: RGB = [194, 160, 84];
const TURQUOISE: RGB = [80, 142, 146];
const GREEN_TILE: RGB = named([70, 120, 90], S.tiles);
const GREY_TILE: RGB = named([104, 110, 116], S.tiles);
const RED_LACQUER: RGB = [164, 44, 36];
const FELT: RGB = [226, 218, 196];
const DIRT: RGB = [130, 112, 84];
const PAVING: RGB = named([150, 140, 122], S.stone);
const SAND: RGB = [206, 186, 140];

/** Each regional culture: its architecture family and palette. */
const CULTURE: Record<string, { style: Style; pal: Pal }> = {
  frankish: {
    style: 'latin',
    pal: P(LIME, CREAM, SLATE, TERRACOTTA, GREY_STONE, DARK_WOOD, LEAD, [40, 60, 140], DIRT),
  },
  german: {
    style: 'latin',
    pal: P(
      CREAM,
      [232, 220, 196],
      TERRACOTTA,
      [126, 90, 72],
      GREY_STONE,
      DARK_WOOD,
      [70, 120, 100],
      [180, 40, 40],
      DIRT,
    ),
  },
  italian: {
    style: 'latin',
    pal: P(
      OCHRE,
      [214, 182, 140],
      TERRACOTTA,
      [154, 112, 86],
      [200, 186, 160],
      LOG,
      TERRACOTTA,
      [120, 30, 40],
      PAVING,
    ),
  },
  iberian: {
    style: 'latin',
    pal: P(
      LIME,
      CREAM,
      TERRACOTTA,
      [160, 118, 90],
      SANDSTONE,
      LOG,
      TERRACOTTA,
      [160, 120, 30],
      SAND,
    ),
  },
  english: {
    style: 'latin',
    pal: P(CREAM, [210, 196, 170], THATCH, SLATE, GREY_STONE, DARK_WOOD, LEAD, [170, 30, 40], DIRT),
  },
  norse: {
    style: 'norse',
    pal: P(
      DARK_WOOD,
      LOG,
      TURF,
      THATCH_DARK,
      GREY_STONE,
      DARK_WOOD,
      DARK_WOOD,
      [170, 40, 30],
      DIRT,
    ),
  },
  gaelic: {
    style: 'norse',
    pal: P(GREY_STONE, [170, 164, 150], THATCH, TURF, GREY_STONE, LOG, SLATE, [40, 110, 60], DIRT),
  },
  brythonic: {
    style: 'norse',
    pal: P([176, 170, 158], GREY_STONE, THATCH, SLATE, GREY_STONE, LOG, SLATE, [180, 30, 30], DIRT),
  },
  west_slavic: {
    style: 'slavic',
    pal: P(
      LOG,
      CREAM,
      TERRACOTTA,
      [120, 84, 50],
      GREY_STONE,
      LOG,
      [70, 120, 90],
      [190, 40, 40],
      DIRT,
    ),
  },
  east_slavic: {
    style: 'slavic',
    pal: P(LOG, LIME, [110, 80, 52], [70, 110, 80], LIME, LOG, GOLD, [50, 90, 160], DIRT),
  },
  south_slavic: {
    style: 'byzantine',
    pal: P(
      CREAM,
      [196, 176, 140],
      TERRACOTTA,
      TERRACOTTA,
      GREY_STONE,
      LOG,
      BRICK,
      [180, 40, 40],
      DIRT,
    ),
  },
  magyar: {
    style: 'slavic',
    pal: P(LIME, CREAM, THATCH, TERRACOTTA, GREY_STONE, LOG, LEAD, [180, 40, 40], DIRT),
  },
  finnic: {
    style: 'slavic',
    pal: P(
      DARK_WOOD,
      LOG,
      [96, 74, 50],
      TURF,
      GREY_STONE,
      DARK_WOOD,
      DARK_WOOD,
      [40, 80, 150],
      DIRT,
    ),
  },
  baltic: {
    style: 'slavic',
    pal: P(LOG, [150, 120, 84], THATCH, THATCH_DARK, GREY_STONE, LOG, LOG, [140, 50, 40], DIRT),
  },
  greek: {
    style: 'byzantine',
    pal: P(
      CREAM,
      LIME,
      TERRACOTTA,
      [160, 118, 90],
      [196, 182, 160],
      LOG,
      BRICK,
      [120, 40, 120],
      PAVING,
    ),
  },
  caucasian: {
    style: 'byzantine',
    pal: P(
      [196, 150, 130],
      [176, 150, 120],
      [150, 104, 84],
      TERRACOTTA,
      [184, 140, 120],
      LOG,
      [176, 120, 100],
      [120, 40, 40],
      DIRT,
    ),
  },
  andalusi: {
    style: 'islamic',
    pal: P(LIME, CREAM, TERRACOTTA, TERRACOTTA, SANDSTONE, LOG, GREEN_TILE, [40, 110, 70], SAND),
  },
  berber: {
    style: 'islamic',
    pal: P(MUD_LIGHT, MUD, MUD, TERRACOTTA, MUD, LOG, MUD_LIGHT, [40, 110, 70], SAND),
  },
  arab: {
    style: 'islamic',
    pal: P(
      LIME,
      SANDSTONE,
      SANDSTONE,
      TERRACOTTA,
      SANDSTONE,
      LOG,
      [220, 210, 190],
      [40, 120, 70],
      SAND,
    ),
  },
  persian: {
    style: 'persian',
    pal: P(
      MUD_LIGHT,
      SANDSTONE,
      MUD_LIGHT,
      TURQUOISE,
      SANDSTONE,
      LOG,
      TURQUOISE,
      [30, 70, 150],
      SAND,
    ),
  },
  turko_persian: {
    style: 'persian',
    pal: P(
      BRICK,
      MUD_LIGHT,
      MUD_LIGHT,
      [40, 90, 170],
      BRICK,
      LOG,
      [40, 90, 170],
      [40, 120, 160],
      SAND,
    ),
  },
  kurdish: {
    style: 'persian',
    pal: P(
      GREY_STONE,
      [168, 150, 120],
      [140, 120, 96],
      TURQUOISE,
      GREY_STONE,
      LOG,
      LEAD,
      [200, 160, 40],
      DIRT,
    ),
  },
  turkic_steppe: {
    style: 'steppe',
    pal: P(
      FELT,
      [196, 180, 150],
      FELT,
      [160, 60, 50],
      MUD_LIGHT,
      LOG,
      [200, 160, 60],
      [40, 90, 160],
      [170, 160, 112],
    ),
  },
  mongolic: {
    style: 'steppe',
    pal: P(
      FELT,
      [214, 206, 186],
      [200, 190, 170],
      RED_LACQUER,
      BRICK,
      LOG,
      GREY_TILE,
      [160, 40, 40],
      [168, 158, 110],
    ),
  },
  mande: {
    style: 'sahel',
    pal: P(MUD, MUD_LIGHT, MUD, THATCH, MUD, LOG, MUD, [220, 190, 60], [196, 150, 100]),
  },
  central_sudanic: {
    style: 'sahel',
    pal: P(MUD_LIGHT, MUD, THATCH, MUD, MUD, LOG, MUD_LIGHT, [40, 110, 70], [200, 160, 110]),
  },
  songhai: {
    style: 'sahel',
    pal: P([186, 136, 90], MUD_LIGHT, MUD, THATCH, MUD, LOG, MUD, [40, 110, 70], [204, 166, 116]),
  },
  yoruba: {
    style: 'sahel',
    pal: P(
      named([158, 118, 94], S.mud),
      named([172, 132, 106], S.mud),
      THATCH,
      THATCH_DARK,
      MUD,
      LOG,
      MUD,
      [40, 60, 140],
      [146, 110, 84],
    ),
  },
  nubian: {
    style: 'nubian',
    pal: P(LIME, MUD_LIGHT, LIME, MUD_LIGHT, SANDSTONE, LOG, LIME, [150, 40, 40], SAND),
  },
  ethiopian: {
    style: 'ethiopian',
    pal: P(
      MUD_LIGHT,
      GREY_STONE,
      THATCH,
      THATCH_DARK,
      [150, 110, 90],
      LOG,
      GREY_STONE,
      [200, 160, 40],
      DIRT,
    ),
  },
  swahili: {
    style: 'swahili',
    pal: P(
      [230, 226, 214],
      [204, 196, 180],
      [210, 204, 190],
      THATCH,
      [214, 206, 190],
      LOG,
      LIME,
      [40, 110, 70],
      SAND,
    ),
  },
  southern_bantu: {
    style: 'bantu',
    pal: P(
      MUD_LIGHT,
      MUD,
      THATCH,
      THATCH_DARK,
      [170, 160, 140],
      LOG,
      GREY_STONE,
      [180, 120, 40],
      DIRT,
    ),
  },
  north_indian: {
    style: 'indian',
    pal: P(
      CREAM,
      OCHRE,
      CREAM,
      RED_SANDSTONE,
      RED_SANDSTONE,
      LOG,
      RED_SANDSTONE,
      [220, 120, 30],
      DIRT,
    ),
  },
  dravidian: {
    style: 'dravidian',
    pal: P(
      CREAM,
      [214, 180, 120],
      TERRACOTTA,
      THATCH_DARK,
      [206, 176, 130],
      LOG,
      GOLD,
      [180, 60, 60],
      DIRT,
    ),
  },
  chinese: {
    style: 'chinese',
    pal: P(
      [206, 200, 190],
      [150, 146, 140],
      GREY_TILE,
      THATCH_DARK,
      GREY_STONE,
      RED_LACQUER,
      GREY_TILE,
      RED_LACQUER,
      PAVING,
    ),
  },
  korean: {
    style: 'chinese',
    pal: P(
      [226, 220, 206],
      [170, 160, 140],
      [80, 84, 88],
      [70, 120, 100],
      GREY_STONE,
      [150, 60, 46],
      [80, 84, 88],
      [60, 120, 100],
      PAVING,
    ),
  },
  vietic: {
    style: 'chinese',
    pal: P(
      CREAM,
      MUD_LIGHT,
      TERRACOTTA,
      [130, 90, 60],
      GREY_STONE,
      RED_LACQUER,
      TERRACOTTA,
      [190, 40, 40],
      DIRT,
    ),
  },
  japanese: {
    style: 'japanese',
    pal: P(
      [236, 232, 220],
      DARK_WOOD,
      [66, 70, 76],
      THATCH,
      GREY_STONE,
      DARK_WOOD,
      [66, 70, 76],
      RED_LACQUER,
      DIRT,
    ),
  },
  tibetan: {
    style: 'tibetan',
    pal: P(
      [238, 236, 228],
      [140, 40, 36],
      [140, 40, 36],
      GOLD,
      GREY_STONE,
      DARK_WOOD,
      GOLD,
      [150, 40, 40],
      [140, 128, 104],
    ),
  },
  mainland_sea: {
    style: 'seasia',
    pal: P(
      LOG,
      [150, 120, 84],
      THATCH,
      [120, 84, 56],
      [150, 140, 118],
      LOG,
      [150, 140, 118],
      [200, 160, 40],
      DIRT,
    ),
  },
  malay_javanese: {
    style: 'seasia',
    pal: P(
      LOG,
      [140, 110, 76],
      THATCH_DARK,
      [110, 70, 48],
      [98, 96, 92],
      LOG,
      [98, 96, 92],
      [180, 40, 40],
      DIRT,
    ),
  },
  maya: {
    style: 'meso',
    pal: P(
      LIME,
      [214, 204, 180],
      THATCH,
      [176, 52, 44],
      [226, 220, 204],
      LOG,
      [176, 52, 44],
      [40, 130, 120],
      [190, 176, 140],
    ),
  },
  central_mexican: {
    style: 'meso',
    pal: P(
      CREAM,
      GREY_STONE,
      THATCH,
      [60, 100, 150],
      [170, 164, 150],
      LOG,
      [60, 100, 150],
      [180, 50, 40],
      [170, 156, 124],
    ),
  },
  andes: {
    style: 'andes',
    pal: P(
      GREY_STONE,
      [160, 150, 136],
      THATCH,
      MUD_LIGHT,
      [150, 144, 132],
      LOG,
      GREY_STONE,
      [200, 160, 40],
      [150, 132, 104],
    ),
  },
  north_american: {
    style: 'mound',
    pal: P(
      MUD_LIGHT,
      LOG,
      THATCH,
      THATCH_DARK,
      [150, 120, 84],
      LOG,
      MUD,
      [170, 50, 40],
      [120, 104, 72],
    ),
  },
  caribbean_amazonian: {
    style: 'amazonian',
    pal: P(LOG, THATCH, THATCH, THATCH_DARK, MUD, LOG, THATCH, [200, 120, 40], [150, 120, 84]),
  },
  polynesian: {
    style: 'polynesian',
    pal: P(LOG, THATCH, THATCH, THATCH_DARK, [96, 92, 88], DARK_WOOD, THATCH, [170, 50, 40], SAND),
  },
};
/** Group defaults for any culture not listed above (and for the culture groups themselves). */
const GROUP_DEFAULT: Record<string, string> = {
  latin_west: 'frankish',
  norse_gaelic: 'norse',
  slavic_carpathian: 'west_slavic',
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
  mesoamerica: 'maya',
  andes: 'andes',
  americas_oceania: 'north_american',
};

function cultureOf(look: SettlementLook, col: number, row: number): { style: Style; pal: Pal } {
  const c = CULTURE[look.culture] ?? CULTURE[GROUP_DEFAULT[look.group] ?? 'frankish']!;
  // The American Southwest builds in stone and adobe great houses (Chaco and its outliers).
  const lon = col / 4 - 180;
  const lat = 72 - row / 4;
  if (c.style === 'mound' && lon > -114 && lon < -103 && lat > 31 && lat < 39)
    return { ...c, style: 'pueblo' };
  // Australia (no regional culture of its own): bark and timber shelters.
  if (look.culture === 'americas_oceania' && lon > 112 && lon < 155 && lat < -10)
    return { ...c, style: 'aboriginal' };
  return c;
}

function rng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** The terrace under a great building on a slope. */
const TERRACE: RGB = [158, 146, 124];
/** Monuments stand a little larger than life, to be seen from afar (owner, 28 December 2026). */
const MONUMENT_SCALE = 1.25;
/** Pieces of a monument smaller than this (town units) are drawn only from near. */
const MONUMENT_FINE = 0.016;
// ---------------------------------------------------------------------------------------------
// Religious buildings, by faith and culture

/**
 * The town's main house of worship, `s` its size (1: a good-sized town's). Most come from the
 * landmark kits (Phase 18c), in the manner of the region; the rest are simpler shapes.
 */
function worship(look: SettlementLook, style: Style, pal: Pal, s: number, culture: string): Parts {
  return (
    worshipKit(look, style, pal, s, culture) ??
    scaled(plainWorship(look, style, pal, 1, culture), 0.72 * s)
  );
}

function scaled(parts: Parts, k: number): Parts {
  return put(parts, 0, 0, 0, 0, k);
}

function worshipKit(
  look: SettlementLook,
  style: Style,
  pal: Pal,
  s: number,
  culture: string,
): Parts | null {
  const rel = look.religion;
  const big = s > 0.95;
  if (rel === 'latin_christianity' || (rel === 'judaism' && style === 'latin')) {
    if (style === 'norse' || (style === 'slavic' && !big)) {
      const wood = culture === 'gaelic' || culture === 'brythonic' ? pal.stone : pal.wood;
      const out = church({
        L: 0.074 * s,
        W: 0.036 * s,
        H: 0.024 * s,
        towers: 'none',
        wall: wood,
        roof: pal.roof2,
      });
      if (culture === 'gaelic')
        // A round tower beside the church.
        out.push(
          part(cyl(0.0052 * s, 0.0068 * s, 0.07 * s, 10), GREY_STONE, [0.02 * s, 0, 0.03 * s]),
          part(cone(0.0062 * s, 0.011 * s, 10), GREY_STONE, [0.02 * s, 0.07 * s, 0.03 * s]),
        );
      else
        out.push(
          part(box(0.013 * s, 0.043 * s, 0.013 * s), wood, [0.04 * s, 0, 0]),
          part(hip(0.0145 * s, 0.0145 * s, 0.014 * s), pal.roof2, [0.04 * s, 0.043 * s, 0]),
        );
      return out;
    }
    const south = culture === 'italian' || culture === 'iberian';
    return church({
      L: 0.105 * s,
      W: 0.046 * s,
      H: 0.031 * s,
      wall: pal.stone,
      roof: culture === 'english' ? C.lead : culture === 'frankish' ? SLATE : pal.roof2,
      towers:
        culture === 'italian'
          ? 'apart'
          : big && culture === 'german'
            ? 'west2'
            : big && culture === 'english'
              ? 'cross'
              : 'front',
      spire: culture === 'english' || culture === 'iberian' ? 'flat' : 'cone',
      transept: big && !south,
    });
  }
  if (
    rel === 'eastern_orthodox' ||
    rel === 'church_of_the_east' ||
    (rel === 'miaphysite' && culture !== 'ethiopian')
  ) {
    const cauc = culture === 'caucasian';
    return domed({
      W: 0.056 * s,
      H: (cauc ? 0.042 : 0.034) * s,
      wall:
        style === 'slavic'
          ? big
            ? LIME
            : LOG
          : culture === 'nubian'
            ? pal.wall
            : cauc
              ? pal.stone
              : BRICK,
      dome:
        style === 'slavic'
          ? big
            ? pal.dome
            : LOG
          : cauc
            ? pal.stone
            : culture === 'nubian'
              ? pal.wall
              : C.tile,
      domes: style === 'slavic' && big ? 5 : 1,
      onion: style === 'slavic',
      cone: cauc,
    });
  }
  if (rel === 'sunni_islam' || rel === 'shia_islam' || rel === 'ibadi_islam') {
    if (style === 'sahel' || style === 'swahili' || style === 'seasia' || style === 'steppe')
      return null;
    const west = culture === 'andalusi' || culture === 'berber';
    const east = style === 'persian';
    const plain = rel === 'ibadi_islam';
    const minar = west ? ('square' as const) : east ? ('ringed' as const) : ('round' as const);
    return mosque({
      W: 0.094 * s,
      D: 0.082 * s,
      H: 0.018 * s,
      wall: pal.wall2,
      roof: culture === 'andalusi' ? pal.roof : culture === 'berber' ? GREEN_TILE : pal.roof,
      dome: east && big ? TURQUOISE : pal.wall,
      ridges: west ? 5 : 0,
      domes: west ? 0 : 1,
      iwan: east && big,
      minarets: plain ? [] : [{ x: 0.42, z: 0.44, h: (big ? 0.085 : 0.066) * s, kind: minar }],
    });
  }
  if (rel === 'hinduism' || rel === 'jainism') {
    if (style === 'indian') return nagara(0.098 * s, pal.stone, big ? 2 : 1, big);
    if (style === 'dravidian')
      return big ? templeCourt(0.088 * s, 0.075 * s, pal.stone, 1) : vimana(0.07 * s, pal.stone);
    return null;
  }
  if (rel === 'buddhism' && style === 'tibetan') return gompa(0.062 * s, 0.042 * s, big ? 2 : 1);
  if ((style === 'chinese' || style === 'japanese') && big) {
    const korean = culture === 'korean';
    return [
      ...hall(0.066 * s, 0.032 * s, {
        roof: pal.roof,
        terraces: 1,
        double: s > 1.15,
        wood: pal.wood,
      }),
      ...put(
        pagoda({
          h: 0.1 * s,
          tiers: style === 'japanese' ? 3 : korean ? 5 : 7,
          sides: style === 'japanese' || korean ? 4 : 8,
          w: 0.026 * s,
          wall: style === 'japanese' ? DARK_WOOD : korean ? GREY_STONE : BRICK,
          roof: pal.roof,
          eave: style === 'japanese' ? 1.95 : 1.4,
          taper: 0.3,
        }),
        0.056 * s,
        0,
        0.004,
      ),
    ];
  }
  return null;
}

function plainWorship(
  look: SettlementLook,
  style: Style,
  pal: Pal,
  s: number,
  culture: string,
): Parts {
  const out: Parts = [];
  const rel = look.religion;
  const k = s; // scale with town size
  const christianWest = rel === 'latin_christianity' || rel === 'reformed_church';
  if (christianWest || (rel === 'judaism' && style === 'latin')) {
    // Cathedral or parish church: nave, roof, west tower (Italy: a free-standing campanile).
    const L = 0.16 * k;
    const W = 0.06 * k;
    const H = 0.07 * k;
    out.push(part(box(L, H, W), pal.stone, [0, 0, 0]));
    out.push(
      part(
        gable(L, W * 1.1, H * 0.6),
        culture === 'english' || culture === 'frankish' ? SLATE : pal.roof2,
        [0, H, 0],
      ),
    );
    if (culture === 'italian') {
      out.push(part(box(W * 0.6, H * 2.6, W * 0.6), pal.stone, [L * 0.35, 0, W * 0.9]));
      out.push(part(hip(W * 0.65, W * 0.65, H * 0.5), pal.roof, [L * 0.35, H * 2.6, W * 0.9]));
    } else {
      out.push(part(box(W * 0.8, H * 2, W * 0.8), pal.stone, [-L * 0.55, 0, 0]));
      if (
        culture === 'english' ||
        culture === 'iberian' ||
        culture === 'brythonic' ||
        culture === 'gaelic'
      )
        out.push(part(box(W * 0.84, H * 0.1, W * 0.84), pal.stone, [-L * 0.55, H * 2, 0]));
      else
        out.push(
          part(cone(W * 0.55, H * 1.6, 8), culture === 'frankish' ? SLATE : pal.dome, [
            -L * 0.55,
            H * 2,
            0,
          ]),
        );
    }
    if (culture === 'gaelic' || culture === 'brythonic') {
      // An Irish round tower beside the church.
      out.push(part(cyl(W * 0.22, W * 0.26, H * 2.8, 10), GREY_STONE, [L * 0.4, 0, W * 1.2]));
      out.push(part(cone(W * 0.27, H * 0.5, 10), GREY_STONE, [L * 0.4, H * 2.8, W * 1.2]));
    }
    return out;
  }
  if (rel === 'eastern_orthodox' || rel === 'church_of_the_east') {
    const W = 0.09 * k;
    const H = 0.06 * k;
    out.push(part(box(W, H, W), pal.wall2 === LOG ? LIME : pal.stone, [0, 0, 0]));
    out.push(part(cyl(W * 0.22, W * 0.22, H * 0.6, 12), pal.stone, [0, H, 0]));
    if (style === 'slavic') {
      // Onion domes: one great dome and four small ones.
      out.push(part(ONION, pal.dome, [0, H * 1.6, 0], 0, [W * 0.26, W * 0.4, W * 0.26]));
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        out.push(
          part(cyl(W * 0.1, W * 0.1, H * 0.5, 10), pal.stone, [dx * W * 0.32, H, dz * W * 0.32]),
        );
        out.push(
          part(ONION, pal.dome, [dx * W * 0.32, H * 1.5, dz * W * 0.32], 0, [
            W * 0.13,
            W * 0.2,
            W * 0.13,
          ]),
        );
      }
    } else {
      out.push(part(dome(W * 0.24), pal.dome, [0, H * 1.6, 0]));
      out.push(part(gable(W * 1.02, W * 0.5, H * 0.35), pal.roof, [0, H, 0]));
    }
    return out;
  }
  if (rel === 'miaphysite') {
    if (culture === 'ethiopian') {
      // A rock-hewn church: a cross cut down into the ground.
      const W = 0.1 * k;
      out.push(part(box(W, 0.012, W * 0.36), [150, 110, 90], [0, 0.002, 0]));
      out.push(part(box(W * 0.36, 0.012, W), [150, 110, 90], [0, 0.002, 0]));
      out.push(part(box(W * 0.6, 0.03 * k, W * 0.6), pal.stone, [W * 0.9, 0, 0]));
      out.push(part(cone(W * 0.18, 0.12 * k, 4), pal.stone, [-W * 0.9, 0, W * 0.4]));
      return out;
    }
    const W = 0.085 * k;
    const H = 0.06 * k;
    out.push(part(box(W, H, W * 0.75), pal.stone, [0, 0, 0]));
    out.push(part(gable(W, W * 0.8, H * 0.35), pal.roof, [0, H, 0]));
    out.push(part(cyl(W * 0.22, W * 0.22, H * 0.55, 8), pal.stone, [0, H, 0]));
    out.push(
      part(cone(W * 0.26, H * 0.6, 8), culture === 'nubian' ? LIME : pal.dome, [0, H * 1.55, 0]),
    );
    return out;
  }
  if (rel === 'sunni_islam' || rel === 'shia_islam' || rel === 'ibadi_islam') {
    const W = 0.1 * k;
    const H = 0.045 * k;
    if (style === 'sahel' || culture === 'songhai' || culture === 'mande') {
      // A mud-brick mosque: battered walls, conical pinnacles and protruding palm beams.
      out.push(part(cyl(W * 0.62, W * 0.72, H * 1.4, 4), pal.wall, [0, 0, 0], Math.PI / 4));
      for (let i = 0; i < 3; i++) {
        out.push(
          part(box(W * 0.22, H * 2.6, W * 0.22), pal.wall, [-W * 0.4, 0, (i - 1) * W * 0.35]),
        );
        out.push(
          part(cone(W * 0.12, H * 0.6, 6), pal.wall, [-W * 0.4, H * 2.6, (i - 1) * W * 0.35]),
        );
      }
      for (let i = 0; i < 6; i++)
        out.push(
          part(box(W * 0.25, W * 0.02, W * 0.02), pal.wood, [
            -W * 0.48,
            H * (0.6 + i * 0.32),
            ((i % 3) - 1) * W * 0.35,
          ]),
        );
      return out;
    }
    if (style === 'swahili') {
      out.push(part(box(W, H, W * 0.8), pal.wall, [0, 0, 0]));
      out.push(part(dome(W * 0.12, 8), pal.wall, [-W * 0.2, H, 0]));
      out.push(part(dome(W * 0.12, 8), pal.wall, [W * 0.2, H, 0]));
      // A pillar tomb.
      out.push(part(cyl(W * 0.07, W * 0.09, H * 2.4, 8), pal.wall, [W * 0.8, 0, W * 0.5]));
      return out;
    }
    out.push(part(box(W, H, W * 0.85), pal.wall, [0, 0, 0]));
    const square =
      culture === 'andalusi' ||
      culture === 'berber' ||
      (style === 'islamic' && look.group === 'arab_andalusi' && culture !== 'arab');
    out.push(part(cyl(W * 0.25, W * 0.25, H * 0.4, 12), pal.wall, [0, H, 0]));
    out.push(part(dome(W * 0.28), pal.dome, [0, H * 1.4, 0]));
    if (style === 'persian') {
      // A tall portal (iwan) and slender round minarets.
      out.push(part(box(W * 0.45, H * 1.9, W * 0.18), pal.wall, [0, 0, W * 0.5]));
      out.push(part(box(W * 0.24, H * 1.4, W * 0.05), pal.dome, [0, 0, W * 0.6]));
      for (const sx of [-1, 1]) {
        out.push(part(cyl(W * 0.06, W * 0.08, H * 4, 10), pal.wall, [sx * W * 0.3, 0, W * 0.55]));
        out.push(part(cone(W * 0.07, H * 0.5, 10), pal.dome, [sx * W * 0.3, H * 4, W * 0.55]));
      }
    } else if (square) {
      // The square minaret of al-Andalus and the Maghrib.
      out.push(part(box(W * 0.24, H * 3.6, W * 0.24), pal.wall2, [W * 0.6, 0, W * 0.3]));
      out.push(part(box(W * 0.13, H * 0.6, W * 0.13), pal.wall2, [W * 0.6, H * 3.6, W * 0.3]));
      out.push(part(dome(W * 0.07, 8), pal.dome, [W * 0.6, H * 4.2, W * 0.3]));
    } else {
      out.push(part(cyl(W * 0.07, W * 0.09, H * 3.8, 10), pal.wall, [W * 0.62, 0, W * 0.35]));
      out.push(
        part(cyl(W * 0.11, W * 0.11, H * 0.12, 10), pal.wall2, [W * 0.62, H * 3.2, W * 0.35]),
      );
      out.push(part(cone(W * 0.08, H * 0.6, 10), pal.dome, [W * 0.62, H * 3.8, W * 0.35]));
    }
    return out;
  }
  if (rel === 'zoroastrianism') {
    // A fire temple (chahar taq): four piers carrying a dome.
    const W = 0.07 * k;
    const H = 0.05 * k;
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      out.push(part(box(W * 0.3, H, W * 0.3), pal.stone, [dx * W * 0.35, 0, dz * W * 0.35]));
    out.push(part(box(W, H * 0.25, W), pal.stone, [0, H, 0]));
    out.push(part(dome(W * 0.45), pal.wall, [0, H * 1.25, 0]));
    return out;
  }
  if (rel === 'hinduism' || rel === 'jainism') {
    if (style === 'seasia') {
      // A temple-mountain: stepped terraces and five corn-cob towers.
      const W = 0.16 * k;
      for (let i = 0; i < 3; i++)
        out.push(
          part(box(W * (1 - i * 0.25), 0.02 * k, W * (1 - i * 0.25)), pal.stone, [
            0,
            i * 0.02 * k,
            0,
          ]),
        );
      out.push(part(PRANG, pal.stone, [0, 0.06 * k, 0], 0, [W * 0.13, W * 0.4, W * 0.13]));
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const)
        out.push(
          part(PRANG, pal.stone, [dx * W * 0.28, 0.04 * k, dz * W * 0.28], 0, [
            W * 0.08,
            W * 0.25,
            W * 0.08,
          ]),
        );
      return out;
    }
    if (style === 'dravidian') {
      // A vimana of stacked tiers, and a gateway tower (gopuram).
      const W = 0.1 * k;
      out.push(part(box(W, 0.03 * k, W), pal.stone, [0, 0, 0]));
      for (let i = 0; i < 4; i++)
        out.push(
          part(
            box(W * (0.8 - i * 0.16), 0.025 * k, W * (0.8 - i * 0.16)),
            i % 2 ? pal.wall2 : pal.stone,
            [0, 0.03 * k + i * 0.025 * k, 0],
          ),
        );
      out.push(part(dome(W * 0.14, 8), pal.dome, [0, 0.13 * k, 0]));
      out.push(part(cyl(W * 0.2, W * 0.42, 0.14 * k, 4), pal.roof2, [W * 1.1, 0, 0], Math.PI / 4));
      return out;
    }
    // North Indian: a shikhara on a platform with a porch.
    const W = 0.09 * k;
    out.push(part(box(W * 1.4, 0.02 * k, W * 1.4), pal.stone, [0, 0, 0]));
    out.push(part(box(W * 0.9, 0.04 * k, W * 0.9), pal.stone, [0, 0.02 * k, 0]));
    out.push(part(SHIKHARA, pal.stone, [0, 0.06 * k, 0], 0, [W * 0.45, W * 1.0, W * 0.45]));
    out.push(part(box(W * 0.5, 0.035 * k, W * 0.5), pal.stone, [W * 0.75, 0.02 * k, 0]));
    out.push(part(hip(W * 0.5, W * 0.5, 0.03 * k), pal.stone, [W * 0.75, 0.055 * k, 0]));
    return out;
  }
  if (rel === 'buddhism' || rel === 'chinese_religion' || rel === 'shinto_buddhist') {
    if (
      style === 'chinese' ||
      style === 'japanese' ||
      look.group === 'steppe' ||
      culture === 'korean' ||
      culture === 'vietic'
    ) {
      // A pagoda beside a hall.
      const W = 0.05 * k;
      const tiers = style === 'japanese' ? 5 : 7;
      for (let i = 0; i < tiers; i++) {
        const sc = 1 - i * 0.07;
        out.push(
          part(box(W * sc, 0.018 * k, W * sc), style === 'japanese' ? DARK_WOOD : pal.wall, [
            W * 1.2,
            i * 0.026 * k,
            0,
          ]),
        );
        out.push(
          part(eaveRoof(W * sc * 1.5, W * sc * 1.5, 0.01 * k), pal.roof, [
            W * 1.2,
            i * 0.026 * k + 0.018 * k,
            0,
          ]),
        );
      }
      out.push(part(cyl(0.002 * k, 0.003 * k, 0.04 * k, 6), GOLD, [W * 1.2, tiers * 0.026 * k, 0]));
      out.push(
        part(box(W * 1.6, 0.035 * k, W), style === 'japanese' ? LIME : pal.accent, [
          -W * 0.6,
          0,
          0,
        ]),
      );
      out.push(part(eaveRoof(W * 2.1, W * 1.4, 0.03 * k), pal.roof, [-W * 0.6, 0.035 * k, 0]));
      if (rel === 'shinto_buddhist') {
        // A torii gate.
        out.push(part(box(0.003 * k, 0.04 * k, 0.003 * k), RED_LACQUER, [0, 0, W * 1.4]));
        out.push(part(box(0.003 * k, 0.04 * k, 0.003 * k), RED_LACQUER, [W * 0.8, 0, W * 1.4]));
        out.push(
          part(box(W * 1.1, 0.004 * k, 0.005 * k), RED_LACQUER, [W * 0.4, 0.04 * k, W * 1.4]),
        );
      }
      return out;
    }
    if (style === 'tibetan') {
      // A monastery: white terraced blocks with a red top and a golden roof, and a chorten.
      const W = 0.1 * k;
      out.push(part(box(W * 1.4, 0.05 * k, W), pal.wall, [0, 0, 0]));
      out.push(part(box(W * 0.9, 0.04 * k, W * 0.7), pal.wall2, [0, 0.05 * k, 0]));
      out.push(part(hip(W * 0.5, W * 0.4, 0.02 * k), pal.dome, [0, 0.09 * k, 0]));
      out.push(part(STUPA, LIME, [W * 1.0, 0, W * 0.6], 0, [W * 0.18, W * 0.3, W * 0.18]));
      return out;
    }
    // A stupa (South and Southeast Asia, Central Asia).
    const W = 0.08 * k;
    out.push(part(box(W * 1.3, 0.015 * k, W * 1.3), pal.stone, [0, 0, 0]));
    out.push(
      part(STUPA, style === 'seasia' ? GOLD : LIME, [0, 0.015 * k, 0], 0, [
        W * 0.55,
        W * 0.8,
        W * 0.55,
      ]),
    );
    return out;
  }
  if (rel === 'mesoamerican_religion') {
    // A stepped pyramid crowned by a temple, and a ballcourt in bigger towns.
    const W = 0.15 * k;
    const steps = culture === 'maya' ? 5 : 4;
    for (let i = 0; i < steps; i++)
      out.push(
        part(
          box(W * (1 - i * 0.17), 0.022 * k * (culture === 'maya' ? 1.3 : 1), W * (1 - i * 0.17)),
          pal.stone,
          [0, i * 0.022 * k * (culture === 'maya' ? 1.3 : 1), 0],
        ),
      );
    const top = steps * 0.022 * k * (culture === 'maya' ? 1.3 : 1);
    out.push(part(box(W * 0.12, top, W * 0.06), pal.wall2, [0, 0, W * 0.5]));
    out.push(part(box(W * 0.26, 0.035 * k, W * 0.22), pal.roof2, [0, top, 0]));
    out.push(part(box(W * 0.3, 0.01 * k, W * 0.26), pal.stone, [0, top + 0.035 * k, 0]));
    if (look.tier >= 3) {
      out.push(part(box(W * 0.12, 0.02 * k, W * 0.6), pal.stone, [W * 0.9, 0, 0]));
      out.push(part(box(W * 0.12, 0.02 * k, W * 0.6), pal.stone, [W * 1.15, 0, 0]));
    }
    return out;
  }
  if (rel === 'andean_religion') {
    // A broad terraced platform with a sunken court and a stone gateway.
    const W = 0.18 * k;
    for (let i = 0; i < 3; i++)
      out.push(
        part(box(W * (1 - i * 0.22), 0.018 * k, W * (1 - i * 0.22)), pal.stone, [
          0,
          i * 0.018 * k,
          0,
        ]),
      );
    out.push(part(box(W * 0.2, 0.012 * k, W * 0.2), [96, 88, 76], [0, 0.054 * k, 0]));
    out.push(part(box(0.008 * k, 0.04 * k, 0.008 * k), pal.stone, [W * 0.6, 0, -0.012 * k]));
    out.push(part(box(0.008 * k, 0.04 * k, 0.008 * k), pal.stone, [W * 0.6, 0, 0.012 * k]));
    out.push(part(box(0.01 * k, 0.008 * k, 0.034 * k), pal.stone, [W * 0.6, 0.04 * k, 0]));
    return out;
  }
  if (rel === 'north_american_traditions') {
    if (style === 'pueblo') {
      // A great house in a D shape, with round kivas.
      const W = 0.16 * k;
      for (let i = 0; i < 3; i++)
        out.push(
          part(box(W * (1 - i * 0.25), 0.025 * k, W * 0.25), pal.wall, [
            0,
            i * 0.025 * k,
            -W * 0.3 + i * 0.03 * k,
          ]),
        );
      out.push(part(cyl(W * 0.1, W * 0.1, 0.01 * k, 12), [110, 90, 70], [W * 0.2, 0, W * 0.15]));
      out.push(part(cyl(W * 0.08, W * 0.08, 0.01 * k, 12), [110, 90, 70], [-W * 0.2, 0, W * 0.2]));
      return out;
    }
    // A platform mound with a temple on top.
    const W = 0.18 * k;
    out.push(part(cyl(W * 0.42, W * 0.6, 0.06 * k, 4), [120, 100, 64], [0, 0, 0], Math.PI / 4));
    out.push(part(box(W * 0.3, 0.03 * k, W * 0.25), pal.wall, [0, 0.06 * k, 0]));
    out.push(part(hip(W * 0.36, W * 0.3, 0.04 * k), pal.roof, [0, 0.09 * k, 0]));
    return out;
  }
  if (rel === 'polynesian_oceanic') {
    // A marae: a stone platform (ahu) on a cleared court.
    const W = 0.14 * k;
    out.push(part(box(W, 0.004 * k, W * 0.7), [180, 168, 140], [0, 0, 0]));
    out.push(part(box(W * 0.8, 0.025 * k, W * 0.15), pal.stone, [0, 0, -W * 0.3]));
    for (let i = 0; i < 4; i++)
      out.push(
        part(box(0.006 * k, 0.03 * k, 0.006 * k), pal.stone, [
          (i - 1.5) * W * 0.2,
          0.025 * k,
          -W * 0.3,
        ]),
      );
    return out;
  }
  if (rel === 'tengri_steppe') {
    // A great felt tent and an ovoo cairn.
    const W = 0.07 * k;
    out.push(part(cyl(W * 0.6, W * 0.6, W * 0.45, 14), FELT, [0, 0, 0]));
    out.push(part(cone(W * 0.62, W * 0.35, 14), pal.roof2, [0, W * 0.45, 0]));
    out.push(part(cone(W * 0.25, W * 0.4, 7), GREY_STONE, [W * 1.0, 0, W * 0.4]));
    return out;
  }
  if (
    rel === 'norse_traditional' ||
    rel === 'slavic_baltic_traditions' ||
    rel === 'uralic_traditions'
  ) {
    // A great hall and a ring of carved posts.
    const W = 0.12 * k;
    out.push(part(box(W * 1.4, 0.04 * k, W * 0.5), DARK_WOOD, [0, 0, 0]));
    out.push(
      part(gable(W * 1.42, W * 0.62, 0.05 * k), rel === 'norse_traditional' ? TURF : THATCH, [
        0,
        0.04 * k,
        0,
      ]),
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      out.push(
        part(cyl(0.004 * k, 0.005 * k, 0.05 * k, 5), LOG, [
          W * 1.2 + Math.cos(a) * W * 0.3,
          0,
          Math.sin(a) * W * 0.3,
        ]),
      );
    }
    return out;
  }
  if (rel === 'west_african_traditional' || rel === 'bantu_traditions') {
    if (style === 'bantu') {
      // A royal enclosure of curved dry-stone walls with a conical tower.
      const W = 0.16 * k;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 1.7;
        out.push(
          part(
            box(W * 0.2, 0.03 * k, W * 0.05),
            pal.stone,
            [Math.cos(a) * W * 0.55, 0, Math.sin(a) * W * 0.55],
            -a + Math.PI / 2,
          ),
        );
      }
      out.push(part(cyl(W * 0.06, W * 0.1, 0.08 * k, 10), pal.stone, [W * 0.1, 0, W * 0.1]));
      return out;
    }
    // A palace compound with a shrine house and a sacred tree.
    const W = 0.12 * k;
    out.push(part(box(W, 0.035 * k, W * 0.8), pal.wall, [0, 0, 0]));
    out.push(part(hip(W * 1.1, W * 0.9, 0.04 * k), pal.roof, [0, 0.035 * k, 0]));
    out.push(part(cyl(0.006 * k, 0.01 * k, 0.07 * k, 6), LOG, [W * 0.9, 0, W * 0.3]));
    out.push(
      part(
        new THREE.IcosahedronGeometry(0.045 * k, 0),
        [60, 104, 48],
        [W * 0.9, 0.08 * k, W * 0.3],
      ),
    );
    return out;
  }
  if (rel === 'south_american_lowland_traditions' || rel === 'aboriginal_traditions') {
    // A great round house (maloca) or a meeting ground.
    const W = 0.12 * k;
    out.push(part(cyl(W * 0.5, W * 0.5, 0.03 * k, 14), pal.wall, [0, 0, 0]));
    out.push(part(cone(W * 0.56, 0.09 * k, 14), pal.roof, [0, 0.03 * k, 0]));
    return out;
  }
  if (rel === 'judaism') {
    const W = 0.07 * k;
    out.push(part(box(W, 0.045 * k, W * 0.7), pal.wall, [0, 0, 0]));
    out.push(part(hip(W, W * 0.7, 0.025 * k), pal.roof, [0, 0.045 * k, 0]));
    return out;
  }
  // Any other faith: a modest hall.
  out.push(part(box(0.07 * k, 0.04 * k, 0.05 * k), pal.wall, [0, 0, 0]));
  out.push(part(gable(0.07 * k, 0.055 * k, 0.03 * k), pal.roof, [0, 0.04 * k, 0]));
  return out;
}

// ---------------------------------------------------------------------------------------------
// Palaces, keeps and walls

function seat(style: Style, pal: Pal, s: number, castle: boolean): Parts {
  const out: Parts = [];
  const k = s;
  switch (style) {
    case 'byzantine': {
      if (!castle) {
        // Halls round a court, a domed throne room and a gallery.
        const W = 0.09 * k;
        out.push(...precinct(W * 1.1, W, 0.014 * k, pal.stone, 0.004));
        out.push(part(box(W * 0.95, 0.024 * k, W * 0.26), pal.wall, [0, 0, -W * 0.3]));
        out.push(part(gable(W * 0.97, W * 0.3, 0.01 * k), pal.roof, [0, 0.024 * k, -W * 0.3]));
        for (const s of [1, -1]) {
          out.push(part(box(W * 0.2, 0.018 * k, W * 0.55), pal.wall2, [s * W * 0.36, 0, W * 0.12]));
          out.push(
            part(
              gable(W * 0.57, W * 0.24, 0.008 * k),
              pal.roof,
              [s * W * 0.36, 0.018 * k, W * 0.12],
              Math.PI / 2,
            ),
          );
        }
        out.push(part(cyl(W * 0.13, W * 0.13, 0.034 * k, 8), pal.stone, [0, 0, -W * 0.24]));
        out.push(part(dome(W * 0.14, 14), C.lead, [0, 0.034 * k, -W * 0.24]));
        break;
      }
      return seat('latin', pal, s, castle);
    }
    case 'latin':
    case 'norse':
    case 'slavic': {
      const stone = style === 'norse' && !castle ? DARK_WOOD : pal.stone;
      const cap = style === 'slavic' ? pal.roof2 : pal.roof;
      if (castle) {
        // A keep in its own ring of walls with round corner towers.
        const W = 0.092 * k;
        const H = 0.024 * k;
        out.push(...precinct(W, W, H, stone, 0.006));
        for (const [dx, dz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ] as const) {
          out.push(
            part(cyl(W * 0.1, W * 0.115, H * 1.5, 10), stone, [dx * W * 0.5, 0, dz * W * 0.5]),
          );
          out.push(part(cone(W * 0.125, H * 0.75, 10), cap, [dx * W * 0.5, H * 1.5, dz * W * 0.5]));
        }
        out.push(part(box(W * 0.36, H * 2.5, W * 0.32), stone, [-W * 0.12, 0, -W * 0.14]));
        out.push(part(box(W * 0.4, H * 0.16, W * 0.36), stone, [-W * 0.12, H * 2.5, -W * 0.14]));
        out.push(part(box(W * 0.4, H * 0.7, W * 0.2), pal.wall, [W * 0.2, 0, W * 0.26]));
        out.push(part(gable(W * 0.42, W * 0.24, H * 0.5), cap, [W * 0.2, H * 0.7, W * 0.26]));
        break;
      }
      // A great hall with its tower and yard.
      const W = 0.076 * k;
      const H = 0.026 * k;
      out.push(...precinct(W * 1.2, W, H * 0.42, stone, 0.004));
      out.push(part(box(W * 0.95, H, W * 0.34), stone, [0, 0, -W * 0.24]));
      out.push(part(gable(W * 0.98, W * 0.4, H * 0.75), cap, [0, H, -W * 0.24]));
      out.push(part(box(W * 0.24, H * 2, W * 0.24), stone, [W * 0.42, 0, -W * 0.22]));
      out.push(part(hip(W * 0.28, W * 0.28, H * 0.85), cap, [W * 0.42, H * 2, -W * 0.22]));
      out.push(part(box(W * 0.24, H * 0.6, W * 0.5), pal.wall, [-W * 0.42, 0, W * 0.16]));
      out.push(
        part(gable(W * 0.52, W * 0.28, H * 0.42), cap, [-W * 0.42, H * 0.6, W * 0.16], Math.PI / 2),
      );
      break;
    }
    case 'islamic':
    case 'persian':
    case 'sahel':
    case 'nubian':
    case 'swahili':
    case 'indian':
    case 'dravidian': {
      // A walled palace: a domed hall across the back of its court, rooms down the sides; a
      // castle has a stout corner tower as well.
      const W = 0.096 * k;
      const h = 0.021 * k;
      out.push(...precinct(W, W, h * 0.82, pal.wall2, 0.005));
      out.push(part(box(W * 0.9, h, W * 0.26), pal.wall, [0, 0, -W * 0.34]));
      out.push(part(box(W * 0.3, h * 1.45, W * 0.3), pal.wall, [0, 0, -W * 0.32]));
      out.push(part(box(W * 0.13, h * 0.95, 0.0016), [58, 48, 42], [0, 0, -W * 0.169]));
      if (style !== 'sahel')
        out.push(part(dome(W * 0.125, 14), pal.dome, [0, h * 1.45, -W * 0.32]));
      for (const s of [1, -1])
        out.push(part(box(W * 0.16, h * 0.72, W * 0.6), pal.wall, [s * W * 0.4, 0, W * 0.1]));
      out.push(part(box(W * 0.16, 0.0024, W * 0.3), WATER, [0, 0, W * 0.12]));
      if (castle)
        out.push(
          part(
            cyl(W * 0.15, W * 0.19, 0.062 * k, 4),
            pal.wall2,
            [W * 0.42, 0, W * 0.42],
            Math.PI / 4,
          ),
        );
      break;
    }
    case 'chinese':
    case 'japanese':
    case 'tibetan': {
      // A palace hall on a raised terrace (or a stepped fortress for Tibet).
      const W = 0.086 * k;
      if (style === 'tibetan') {
        for (let i = 0; i < 3; i++)
          out.push(
            part(box(W * (1.2 - i * 0.3), 0.035 * k, W * 0.6), i === 2 ? pal.wall2 : pal.wall, [
              0,
              i * 0.035 * k,
              -i * 0.01 * k,
            ]),
          );
        break;
      }
      out.push(part(box(W * 1.2, 0.015 * k, W * 0.8), GREY_STONE, [0, 0, 0]));
      out.push(part(box(W, 0.035 * k, W * 0.55), pal.wood, [0, 0.015 * k, 0]));
      out.push(part(eaveRoof(W * 1.35, W * 0.85, 0.035 * k), pal.roof, [0, 0.05 * k, 0]));
      if (castle && style === 'japanese') {
        out.push(part(box(W * 0.5, 0.03 * k, W * 0.4), LIME, [0, 0.085 * k, 0]));
        out.push(part(eaveRoof(W * 0.7, W * 0.55, 0.025 * k), pal.roof, [0, 0.115 * k, 0]));
      }
      break;
    }
    case 'steppe': {
      // The ruler's great tent with banners.
      const W = 0.08 * k;
      out.push(part(cyl(W * 0.6, W * 0.6, W * 0.5, 14), FELT, [0, 0, 0]));
      out.push(part(cone(W * 0.62, W * 0.4, 14), pal.roof2, [0, W * 0.5, 0]));
      break;
    }
    case 'seasia':
    case 'polynesian':
    case 'amazonian':
    case 'ethiopian':
    case 'bantu':
    case 'aboriginal': {
      // A large timber hall with a high roof.
      const W = 0.1 * k;
      out.push(part(box(W, 0.035 * k, W * 0.6), pal.wood, [0, 0, 0]));
      out.push(part(gable(W * 1.15, W * 0.8, 0.07 * k), pal.roof, [0, 0.035 * k, 0]));
      break;
    }
    case 'meso':
    case 'andes':
    case 'mound':
    case 'pueblo': {
      // A palace on a low platform.
      const W = 0.12 * k;
      out.push(part(box(W, 0.02 * k, W * 0.8), pal.stone, [0, 0, 0]));
      out.push(part(box(W * 0.8, 0.03 * k, W * 0.6), pal.wall, [0, 0.02 * k, 0]));
      out.push(
        part(
          style === 'andes' || style === 'mound'
            ? hip(W * 0.85, W * 0.65, 0.035 * k)
            : box(W * 0.82, 0.006 * k, W * 0.62),
          pal.roof,
          [0, 0.05 * k, 0],
        ),
      );
      break;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------
// Phase 10b: what the town has built, and each culture's own details around it

const FIELD: Record<string, FieldKind> = {
  chinese: 'paddy',
  japanese: 'paddy',
  korean: 'paddy',
  vietic: 'paddy',
  mainland_sea: 'paddy',
  malay_javanese: 'paddy',
  dravidian: 'paddy',
  andes: 'terrace',
  tibetan: 'terrace',
  arab: 'oasis',
  berber: 'oasis',
  persian: 'oasis',
  turko_persian: 'oasis',
  nubian: 'oasis',
  mande: 'millet',
  central_sudanic: 'millet',
  songhai: 'millet',
  yoruba: 'millet',
  ethiopian: 'millet',
  swahili: 'millet',
  southern_bantu: 'millet',
  central_mexican: 'chinampa',
  maya: 'milpa',
  north_american: 'milpa',
  caribbean_amazonian: 'milpa',
  polynesian: 'taro',
  turkic_steppe: 'herd',
  mongolic: 'herd',
};
const GREEN_FIELD: RGB = [110, 142, 62];
const WATER: RGB = [80, 112, 122];
const AWNINGS: RGB[] = [
  [200, 60, 50],
  [230, 180, 60],
  [60, 110, 170],
  [80, 150, 80],
  [170, 80, 150],
];

const animal = (c: RGB, x: number, y: number, z: number, rot: number, k = 1): Parts => [
  part(box(0.016 * k, 0.008 * k, 0.007 * k), c, [x, y + 0.006 * k, z], rot),
  part(
    box(0.006 * k, 0.006 * k, 0.005 * k),
    c,
    [x + Math.cos(rot) * 0.01 * k, y + 0.01 * k, z - Math.sin(rot) * 0.01 * k],
    rot,
  ),
];

const VINE: Set<string> = new Set([
  'italian',
  'frankish',
  'iberian',
  'greek',
  'andalusi',
  'caucasian',
]);
const OLIVE: Set<string> = new Set(['greek', 'andalusi', 'italian', 'arab', 'iberian']);
const PALMS: Set<string> = new Set([
  'arab',
  'berber',
  'persian',
  'turko_persian',
  'nubian',
  'songhai',
  'central_sudanic',
  'swahili',
]);
const HAY: Set<string> = new Set([
  'frankish',
  'german',
  'english',
  'west_slavic',
  'magyar',
  'east_slavic',
  'baltic',
]);
const BAOBAB: Set<string> = new Set([
  'mande',
  'central_sudanic',
  'songhai',
  'swahili',
  'southern_bantu',
  'yoruba',
]);

/** Fields, market, roads, yards, mines, schools, building work and the culture's own details. */
function details(
  look: SettlementLook,
  style: Style,
  culture: string,
  pal: Pal,
  R: number,
  r: () => number,
  gy: (dx: number, dz: number) => number,
  seaDir: number,
  wet: (dx: number, dz: number) => boolean,
  plan: TownPlan,
  pen: Pen,
  id = '',
): Parts {
  const out: Parts = [];
  const b = look.buildings ?? {};
  // A free place at about `d` from the middle (inside the edge when d < R), found by the plan so
  // nothing stands in the way of anything else (null numbers when the town is hemmed in).
  const spot = (d: number, rad = 0.034): [number, number, number, number] => {
    const p = plan.spot(d < R ? (d / R) * 0.94 : d / R, rad);
    return p ? [p.x, gy(p.x, p.z), p.z, p.a] : [NaN, 0, 0, 0];
  };
  // Kept free for building work, whether or not there is any: the houses never shift for it.
  const site = spot(R * 0.5, 0.022);
  const thrive = look.prosperity ?? 1;
  // Market stalls in the square; a covered market or caravanserai at higher levels.
  const markets = b['markets'] ?? 0;
  const stalls = markets * 3 + (markets > 0 || thrive >= 2 ? Math.max(0, thrive - 1) * 2 : 0);
  if (stalls > 0) {
    const sq = plan.spot(0.3, 0.02 + Math.min(12, stalls) * 0.0021);
    if (sq)
      for (let i = 0; i < stalls; i++) {
        const a = i * 2.399963;
        const d = (0.012 + Math.min(12, stalls) * 0.0021) * Math.sqrt((i + 0.4) / stalls);
        const x = sq.x + Math.cos(a) * d;
        const z = sq.z + Math.sin(a) * d;
        const y = gy(x, z);
        const c = AWNINGS[i % AWNINGS.length]!;
        const rot = Math.floor(r() * 4) * 0.785;
        pen.foot = NaN;
        pen.box([x, y, z], 0.0076, 0.0034, 0.004, rot, LOG);
        pen.gable([x, y + 0.0066, z], 0.009, 0.0066, 0.0024, rot, c, c, 0.0004);
      }
  }
  if (markets >= 2) {
    const [dx, y, dz, a] = spot(R * 0.62);
    if (style === 'islamic' || style === 'persian' || style === 'indian') {
      // A caravanserai: rooms around a courtyard.
      for (const [ox, oz, w, d] of [
        [0, -0.04, 0.09, 0.015],
        [0, 0.04, 0.09, 0.015],
        [-0.04, 0, 0.015, 0.09],
        [0.04, 0, 0.015, 0.09],
      ] as const)
        out.push(part(box(w, 0.02, d), pal.wall2, [dx + ox, y, dz + oz], -a));
    } else {
      out.push(part(box(0.09, 0.025, 0.035), pal.wall2, [dx, y, dz], -a));
      out.push(part(gable(0.09, 0.04, 0.02), pal.roof, [dx, y + 0.025, dz], -a));
    }
  }
  // Military buildings.
  if ((b['barracks'] ?? 0) > 0) {
    const [dx, y, dz] = spot(R * 1.35);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      out.push(
        part(
          box(0.025, 0.008, 0.003),
          LOG,
          [dx + Math.cos(a) * 0.04, y, dz + Math.sin(a) * 0.04],
          -a + Math.PI / 2,
        ),
      );
    }
    out.push(
      part(cone(0.012, 0.018, 4), [226, 220, 200], [dx - 0.012, y, dz]),
      part(cone(0.012, 0.018, 4), [226, 220, 200], [dx + 0.014, y, dz + 0.01]),
    );
  }
  if ((b['archery'] ?? 0) > 0) {
    const [dx, y, dz, a] = spot(R * 1.3);
    for (let i = 0; i < 2; i++)
      out.push(
        part(
          cyl(0.009, 0.009, 0.003, 10),
          i ? [230, 226, 214] : [190, 50, 40],
          [dx + i * 0.03, y + 0.012, dz],
          -a,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
  }
  if ((b['stables'] ?? 0) > 0) {
    const [dx, y, dz] = spot(R * 1.4);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      out.push(
        part(
          box(0.02, 0.006, 0.002),
          LOG,
          [dx + Math.cos(a) * 0.035, y, dz + Math.sin(a) * 0.035],
          -a + Math.PI / 2,
        ),
      );
    }
    for (let i = 0; i < 3; i++)
      out.push(
        ...animal(
          [110, 76, 48],
          dx + (r() - 0.5) * 0.04,
          y,
          dz + (r() - 0.5) * 0.04,
          r() * 6.28,
          1.2,
        ),
      );
  }
  if ((b['elephant_stables'] ?? 0) > 0) {
    const [dx, y, dz] = spot(R * 1.45);
    for (let i = 0; i < 2; i++)
      out.push(...animal([128, 124, 120], dx + i * 0.03, y, dz, r() * 6.28, 2.2));
  }
  if ((b['siege_works'] ?? 0) > 0) {
    const [dx, y, dz, a] = spot(R * 1.3);
    out.push(
      part(box(0.004, 0.04, 0.03), LOG, [dx, y, dz], -a, [1, 1, 1], 0, 0.3),
      part(box(0.004, 0.04, 0.03), LOG, [dx, y, dz], -a, [1, 1, 1], 0, -0.3),
    );
    out.push(part(box(0.07, 0.004, 0.004), DARK_WOOD, [dx, y + 0.04, dz], -a, [1, 1, 1], 0, 0.5));
  }
  // Mines: a headframe and spoil heaps.
  if ((b['mines'] ?? 0) > 0) {
    const [dx, y, dz, a] = spot(R * 1.7);
    out.push(
      part(box(0.004, 0.045, 0.004), DARK_WOOD, [dx - 0.008, y, dz], -a, [1, 1, 1], 0, 0.25),
      part(box(0.004, 0.045, 0.004), DARK_WOOD, [dx + 0.008, y, dz], -a, [1, 1, 1], 0, -0.25),
    );
    out.push(
      part(cyl(0.006, 0.006, 0.004, 8), DARK_WOOD, [dx, y + 0.042, dz], -a, [1, 1, 1], Math.PI / 2),
    );
    out.push(
      part(cone(0.022, 0.02, 7), [120, 112, 100], [dx + 0.035, y, dz + 0.01]),
      part(cone(0.016, 0.014, 7), [110, 100, 90], [dx + 0.02, y, dz - 0.025]),
    );
  }
  // A school in the culture's manner.
  if ((b['learning'] ?? 0) > 0) {
    const [dx, y, dz, a] = spot(R * 0.62);
    if (style === 'islamic' || style === 'persian') {
      for (const [ox, oz] of [
        [-0.025, 0],
        [0.025, 0],
        [0, -0.025],
      ] as const)
        out.push(part(box(0.02, 0.02, 0.02), pal.wall, [dx + ox, y, dz + oz], -a));
      out.push(part(dome(0.012, 8), pal.dome, [dx, y + 0.02, dz - 0.025]));
    } else if (style === 'chinese' || style === 'japanese') {
      out.push(
        part(box(0.05, 0.02, 0.03), pal.wood, [dx, y, dz], -a),
        part(eaveRoof(0.065, 0.045, 0.018), pal.roof, [dx, y + 0.02, dz], -a),
      );
    } else {
      // A cloister: four ranges around a garth.
      for (const [ox, oz, w, d] of [
        [0, -0.03, 0.07, 0.012],
        [0, 0.03, 0.07, 0.012],
        [-0.03, 0, 0.012, 0.07],
        [0.03, 0, 0.012, 0.07],
      ] as const) {
        out.push(part(box(w, 0.015, d), pal.stone, [dx + ox, y, dz + oz], -a));
        out.push(
          part(
            gable(w, d * 1.2, 0.008),
            pal.roof,
            [dx + ox, y + 0.015, dz + oz],
            -a + (w < d ? Math.PI / 2 : 0),
          ),
        );
      }
    }
  }
  // Health (owner request, December 2026): wells in the streets, then an aqueduct striding in
  // from the hills, then a domed bath house.
  const health = b['health'] ?? 0;
  if (health >= 1)
    for (let i = 0; i < 2 + health; i++) {
      const [dx, y, dz] = spot(R * (0.25 + r() * 0.4), 0.012);
      out.push(part(cyl(0.009, 0.01, 0.01, 8), pal.stone, [dx, y, dz]));
      out.push(part(cyl(0.006, 0.006, 0.002, 8), WATER, [dx, y + 0.009, dz]));
      out.push(
        part(box(0.0015, 0.018, 0.0015), DARK_WOOD, [dx - 0.008, y, dz]),
        part(box(0.0015, 0.018, 0.0015), DARK_WOOD, [dx + 0.008, y, dz]),
        part(box(0.018, 0.0015, 0.0015), DARK_WOOD, [dx, y + 0.018, dz]),
      );
    }
  if (health >= 2) {
    // Arches marching in towards the walls.
    const [, , , a] = spot(R * 1.3);
    for (let k = 0; k < 7; k++) {
      const d = R * (1.0 + k * 0.16);
      const dx = Math.cos(a) * d;
      const dz = Math.sin(a) * d;
      if (wet(dx, dz)) break;
      const y = gy(dx, dz);
      const h = 0.05 + k * 0.004;
      out.push(
        part(box(0.007, h, 0.008), pal.stone, [dx, y, dz], -a),
        part(box(R * 0.17, 0.008, 0.01), pal.stone, [dx, y + h, dz], -a),
      );
    }
  }
  if (health >= 3) {
    const [dx, y, dz, a] = spot(R * 0.5);
    out.push(part(box(0.06, 0.022, 0.045), pal.wall2, [dx, y, dz], -a));
    out.push(part(dome(0.016, 10), pal.dome, [dx - 0.012, y + 0.022, dz], -a));
    out.push(part(dome(0.01, 8), pal.dome, [dx + 0.02, y + 0.022, dz], -a));
  }
  // Higher military levels: a long barrack hall, a stable range, more targets on the butts.
  if ((b['barracks'] ?? 0) >= 2) {
    const [dx, y, dz, a] = spot(R * 1.25);
    const n = Math.min(3, (b['barracks'] ?? 0) - 1);
    for (let i = 0; i < n; i++) {
      const ox = (i - (n - 1) / 2) * 0.03;
      out.push(part(box(0.08, 0.016, 0.02), pal.wall2, [dx + ox, y, dz + ox], -a));
      out.push(part(gable(0.08, 0.024, 0.01), pal.roof, [dx + ox, y + 0.016, dz + ox], -a));
    }
  }
  if ((b['stables'] ?? 0) >= 2) {
    const [dx, y, dz, a] = spot(R * 1.35);
    out.push(part(box(0.09, 0.014, 0.022), LOG, [dx, y, dz], -a));
    out.push(part(gable(0.095, 0.028, 0.01), THATCH, [dx, y + 0.014, dz], -a));
  }
  if ((b['archery'] ?? 0) >= 2) {
    const [dx, y, dz, a] = spot(R * 1.3);
    for (let i = 0; i < (b['archery'] ?? 0); i++)
      out.push(
        part(
          cyl(0.008, 0.008, 0.003, 10),
          i % 2 ? [230, 226, 214] : [190, 50, 40],
          [dx + i * 0.022, y + 0.011, dz],
          -a,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
  }
  if ((b['siege_works'] ?? 0) >= 2) {
    // An engine under construction in the yard.
    const [dx, y, dz, a] = spot(R * 1.3);
    out.push(part(box(0.05, 0.006, 0.03), LOG, [dx, y, dz], -a));
    out.push(part(box(0.004, 0.05, 0.004), DARK_WOOD, [dx, y, dz], -a, [1, 1, 1], 0, 0.15));
  }
  // The realm's and culture's own buildings, each in a form that shows what it is.
  for (const chain of Object.keys(b).sort()) {
    if ((b[chain] ?? 0) < 1) continue;
    const kind = uniqueKind(chain);
    if (!kind) continue;
    const lv = b[chain] ?? 1;
    out.push(...uniqueBuilding(kind, lv, style, pal, spot, R, r, seaDir, gy));
  }
  // Building work: scaffolding beside the square.
  if (look.constructing) {
    const [dx, y, dz, a] = site;
    for (const [ox, oz] of [
      [-0.015, -0.015],
      [0.015, -0.015],
      [-0.015, 0.015],
      [0.015, 0.015],
    ] as const)
      out.push(part(box(0.002, 0.05, 0.002), [176, 140, 90], [dx + ox, y, dz + oz], -a));
    for (let k = 1; k <= 2; k++)
      out.push(part(box(0.034, 0.002, 0.034), [176, 140, 90], [dx, y + k * 0.02, dz], -a));
    out.push(
      part(box(0.002, 0.07, 0.002), DARK_WOOD, [dx + 0.03, y, dz], -a),
      part(box(0.04, 0.002, 0.002), DARK_WOOD, [dx + 0.015, y + 0.07, dz], -a),
    );
  }

  // ---- each culture's own details ----
  if (VINE.has(culture)) {
    const [dx, y, dz, a] = spot(R * 1.55);
    out.push(part(box(0.08, 0.002, 0.06), [168, 140, 96], [dx, y, dz], -a));
    for (let i = 0; i < 5; i++)
      out.push(
        part(box(0.075, 0.008, 0.004), [70, 104, 52], [dx, y + 0.002, dz + (i - 2) * 0.012], -a),
      );
  }
  if (OLIVE.has(culture))
    for (let i = 0; i < 5; i++) {
      const [dx, y, dz] = spot(R * (1.3 + r() * 0.5), 0.012);
      out.push(
        part(cyl(0.002, 0.003, 0.012, 4), LOG, [dx, y, dz]),
        part(new THREE.IcosahedronGeometry(0.012, 0), [126, 140, 104], [dx, y + 0.016, dz]),
      );
    }
  if (PALMS.has(culture))
    for (let i = 0; i < 5; i++) {
      const [dx, y, dz] = spot(R * (1.15 + r() * 0.6), 0.008);
      if (Number.isFinite(dx)) drawPalm(pen, [dx, y, dz], 0.03 + r() * 0.014);
    }
  if (HAY.has(culture))
    for (let i = 0; i < 4; i++) {
      const [dx, y, dz] = spot(R * (1.3 + r() * 0.5), 0.012);
      out.push(part(cone(0.008, 0.012, 7), [214, 186, 100], [dx, y, dz]));
    }
  if (BAOBAB.has(culture))
    for (let i = 0; i < 2; i++) {
      const [dx, y, dz] = spot(R * (1.4 + r() * 0.5));
      out.push(
        part(cyl(0.0045, 0.0075, 0.026, 8), [136, 118, 102], [dx, y, dz]),
        part(
          new THREE.IcosahedronGeometry(0.015, 1),
          [98, 112, 62],
          [dx, y + 0.031, dz],
          0,
          [1.25, 0.42, 1.25],
        ),
      );
    }
  switch (culture) {
    case 'ethiopian': {
      // Standing stelae, as at Aksum.
      const [dx, y, dz] = spot(R * 1.2);
      for (let i = 0; i < 3; i++)
        out.push(
          part(box(0.008, 0.05 + i * 0.02, 0.004), [150, 140, 128], [dx + i * 0.018, y, dz]),
        );
      break;
    }
    case 'tibetan': {
      // Chortens and lines of prayer flags.
      const [dx, y, dz] = spot(R * 1.25);
      for (let i = 0; i < 3; i++)
        out.push(part(STUPA, [236, 234, 226], [dx + i * 0.02, y, dz], 0, [0.008, 0.012, 0.008]));
      out.push(
        part(cyl(0.0015, 0.0015, 0.05, 4), DARK_WOOD, [dx - 0.02, y, dz + 0.03]),
        part(cyl(0.0015, 0.0015, 0.05, 4), DARK_WOOD, [dx + 0.06, y, dz + 0.03]),
      );
      const flags: RGB[] = [
        [40, 80, 180],
        [230, 230, 230],
        [190, 40, 40],
        [40, 140, 70],
        [230, 190, 40],
      ];
      for (let i = 0; i < 10; i++)
        out.push(
          part(box(0.005, 0.006, 0.001), flags[i % 5]!, [
            dx - 0.015 + i * 0.0075,
            y + 0.045 - Math.sin((i / 9) * Math.PI) * 0.008,
            dz + 0.03,
          ]),
        );
      break;
    }
    case 'norse': {
      // Rune stones, and a longship drawn up on the shore.
      const [dx, y, dz] = spot(R * 1.2);
      out.push(
        part(box(0.008, 0.025, 0.004), [128, 128, 124], [dx, y, dz], r()),
        part(box(0.007, 0.02, 0.004), [120, 120, 116], [dx + 0.02, y, dz + 0.01], r()),
      );
      if (seaDir >= 0) {
        const sx = Math.cos(seaDir) * R * 0.98;
        const sz = Math.sin(seaDir) * R * 0.98;
        out.push(
          part(box(0.07, 0.01, 0.016), DARK_WOOD, [sx, gy(sx, sz), sz], -seaDir + Math.PI / 2),
        );
      }
      break;
    }
    case 'gaelic':
    case 'brythonic': {
      // A carved high cross.
      const [dx, y, dz] = spot(R * 1.15);
      out.push(
        part(box(0.005, 0.035, 0.004), [150, 146, 136], [dx, y, dz]),
        part(box(0.018, 0.005, 0.004), [150, 146, 136], [dx, y + 0.026, dz]),
      );
      out.push(
        part(new THREE.TorusGeometry(0.006, 0.0015, 4, 10), [150, 146, 136], [dx, y + 0.028, dz]),
      );
      break;
    }
    case 'maya': {
      // White causeways (sacbeob) leading out of the town.
      for (const a of [0.8, 3.6]) {
        const line: [number, number][] = [];
        for (let d = R * 0.7; d < R * 2.4; d += 0.03) {
          const at: [number, number] = [Math.cos(a) * d, Math.sin(a) * d];
          if (wet(at[0], at[1])) break;
          line.push(at);
        }
        pen.foot = NaN;
        if (line.length > 4) pen.strip(line, 0.015, gy, 0.0036, [214, 206, 184]);
      }
      break;
    }
    case 'persian':
    case 'kurdish':
    case 'turko_persian': {
      // A qanat: a line of well-shafts bringing water into the town.
      const [, , , a] = spot(R * 1.2);
      for (let k = 0; k < 7; k++) {
        const d = R * (1.15 + k * 0.22);
        const dx = Math.cos(a) * d;
        const dz = Math.sin(a) * d;
        out.push(
          part(
            new THREE.TorusGeometry(0.006, 0.003, 4, 8),
            [170, 140, 100],
            [dx, gy(dx, dz) + 0.002, dz],
            0,
            [1, 1, 1],
            Math.PI / 2,
          ),
        );
      }
      break;
    }
    case 'japanese': {
      const [dx, y, dz, a] = spot(R * 1.2);
      out.push(
        part(box(0.003, 0.035, 0.003), RED_LACQUER, [dx - 0.015, y, dz], -a),
        part(box(0.003, 0.035, 0.003), RED_LACQUER, [dx + 0.015, y, dz], -a),
      );
      out.push(
        part(box(0.045, 0.004, 0.005), RED_LACQUER, [dx, y + 0.035, dz], -a),
        part(box(0.036, 0.003, 0.004), RED_LACQUER, [dx, y + 0.028, dz], -a),
      );
      break;
    }
    case 'chinese':
    case 'korean': {
      // A memorial gateway on the road out.
      const [dx, y, dz, a] = spot(R * 1.18);
      out.push(
        part(box(0.004, 0.035, 0.004), RED_LACQUER, [dx - 0.018, y, dz], -a),
        part(box(0.004, 0.035, 0.004), RED_LACQUER, [dx + 0.018, y, dz], -a),
      );
      out.push(part(eaveRoof(0.055, 0.016, 0.012), pal.roof, [dx, y + 0.035, dz], -a));
      break;
    }
    case 'north_indian':
    case 'dravidian': {
      // A stepped temple tank.
      const [dx, y, dz, a] = spot(R * 1.25);
      out.push(
        part(box(0.06, 0.004, 0.06), pal.stone, [dx, y, dz], -a),
        part(box(0.042, 0.004, 0.042), WATER, [dx, y + 0.002, dz], -a),
      );
      break;
    }
    case 'andes':
      for (let i = 0; i < 4; i++) {
        const [dx, y, dz] = spot(R * (1.3 + r() * 0.5), 0.012);
        out.push(...animal([200, 178, 140], dx, y, dz, r() * 6.28));
      }
      break;
    case 'turkic_steppe':
    case 'mongolic': {
      const [dx, y, dz] = spot(R * 1.3);
      out.push(part(cone(0.02, 0.03, 7), [140, 136, 128], [dx, y, dz]));
      break;
    }
    case 'polynesian':
    case 'caribbean_amazonian':
      if (seaDir >= 0)
        for (let i = 0; i < 2; i++) {
          const a = seaDir + (i - 0.5) * 0.4;
          const sx = Math.cos(a) * R * 1.0;
          const sz = Math.sin(a) * R * 1.0;
          out.push(part(box(0.06, 0.008, 0.012), LOG, [sx, gy(sx, sz), sz], -a + Math.PI / 2));
        }
      break;
  }
  if (id === 'anakena') {
    // Moai standing on a stone platform (ahu), their backs to the sea.
    const a = seaDir >= 0 ? seaDir : 0;
    const cx = Math.cos(a) * R * 0.95;
    const cz = Math.sin(a) * R * 0.95;
    const y = gy(cx, cz);
    out.push(part(box(0.05, 0.008, 0.16), [120, 116, 108], [cx, y + 0.004, cz], -a));
    for (let i = 0; i < 5; i++) {
      const t = (i - 2) * 0.03;
      const mx = cx - Math.sin(a) * t;
      const mz = cz + Math.cos(a) * t;
      out.push(part(box(0.014, 0.04, 0.012), [92, 88, 82], [mx, y + 0.028, mz], -a));
      out.push(part(box(0.016, 0.01, 0.014), [92, 88, 82], [mx, y + 0.052, mz], -a));
    }
  }
  if (style === 'seasia' && look.religion === 'buddhism')
    // Fields of small stupas, as at Bagan.
    for (let i = 0; i < 7; i++) {
      const [dx, y, dz] = spot(R * (1.15 + r() * 0.7));
      out.push(
        part(STUPA, r() < 0.3 ? GOLD : [196, 160, 120], [dx, y, dz], 0, [0.01, 0.016, 0.01]),
      );
    }
  return out;
}

type UniqueKind = 'hold' | 'hall' | 'school' | 'shrine' | 'water' | 'fields' | 'works' | 'harbour';

/**
 * What form a unique building takes on the map, from its id (owner request, December 2026); null
 * for the ordinary chains and the Great City landmarks (drawn at the centre).
 */
export function uniqueKind(chain: string): UniqueKind | null {
  const ordinary =
    /^(core_government|walls|farms|markets|roads|ports|mines|health|learning|barracks|archery|stables|siege_works|elephant_stables|worship_|landmark_)/;
  if (ordinary.test(chain)) return null;
  const has = (...w: string[]) => w.some((x) => chain.includes(x));
  if (has('naust', 'harbour', 'dhow')) return 'harbour';
  if (has('qanat', 'stepwell', 'tank', 'baray', 'saqiya', 'dyke', 'munya')) return 'water';
  if (has('terraces', 'pastures', 'shoen', 'dark_earth', 'charter', 'granary', 'ordu'))
    return 'fields';
  if (
    has(
      'castle',
      'fortress',
      'stronghold',
      'agadir',
      'palatium',
      'pfalz',
      'llys',
      'enclosure',
      'burh',
      'birni',
      'guard',
      'ring',
    )
  )
    return 'hold';
  if (has('school', 'academy', 'examination', 'bimaristan', 'chancellery', 'bardic'))
    return 'school';
  if (has('abbey', 'chapter', 'gompa', 'temple', 'marae', 'mound', 'church', 'ballcourt', 'thing'))
    return 'shrine';
  if (has('kiln', 'workshop', 'artisans', 'bead', 'amber')) return 'works';
  return 'hall';
}

/** A unique building of a kind, larger at its higher level. */
function uniqueBuilding(
  kind: UniqueKind,
  level: number,
  style: Style,
  pal: Pal,
  spot: (d: number) => [number, number, number, number],
  R: number,
  r: () => number,
  seaDir: number,
  gy: (dx: number, dz: number) => number,
): Parts {
  const out: Parts = [];
  const k = 0.85 + level * 0.15;
  const eastern = style === 'chinese' || style === 'japanese';
  const roofOf = (w: number, d: number, h: number) =>
    eastern ? eaveRoof(w * 1.3, d * 1.4, h) : gable(w, d * 1.15, h);
  switch (kind) {
    case 'hold': {
      // A strong tower in its own enclosure.
      const [dx, y, dz, a] = spot(R * 0.95);
      out.push(part(box(0.028 * k, 0.07 * k, 0.028 * k), pal.stone, [dx, y, dz], -a));
      out.push(part(box(0.032 * k, 0.006, 0.032 * k), pal.stone, [dx, y + 0.07 * k, dz], -a));
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * Math.PI * 2;
        out.push(
          part(
            box(0.03 * k, 0.014, 0.004),
            pal.stone,
            [dx + Math.cos(t) * 0.035 * k, y, dz + Math.sin(t) * 0.035 * k],
            -t + Math.PI / 2,
          ),
        );
      }
      break;
    }
    case 'hall': {
      // A merchants' hall or market court with an arcade.
      const [dx, y, dz, a] = spot(R * 0.6);
      const w = 0.07 * k;
      const d = 0.03 * k;
      out.push(part(box(w, 0.024, d), pal.wall2, [dx, y, dz], -a));
      out.push(part(roofOf(w, d, 0.014), pal.roof, [dx, y + 0.024, dz], -a));
      for (let i = 0; i < 5; i++) {
        const ox = (i / 4 - 0.5) * w * 0.9;
        out.push(
          part(cyl(0.002, 0.002, 0.016, 5), pal.stone, [
            dx + Math.cos(-a) * ox - Math.sin(-a) * (d * 0.6),
            y,
            dz + Math.sin(-a) * ox + Math.cos(-a) * (d * 0.6),
          ]),
        );
      }
      break;
    }
    case 'school': {
      // A courtyard college with a gate tower.
      const [dx, y, dz, a] = spot(R * 0.7);
      const s = 0.03 * k;
      for (const [ox, oz, w, d] of [
        [0, -s, 2 * s, 0.01],
        [0, s, 2 * s, 0.01],
        [-s, 0, 0.01, 2 * s],
        [s, 0, 0.01, 2 * s],
      ] as const)
        out.push(part(box(w, 0.016, d), pal.wall, [dx + ox, y, dz + oz], -a));
      out.push(part(box(0.014, 0.034, 0.014), pal.wall2, [dx, y, dz - s], -a));
      out.push(
        part(
          style === 'islamic' || style === 'persian' ? dome(0.009, 8) : cone(0.011, 0.014, 4),
          style === 'islamic' || style === 'persian' ? pal.dome : pal.roof,
          [dx, y + 0.034, dz - s],
          -a + Math.PI / 4,
        ),
      );
      break;
    }
    case 'shrine': {
      // A second sacred building: a chapel, temple or sacred mound beyond the houses.
      const [dx, y, dz, a] = spot(R * 1.05);
      if (style === 'meso' || style === 'andes' || style === 'polynesian') {
        for (let i = 0; i < 3; i++) {
          const w = (0.06 - i * 0.016) * k;
          out.push(part(box(w, 0.012, w), pal.stone, [dx, y + i * 0.012, dz], -a));
        }
      } else {
        out.push(part(box(0.05 * k, 0.026, 0.024 * k), pal.stone, [dx, y, dz], -a));
        out.push(part(roofOf(0.05 * k, 0.024 * k, 0.014), pal.roof2, [dx, y + 0.026, dz], -a));
        out.push(part(box(0.012, 0.05, 0.012), pal.stone, [dx - 0.028 * k, y, dz], -a));
      }
      break;
    }
    case 'water': {
      // A cistern or tank of stepped stone with water in it.
      const [dx, y, dz, a] = spot(R * 1.2);
      const w = 0.05 * k;
      out.push(part(box(w, 0.004, w), pal.stone, [dx, y, dz], -a));
      out.push(part(box(w * 0.75, 0.004, w * 0.75), pal.stone, [dx, y + 0.002, dz], -a));
      out.push(part(box(w * 0.55, 0.004, w * 0.55), WATER, [dx, y + 0.004, dz], -a));
      break;
    }
    case 'fields': {
      // Terraces, estates or pastures: banked fields beyond the town, with a farmstead.
      for (let i = 0; i < 2 + level; i++) {
        const [dx, y, dz, a] = spot(R * (1.5 + r() * 0.5));
        out.push(part(box(0.06, 0.006, 0.035), GREEN_FIELD, [dx, y, dz], -a));
        out.push(part(box(0.062, 0.003, 0.004), pal.stone, [dx, y + 0.004, dz + 0.017], -a));
      }
      const [dx, y, dz, a] = spot(R * 1.45);
      out.push(part(box(0.03, 0.014, 0.02), pal.wall, [dx, y, dz], -a));
      out.push(part(roofOf(0.03, 0.02, 0.01), THATCH, [dx, y + 0.014, dz], -a));
      break;
    }
    case 'works': {
      // Workshops with a kiln and its chimney.
      const [dx, y, dz, a] = spot(R * 1.1);
      out.push(part(box(0.05 * k, 0.016, 0.022), pal.wall2, [dx, y, dz], -a));
      out.push(part(roofOf(0.05 * k, 0.022, 0.01), pal.roof, [dx, y + 0.016, dz], -a));
      out.push(part(cyl(0.012, 0.016, 0.022, 8), BRICK, [dx + 0.035, y, dz]));
      out.push(part(cyl(0.004, 0.004, 0.03, 6), BRICK, [dx + 0.035, y + 0.022, dz]));
      break;
    }
    case 'harbour': {
      // Boathouses on the shore.
      if (seaDir < 0) break;
      for (let i = 0; i < level + 1; i++) {
        const t = seaDir + (i - level / 2) * 0.3 + 0.5;
        const sx = Math.cos(t) * R * 0.92;
        const sz = Math.sin(t) * R * 0.92;
        out.push(part(box(0.05, 0.012, 0.02), LOG, [sx, gy(sx, sz), sz], -t + Math.PI / 2));
        out.push(
          part(
            gable(0.05, 0.026, 0.012),
            THATCH_DARK,
            [sx, gy(sx, sz) + 0.012, sz],
            -t + Math.PI / 2,
          ),
        );
      }
      break;
    }
  }
  return out;
}

/** What the map knows of a town beyond its marker (Phase 18c). */
export interface TownSetting {
  /** The game year: landmarks show only while they stand. */
  year?: number;
  /** Directions of the roads to its neighbours (radians, x east and z south): its gates. */
  roads?: readonly number[] | undefined;
  /** Low graphics (the ground is drawn coarser there). */
  low?: boolean;
  /** Speed pass 5: as it is seen from far away, the same town of far fewer faces (see plainer.ts). */
  far?: boolean;
  /** How far from the town the land is at hand, in tiles (all of it, unless said; see landPiece.ts). */
  reach?: number;
}

/** What the look of a town is worked out from (the rest of its marker does not matter). */
export type TownMark = Pick<Marker, 'id' | 'col' | 'row' | 'color' | 'major' | 'look'>;

/**
 * A finished town as plain numbers. Speed pass 5: towns are worked out in a worker, which can hand
 * over numbers but no three.js shapes; townModel.ts makes the shape of them on the page.
 */
export interface TownShape {
  /** For each corner, three to a triangle: its place, normal and colour (three numbers each) … */
  position: Float32Array<ArrayBuffer>;
  normal: Float32Array<ArrayBuffer>;
  color: Float32Array<ArrayBuffer>;
  /** … how far it sways in the wind, and its photographed surface (one number each). */
  wave: Float32Array<ArrayBuffer>;
  surf: Float32Array<ArrayBuffer>;
  /** The ball round it all: the middle and the radius. */
  ball: readonly [x: number, y: number, z: number, radius: number];
  /** Corners drawn from far away: the finest things come after them (see `townDetail`). */
  coarse: number;
  /** Where the town's monument came to stand, and how large (1 is full size), if it has one. */
  wonder?: { x: number; z: number; size: number } | undefined;
  /** Part of it is drawn as the land around it (surface `ground`). */
  grounded?: boolean;
  /** The first and the last year in which its famous buildings stand as they do here. */
  years: readonly [first: number, last: number];
}
/** What a town's numbers lie in, to be handed over instead of copied. */
export const shapeBuffers = (s: TownShape): ArrayBuffer[] =>
  [s.position, s.normal, s.color, s.wave, s.surf].map((a) => a.buffer);

/** Builds a settlement, sitting on the terrain around (x, z). */
export function townShape(
  m: TownMark,
  f: HeightField,
  x: number,
  z: number,
  setting: TownSetting = {},
): TownShape {
  const look: SettlementLook = m.look ?? {
    group: 'latin_west',
    culture: 'frankish',
    tier: m.major ? 4 : 2,
    castle: false,
    walls: m.major ? 2 : 0,
    port: false,
    capital: m.major,
    greatCity: false,
    religion: 'latin_christianity',
  };
  const { style, pal } = cultureOf(look, m.col, m.row);
  // Separate streams of seeded numbers: a new farm must not move the houses.
  const r = rng(m.id);
  const rPlan = rng(`${m.id}:plan`);
  const rHouse = rng(`${m.id}:houses`);
  const rLand = rng(`${m.id}:land`);
  const y0 = groundAt(f, x, z);
  // Towns are modelled small and shown TOWN_SCALE times larger, so they read at campaign zoom.
  const land = landMesh(f, setting.low ? 1 : 0.5);
  /** Never lets a town stand on land that is not at hand (speed pass 5; tests see to it that none does). */
  const within = (dx: number, dz: number): void => {
    if (Math.max(Math.abs(dx), Math.abs(dz)) * TOWN_SCALE > (setting.reach ?? Infinity))
      throw new Error(`${m.id} asks for land too far away`);
  };
  const bare = (dx: number, dz: number) => {
    within(dx, dz);
    return (land(x + dx * TOWN_SCALE, z + dz * TOWN_SCALE) - y0) / TOWN_SCALE;
  };
  /** The ground, with the earthwork that carries the town's wonder on a slope. */
  let gy = bare;
  const form = f.form;
  // Buildable ground: clear of the sea and of the rivers' banks.
  const dryAt = (dx: number, dz: number) => {
    within(dx, dz);
    const wx = x + dx * TOWN_SCALE;
    const wz = z + dz * TOWN_SCALE;
    return heightAt(f, wx, wz) > 0.012 && !(form && riverAt(form, wx, wz) > 0.86);
  };
  const tier = Math.min(6, Math.max(1, look.tier));
  const R = RADIUS[tier - 1]!;
  const culture = CULTURE[look.culture] ? look.culture : (GROUP_DEFAULT[look.group] ?? '');
  const b = look.buildings ?? {};
  const thrive = look.prosperity ?? 1;
  const parts: Parts = [];
  const pen = new Pen();
  const far = setting.far === true;
  pen.plain = setting.low === true;
  pen.far = far;
  pen.apart = new Pen();
  pen.apart.mute = far;
  // After a sack (Phase 14a): fresh ruins, fading as the town rebuilds over about eight years.
  const ruin = sackRuin(look.sackedYearsAgo);
  const wallLevel = look.castle ? Math.max(1, look.walls) : look.walls;

  // What stands at the centre: a famous place's own building, or the main house of worship, which
  // grows with its level (owner request, December 2026).
  const year = setting.year ?? 1000;
  // A holy building that is a wonder of the game too stands from the year in which history had it.
  const shown = historyShows(m.id, year, look);
  const wonder = shown ? MONUMENT_MODELS[shown.id] : undefined;
  const marks = landmarksOf(m.id, year, look.religion, shown?.id);
  // Phase 19: the town's monument is found its place before any other famous building.
  const tiny = new Set<THREE.BufferGeometry>();
  if (shown && wonder)
    marks.unshift({
      ...wonder,
      r: wonder.r * MONUMENT_SCALE,
      build: () => {
        const list = put(monumentParts(shown, look.religion), 0, 0, 0, 0, MONUMENT_SCALE);
        // Its smallest pieces (posts, windows, finials) are left undrawn from far away.
        for (const g of list) {
          g.computeBoundingBox();
          const b = g.boundingBox!;
          const size = Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
          if (size < MONUMENT_FINE) tiny.add(g);
        }
        return list;
      },
    });
  const heart = marks.find((l) => l.at === 'centre');
  const worshipLevel = look.buildings
    ? Math.max(
        0,
        ...Object.keys(b)
          .filter((k) => k.startsWith('worship_'))
          .map((k) => b[k] ?? 0),
      )
    : -1;
  const worshipSize =
    (0.56 + tier * 0.1) * (worshipLevel < 0 ? 1 : ([0.6, 0.8, 1, 1.24][worshipLevel] ?? 1.24));
  const middle = heart ? heart.build() : worship(look, style, pal, worshipSize, culture);
  // A landmark never takes more room than its town has.
  // (Less in a small one, or the wall would stand round it alone.)
  const share = (wonder && heart === marks[0] ? HEART_WONDER : HEART_ROOM)[tier - 1]!;
  const fit = heart ? Math.min(1, (R * share) / heart.r) : 1;
  if (fit < 1) put(middle, 0, 0, 0, 0, fit);
  const core = heart ? heart.r * fit * 0.92 : 0.026 + 0.034 * worshipSize;

  const family = familyOf(style, tier);
  const plan = new TownPlan({
    family,
    R,
    tier,
    walled: wallLevel > 0,
    r: rPlan,
    dry: dryAt,
    roads: setting.roads,
    core: Math.min(core, R * 0.6),
    order: ORDER[culture] ?? 0,
  });
  /** Some of what is built here is drawn as the land is. */
  let grounded = false;
  const soilAt = (dx: number, dz: number) =>
    softGroundColorAt(f, x + dx * TOWN_SCALE, z + dz * TOWN_SCALE);
  /** Stands finished parts on the ground at a place, shaded towards their feet. */
  const stand = (
    list: Parts,
    dx: number,
    dz: number,
    rot = 0,
    base?: { round: RGB; k?: number },
    level?: number,
    /** Out in the country: what fills the slope beneath it is earth, not masonry. */
    country = false,
  ): void => {
    // On a slope it stands on the highest ground beneath it, on a terrace, so that no part of a wide
    // building or its court sinks into the hill.
    const feet = new THREE.Box3();
    for (const g of list) {
      g.computeBoundingBox();
      feet.union(g.boundingBox!);
    }
    const [c, s] = [Math.cos(rot), Math.sin(rot)];
    let [lo, hi] = [gy(dx, dz), gy(dx, dz)];
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 4; j++) {
        const lx = feet.min.x + ((feet.max.x - feet.min.x) * i) / 4;
        const lz = feet.min.z + ((feet.max.z - feet.min.z) * j) / 4;
        const g = gy(dx + lx * c + lz * s, dz - lx * s + lz * c);
        lo = Math.min(lo, g);
        hi = Math.max(hi, g);
      }
    const y = level ?? Math.min(hi, gy(dx, dz) + 0.05);
    // (Out in the sea its ground is a beach.)
    const soil =
      level === undefined ? groundColorAt(f, x + dx * TOWN_SCALE, z + dz * TOWN_SCALE) : BEACH;
    if (soil) for (const g of list) turfLike(g, feet, soil);
    for (const g of list) if (!g.userData['hill']) groundShade(g, () => 0);
    // A hill of its own runs out into the land by itself: no terrace under it.
    const under = (lx: number, lz: number): [number, number] => [
      dx + lx * c + lz * s,
      dz - lx * s + lz * c,
    ];
    const hills = list.filter((g) => g.userData['hill']);
    for (const g of hills) {
      layHill(
        g,
        (lx, lz) => gy(...under(lx, lz)) - y,
        level === undefined ? (lx, lz) => soilAt(...under(lx, lz)) : () => BEACH,
      );
      grounded = true;
    }
    if (y - lo > 0.004 && !hills.some((g) => covers(g, list))) {
      const deep = Math.min(0.12, y - lo) + 0.004;
      // Under round ground the slope is filled round, and in the country like a low rise.
      const round = base ? undefined : country ? roundFoot(list, feet) : undefined;
      const foot = round ?? feet;
      const w = (foot.max.x - foot.min.x) / 2;
      const half = (foot.max.z - foot.min.z) / 2;
      const [mx, mz] = [(foot.max.x + foot.min.x) / 2, (foot.max.z + foot.min.z) / 2];
      let fill: THREE.BufferGeometry;
      if (base || round)
        fill = part(
          cyl(w, w * (country ? 1.3 : 1.16), deep, 32),
          base?.round ?? TERRACE,
          [base ? 0 : mx, -deep - (base ? 0 : 0.0004), mz],
          0,
          [1, 1, base ? (base.k ?? 1) : half / w],
        );
      else if (country && soil) {
        // A bank that slopes out into the meadow all round.
        const k = 1 + Math.min(0.5, (deep * 1.8) / Math.min(w, half));
        const bank = cyl(Math.SQRT1_2, Math.SQRT1_2 * k, deep, 4).rotateY(Math.PI / 4);
        fill = part(bank, TERRACE, [mx, -deep - 0.0004, mz], 0, [w * 2, 1, half * 2]);
      } else fill = part(box(w * 2, deep, half * 2), TERRACE, [mx, -deep - 0.0004, mz]);
      if (soil && country && !(base && isWater(base.round))) {
        paint(fill, soil);
        // (Drawn as the land around it is.)
        (fill.getAttribute('surf').array as Float32Array).fill(S.ground);
        grounded = true;
      }
      list.push(fill);
    }
    parts.push(...put(list, dx, y, dz, rot));
  };
  /** The town's wonder in its landscape: where it stands, and the way it looks. */
  let set: { x: number; z: number; r: number; face: number; path: Pt[] | null } | undefined;
  /** Lays the town's wonder into the land (monuments/ground.ts), with a path to the nearest gate. */
  const bed = (
    list: Parts,
    at: { x: number; z: number },
    rot: number,
    size: number,
    sea?: number | null,
  ): void => {
    const own = bedded(list, {
      ...at,
      rot,
      size: size * MONUMENT_SCALE,
      works: wonder!.works,
      gy: bare,
      soil: soilAt,
      wet: (dx, dz) => !dryAt(dx, dz),
      sea,
      far,
    });
    for (const [now, was] of own.of) if (tiny.has(was)) tiny.add(now);
    for (const g of own.parts)
      if (g.getAttribute('surf').getX(0) !== S.ground) groundShade(g, own.ground);
    parts.push(...own.parts);
    gy = own.ground;
    if (wonder!.at !== 'outside' && wonder!.at !== 'shore') return;
    const disc = { ...at, r: own.reach + 0.02 };
    set = {
      ...disc,
      face: Math.atan2(own.before[1] - at.z, own.before[0] - at.x),
      path: plan.pathTo(disc, own.front, own.before, 0.012, sea !== undefined),
    };
  };
  const facing = family === 'grid' ? 0 : EAST.has(look.religion) ? 0 : (rPlan() - 0.5) * 0.5;
  /** Where the town's monument came to stand, and how large (1 is full size). */
  let placed: { x: number; z: number; size: number } | undefined;
  if (wonder && heart === marks[0]) placed = { x: 0, z: 0, size: fit };
  if (placed) bed(middle, placed, facing, fit);
  else stand(middle, 0, 0, facing, heart?.base);

  // Which way is the water (for the harbour, and to keep fields off it)?
  let seaDir = -1;
  {
    let bestY = Infinity;
    const reach = R * TOWN_SCALE + 0.35;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const px = x + Math.cos(a) * reach;
      const pz = z + Math.sin(a) * reach;
      const raw = heightAt(f, px, pz);
      const hy = groundAt(f, px, pz);
      if (raw < 0 && hy <= bestY) {
        bestY = hy;
        seaDir = a;
      }
    }
  }
  /**
   * Where a wonder of the sea has the most water round it, not much further off than the nearest
   * shore. (Null at a river: it stands across the nearest bend.)
   */
  const openWater = (near: { a: number; d: number }, r: number) => {
    const deep = (dx: number, dz: number) =>
      heightAt(f, x + dx * TOWN_SCALE, z + dz * TOWN_SCALE) <= 0.012;
    if (!deep(Math.cos(near.a) * near.d, Math.sin(near.a) * near.d)) return null;
    let best: { a: number; d: number } | null = null;
    let most = -Infinity;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const [ca, sa] = [Math.cos(a), Math.sin(a)];
      let d = R * 0.3;
      while (d < near.d + 0.35 && !deep(ca * d, sa * d)) d += 0.012;
      if (d >= near.d + 0.35) continue;
      let wide = 0;
      for (let k = 0; k < 16; k++) {
        const [b, q] = [(k / 8) * Math.PI * 2, r * (k < 8 ? 0.95 : 0.55)];
        if (deep(ca * (d + r * 0.72) + Math.cos(b) * q, sa * (d + r * 0.72) + Math.sin(b) * q))
          wide++;
      }
      const good = wide / 16 - (d - near.d) * 0.8;
      if (good > most) [best, most] = [{ a, d }, good];
    }
    return best;
  };
  // The other famous buildings.
  for (const l of marks) {
    if (l === heart) continue;
    // (A monument may take more of the town than another famous building.)
    const share = wonder && l === marks[0] ? 0.7 : 0.42;
    const k = l.at === 'inside' || l.at === 'centre' ? Math.min(1, (R * share) / l.r) : 1;
    if (l.at === 'shore') {
      // On the nearest water's edge, sea or river, facing it.
      let best = { a: 0, d: Infinity };
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        for (let d = R * 0.3; d < Math.min(best.d, R * 2.6); d += 0.012)
          if (!dryAt(Math.cos(a) * d, Math.sin(a) * d)) best = { a, d };
      }
      if (wonder && l === marks[0] && l.sea) best = openWater(best, l.r) ?? best;
      if (best.d < Infinity) {
        const [ca, sa] = [Math.cos(best.a), Math.sin(best.a)];
        // Out in a river it stands across the stream, at the height of the banks.
        const river =
          heightAt(f, x + ca * best.d * TOWN_SCALE, z + sa * best.d * TOWN_SCALE) > 0.012;
        let far = best.d;
        while (river && far < best.d + 0.3 && !dryAt(ca * far, sa * far)) far += 0.012;
        // (On the bank, or well out in the water with its near side touching it.)
        const d = !l.sea ? best.d - 0.014 : river ? (best.d + far) / 2 : best.d + l.r * 0.72;
        const dx = Math.cos(best.a) * d;
        const dz = Math.sin(best.a) * d;
        plan.taken.push({ x: dx, z: dz, r: l.r * 0.6 });
        if (wonder && l === marks[0]) {
          placed = { x: dx, z: dz, size: 1 };
          bed(
            l.build(),
            placed,
            Math.PI / 2 - best.a,
            1,
            l.sea ? (river ? null : -y0 / TOWN_SCALE) : undefined,
          );
          continue;
        }
        const level = l.sea && !river ? (0.012 - y0) / TOWN_SCALE : undefined;
        stand(l.build(), dx, dz, Math.PI / 2 - best.a, l.base, level);
        continue;
      }
    }
    const own = wonder && l === marks[0];
    let size = k;
    const side = own ? wonderSide(m.id, shown?.id) : l.dir;
    const firm = own && wonderFirm(m.id, shown?.id);
    let p =
      own && !firm && (side === undefined || l.at !== 'inside')
        ? plan.spot(l.at === 'inside' ? 0.62 : 1.3, l.r * k * 0.86)
        : null;
    if (firm && side !== undefined) {
      // Across the river from the town: the nearest dry ground there, as near to its side as may be.
      const r = l.r * 0.9;
      let least = Infinity;
      for (let i = -6; i <= 6; i++) {
        const a = side + i * 0.08;
        const [ca, sa] = [Math.cos(a), Math.sin(a)];
        let over = false;
        for (let d = plan.edge(a); d < plan.edge(a) + 1.2; d += 0.02) {
          if (!dryAt(ca * d, sa * d)) over = true;
          else if (over && d + Math.abs(i) * 0.05 < least) {
            const far = d + r * 1.25;
            const free = [0, 1, 2, 3, 4, 5, 6, 7].every((q) =>
              dryAt(ca * far + Math.cos(q * 0.785) * r, sa * far + Math.sin(q * 0.785) * r),
            );
            if (!free) continue;
            least = d + Math.abs(i) * 0.05;
            p = { x: ca * far, z: sa * far, a };
          }
        }
      }
      if (p) plan.taken.push({ x: p.x, z: p.z, r });
    }
    if (!p && (!own || side !== undefined)) {
      // An iconic building is always seen, on its own side of the town.
      const to = plan.towards(l.at === 'outside' || l.at === 'shore', l.r * k * 0.86, side);
      if (to) [p, size] = [to, k * to.size];
    }
    if (own) {
      // Out in the country it takes the most level of several places, so that it needs no mound.
      if (l.at !== 'inside' && p && !firm) {
        const steep = (q: { x: number; z: number }) => {
          const y = [0, 1, 2, 3, 4, 5].map((i) =>
            gy(q.x + Math.cos(i) * l.r * 0.8, q.z + Math.sin(i) * l.r * 0.8),
          );
          return Math.max(...y) - Math.min(...y);
        };
        for (let i = 0; i < 12 && steep(p) > 0.02; i++) {
          const q = plan.spot(1.3 + i * 0.04, l.r * k * 0.86);
          if (!q) break;
          // (The place given up is free again.)
          const lost: typeof q = steep(q) < steep(p) ? p : q;
          plan.taken = plan.taken.filter((t) => t.x !== lost.x || t.z !== lost.z);
          if (lost === p) p = q;
        }
      }
      // A monument that is paid for is always seen: outside the walls, or smaller, if need be.
      for (const [near, s] of [
        [1.3, 1],
        [0.5, 0.75],
        [1.2, 0.75],
        [0.4, 0.55],
        [1.15, 0.5],
        [0.3, 0.35],
      ] as const) {
        if (p) break;
        size = near > 1 ? s : k * s;
        p = plan.spot(near, l.r * size * 0.86);
      }
      if (!p) {
        size = Math.min(1, (R * 0.4) / l.r);
        p = { x: 0, z: R * 0.45, a: Math.PI / 2 };
      }
    }
    if (!p) continue;
    // (Their fronts look south, towards the way the map is usually seen.)
    const rot = family === 'grid' ? 0 : (rPlan() - 0.5) * 0.7;
    if (wonder && l === marks[0]) {
      placed = { x: p.x, z: p.z, size };
      bed(put(l.build(), 0, 0, 0, 0, size), placed, rot, size);
      continue;
    }
    const country = Math.hypot(p.x, p.z) > plan.edge(Math.atan2(p.z, p.x));
    stand(put(l.build(), 0, 0, 0, 0, size), p.x, p.z, rot, l.base, undefined, country);
  }
  // The seat of power: capitals and castles, larger with each government level.
  const govLevel = look.buildings ? (b['core_government'] ?? 0) : -1;
  if (look.capital || look.castle || tier >= 5 || govLevel >= 3) {
    const gl = govLevel < 0 ? 0 : Math.max(govLevel, look.capital ? 4 : 0);
    const size = (0.62 + tier * 0.05) * (govLevel < 0 ? 1 : 0.7 + gl * 0.1);
    const p = plan.spot(family === 'grid' ? 0.5 : 0.7, 0.056 * size);
    if (p) stand(seat(style, pal, size, look.castle), p.x, p.z, family === 'grid' ? 0 : -p.a);
  }
  // Water at a point or anywhere within a small reach of it (a field's or yard's size).
  const wet = (dx: number, dz: number) =>
    !dryAt(dx, dz) ||
    !dryAt(dx + 0.05, dz) ||
    !dryAt(dx - 0.05, dz) ||
    !dryAt(dx, dz + 0.05) ||
    !dryAt(dx, dz - 0.05);
  // Rebuilding after a sack shows scaffolding, as building work does.
  const lookNow = ruin > 0.05 && ruin < 0.9 ? { ...look, constructing: true } : look;
  const extra = details(lookNow, style, culture, pal, R, r, gy, seaDir, wet, plan, pen, m.id);
  for (const g of extra) groundShade(g, gy);
  parts.push(...extra);

  // The houses fill what room is left; more of them in a thriving town, fewer in a troubled one.
  plan.settle(1, 0.88 + thrive * 0.1);
  if (set?.path && ruin < 0.5) plan.beside(set.path, set, 3);
  const city = Math.max(0, Math.min(1, (tier - 2) / 3.2));
  plan.plots.forEach((p, i) => {
    const near = 1 - Math.min(1, Math.hypot(p.x, p.z) / R);
    drawHouse(pen, style, culture, pal, p, gy, rHouse, {
      city: p.suburb ? city * 0.2 : city * (0.45 + near * 0.75),
      burnt: ruin > 0 && unit(m.id, i) < ruin * 0.62,
    });
  });
  if (!far) drawYards(pen, plan, style, gy);
  // The town's ground: worn earth or paving inside the walls, and its streets, better laid with
  // each level of roads.
  const ground: RGB = ruin > 0 ? scorch(pal.ground, ruin) : worn(pal.ground);
  if ((tier >= 3 && wallLevel > 0) || ruin > 0) drawGround(pen, plan, gy, ground);
  const roads = b['roads'] ?? 0;
  if (tier >= 2 || roads > 0)
    drawStreets(
      pen,
      plan,
      gy,
      roads >= 2 || tier >= 5 ? PAVED : EARTH_ROAD,
      roads > 0 ? (roads >= 2 ? C.stone : C.earth) : null,
    );
  if (set?.path) drawPath(pen, set.path, 0.012, gy, PATH);
  if (wallLevel > 0)
    drawWalls(pen, plan, style, pal, gy, {
      level: wallLevel,
      ...(m.id === 'constantinople' && seaDir >= 0 ? { double: true, sea: seaDir } : {}),
    });

  // Fields: more with each farm level (towns out of sight show the fields of 1000).
  const farms = look.buildings ? (b['farms'] ?? 0) : tier >= 2 ? 1 : 0;
  const kind = FIELD[culture] ?? 'strips';
  const nFields =
    style === 'aboriginal' ? 0 : Math.max(1, (farms > 0 ? 2 + farms * 2 : 1) + (thrive - 1) * 2);
  const free = (dx: number, dz: number) =>
    dryAt(dx, dz) &&
    Math.hypot(dx, dz) > plan.edge(Math.atan2(dz, dx)) + 0.03 &&
    plan.fromStreet(dx, dz) > 0.006 &&
    plan.clear(dx, dz, 0) &&
    plan.plots.every((p) => !p.suburb || Math.hypot(p.x - dx, p.z - dz) > 0.024);
  const tilled: [number, number][] = [];
  for (let i = 0, tries = 0; i < nFields && tries < nFields * 14; tries++) {
    const a = rLand() * Math.PI * 2;
    const size = 0.115 + rLand() * 0.045;
    const d = plan.edge(a) + size * 0.72 + 0.03 + (tries / (nFields * 14)) * R * 0.9;
    const dx = Math.cos(a) * d;
    const dz = Math.sin(a) * d;
    // (No field across the path to a wonder.)
    if (set?.path?.some(([px, pz]) => Math.hypot(px - dx, pz - dz) < size * 0.72)) continue;
    if (!free(dx, dz) || tilled.some((q) => Math.hypot(q[0] - dx, q[1] - dz) < size * 1.35))
      continue;
    tilled.push([dx, dz]);
    drawFields(pen, kind, [dx, dz], -a + (rLand() - 0.5) * 0.6, size, gy, free, rLand);
    i++;
  }
  if (set) {
    const s = set;
    const trees = treesOf(72 - z / 4, y0, soilAt(s.x, s.z));
    if (setting.low) trees.n = Math.ceil(trees.n / 2);
    drawGrove(
      pen,
      plan,
      s,
      s.face,
      trees,
      gy,
      (dx, dz) =>
        !wet(dx, dz) &&
        Math.hypot(dx, dz) > plan.edge(Math.atan2(dz, dx)) + 0.02 &&
        Math.hypot(dx - s.x, dz - s.z) > s.r * 0.86 &&
        tilled.every((q) => Math.hypot(q[0] - dx, q[1] - dz) > 0.085),
      rng(`${m.id}:grove`),
    );
  }
  // Trees in the gardens and lanes.
  const dryLand = ['islamic', 'persian', 'sahel', 'nubian', 'pueblo', 'steppe'].includes(style);
  if (!far && style !== 'steppe' && ruin < 0.6)
    drawTrees(
      pen,
      plan,
      gy,
      Math.round(
        ((family === 'yards' ? 10 : 6) + tier * (family === 'yards' ? 7 : 4)) *
          (setting.low ? 0.6 : 1),
      ),
      dryLand,
      rLand,
    );

  const banner = new THREE.Color(m.color);
  const bannerRGB: RGB = [banner.r, banner.g, banner.b];
  // A harbour on the side facing the water: more piers and ships with each port level, and more
  // boats in a thriving port (Phase 14a).
  if (look.port && seaDir >= 0) {
    const level = Math.max(1, b['ports'] ?? (tier >= 5 ? 2 : 1));
    const sea = -y0 / TOWN_SCALE;
    drawHarbour(
      pen,
      style,
      plan,
      seaDir,
      sea,
      Math.min(3, level),
      1 + level * 2 + Math.max(0, thrive - 1) * 3,
      pal.stone,
      gy,
      rng(`${m.id}:harbour`),
      setting.low
        ? undefined
        : (at, rot, k) => {
            const s = 0.36 * k;
            const place = new THREE.Matrix4()
              .makeRotationY(rot)
              .scale(new THREE.Vector3(s, s, s))
              .setPosition(at[0], at[1], at[2]);
            for (const g of ship(shipKindFor(look.group, culture), bannerRGB, 0, 0))
              parts.push(g.applyMatrix4(place));
          },
    );
    if (level >= 3) {
      // A lighthouse at the harbour mouth.
      const a = seaDir + 0.7;
      const d = plan.edge(a) + 0.03;
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      const ly = gy(lx, lz);
      pen.foot = ly;
      pen.drum([lx, ly - 0.006, lz], 0.0105, 0.0072, 0.07, 10, pal.stone, pal.stone);
      pen.drum([lx, ly + 0.064, lz], 0.0052, 0.0052, 0.007, 8, [255, 214, 120]);
      pen.drum([lx, ly + 0.071, lz], 0.0072, 0, 0.0056, 8, C.lead);
    }
  }
  // The realm's banner over the centre.
  const poleH = 0.1 + tier * 0.02;
  const px = Math.min(core, R * 0.6) * 0.92;
  const py = gy(px, -px * 0.5);
  parts.push(part(cyl(0.0016, 0.0016, poleH, 5), DARK_WOOD, [px, py, -px * 0.5]));
  parts.push(
    cloth(box(0.0016, 0.024, 0.042), bannerRGB, [px, py + poleH - 0.026, -px * 0.5 + 0.021]),
  );
  const drawn = pen.geometry();
  // The finest things last, so that from far away they can be left undrawn (see `townDetail`).
  const large = parts.filter((g) => !tiny.has(g));
  const fine = far
    ? []
    : [...parts.filter((g) => tiny.has(g)), pen.apart.geometry()].filter((g) => !!g);
  const all = mergeParts(
    [...(far ? [plainer(large, gy)] : large), drawn, ...fine].filter((g) => !!g),
  );
  // (The merge copied what was drawn.)
  pen.apart.free();
  pen.free();
  const numbers = (name: string) => all.getAttribute(name).array as Float32Array<ArrayBuffer>;
  const { center, radius } = all.boundingSphere!;
  return {
    position: numbers('position'),
    normal: numbers('normal'),
    color: numbers('color'),
    wave: numbers('wave'),
    surf: numbers('surf'),
    ball: [center.x, center.y, center.z, radius],
    coarse:
      all.getAttribute('position').count -
      fine.reduce((n, g) => n + (g.getAttribute('position')?.count ?? 0), 0),
    ...(wonder ? { wonder: placed } : {}),
    ...(grounded ? { grounded } : {}),
    years: landmarkYears(m.id, year),
  };
}

/** How regular each people laid out its lanes (0 crooked … 1 straight). */
const ORDER: Record<string, number> = {
  andes: 0.8,
  central_mexican: 0.9,
  dravidian: 0.6,
  north_indian: 0.2,
  german: 0.25,
};
/** Faiths whose houses of worship are shown lying the same way everywhere. */
const EAST: ReadonlySet<string> = new Set([
  'latin_christianity',
  'eastern_orthodox',
  'miaphysite',
  'church_of_the_east',
]);
const EARTH_ROAD: RGB = [158, 134, 100];
const PAVED: RGB = named([164, 154, 134], S.stone);

/**
 * The height of the land as it is drawn: the near ground's own triangles (terrain.ts builds one
 * vertex every `step` samples), so fields, streets and walls lie on it exactly instead of on the
 * smoother true height, which it cuts across on slopes.
 */
export function landMesh(f: HeightField, step: number): (x: number, z: number) => number {
  const known = new Map<number, number>();
  const cell = step / f.per;
  const off = 0.5 / f.per;
  const at = (i: number, j: number): number => {
    const key = j * 100_003 + i;
    let y = known.get(key);
    if (y === undefined) known.set(key, (y = groundAt(f, i * cell + off, j * cell + off)));
    return y;
  };
  return (x, z) => {
    const fx = (x - off) / cell;
    const fz = (z - off) / cell;
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const b = at(i + 1, j);
    const c = at(i, j + 1);
    if (u + v <= 1) {
      const a = at(i, j);
      return a + (b - a) * u + (c - a) * v;
    }
    const d = at(i + 1, j + 1);
    return d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
}

/** The colour of trodden ground: the culture's own, warmed and worn. */
function worn(g: RGB): RGB {
  return [
    Math.round(g[0] * 0.55 + 152 * 0.45),
    Math.round(g[1] * 0.55 + 132 * 0.45),
    Math.round(g[2] * 0.55 + 100 * 0.45),
  ];
}

/** How ruined a town is (1: just sacked, 0: rebuilt), from the years since its sack. Exported for tests. */
export function sackRuin(yearsAgo: number | undefined): number {
  if (yearsAgo === undefined || yearsAgo < 0) return 0;
  return Math.max(0, Math.min(1, 1 - yearsAgo / RUIN_YEARS));
}
/** Years until a sacked town has rebuilt (display only). */
const RUIN_YEARS = 8;
const CHAR: RGB = [46, 40, 36];

/** The ground's colour scorched by fire, `k` 0–1. */
function scorch(ground: RGB, k: number): RGB {
  const t = 0.75 * k;
  return [
    Math.round(ground[0] * (1 - t) + CHAR[0] * t),
    Math.round(ground[1] * (1 - t) + CHAR[1] * t),
    Math.round(ground[2] * (1 - t) + CHAR[2] * t),
  ];
}

/** A fixed number in [0, 1) for a town and an index. */
function unit(id: string, i: number): number {
  let h = 2166136261 ^ i;
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
}

/**
 * Soft shade where walls meet the ground (graphics pass): the lower part of every wall, tower and
 * house side is darker, as light is blocked near the ground, which settles the buildings into the
 * land. Upward-facing surfaces (roofs, the town's ground) keep their colour.
 */
function groundShade(g: THREE.BufferGeometry, gy: (x: number, z: number) => number): void {
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const col = g.getAttribute('color');
  if (!pos || !nrm || !col || !pos.count || !Number.isFinite(pos.getX(0))) return;
  const foot = gy(pos.getX(0), pos.getZ(0));
  for (let i = 0; i < pos.count; i++) {
    if (nrm.getY(i) > 0.85) continue;
    const t = Math.min(1, Math.max(0, (pos.getY(i) - foot) / 0.022));
    const k = 0.6 + 0.4 * t * t * (3 - 2 * t);
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  }
  col.needsUpdate = true;
}

/**
 * The grass a great building stands on (a wide, thin, green plate at its foot) takes the colour of
 * the land around it, so that it does not lie there like a dish.
 */
function turfLike(
  g: THREE.BufferGeometry,
  feet: THREE.Box3,
  soil: readonly [number, number, number],
): void {
  const b = g.boundingBox;
  const col = g.getAttribute('color');
  if (!b || !col?.count) return;
  if (b.max.y - b.min.y > 0.0036 || b.min.y > 0.002) return;
  if (b.max.x - b.min.x < (feet.max.x - feet.min.x) * 0.6) return;
  const [r, green, blue] = [col.getX(0), col.getY(0), col.getZ(0)];
  if (green < r * 0.85 || green < blue * 1.25) return;
  paint(g, soil);
}

/** The round lawn or square a building stands on (its widest thin plate), if it is a round one. */
function roundFoot(list: Parts, feet: THREE.Box3): THREE.Box3 | undefined {
  let best: { box: THREE.Box3; g: THREE.BufferGeometry } | undefined;
  for (const g of list) {
    const box = g.boundingBox!;
    if (box.min.y > 0.002 || box.max.y - box.min.y > 0.006) continue;
    if (box.max.x - box.min.x < (feet.max.x - feet.min.x) * 0.6) continue;
    if (!best || box.max.x - box.min.x > best.box.max.x - best.box.min.x) best = { box, g };
  }
  if (!best) return undefined;
  const { box, g } = best;
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = ((p.getX(i) - box.min.x) / (box.max.x - box.min.x)) * 2 - 1;
    const v = ((p.getZ(i) - box.min.z) / (box.max.z - box.min.z)) * 2 - 1;
    if (u * u + v * v > 1.35) return undefined;
  }
  return box;
}

/** Whether a hill carries everything that touches the ground (but for a step at its edge). */
function covers(hill: THREE.BufferGeometry, list: Parts): boolean {
  const h = hill.boundingBox!;
  const by = 0.012;
  return list.every((g) => {
    const b = g.boundingBox!;
    return (
      b.min.y > 0.002 ||
      (b.min.x > h.min.x - by &&
        b.max.x < h.max.x + by &&
        b.min.z > h.min.z - by &&
        b.max.z < h.max.z + by)
    );
  });
}

/**
 * Lays a hill over the land where it is set down: its foot follows the ground, its top stays level,
 * and its lower slopes have the ground's own colour.
 */
function layHill(
  g: THREE.BufferGeometry,
  land: (x: number, z: number) => number,
  soil: (x: number, z: number) => readonly [number, number, number] | null,
): void {
  const { bare, rock } = g.userData['hill'] as Hill;
  const [pos, col, surf] = ['position', 'color', 'surf'].map(
    (k) => g.getAttribute(k) as THREE.BufferAttribute,
  ) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
  const top = g.boundingBox!.max.y || 1;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const t = Math.min(1, Math.max(0, y / top));
    pos.setY(i, y + land(x, z) * (1 - t));
    const c = bare && soil(x, z);
    if (!c) continue;
    const u = bare[i]!;
    const [r, k, b] = [0, 1, 2].map((j) => c[j]! * (1 - u) + rock[j]! * u) as [
      number,
      number,
      number,
    ];
    col.setXYZ(i, r, k, b);
  }
  // Grass is drawn as the land is, whole faces at a time; rock keeps its plain colour.
  if (bare)
    for (let i = 0; i + 2 < pos.count; i += 3)
      if (bare[i]! + bare[i + 1]! + bare[i + 2]! < 1.2)
        for (let j = i; j < i + 3; j++) surf.setX(j, S.ground);
}

function paint(g: THREE.BufferGeometry, c: readonly [number, number, number]): void {
  const col = g.getAttribute('color');
  for (let i = 0; i < col.count; i++) col.setXYZ(i, c[0], c[1], c[2]);
}

/** How much of a town of each size the building at its heart may take: a wonder, and any other. */
const HEART_WONDER = [0.42, 0.46, 0.52, 0.64, 0.74, 0.74] as const;
const HEART_ROOM = [0.42, 0.46, 0.52, 0.58, 0.62, 0.62] as const;

const BEACH = [0.66, 0.57, 0.4] as const;
/** A blue base (a moat or a pool) stays water. */
const isWater = (c: RGB) => c[2] > c[0] * 1.2;
