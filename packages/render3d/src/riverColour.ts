/**
 * The colour of each river's water (section 7 of docs/LANDSCAPE_ART_GUIDE.md): clear in the
 * mountains, deeper blue in the plains, warmed where it carries silt, dark below rainforest. Water
 * has to read as water before anything else: a brown river is taken for a road, so silt never
 * counts for more than a quarter. Display only; the places are general knowledge.
 */
import type { MapInput } from '@anno/render';

type Rgb = readonly [number, number, number];
/** Linear light from a colour as it is to look on the screen. */
function seen(hex: string): Rgb {
  const v = [0, 1, 2].map((k) => {
    const c = parseInt(hex.slice(1 + k * 2, 3 + k * 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return [v[0]!, v[1]!, v[2]!];
}
const CLEAR = seen('#5C93A6');
const UPLAND = seen('#3F7893');
const PLAIN = seen('#3A7188');
const DESERT = seen('#35748C');
const SILT = seen('#9A8558');
const YELLOW = seen('#B08D52');
const BLACK = seen('#1F3540');
const GREY = seen('#86A3A8');

/** The most that silt may count for. */
const SILTY = 0.25;

/** Rivers known for their water: west, east, south, north, colour, how strongly, for widths from. */
const KNOWN: readonly [number, number, number, number, Rgb, number, number][] = [
  [100, 121, 32.5, 42, YELLOW, SILTY, 0.03], // Huang He
  [76, 94, 21, 31, SILT, 0.22, 0.045], // Ganges, Brahmaputra
  [66, 74, 23, 33, SILT, 0.18, 0.045], // Indus
  [99, 108, 8, 21, SILT, 0.2, 0.04], // Mekong
  [93, 98, 14, 27, SILT, 0.2, 0.04], // Irrawaddy
  [104, 122.5, 27.5, 33, SILT, 0.16, 0.05], // Yangtze
  [-76, -49, -7, 0.5, SILT, SILTY, 0.075], // Amazon, main stream
  [-97, -88, 28.5, 44, SILT, 0.2, 0.06], // Mississippi, Missouri
  [-70, -59.5, -3, 3, BLACK, 0.9, 0.02], // Rio Negro
  [57, 71, 35.5, 45, GREY, 0.6, 0.03], // Amu Darya, Syr Darya
  [74, 89, 36, 42.5, GREY, 0.7, 0.02], // Tarim
  [7, 13, 44.3, 45.8, GREY, 0.35, 0.03], // Po
];

/** At a point (tiles), for a river of this half-width in country so flat (0–1). */
export function riverColour(
  map: MapInput,
  x: number,
  z: number,
  half: number,
  flat: number,
): number[] {
  const lon = ((((x % map.cols) + map.cols) % map.cols) / map.cols) * 360 - 180;
  const lat = (map.equatorRow - z) * (360 / map.cols);
  const c = Math.floor(((x % map.cols) + map.cols) % map.cols);
  const r = Math.min(map.rows - 1, Math.max(0, Math.floor(z)));
  const dry = map.terrainKeys[map.terrain[r * map.cols + c]!] === 'desert';
  const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  const wide = Math.min(1, Math.max(0, (half - 0.012) / 0.03));
  let v = mix(mix(CLEAR, UPLAND, wide), dry ? DESERT : PLAIN, flat);
  for (const [w, e, s, n, to, how, from] of KNOWN) {
    // (Over two degrees at the edges, so that no river changes colour at a line.)
    const inside = Math.min(lon - w, e - lon, lat - s, n - lat) / 2;
    const k =
      Math.min(1, Math.max(0, inside)) * Math.min(1, Math.max(0, (half - from) / 0.012 + 0.5));
    if (k > 0) v = mix(v, to, k * how);
  }
  return [v[0], v[1], v[2]];
}
