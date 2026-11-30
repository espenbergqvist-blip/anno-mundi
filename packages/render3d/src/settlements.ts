/**
 * Settlements on the 3D map (Phase 10): small towns built from simple shapes, in the architecture
 * of their culture group, coloured by their regional culture, growing with their size. The main
 * religious building follows the town's faith; capitals have a palace or keep; walls, harbours
 * and the realm's banner show; the eight Great Cities have their own landmarks.
 * Everything is original and generated in code.
 */
import * as THREE from 'three';
import type { Marker, SettlementLook } from '@anno/render';
import { groundAt, type HeightField } from './heights.ts';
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
} from './geometry.ts';

type Parts = THREE.BufferGeometry[];

/** Architecture families (one or more per culture group). */
type Style =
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

interface Pal {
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
): Pal => ({ wall, wall2, roof, roof2, stone, wood, dome: domeC, accent, ground });

// Colours (sRGB 0–255). Shared tones first.
const LIME: RGB = [236, 230, 214];
const CREAM: RGB = [222, 210, 182];
const OCHRE: RGB = [196, 160, 104];
const MUD: RGB = [176, 120, 78];
const MUD_LIGHT: RGB = [204, 160, 112];
const TERRACOTTA: RGB = [172, 82, 52];
const SLATE: RGB = [86, 92, 104];
const THATCH: RGB = [160, 132, 78];
const THATCH_DARK: RGB = [122, 98, 58];
const TURF: RGB = [92, 110, 64];
const LOG: RGB = [112, 78, 48];
const DARK_WOOD: RGB = [70, 48, 32];
const GREY_STONE: RGB = [150, 146, 138];
const SANDSTONE: RGB = [196, 156, 112];
const RED_SANDSTONE: RGB = [170, 92, 70];
const BRICK: RGB = [160, 92, 66];
const LEAD: RGB = [120, 128, 136];
const GOLD: RGB = [214, 172, 64];
const TURQUOISE: RGB = [58, 150, 160];
const GREEN_TILE: RGB = [70, 120, 90];
const GREY_TILE: RGB = [104, 110, 116];
const RED_LACQUER: RGB = [164, 44, 36];
const FELT: RGB = [226, 218, 196];
const DIRT: RGB = [130, 112, 84];
const PAVING: RGB = [150, 140, 122];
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
      [150, 70, 46],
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
      [184, 96, 60],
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
      [190, 104, 62],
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
      [190, 104, 62],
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
      [160, 92, 62],
      [180, 110, 74],
      THATCH,
      THATCH_DARK,
      MUD,
      LOG,
      MUD,
      [40, 60, 140],
      [150, 96, 66],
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
      [210, 170, 110],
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
      [190, 150, 60],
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

/** Towns are modelled at this fraction of their shown size. */
export const TOWN_SCALE = 2.2;
const RADIUS = [0.2, 0.26, 0.32, 0.38, 0.44, 0.5];
const HOUSES = [5, 8, 12, 17, 23, 30];

/** A town's shown radius in tiles (for placing armies at its edge). */
export function townRadius(tier: number): number {
  return (RADIUS[Math.min(6, Math.max(1, tier)) - 1] ?? 0.3) * TOWN_SCALE;
}

// ---------------------------------------------------------------------------------------------
// Houses

function house(
  style: Style,
  pal: Pal,
  r: () => number,
  at: [number, number, number],
  rot: number,
  s: number,
): Parts {
  const [x, y, z] = at;
  const w = (0.045 + r() * 0.03) * s;
  const d = (0.035 + r() * 0.02) * s;
  const h = (0.03 + r() * 0.02) * s;
  const wallC = r() < 0.75 ? pal.wall : pal.wall2;
  const roofC = r() < 0.8 ? pal.roof : pal.roof2;
  const out: Parts = [];
  switch (style) {
    case 'latin':
    case 'slavic':
    case 'byzantine': {
      const tall = r() < 0.3 ? 1.6 : 1;
      out.push(part(box(w, h * tall, d), wallC, [x, y, z], rot));
      const roofH = style === 'byzantine' ? h * 0.35 : style === 'slavic' ? h * 0.9 : h * 0.7;
      out.push(part(gable(w * 1.08, d * 1.15, roofH), roofC, [x, y + h * tall, z], rot));
      break;
    }
    case 'norse': {
      const L = w * 1.8;
      out.push(part(box(L, h * 0.7, d), wallC, [x, y, z], rot));
      out.push(part(gable(L * 1.02, d * 1.25, h * 0.75), roofC, [x, y + h * 0.7, z], rot));
      break;
    }
    case 'islamic':
    case 'persian':
    case 'swahili':
    case 'indian':
    case 'dravidian':
    case 'tibetan':
    case 'meso':
    case 'pueblo': {
      const tall = style === 'tibetan' ? 1.4 : r() < 0.35 ? 1.5 : 1;
      out.push(part(box(w, h * tall, d), wallC, [x, y, z], rot));
      // Parapet line, or a small dome on some houses of the dry lands.
      out.push(
        part(
          box(w * 1.02, h * 0.12, d * 1.02),
          style === 'tibetan' ? pal.wall2 : pal.wall2,
          [x, y + h * tall, z],
          rot,
        ),
      );
      if (style === 'persian' && r() < 0.25)
        out.push(
          part(cyl(w * 0.08, w * 0.08, h * 0.9), pal.wall2, [x + w * 0.3, y + h * tall, z], rot),
        );
      if (style === 'pueblo' && r() < 0.5)
        out.push(part(box(w * 0.6, h, d * 0.6), wallC, [x, y + h * tall, z], rot));
      break;
    }
    case 'sahel':
    case 'nubian': {
      if (r() < 0.45) {
        // Round house with a conical thatch, or a granary.
        const rr = w * 0.45;
        out.push(part(cyl(rr, rr, h, 9), wallC, [x, y, z]));
        out.push(
          part(cone(rr * 1.25, h * 0.9, 9), style === 'nubian' ? pal.wall : roofC, [x, y + h, z]),
        );
      } else {
        out.push(part(box(w, h, d), wallC, [x, y, z], rot));
        if (style === 'nubian' && r() < 0.5)
          out.push(part(dome(w * 0.28, 8), pal.wall, [x, y + h, z]));
        else out.push(part(box(w * 1.02, h * 0.1, d * 1.02), pal.wall2, [x, y + h, z], rot));
      }
      break;
    }
    case 'ethiopian':
    case 'bantu':
    case 'amazonian':
    case 'aboriginal': {
      const rr = w * (style === 'amazonian' && r() < 0.2 ? 0.9 : 0.45);
      const hh = style === 'aboriginal' ? h * 0.5 : h;
      out.push(part(cyl(rr, rr, hh, 9), wallC, [x, y, z]));
      out.push(
        part(cone(rr * 1.3, hh * (style === 'amazonian' ? 1.6 : 1.1), 9), roofC, [x, y + hh, z]),
      );
      break;
    }
    case 'steppe': {
      const rr = w * 0.42;
      out.push(part(cyl(rr, rr, h * 0.6, 10), wallC, [x, y, z]));
      out.push(
        part(cone(rr * 1.05, h * 0.45, 10), r() < 0.85 ? pal.roof : pal.roof2, [x, y + h * 0.6, z]),
      );
      break;
    }
    case 'chinese':
    case 'japanese': {
      out.push(part(box(w, h, d), wallC, [x, y, z], rot));
      out.push(part(eaveRoof(w * 1.25, d * 1.35, h * 0.6), pal.roof, [x, y + h, z], rot));
      break;
    }
    case 'seasia': {
      // A house on stilts with a steep thatched roof.
      const post = h * 0.6;
      for (const [px, pz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const)
        out.push(
          part(
            box(w * 0.06, post, w * 0.06),
            pal.wood,
            [x + px * w * 0.4, y, z + pz * d * 0.4],
            rot,
          ),
        );
      out.push(part(box(w, h * 0.7, d), wallC, [x, y + post, z], rot));
      out.push(part(gable(w * 1.15, d * 1.3, h * 1.1), roofC, [x, y + post + h * 0.7, z], rot));
      break;
    }
    case 'andes': {
      out.push(part(box(w, h * 0.8, d), wallC, [x, y, z], rot));
      out.push(part(hip(w * 1.1, d * 1.15, h * 0.9), roofC, [x, y + h * 0.8, z], rot));
      break;
    }
    case 'mound': {
      out.push(part(box(w, h * 0.7, d), wallC, [x, y, z], rot));
      out.push(part(hip(w * 1.15, d * 1.2, h * 0.9), roofC, [x, y + h * 0.7, z], rot));
      break;
    }
    case 'polynesian': {
      out.push(part(box(w * 1.2, h * 0.35, d), pal.wood, [x, y, z], rot));
      out.push(part(gable(w * 1.3, d * 1.4, h * 0.95), roofC, [x, y + h * 0.35, z], rot));
      break;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Religious buildings, by faith and culture

function worship(look: SettlementLook, style: Style, pal: Pal, s: number, culture: string): Parts {
  const out: Parts = [];
  const rel = look.religion;
  const k = s; // scale with town size
  const christianWest = rel === 'latin_christianity';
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
    case 'latin':
    case 'norse':
    case 'slavic':
    case 'byzantine': {
      // A stone keep with corner turrets (a wooden hall in the north if not a castle).
      const W = (castle ? 0.09 : 0.07) * k;
      const H = (castle ? 0.11 : 0.08) * k;
      out.push(part(box(W, H, W), style === 'norse' && !castle ? DARK_WOOD : pal.stone, [0, 0, 0]));
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        out.push(
          part(cyl(W * 0.14, W * 0.14, H * 1.2, 8), pal.stone, [dx * W * 0.5, 0, dz * W * 0.5]),
        );
        out.push(
          part(cone(W * 0.17, H * 0.35, 8), style === 'slavic' ? pal.roof2 : SLATE, [
            dx * W * 0.5,
            H * 1.2,
            dz * W * 0.5,
          ]),
        );
      }
      break;
    }
    case 'islamic':
    case 'persian':
    case 'sahel':
    case 'nubian':
    case 'swahili':
    case 'indian':
    case 'dravidian': {
      // A walled palace (or a kasbah tower for a castle).
      const W = 0.1 * k;
      out.push(part(box(W, 0.04 * k, W), pal.wall2, [0, 0, 0]));
      out.push(part(box(W * 0.5, 0.08 * k, W * 0.5), pal.wall, [0, 0, 0]));
      for (const [dx, dz] of [
        [-1, -1],
        [1, 1],
      ] as const)
        out.push(
          part(
            cyl(W * 0.12, W * 0.16, castle ? 0.11 * k : 0.07 * k, 4),
            pal.wall,
            [dx * W * 0.45, 0, dz * W * 0.45],
            Math.PI / 4,
          ),
        );
      if (style === 'indian' || style === 'dravidian')
        out.push(part(dome(W * 0.14, 8), pal.dome, [0, 0.08 * k, 0]));
      break;
    }
    case 'chinese':
    case 'japanese':
    case 'tibetan': {
      // A palace hall on a raised terrace (or a stepped fortress for Tibet).
      const W = 0.12 * k;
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
      out.push(
        part(
          eaveRoof(W * 1.35, W * 0.85, 0.035 * k),
          style === 'chinese' && pal.roof2[0] > 150 ? pal.roof2 : pal.roof,
          [0, 0.05 * k, 0],
        ),
      );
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

function walls(style: Style, pal: Pal, R: number, level: number): Parts {
  const out: Parts = [];
  const h = 0.028 + level * 0.012;
  const palisade = [
    'norse',
    'steppe',
    'mound',
    'amazonian',
    'polynesian',
    'seasia',
    'ethiopian',
  ].includes(style);
  const mud = ['sahel', 'nubian', 'swahili'].includes(style);
  const color = palisade ? LOG : mud ? pal.wall : style === 'bantu' ? pal.stone : pal.stone;
  if (style === 'chinese' || style === 'japanese') {
    // A square city wall with corner towers and gatehouses.
    const S = R * 1.05;
    for (const [dx, dz, w, d] of [
      [0, -S, S * 2, 0.02],
      [0, S, S * 2, 0.02],
      [-S, 0, 0.02, S * 2],
      [S, 0, 0.02, S * 2],
    ] as const)
      out.push(part(box(w, h, d), GREY_STONE, [dx, 0, dz]));
    for (const [dx, dz] of [
      [-S, -S],
      [S, -S],
      [-S, S],
      [S, S],
      [0, S],
      [0, -S],
    ] as const) {
      out.push(part(box(0.05, h * 1.4, 0.05), GREY_STONE, [dx, 0, dz]));
      out.push(part(eaveRoof(0.07, 0.07, 0.025), pal.roof, [dx, h * 1.4, dz]));
    }
    return out;
  }
  const n = Math.max(10, Math.round(R * 60));
  const towerEvery = palisade ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const a2 = ((i + 1) / n) * Math.PI * 2;
    const x0 = Math.cos(a) * R;
    const z0 = Math.sin(a) * R;
    const x1 = Math.cos(a2) * R;
    const z1 = Math.sin(a2) * R;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const rot = -Math.atan2(z1 - z0, x1 - x0);
    if (palisade) {
      out.push(part(box(len, h * 0.9, 0.012), color, [mx, 0, mz], rot));
    } else {
      out.push(part(box(len * 1.02, h, 0.016), color, [mx, 0, mz], rot));
    }
    if (i % towerEvery === 0) {
      if (palisade) out.push(part(box(0.03, h * 1.5, 0.03), LOG, [x0, 0, z0], rot));
      else {
        out.push(part(cyl(0.022, 0.026, h * 1.4, 8), color, [x0, 0, z0]));
        if (style === 'latin' || style === 'slavic')
          out.push(
            part(cone(0.03, h * 0.6, 8), style === 'slavic' ? pal.roof2 : SLATE, [x0, h * 1.4, z0]),
          );
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Harbours and boats

function boat(style: Style, pal: Pal, at: [number, number, number], rot: number): Parts {
  const out: Parts = [];
  const [x, y, z] = at;
  const hull = style === 'norse' ? DARK_WOOD : LOG;
  out.push(part(box(0.11, 0.015, 0.03), hull, [x, y, z], rot));
  if (style === 'amazonian' || style === 'polynesian' || style === 'mound' || style === 'meso')
    return out;
  out.push(part(cyl(0.002, 0.002, 0.08, 4), DARK_WOOD, [x, y + 0.015, z], rot));
  const sail: RGB =
    style === 'norse'
      ? [170, 50, 40]
      : style === 'chinese' || style === 'japanese'
        ? [170, 120, 70]
        : [232, 224, 204];
  if (
    style === 'islamic' ||
    style === 'persian' ||
    style === 'swahili' ||
    style === 'indian' ||
    style === 'dravidian'
  )
    out.push(part(cone(0.035, 0.07, 3), sail, [x, y + 0.03, z], rot, [1, 1, 0.12]));
  else out.push(part(box(0.004, 0.05, 0.06), sail, [x, y + 0.035, z], rot + Math.PI / 2));
  void pal;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Great Cities (owner decision, Phase 7: the eight cities of the Long campaign)

function landmark(id: string, pal: Pal): Parts | null {
  const out: Parts = [];
  switch (id) {
    case 'constantinople': {
      // A vast domed church with half-domes, and the land walls.
      out.push(part(box(0.2, 0.08, 0.17), [196, 160, 130], [0, 0, 0]));
      out.push(part(cyl(0.07, 0.07, 0.03, 20), [196, 160, 130], [0, 0.08, 0]));
      out.push(part(dome(0.08, 20), LEAD, [0, 0.11, 0]));
      out.push(part(dome(0.05, 14), LEAD, [0.08, 0.08, 0]));
      out.push(part(dome(0.05, 14), LEAD, [-0.08, 0.08, 0]));
      return out;
    }
    case 'baghdad': {
      // The Round City: concentric walls around a green dome.
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        out.push(
          part(
            box(0.06, 0.04, 0.015),
            pal.wall2,
            [Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25],
            -a + Math.PI / 2,
          ),
        );
      }
      out.push(part(box(0.09, 0.06, 0.09), pal.wall, [0, 0, 0]));
      out.push(part(dome(0.06, 16), GREEN_TILE, [0, 0.06, 0]));
      return out;
    }
    case 'cairo': {
      // A congregational mosque with several minarets, and the Nile palaces.
      out.push(part(box(0.2, 0.05, 0.16), LIME, [0, 0, 0]));
      out.push(part(dome(0.05, 14), SANDSTONE, [0, 0.05, 0]));
      for (const [dx, dz] of [
        [-0.09, -0.07],
        [0.09, -0.07],
        [0.09, 0.07],
      ] as const) {
        out.push(part(cyl(0.012, 0.016, 0.17, 10), LIME, [dx, 0, dz]));
        out.push(part(cone(0.013, 0.03, 10), SANDSTONE, [dx, 0.17, dz]));
      }
      return out;
    }
    case 'kaifeng': {
      // A tall brick pagoda and a palace hall.
      for (let i = 0; i < 11; i++) {
        const sc = 1 - i * 0.05;
        out.push(part(cyl(0.035 * sc, 0.035 * sc, 0.025, 8), [120, 100, 80], [0.1, i * 0.03, 0]));
        out.push(part(cyl(0.05 * sc, 0.05 * sc, 0.005, 8), GREY_TILE, [0.1, i * 0.03 + 0.025, 0]));
      }
      out.push(part(box(0.16, 0.04, 0.09), RED_LACQUER, [-0.08, 0, 0]));
      out.push(part(eaveRoof(0.22, 0.14, 0.05), [200, 160, 60], [-0.08, 0.04, 0]));
      return out;
    }
    case 'cordoba': {
      // A great mosque: a long hall of many roofs and a square minaret.
      for (let i = 0; i < 6; i++)
        out.push(
          part(gable(0.04, 0.22, 0.025), TERRACOTTA, [-0.1 + i * 0.04, 0.05, 0], Math.PI / 2),
        );
      out.push(part(box(0.24, 0.05, 0.22), CREAM, [0, 0, 0]));
      out.push(part(box(0.04, 0.2, 0.04), SANDSTONE, [0.15, 0, 0.12]));
      out.push(part(dome(0.02, 8), GOLD, [0.15, 0.2, 0.12]));
      return out;
    }
    case 'rome': {
      // A great basilica and the ruined amphitheatre.
      out.push(part(box(0.22, 0.07, 0.08), CREAM, [0, 0, 0]));
      out.push(part(gable(0.22, 0.09, 0.04), TERRACOTTA, [0, 0.07, 0]));
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const hh = i % 5 === 0 ? 0.03 : 0.07;
        out.push(
          part(
            box(0.035, hh, 0.02),
            [200, 186, 160],
            [0.25 + Math.cos(a) * 0.1, 0, 0.2 + Math.sin(a) * 0.07],
            -a + Math.PI / 2,
          ),
        );
      }
      return out;
    }
    case 'yasodharapura': {
      // A great temple-mountain with five towers and a moat.
      out.push(part(box(0.5, 0.004, 0.5), [60, 110, 140], [0, 0, 0]));
      for (let i = 0; i < 4; i++)
        out.push(
          part(box(0.34 - i * 0.07, 0.03, 0.34 - i * 0.07), [150, 140, 118], [0, i * 0.03, 0]),
        );
      out.push(part(PRANG, [150, 140, 118], [0, 0.12, 0], 0, [0.05, 0.12, 0.05]));
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const)
        out.push(part(PRANG, [150, 140, 118], [dx * 0.08, 0.09, dz * 0.08], 0, [0.03, 0.08, 0.03]));
      return out;
    }
    case 'thanjavur': {
      // The great vimana: a tall stepped pyramidal tower.
      out.push(part(box(0.18, 0.04, 0.18), [206, 176, 130], [0, 0, 0]));
      for (let i = 0; i < 12; i++)
        out.push(
          part(
            box(0.14 - i * 0.01, 0.022, 0.14 - i * 0.01),
            i % 2 ? [214, 186, 140] : [196, 164, 120],
            [0, 0.04 + i * 0.022, 0],
          ),
        );
      out.push(part(dome(0.025, 10), GOLD, [0, 0.304, 0]));
      return out;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------

const TOWN_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.82,
  metalness: 0.02,
});

/** Builds a settlement model, sitting on the terrain around (x, z). */
export function settlementModel(m: Marker, f: HeightField, x: number, z: number): THREE.Object3D {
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
  const r = rng(m.id);
  const y0 = groundAt(f, x, z);
  // Towns are modelled small and shown TOWN_SCALE times larger, so they read at campaign zoom.
  const gy = (dx: number, dz: number) =>
    (groundAt(f, x + dx * TOWN_SCALE, z + dz * TOWN_SCALE) - y0) / TOWN_SCALE;
  const tier = Math.min(6, Math.max(1, look.tier));
  const R = RADIUS[tier - 1]!;
  const s = 0.8 + tier * 0.12;
  const parts: Parts = [];
  // The town's ground: a patch of trodden earth or paving.
  // A patch of trodden ground or paving under bigger towns (villages sit on the open land).
  if (tier >= 3) parts.push(part(cyl(R * 0.8, R * 0.82, 0.004, 20), pal.ground, [0, -0.002, 0]));
  // Centre: the Great City landmark, or the main religious building.
  const lm = look.greatCity ? landmark(m.id, pal) : null;
  const centre =
    lm ??
    worship(
      look,
      style,
      pal,
      s,
      CULTURE[look.culture] ? look.culture : (GROUP_DEFAULT[look.group] ?? ''),
    );
  const cy0 = gy(0, 0);
  centre.forEach((g) => g.translate(0, cy0, 0));
  parts.push(...centre);
  // The seat of power: capitals and castles.
  if (look.capital || look.castle || tier >= 5) {
    const a = r() * Math.PI * 2;
    const dx = Math.cos(a) * R * 0.55;
    const dz = Math.sin(a) * R * 0.55;
    const seatParts = seat(style, pal, s, look.castle);
    const yy = gy(dx, dz);
    seatParts.forEach((g) => g.translate(dx, yy, dz));
    parts.push(...seatParts);
  }
  // Houses on rings around the centre.
  const n = HOUSES[tier - 1]!;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = R * (0.35 + 0.62 * Math.sqrt(r()));
    const dx = Math.cos(a) * d;
    const dz = Math.sin(a) * d;
    const rot = style === 'chinese' || style === 'japanese' ? 0 : -a + (r() - 0.5) * 0.6;
    parts.push(...house(style, pal, r, [dx, gy(dx, dz), dz], rot, s));
  }
  // Walls (castles always have some).
  const wallLevel = look.castle ? Math.max(1, look.walls) : look.walls;
  if (wallLevel > 0) {
    const w = walls(style, pal, R * 1.08, wallLevel);
    parts.push(...w);
  }
  // A harbour on the side facing the water.
  if (look.port) {
    let best = -1;
    let bestY = Infinity;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const hy = groundAt(f, x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9);
      const raw =
        f.y[
          Math.floor((z + Math.sin(a) * 0.9) * f.per) * f.w +
            (((Math.floor((x + Math.cos(a) * 0.9) * f.per) % f.w) + f.w) % f.w)
        ];
      const wet = raw !== undefined && raw < 0;
      if (wet && hy <= bestY) {
        bestY = hy;
        best = a;
      }
    }
    if (best >= 0) {
      const dx = Math.cos(best);
      const dz = Math.sin(best);
      const pier = R * 1.0;
      parts.push(
        part(
          box(0.2, 0.012, 0.025),
          LOG,
          [dx * (pier + 0.05), -y0 + 0.006, dz * (pier + 0.05)],
          -best,
        ),
      );
      parts.push(
        ...boat(style, pal, [dx * (pier + 0.18), -y0 + 0.004, dz * (pier + 0.18) + 0.05], -best),
      );
    }
  }
  // The realm's banner over the centre.
  const banner = new THREE.Color(m.color);
  const bannerRGB: RGB = [banner.r, banner.g, banner.b];
  const poleH = 0.12 + tier * 0.03;
  parts.push(part(cyl(0.003, 0.003, poleH, 5), DARK_WOOD, [R * 0.15, cy0, -R * 0.15]));
  parts.push(
    part(box(0.002, 0.035, 0.06), bannerRGB, [R * 0.15, cy0 + poleH - 0.04, -R * 0.15 + 0.03]),
  );
  const geometry = mergeParts(parts);
  const mesh = new THREE.Mesh(geometry, TOWN_MAT);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.scale.setScalar(TOWN_SCALE);
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}

/** A pulsing ring for sieges (red) and captures (the new owner's colour). */
export function siegeRing(color: number): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.68, 40),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 4;
  g.add(ring);
  return g;
}
