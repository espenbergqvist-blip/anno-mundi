/**
 * The great volcanoes that everybody knows by their shape. The elevation grid is too coarse for a
 * single mountain (one sample is 3.5 km wide), so they came out as one lump among many; here they
 * are drawn as what they are: lone cones with a crater, standing clear of the woods at their feet.
 * Display only. Places from general knowledge (to about a tenth of a degree; some moved by less than
 * half a degree so that no town stands on them); `rise` and `radius` in tiles are art, not survey.
 *
 * `bare`: how much of the cone stands above its woods, `snow`: how much is white all year (0–1, from
 * the top down).
 */
export interface Cone {
  name: string;
  lon: number;
  lat: number;
  radius: number;
  rise: number;
  bare: number;
  snow: number;
}
const cone = (
  name: string,
  lon: number,
  lat: number,
  radius: number,
  rise: number,
  bare: number,
  snow: number,
): Cone => ({ name, lon, lat, radius, rise, bare, snow });

export const CONES: readonly Cone[] = [
  cone('Fuji', 138.83, 35.21, 1.05, 1.0, 0.62, 0.42),
  cone('Ontake', 137.48, 35.89, 0.7, 0.6, 0.35, 0.2),
  cone('Hakusan', 136.77, 36.15, 0.65, 0.5, 0.3, 0.2),
  cone('Iwate', 141.0, 39.85, 0.6, 0.5, 0.4, 0),
  cone('Yotei', 140.81, 42.83, 0.6, 0.55, 0.45, 0),
  cone('Ciremai', 108.4, -6.89, 0.78, 0.94, 0.42, 0),
  cone('Slamet', 109.21, -7.24, 0.9, 1.06, 0.45, 0),
  cone('Sundoro', 109.98, -7.3, 0.62, 0.81, 0.4, 0),
  cone('Merapi', 110.52, -7.49, 0.78, 1.06, 0.5, 0),
  cone('Lawu', 111.19, -7.62, 0.78, 0.9, 0.4, 0),
  cone('Kelud', 112.31, -7.98, 0.56, 0.5, 0.35, 0),
  cone('Semeru', 112.92, -8.1, 0.9, 1.19, 0.5, 0),
  cone('Raung', 113.98, -8.12, 0.78, 0.94, 0.42, 0),
  cone('Gede', 107.06, -6.97, 0.73, 0.81, 0.35, 0),
  cone('Agung', 115.63, -8.34, 0.67, 0.9, 0.48, 0),
  cone('Rinjani', 116.63, -8.34, 0.78, 1.06, 0.48, 0),
  cone('Tambora', 118.0, -8.25, 0.84, 1.0, 0.45, 0),
  cone('Kerinci', 101.26, -1.7, 0.9, 1.06, 0.42, 0),
  cone('Dempo', 103.13, -4.03, 0.67, 0.75, 0.35, 0),
  cone('Mayon', 123.42, 13.43, 0.67, 0.9, 0.5, 0),
  cone('Popocatepetl', -98.77, 18.97, 0.85, 0.95, 0.6, 0.36),
  cone('Iztaccihuatl', -98.69, 19.35, 0.6, 0.72, 0.55, 0.32),
  cone('Orizaba', -97.27, 19.03, 0.85, 1.0, 0.6, 0.4),
  cone('Malinche', -98, 19.23, 0.6, 0.6, 0.45, 0.08),
  cone('Toluca', -100.01, 19.11, 0.65, 0.6, 0.45, 0.1),
  cone('Colima', -103.62, 19.53, 0.65, 0.75, 0.45, 0.1),
  cone('Tajumulco', -91.9, 15.04, 0.6, 0.65, 0.4, 0),
  cone('Fuego', -90.88, 14.47, 0.6, 0.7, 0.45, 0),
  cone('Cotopaxi', -78.44, -0.68, 0.75, 0.85, 0.65, 0.5),
  cone('Chimborazo', -78.82, -1.47, 0.8, 0.9, 0.65, 0.52),
  cone('Misti', -71.41, -16.29, 0.75, 0.8, 1, 0.25),
  cone('Coropuna', -72.65, -15.52, 0.8, 0.75, 1, 0.5),
  cone('Sajama', -68.88, -18.11, 0.7, 0.75, 1, 0.5),
  cone('Licancabur', -67.75, -22.8, 0.6, 0.65, 1, 0.12),
  cone('Villarrica', -71.93, -39.42, 0.6, 0.65, 0.6, 0.45),
  cone('Osorno', -72.49, -41.1, 0.6, 0.65, 0.6, 0.45),
  cone('Etna', 14.99, 37.75, 0.95, 0.9, 0.6, 0.22),
  cone('Ararat', 44.23, 39.65, 1.0, 1.05, 0.8, 0.42),
  cone('Damavand', 52.11, 35.95, 0.9, 1.0, 0.85, 0.42),
  cone('Erciyes', 35.65, 38.33, 0.75, 0.75, 0.8, 0.3),
  cone('Elbrus', 42.44, 43.35, 0.9, 1.0, 0.7, 0.6),
  cone('Kilimanjaro', 37.36, -3.07, 1.05, 1.05, 0.62, 0.34),
  cone('Kirinyaga', 37.31, -0.15, 0.95, 0.9, 0.55, 0.26),
  cone('Meru', 36.75, -3.25, 0.6, 0.65, 0.45, 0),
  cone('Mount Cameroon', 9.17, 4.2, 0.85, 0.85, 0.45, 0),
  cone('Rainier', -121.76, 46.85, 0.8, 0.9, 0.6, 0.52),
  cone('Shasta', -122.19, 41.41, 0.75, 0.85, 0.6, 0.42),
  cone('Hood', -121.7, 45.37, 0.6, 0.65, 0.55, 0.45),
  cone('Taranaki', 174.06, -39.3, 0.7, 0.75, 0.55, 0.35),
  cone('Ngauruhoe', 175.6, -39.2, 0.65, 0.6, 0.6, 0.35),
  cone('Klyuchevskaya', 160.64, 56.06, 1.0, 1.05, 0.75, 0.6),
  cone('Teide', -16.64, 28.27, 0.6, 0.75, 0.6, 0.1),
  cone('Paektu', 128.06, 41.98, 0.9, 0.6, 0.45, 0.2),
];

/** Where a cone stands on a map of 0.25 degree tiles from 72 degrees north. */
export const coneAt = (c: Cone): [x: number, z: number] => [(c.lon + 180) * 4, (72 - c.lat) * 4];

/** Height of a cone over its foot, `u` of its radius from the middle: steeper towards the top. */
export function coneHeight(c: Cone, u: number): number {
  const rim = 0.085;
  const at = (v: number) => c.rise * (0.7 * Math.max(0, 1 - v) ** 1.8 + 0.3 * Math.max(0, 1 - v));
  return u >= rim ? at(u) : at(rim) - 0.05 * c.rise * (1 - (u / rim) ** 2);
}
