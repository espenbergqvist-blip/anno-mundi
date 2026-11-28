/**
 * Offline geometry helpers for the bake. Tools are not part of the
 * deterministic simulation, so floating point and trigonometry are fine here;
 * everything the game uses is stored as integers.
 */
import { MAP_COLS, MAP_ROWS, TILE_DEG, TOP_LAT } from '@anno/sim';

export const SS = 10; // samples per tile edge: 100 samples per tile (brief §4)
export const SCOLS = MAP_COLS * SS;
export const SROWS = MAP_ROWS * SS;
const STEP = TILE_DEG / SS;
const TOP = TOP_LAT;

type Position = number[];
type Ring = Position[];
interface Geometry {
  type: string;
  coordinates: unknown;
}
export interface Feature {
  properties: Record<string, unknown> | null;
  geometry: Geometry | null;
}

function ringsOf(g: Geometry | null): Ring[] {
  if (!g) return [];
  if (g.type === 'Polygon') return g.coordinates as Ring[];
  if (g.type === 'MultiPolygon') return (g.coordinates as Ring[][]).flat();
  return [];
}

/**
 * Even–odd scanline fill of polygon features into a sample bitmask
 * (1 byte per sample, row-major from the top of the map). Holes are handled by
 * even–odd parity; features in one layer must not overlap.
 */
export function rasterise(features: readonly Feature[], into?: Uint8Array): Uint8Array {
  const mask = into ?? new Uint8Array(SCOLS * SROWS);
  const crossings: number[][] = Array.from({ length: SROWS }, () => []);
  for (const f of features) {
    for (const ring of ringsOf(f.geometry)) {
      for (let k = 0; k < ring.length - 1; k++) {
        const a = ring[k]!;
        const b = ring[k + 1]!;
        const ax = (a[0]! + 180) / STEP - 0.5;
        const ay = (TOP - a[1]!) / STEP - 0.5;
        const bx = (b[0]! + 180) / STEP - 0.5;
        const by = (TOP - b[1]!) / STEP - 0.5;
        if (ay === by) continue;
        const y0 = Math.max(0, Math.ceil(Math.min(ay, by)));
        const y1 = Math.min(SROWS - 1, Math.ceil(Math.max(ay, by)) - 1);
        for (let y = y0; y <= y1; y++) {
          const t = (y - ay) / (by - ay);
          crossings[y]!.push(ax + t * (bx - ax));
        }
      }
    }
  }
  for (let y = 0; y < SROWS; y++) {
    const xs = crossings[y]!.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const from = Math.max(0, Math.ceil(xs[i]!));
      const to = Math.min(SCOLS - 1, Math.ceil(xs[i + 1]!) - 1);
      for (let x = from; x <= to; x++) mask[y * SCOLS + x] = 1;
    }
  }
  return mask;
}

/** Number of set samples per tile (0..100). */
export function tileCounts(mask: Uint8Array): Uint8Array {
  const counts = new Uint8Array(MAP_COLS * MAP_ROWS);
  for (let y = 0; y < SROWS; y++) {
    const row = Math.floor(y / SS) * MAP_COLS;
    for (let x = 0; x < SCOLS; x++) {
      if (mask[y * SCOLS + x]) counts[row + Math.floor(x / SS)]!++;
    }
  }
  return counts;
}

export function tileCentre(col: number, row: number): { lat: number; lon: number } {
  return { lat: TOP - (row + 0.5) * TILE_DEG, lon: -180 + (col + 0.5) * TILE_DEG };
}

export function tileOf(lat: number, lon: number): { col: number; row: number } {
  const col = Math.floor((lon + 180) / TILE_DEG);
  return { col: ((col % MAP_COLS) + MAP_COLS) % MAP_COLS, row: Math.floor((TOP - lat) / TILE_DEG) };
}

export function unitVector(lat: number, lon: number): [number, number, number] {
  const p = (lat * Math.PI) / 180;
  const l = (lon * Math.PI) / 180;
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
}

export const EARTH_RADIUS_KM = 6371;

/** Great-circle distance from a chord length on the unit sphere. */
export function chordToKm(chord: number): number {
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, chord / 2));
}

/** Minimal 3-D k-d tree for nearest-neighbour queries on unit vectors. */
export class KdTree {
  private readonly pts: Float64Array;
  private readonly idx: Int32Array;

  constructor(points: readonly [number, number, number][]) {
    this.pts = new Float64Array(points.length * 3);
    points.forEach((p, i) => this.pts.set(p, i * 3));
    this.idx = Int32Array.from(points.keys());
    this.build(0, points.length, 0);
  }

  private build(lo: number, hi: number, depth: number): void {
    if (hi - lo <= 1) return;
    const axis = depth % 3;
    const mid = (lo + hi) >> 1;
    const slice = Array.from(this.idx.subarray(lo, hi)).sort(
      (a, b) => this.pts[a * 3 + axis]! - this.pts[b * 3 + axis]!,
    );
    this.idx.set(slice, lo);
    this.build(lo, mid, depth + 1);
    this.build(mid + 1, hi, depth + 1);
  }

  /** Returns the smallest chord distance from q to any point. */
  nearestChord(q: readonly [number, number, number]): number {
    let best = Infinity;
    const visit = (lo: number, hi: number, depth: number): void => {
      if (hi <= lo) return;
      const mid = (lo + hi) >> 1;
      const p = this.idx[mid]! * 3;
      const dx = this.pts[p]! - q[0];
      const dy = this.pts[p + 1]! - q[1];
      const dz = this.pts[p + 2]! - q[2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < best) best = d;
      const axis = depth % 3;
      const diff = q[axis]! - this.pts[p + axis]!;
      const [first, second] =
        diff < 0
          ? [
              [lo, mid],
              [mid + 1, hi],
            ]
          : [
              [mid + 1, hi],
              [lo, mid],
            ];
      visit(first![0]!, first![1]!, depth + 1);
      if (Math.abs(diff) < best) visit(second![0]!, second![1]!, depth + 1);
    };
    visit(0, this.idx.length, 0);
    return best;
  }
}

/** rowWidthPct[row] = round(100 × cos(latitude of row centre)), floored. */
export function rowWidthTable(floorPct: number): number[] {
  return Array.from({ length: MAP_ROWS }, (_, r) => {
    const lat = TOP - (r + 0.5) * TILE_DEG;
    return Math.max(floorPct, Math.round(100 * Math.cos((lat * Math.PI) / 180)));
  });
}
