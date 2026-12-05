/**
 * Settlements on the 3D map (Phase 10): small towns built from simple shapes, in the architecture
 * of their culture group, coloured by their regional culture, growing with their size. The main
 * religious building follows the town's faith; capitals have a palace or keep; walls, harbours
 * and the realm's banner show; the eight Great Cities have their own landmarks.
 * Everything is original and generated in code.
 */
import * as THREE from 'three';
import type { Marker, SettlementLook } from '@anno/render';
import { groundAt, heightAt, type HeightField } from './heights.ts';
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
  lin,
  swayMaterial,
} from './geometry.ts';
import { named, S, slot, withTownSurfaces } from './townSurfaces.ts';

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
const OCHRE: RGB = named([196, 160, 104], S.mud);
const MUD: RGB = named([176, 120, 78], S.mud);
const MUD_LIGHT: RGB = named([204, 160, 112], S.mud);
const TERRACOTTA: RGB = named([172, 82, 52], S.tiles);
const SLATE: RGB = named([86, 92, 104], S.slate);
const THATCH: RGB = named([160, 132, 78], S.thatch);
const THATCH_DARK: RGB = named([122, 98, 58], S.thatch);
const TURF: RGB = named([92, 110, 64], S.none);
const LOG: RGB = named([112, 78, 48], S.planks);
const DARK_WOOD: RGB = named([70, 48, 32], S.planks);
const GREY_STONE: RGB = named([150, 146, 138], S.stone);
const SANDSTONE: RGB = named([196, 156, 112], S.stone);
const RED_SANDSTONE: RGB = named([170, 92, 70], S.stone);
const BRICK: RGB = named([160, 92, 66], S.brick);
const LEAD: RGB = [120, 128, 136];
const GOLD: RGB = [214, 172, 64];
const TURQUOISE: RGB = [58, 150, 160];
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
  // The house front, for doors and windows (box-shaped houses only): its height.
  let front = 0;
  switch (style) {
    case 'latin':
    case 'slavic':
    case 'byzantine': {
      const tall = r() < 0.3 ? 1.6 : 1;
      out.push(part(box(w, h * tall, d), wallC, [x, y, z], rot));
      const roofH = style === 'byzantine' ? h * 0.35 : style === 'slavic' ? h * 0.9 : h * 0.7;
      out.push(part(gable(w * 1.08, d * 1.15, roofH), roofC, [x, y + h * tall, z], rot));
      front = h * tall;
      // A chimney on some houses of the colder lands.
      if (style !== 'byzantine' && r() < 0.45) {
        const [cx, cz] = turn(rot, w * 0.28, d * 0.18);
        out.push(
          part(
            box(w * 0.1, roofH * 0.9, w * 0.1),
            pal.stone,
            [x + cx, y + h * tall + roofH * 0.25, z + cz],
            rot,
          ),
        );
      }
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
      front = h * tall;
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
      front = h;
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
      front = h * 0.8;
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
  if (front > 0) {
    // A door and windows on the front, windows on the back (owner request, December 2026: more
    // detail close in). Upper windows on taller houses.
    const DOOR: RGB = [64, 44, 30];
    const PANE: RGB = [46, 40, 36];
    const at = (lx: number, ly: number, lz: number, g: THREE.BufferGeometry, c: RGB) => {
      const [ox, oz] = turn(rot, lx, lz);
      out.push(part(g, c, [x + ox, y + ly, z + oz], rot));
    };
    const fz = d / 2 + 0.0012;
    at(-w * 0.18, 0, fz, box(w * 0.17, front * 0.5, 0.002), DOOR);
    const rows = front > h * 1.3 ? 2 : 1;
    for (let row = 0; row < rows; row++) {
      const wy = front * (rows === 2 ? 0.3 + row * 0.38 : 0.5);
      for (const lx of row === 0 ? [w * 0.22] : [-w * 0.22, w * 0.22])
        at(lx, wy, fz, box(w * 0.12, front * 0.15, 0.002), PANE);
      for (const lx of [-w * 0.22, w * 0.22])
        at(lx, wy, -fz, box(w * 0.12, front * 0.15, 0.002), PANE);
    }
  }
  return out;
}

/** A local offset (lx along the house, lz across it) turned by `rot` about the vertical. */
function turn(rot: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [lx * c + lz * s, -lx * s + lz * c];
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

// ---------------------------------------------------------------------------------------------
// Phase 10b: what the town has built, and each culture's own details around it

type FieldKind =
  'strips' | 'paddy' | 'terrace' | 'oasis' | 'millet' | 'chinampa' | 'milpa' | 'taro' | 'herd';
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
const WHEAT: RGB = [200, 172, 92];
const GREEN_FIELD: RGB = [110, 142, 62];
const PLOUGH: RGB = [124, 96, 62];
const PADDY: RGB = [96, 160, 130];
const PADDY2: RGB = [120, 176, 104];
const WATER: RGB = [70, 120, 150];
const MILLET: RGB = [194, 162, 84];
const PALM_GREEN: RGB = [70, 120, 56];
const AWNINGS: RGB[] = [
  [200, 60, 50],
  [230, 180, 60],
  [60, 110, 170],
  [80, 150, 80],
  [170, 80, 150],
];

const palm = (x: number, y: number, z: number, h = 0.06): Parts => [
  part(cyl(0.003, 0.005, h, 5), LOG, [x, y, z]),
  part(cone(0.026, 0.012, 6), PALM_GREEN, [x, y + h, z]),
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

function field(
  kind: FieldKind,
  x: number,
  y: number,
  z: number,
  rot: number,
  sz: number,
  r: () => number,
): Parts {
  const out: Parts = [];
  const flat = (w: number, d: number, c: RGB, ox = 0, oz = 0, h = 0.003) => {
    const cx = x + ox * Math.cos(rot) + oz * Math.sin(rot);
    const cz = z - ox * Math.sin(rot) + oz * Math.cos(rot);
    out.push(part(box(w, h, d), c, [cx, y, cz], rot));
  };
  switch (kind) {
    case 'strips':
      for (let i = 0; i < 3; i++)
        flat(
          sz,
          sz / 3.3,
          [WHEAT, GREEN_FIELD, PLOUGH][Math.floor(r() * 3)]!,
          0,
          ((i - 1) * sz) / 3,
        );
      break;
    case 'paddy':
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++)
          flat(
            sz / 2.2,
            sz / 2.2,
            (i + j) % 2 ? PADDY : PADDY2,
            ((i - 0.5) * sz) / 2,
            ((j - 0.5) * sz) / 2,
          );
      break;
    case 'terrace':
      for (let i = 0; i < 3; i++)
        flat(
          sz * (1 - i * 0.25),
          sz * 0.3,
          i % 2 ? GREEN_FIELD : [130, 150, 70],
          0,
          (i - 1) * sz * 0.22,
          0.006 + i * 0.006,
        );
      break;
    case 'oasis':
      flat(sz, sz * 0.7, GREEN_FIELD);
      out.push(...palm(x - sz * 0.3, y, z), ...palm(x + sz * 0.3, y, z + sz * 0.2));
      break;
    case 'millet':
      out.push(part(cyl(sz * 0.45, sz * 0.45, 0.003, 10), MILLET, [x, y, z]));
      if (r() < 0.5)
        out.push(
          part(cyl(0.008, 0.009, 0.012, 7), MUD, [x + sz * 0.5, y, z]),
          part(cone(0.012, 0.01, 7), THATCH, [x + sz * 0.5, y + 0.012, z]),
        );
      break;
    case 'chinampa':
      for (let i = 0; i < 4; i++)
        flat(sz, sz / 7, i % 2 ? WATER : GREEN_FIELD, 0, ((i - 1.5) * sz) / 5);
      break;
    case 'milpa':
      flat(sz, sz * 0.8, [150, 130, 80]);
      for (let i = 0; i < 6; i++)
        out.push(
          part(
            cone(0.006, 0.014, 4),
            [80, 140, 50],
            [x + (r() - 0.5) * sz * 0.8, y + 0.003, z + (r() - 0.5) * sz * 0.6],
          ),
        );
      break;
    case 'taro':
      flat(sz * 0.7, sz * 0.7, [70, 120, 70]);
      flat(sz * 0.3, sz * 0.3, WATER, sz * 0.5, 0);
      break;
    case 'herd':
      for (let i = 0; i < 5; i++) {
        const sheep = r() < 0.6;
        out.push(
          ...animal(
            sheep ? [230, 226, 214] : [120, 84, 52],
            x + (r() - 0.5) * sz,
            y,
            z + (r() - 0.5) * sz,
            r() * 6.28,
          ),
        );
      }
      break;
  }
  return out;
}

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
  id = '',
): Parts {
  const out: Parts = [];
  const b = look.buildings ?? {};
  const seen = !!look.buildings;
  const tier = Math.min(6, Math.max(1, look.tier));
  // Angles around the town, away from the water.
  const dry = (a: number) =>
    seaDir < 0 || Math.abs(Math.atan2(Math.sin(a - seaDir), Math.cos(a - seaDir))) > 0.9;
  // A place on dry land around the town (null when the town is hemmed in by water).
  const spot = (d: number): [number, number, number, number] => {
    for (let k = 0; k < 24; k++) {
      const a = r() * Math.PI * 2;
      const dd = d * (k < 12 ? 1 : 0.8);
      const dx = Math.cos(a) * dd;
      const dz = Math.sin(a) * dd;
      if (!dry(a) || wet(dx, dz)) continue;
      return [dx, gy(dx, dz), dz, a];
    }
    return [NaN, 0, 0, 0];
  };
  // Fields: more with each farm level (towns out of sight show the fields of 1000).
  const farms = seen ? (b['farms'] ?? 0) : tier >= 2 ? 1 : 0;
  const kind = FIELD[culture] ?? 'strips';
  // Prosperity (Phase 14a): a thriving town works more land, a troubled one leaves some fallow.
  const thrive = look.prosperity ?? 1;
  const nFields = Math.max(1, (farms > 0 ? 2 + farms * 3 : 1) + (thrive - 1) * 2);
  for (let i = 0; i < nFields; i++) {
    const [dx, y, dz, a] = spot(R * (1.2 + r() * 0.8));
    out.push(...field(kind, dx, y + 0.001, dz, -a + (r() - 0.5) * 0.5, 0.07 + r() * 0.04, r));
  }
  // Market stalls in the square; a covered market or caravanserai at higher levels.
  const markets = b['markets'] ?? 0;
  const stalls = markets * 3 + (markets > 0 || thrive >= 2 ? Math.max(0, thrive - 1) * 2 : 0);
  for (let i = 0; i < stalls; i++) {
    const a = (i / stalls) * Math.PI * 2 + r() * 0.3;
    const dx = Math.cos(a) * R * 0.38;
    const dz = Math.sin(a) * R * 0.38;
    const y = gy(dx, dz);
    out.push(part(box(0.018, 0.01, 0.014), LOG, [dx, y, dz], -a));
    out.push(
      part(gable(0.022, 0.018, 0.008), AWNINGS[i % AWNINGS.length]!, [dx, y + 0.01, dz], -a),
    );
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
  // Roads leading out (paved from level 2).
  const roads = b['roads'] ?? 0;
  for (let i = 0; i < (roads > 0 ? 3 : 0); i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    if (!dry(a)) continue;
    for (let k = 0; k < 6; k++) {
      const d = R * (0.35 + k * 0.28);
      const dx = Math.cos(a) * d;
      const dz = Math.sin(a) * d;
      if (wet(dx, dz)) break;
      out.push(
        part(
          box(R * 0.3, 0.003, 0.01 + roads * 0.003),
          roads >= 2 ? [150, 146, 136] : [140, 118, 84],
          [dx, gy(dx, dz) + 0.002, dz],
          -a,
        ),
      );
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
  // Phase 17b-2 (owner request): a carpenter's yard: stacked planks and a ladder leaning on them.
  if ((b['carpenter'] ?? 0) > 0) {
    const [dx, y, dz, a] = spot(R * 1.2);
    for (let i = 0; i < 3; i++)
      out.push(part(box(0.05, 0.004, 0.012), LOG, [dx, y + 0.002 + i * 0.004, dz], -a));
    out.push(
      part(
        box(0.003, 0.045, 0.003),
        DARK_WOOD,
        [dx + 0.012, y + 0.02, dz - 0.008],
        -a,
        [1, 1, 1],
        0,
        0.35,
      ),
      part(
        box(0.003, 0.045, 0.003),
        DARK_WOOD,
        [dx + 0.012, y + 0.02, dz + 0.008],
        -a,
        [1, 1, 1],
        0,
        0.35,
      ),
    );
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
      const a = r() * Math.PI * 2;
      const d = R * (0.25 + r() * 0.4);
      const dx = Math.cos(a) * d;
      const dz = Math.sin(a) * d;
      const y = gy(dx, dz);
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
    const [dx, y, dz, a] = spot(R * 0.5);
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
      const [dx, y, dz] = spot(R * (1.3 + r() * 0.5));
      out.push(
        part(cyl(0.002, 0.003, 0.012, 4), LOG, [dx, y, dz]),
        part(new THREE.IcosahedronGeometry(0.012, 0), [126, 140, 104], [dx, y + 0.016, dz]),
      );
    }
  if (PALMS.has(culture))
    for (let i = 0; i < 5; i++) {
      const [dx, y, dz] = spot(R * (1.15 + r() * 0.6));
      out.push(...palm(dx, y, dz));
    }
  if (HAY.has(culture))
    for (let i = 0; i < 4; i++) {
      const [dx, y, dz] = spot(R * (1.3 + r() * 0.5));
      out.push(part(cone(0.008, 0.012, 7), [214, 186, 100], [dx, y, dz]));
    }
  if (BAOBAB.has(culture))
    for (let i = 0; i < 2; i++) {
      const [dx, y, dz] = spot(R * (1.4 + r() * 0.5));
      out.push(
        part(cyl(0.008, 0.011, 0.04, 7), [140, 120, 104], [dx, y, dz]),
        part(cyl(0.03, 0.025, 0.008, 8), [86, 116, 56], [dx, y + 0.04, dz]),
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
        if (!dry(a)) continue;
        for (let k = 0; k < 5; k++) {
          const d = R * (1.05 + k * 0.3);
          const dx = Math.cos(a) * d;
          const dz = Math.sin(a) * d;
          if (wet(dx, dz)) break;
          out.push(part(box(R * 0.32, 0.005, 0.02), [232, 226, 206], [dx, gy(dx, dz), dz], -a));
        }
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
        const [dx, y, dz] = spot(R * (1.3 + r() * 0.5));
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
    /^(core_government|walls|farms|markets|roads|ports|mines|health|learning|barracks|archery|stables|siege_works|carpenter|elephant_stables|worship_|landmark_)/;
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

const TOWN_MAT = swayMaterial(
  {
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.02,
  },
  true,
);
withTownSurfaces(TOWN_MAT, TOWN_SCALE);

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
  // After a sack (Phase 14a): fresh ruins, fading as the town rebuilds over about eight years.
  const ruin = sackRuin(look.sackedYearsAgo);
  if (ruin > 0)
    parts.push(part(cyl(R * 0.95, R * 0.97, 0.003, 28), scorch(pal.ground, ruin), [0, -0.0005, 0]));
  // The town's ground: a patch of trodden earth or paving.
  // A patch of trodden ground or paving under bigger towns (villages sit on the open land).
  if (tier >= 3) {
    // Warm, worn paving or earth rather than a flat grey (graphics pass).
    const g = pal.ground;
    const warm: RGB = [
      Math.round(g[0] * 0.55 + 150 * 0.45),
      Math.round(g[1] * 0.55 + 126 * 0.45),
      Math.round(g[2] * 0.55 + 96 * 0.45),
    ];
    parts.push(part(cyl(R * 0.8, R * 0.82, 0.004, 28), warm, [0, -0.002, 0]));
  }
  // Centre: the Great City landmark, or the main religious building.
  const culture = CULTURE[look.culture] ? look.culture : (GROUP_DEFAULT[look.group] ?? '');
  const lm = look.greatCity ? landmark(m.id, pal) : null;
  // What is built (owner request, December 2026): the house of worship grows with its level
  // (shrine, church, cathedral), and the seat of power with the government building.
  const built = look.buildings;
  const worshipLevel = built
    ? Math.max(
        0,
        ...Object.keys(built)
          .filter((k) => k.startsWith('worship_'))
          .map((k) => built[k] ?? 0),
      )
    : -1;
  const worshipScale = worshipLevel < 0 ? 1 : ([0.5, 0.72, 1, 1.32][worshipLevel] ?? 1.32);
  const govLevel = built ? (built['core_government'] ?? 0) : -1;
  const centre = lm ?? worship(look, style, pal, s * worshipScale, culture);
  const cy0 = gy(0, 0);
  centre.forEach((g) => g.translate(0, cy0, 0));
  parts.push(...centre);
  // The seat of power: capitals and castles.
  if (look.capital || look.castle || tier >= 5 || govLevel >= 3) {
    const a = r() * Math.PI * 2;
    const dx = Math.cos(a) * R * 0.55;
    const dz = Math.sin(a) * R * 0.55;
    // A residence, palace or imperial court: larger with each government level (capitals at least a palace).
    const gl = govLevel < 0 ? 0 : Math.max(govLevel, look.capital ? 4 : 0);
    const seatScale = govLevel < 0 ? 1 : 0.7 + gl * 0.1;
    const seatParts = seat(style, pal, s * seatScale, look.castle);
    const yy = gy(dx, dz);
    seatParts.forEach((g) => g.translate(dx, yy, dz));
    parts.push(...seatParts);
  }
  // Streets of trodden earth or paving leading out from the centre to the gates (towns of size 2+).
  if (tier >= 2) {
    const streets = tier >= 5 ? 6 : tier >= 3 ? 4 : 3;
    const turnA = r() * Math.PI;
    for (let i = 0; i < streets; i++) {
      const a = turnA + (i / streets) * Math.PI * 2;
      for (let k = 0; k < 4; k++) {
        const d = R * (0.22 + k * 0.22);
        const dx = Math.cos(a) * d;
        const dz = Math.sin(a) * d;
        parts.push(
          part(
            box(R * 0.24, 0.002, 0.016 + tier * 0.002),
            tier >= 4 ? PAVING : DIRT,
            [dx, gy(dx, dz) + 0.0005, dz],
            -a,
          ),
        );
      }
    }
  }
  // Houses on rings around the centre.
  const n = HOUSES[tier - 1]!;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = R * (0.35 + 0.62 * Math.sqrt(r()));
    const dx = Math.cos(a) * d;
    const dz = Math.sin(a) * d;
    const rot = style === 'chinese' || style === 'japanese' ? 0 : -a + (r() - 0.5) * 0.6;
    const hp = house(style, pal, r, [dx, gy(dx, dz), dz], rot, s);
    // Burnt shells after a sack (chosen without drawing from `r`, so the town keeps its plan).
    if (ruin > 0 && unit(m.id, i) < ruin * 0.6)
      parts.push(...burnt(hp, gy(dx, dz), [dx, dz], m.id, i));
    else parts.push(...hp);
  }
  // Walls (castles always have some), at their current level.
  const wallLevel = look.castle ? Math.max(1, look.walls) : look.walls;
  if (wallLevel > 0) parts.push(...walls(style, pal, R * 1.08, wallLevel));
  // Which way is the water (for the harbour, and to keep fields off it)?
  let seaDir = -1;
  {
    let bestY = Infinity;
    const reach = R * TOWN_SCALE + 0.35;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const px = x + Math.cos(a) * reach;
      const pz = z + Math.sin(a) * reach;
      const raw =
        f.y[Math.floor(pz * f.per) * f.w + (((Math.floor(px * f.per) % f.w) + f.w) % f.w)];
      const hy = groundAt(f, px, pz);
      if (raw !== undefined && raw < 0 && hy <= bestY) {
        bestY = hy;
        seaDir = a;
      }
    }
  }
  const b = look.buildings ?? {};
  // A harbour on the side facing the water: more piers and ships with each port level.
  if (look.port && seaDir >= 0) {
    const level = Math.max(1, b['ports'] ?? 1);
    const sea = -y0 / TOWN_SCALE;
    for (let i = 0; i < Math.min(3, level); i++) {
      const a = seaDir + (i - (Math.min(3, level) - 1) / 2) * 0.35;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      parts.push(
        part(box(0.1, 0.008, 0.018), LOG, [dx * (R + 0.05), sea + 0.006, dz * (R + 0.05)], -a),
      );
      parts.push(...boat(style, pal, [dx * (R + 0.15), sea + 0.004, dz * (R + 0.15) + 0.04], -a));
    }
    // Prosperity (Phase 14a): more boats lying off the quay in a thriving port.
    const moored = Math.max(0, (look.prosperity ?? 1) - 1) * 2;
    for (let i = 0; i < moored; i++) {
      const a = seaDir + (unit(m.id, 40 + i) - 0.5) * 1.1;
      const d = R + 0.24 + unit(m.id, 50 + i) * 0.14;
      parts.push(
        ...boat(
          style,
          pal,
          [Math.cos(a) * d, sea + 0.004, Math.sin(a) * d],
          -a + unit(m.id, 60 + i),
        ),
      );
    }
    if (level >= 3) {
      // A lighthouse at the harbour mouth.
      const dx = Math.cos(seaDir + 0.7) * (R + 0.06);
      const dz = Math.sin(seaDir + 0.7) * (R + 0.06);
      parts.push(part(cyl(0.012, 0.016, 0.11, 8), pal.stone, [dx, gy(dx, dz), dz]));
      parts.push(part(cyl(0.01, 0.01, 0.015, 8), [255, 214, 120], [dx, gy(dx, dz) + 0.11, dz]));
    }
  }
  // Water at a point or anywhere within a small reach of it (a field's or yard's size).
  const wet = (dx: number, dz: number) => {
    for (const [ox, oz] of [
      [0, 0],
      [0.14, 0],
      [-0.14, 0],
      [0, 0.14],
      [0, -0.14],
    ] as const)
      if (heightAt(f, x + (dx + ox) * TOWN_SCALE, z + (dz + oz) * TOWN_SCALE) < 0.006) return true;
    return false;
  };
  // Rebuilding after a sack shows scaffolding, as building work does.
  const lookNow = ruin > 0.05 && ruin < 0.9 ? { ...look, constructing: true } : look;
  parts.push(...details(lookNow, style, culture, pal, R, r, gy, seaDir, wet, m.id));
  // The realm's banner over the centre.
  const banner = new THREE.Color(m.color);
  const bannerRGB: RGB = [banner.r, banner.g, banner.b];
  const poleH = 0.12 + tier * 0.03;
  parts.push(part(cyl(0.003, 0.003, poleH, 5), DARK_WOOD, [R * 0.15, cy0, -R * 0.15]));
  parts.push(
    cloth(box(0.002, 0.035, 0.06), bannerRGB, [R * 0.15, cy0 + poleH - 0.04, -R * 0.15 + 0.03]),
  );
  const geometry = mergeParts(parts);
  groundShade(geometry);
  const mesh = new THREE.Mesh(geometry, TOWN_MAT);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.scale.setScalar(TOWN_SCALE);
  const group = new THREE.Group();
  group.add(mesh);
  return group;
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
 * A house burnt in a sack: its walls stand at half height, blackened, the roof fallen in, with
 * rubble around it. `base` is the ground height and `at` the house's place.
 */
function burnt(house: Parts, base: number, at: [number, number], id: string, i: number): Parts {
  const out: Parts = [];
  const char = lin(CHAR);
  for (const g of house) {
    const pos = g.getAttribute('position');
    const col = g.getAttribute('color');
    // (Linear colour: char is so dark that even a little of the old colour shows through.)
    // Charred: no photographed surface (its hue would bring the tiles' red back).
    const surf = g.getAttribute('surf');
    for (let k = 0; k < pos.count; k++) {
      pos.setY(k, base + (pos.getY(k) - base) * 0.38);
      if (surf) surf.setX(k, 0);
      col.setXYZ(
        k,
        col.getX(k) * 0.03 + char[0] * 0.97,
        col.getY(k) * 0.03 + char[1] * 0.97,
        col.getZ(k) * 0.03 + char[2] * 0.97,
      );
    }
    g.computeVertexNormals();
    out.push(g);
  }
  for (let k = 0; k < 3; k++) {
    const a = unit(id, i * 7 + k) * Math.PI * 2;
    const d = 0.02 + unit(id, i * 11 + k) * 0.02;
    out.push(
      part(
        box(0.008, 0.004, 0.006),
        k === 0 ? CHAR : GREY_STONE,
        [at[0] + Math.cos(a) * d, base, at[1] + Math.sin(a) * d],
        a,
      ),
    );
  }
  return out;
}

/**
 * Soft shade where walls meet the ground (graphics pass): the lower part of every wall, tower and
 * house side is darker, as light is blocked near the ground, which settles the buildings into the
 * land. Upward-facing surfaces (roofs, the town's ground) keep their colour.
 */
function groundShade(g: THREE.BufferGeometry): void {
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const col = g.getAttribute('color');
  if (!pos || !nrm || !col) return;
  for (let i = 0; i < pos.count; i++) {
    if (nrm.getY(i) > 0.85) continue;
    const t = Math.min(1, Math.max(0, pos.getY(i) / 0.05));
    const k = 0.58 + 0.42 * t * t * (3 - 2 * t);
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  }
  col.needsUpdate = true;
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
