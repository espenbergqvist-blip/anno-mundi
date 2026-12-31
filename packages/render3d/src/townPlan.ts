/**
 * Town plans (Phase 18c, G7; display only): where a town's edge runs, its gates and streets, and
 * the plots its houses stand on. Each family of cultures lays out its towns in its own way:
 * - `radial`: crooked streets from the gates to the square, with rows of houses along the lanes
 *   (Europe, the Mediterranean, the Islamic lands, India);
 * - `street`: a village strung along its road;
 * - `grid`: straight streets and wards inside a square wall (China, Korea, Japan);
 * - `yards`: households round their own yards, open ground between them (much of Africa, the
 *   Americas, Southeast Asia and Oceania);
 * - `camp`: rings of tents.
 * Nothing stands in the water: the edge gives way to the shore. The same town always gets the
 * same plan (the caller's seeded numbers; no clock, no chance).
 */

export type Family = 'radial' | 'street' | 'grid' | 'yards' | 'camp';
export type Pt = [number, number];

export interface Plot {
  x: number;
  z: number;
  /** Turn about the vertical, as in `part()`: the front faces local +z. */
  rot: number;
  w: number;
  d: number;
  /** Outside the walls. */
  suburb?: boolean;
}
/** A household's yard: its middle, size and (for fences) radius. */
export interface Yard {
  x: number;
  z: number;
  r: number;
  rot: number;
}
export interface Disc {
  x: number;
  z: number;
  r: number;
}
export interface Street {
  pts: Pt[];
  w: number;
  /** A trodden path to a wonder, not one of the town's streets. */
  path?: boolean;
}

const TAU = Math.PI * 2;
const STEPS = 72;
/** The most houses drawn, by town size 1–6. */
export const HOUSE_CAP = [17, 34, 90, 150, 215, 290];
/** How much room walls, gates and the lane inside them take from the houses. */
const WALL_ROOM = 0.026;

export interface PlanInput {
  family: Family;
  /** The town's radius (model units). */
  R: number;
  /** Size 1–6. */
  tier: number;
  walled: boolean;
  /** Seeded numbers in [0, 1). */
  r: () => number;
  /** Dry, buildable ground at an offset from the centre. */
  dry: (x: number, z: number) => boolean;
  /** Directions of the roads to the neighbours, when known (gates open towards them). */
  roads?: readonly number[] | undefined;
  /** Room kept for what stands at the centre. */
  core: number;
  /** 0 crooked lanes … 1 regular ones. */
  order?: number;
}

export class TownPlan {
  readonly gates: number[] = [];
  readonly streets: Street[] = [];
  readonly plots: Plot[] = [];
  readonly yards: Yard[] = [];
  /** Places taken (landmarks, palaces, markets). */
  taken: Disc[] = [];
  readonly i: PlanInput;
  private readonly rim: Float64Array = new Float64Array(STEPS);
  /** Turn of the whole plan (grids and enclosures). */
  readonly turn: number;

  /** The edge's middling distance from the centre. */
  readonly reach: number;

  constructor(i: PlanInput) {
    this.i = i;
    const { r, family } = i;
    // Smaller towns keep a tight ring of walls (their houses fill it).
    const tight =
      family === 'radial'
        ? [0.8, 0.8, 0.86, 0.92, 0.97, 1]
        : family === 'grid'
          ? [0.7, 0.72, 0.74, 0.82, 0.88, 0.94]
          : family === 'street'
            ? [0.72, 0.74, 0.8, 0.9, 1, 1]
            : [1, 1, 1, 1, 1, 1];
    const R = i.R * (i.walled ? tight[i.tier - 1]! : 1);
    this.reach = R;
    this.turn = family === 'grid' ? 0 : r() * TAU;
    // The edge: a soft, uneven oval (a square for grids), drawn in where the water comes close.
    const ph = [r() * TAU, r() * TAU, r() * TAU];
    const order = i.order ?? 0;
    const k = 1 - order * 0.6;
    for (let s = 0; s < STEPS; s++) {
      const a = (s / STEPS) * TAU;
      let e = R;
      if (family === 'grid') {
        // A square with slightly rounded corners.
        const c = Math.abs(Math.cos(a));
        const q = Math.abs(Math.sin(a));
        e = (R * 0.94) / (c ** 14 + q ** 14) ** (1 / 14);
      } else
        e *=
          0.93 +
          k *
            (0.12 * Math.cos(2 * a + ph[0]!) +
              0.065 * Math.cos(3 * a + ph[1]!) +
              0.035 * Math.cos(5 * a + ph[2]!));
      for (let d = Math.min(0.1, e * 0.5); d < e + 0.02; d += 0.012)
        if (!i.dry(Math.cos(a) * d, Math.sin(a) * d)) {
          e = Math.max(e * 0.35, d - 0.03);
          break;
        }
      this.rim[s] = e;
    }
    // Smooth the edge, never outwards over the water.
    for (let pass = 0; pass < 3; pass++) {
      const old = Float64Array.from(this.rim);
      if (family === 'grid' && pass > 0) break;
      for (let s = 0; s < STEPS; s++) {
        const m = (old[(s + STEPS - 1) % STEPS]! + old[s]! * 2 + old[(s + 1) % STEPS]!) / 4;
        this.rim[s] = family === 'grid' ? old[s]! : Math.min(old[s]! + 0.004, m);
      }
    }
    this.lay();
    this.taken.push({ x: 0, z: 0, r: i.core });
  }

  /** How far the edge lies from the centre in a direction. */
  edge(a: number): number {
    const f = ((((a / TAU) % 1) + 1) % 1) * STEPS;
    const s = Math.floor(f);
    const u = f - s;
    return this.rim[s % STEPS]! * (1 - u) + this.rim[(s + 1) % STEPS]! * u;
  }

  /** The edge as a ring of points about `step` apart, moved out (or in) by `by`. */
  ring(step: number, by = 0): Pt[] {
    if (this.i.family === 'grid') {
      // Straight sides and square corners, unless the shore bends them.
      const out: Pt[] = [];
      const n = Math.max(24, Math.round((this.i.R * 8) / step / 4) * 4);
      const S = this.reach * 0.94 + by;
      for (let i = 0; i < n; i++) {
        const side = Math.floor((i / n) * 4);
        const u = ((i / n) * 4 - side) * 2 - 1;
        const [x, z] = (
          [
            [u, -1],
            [1, u],
            [-u, 1],
            [-1, -u],
          ] as Pt[]
        )[side]!;
        const a = Math.atan2(z, x);
        const d = Math.hypot(x, z) * S;
        const e = this.edge(a) + by;
        const k = e < d * 0.9 ? e / d : 1;
        out.push([x * S * k, z * S * k]);
      }
      return out;
    }
    const n = Math.max(14, Math.round((this.i.R * TAU) / step));
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      const e = this.edge(a) + by;
      return [Math.cos(a) * e, Math.sin(a) * e];
    });
  }

  private lay(): void {
    const { family, tier, r, dry, roads } = this.i;
    const R = this.reach;
    if (family === 'grid') {
      // Four gates on the axes; the great avenue runs south from the palace.
      const n = tier >= 5 ? 5 : tier >= 4 ? 4 : tier >= 3 ? 3 : 2;
      const S = R * 0.94;
      for (const a of [Math.PI / 2, 0, -Math.PI / 2, Math.PI]) this.gates.push(a);
      for (let i = 1; i < n; i++) {
        const o = (i / n) * 2 - 1;
        const main = Math.abs(o) < 0.01;
        const w = main ? 0.026 : 0.013;
        this.streets.push({ pts: this.wet([o * S, -S], [o * S, S * (main ? 1.3 : 1)]), w });
        this.streets.push({ pts: this.wet([-S * (main ? 1.2 : 1), o * S], [S, o * S]), w });
      }
      if (n % 2) this.streets.push({ pts: this.wet([0, 0], [0, S * 1.3]), w: 0.026 });
      return;
    }
    const want = family === 'street' ? 2 : tier >= 5 ? 6 : tier >= 4 ? 5 : tier >= 3 ? 4 : 3;
    // Gates: towards the neighbours first, then where there is room between them.
    const free = (a: number) =>
      dry(Math.cos(a) * (this.edge(a) + 0.08), Math.sin(a) * (this.edge(a) + 0.08)) &&
      this.gates.every((g) => Math.abs(turnOf(a - g)) > (family === 'street' ? 1.6 : 0.6));
    for (const a of roads ?? []) if (this.gates.length < want && free(a)) this.gates.push(a);
    for (let k = 0; k < 40 && this.gates.length < want; k++) {
      const a =
        family === 'street' && this.gates.length === 1
          ? this.gates[0]! + Math.PI + (r() - 0.5) * 0.9
          : r() * TAU;
      if (free(a)) this.gates.push(a);
    }
    const w = 0.011 + tier * 0.0016;
    for (const a of this.gates) {
      const bend = (r() - 0.5) * (family === 'camp' ? 0.1 : 0.5) * (1 - (this.i.order ?? 0));
      const far = this.edge(a) * (family === 'street' ? 1.5 : 1.35);
      const pts: Pt[] = [];
      for (let k = 0; k <= 9; k++) {
        const u = k / 9;
        const d = 0.02 + u * (far - 0.02);
        const b = a + bend * Math.sin(Math.min(1, d / this.edge(a)) * Math.PI);
        const p: Pt = [Math.cos(b) * d, Math.sin(b) * d];
        if (!dry(p[0], p[1])) break;
        pts.push(p);
      }
      if (pts.length > 2) this.streets.push({ pts, w });
    }
  }

  /** A straight street, cut where it would run into the water. */
  private wet(a: Pt, b: Pt): Pt[] {
    const out: Pt[] = [];
    for (let k = 0; k <= 12; k++) {
      const p: Pt = [a[0] + ((b[0] - a[0]) * k) / 12, a[1] + ((b[1] - a[1]) * k) / 12];
      if (this.i.dry(p[0], p[1])) out.push(p);
      else if (out.length > 3) break;
      else out.length = 0;
    }
    return out;
  }

  /** How far a point is from the nearest street's edge. */
  fromStreet(x: number, z: number): number {
    let best = Infinity;
    for (const s of this.streets)
      for (let i = 1; i < s.pts.length; i++) {
        const [ax, az] = s.pts[i - 1]!;
        const [bx, bz] = s.pts[i]!;
        const dx = bx - ax;
        const dz = bz - az;
        const u = Math.max(
          0,
          Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)),
        );
        const ex = x - ax - u * dx;
        const ez = z - az - u * dz;
        best = Math.min(best, Math.sqrt(ex * ex + ez * ez) - s.w / 2);
      }
    return best;
  }

  /** Whether a disc is free of what stands already. */
  clear(x: number, z: number, rad: number): boolean {
    return this.taken.every((t) => Math.hypot(x - t.x, z - t.z) > rad + t.r);
  }

  /**
   * Finds and takes a free place for a building of radius `rad`: `near` 0 the centre … 1 the edge,
   * more than 1 outside. Null when the town has no room.
   */
  spot(near: number, rad: number): { x: number; z: number; a: number } | null {
    const { r, dry } = this.i;
    for (let k = 0; k < 60; k++) {
      const a = r() * TAU;
      const e = this.edge(a);
      const inside = near <= 1;
      const want = near + (k / 60) * (inside ? -near * 0.6 : 0.7) + (r() - 0.5) * 0.16;
      const d = inside
        ? Math.min(e - rad - WALL_ROOM, e * want)
        : Math.max(e + rad + 0.03, e * want);
      if (d < 0) continue;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const m = rad * 0.8;
      if (
        ![
          [0, 0],
          [m, 0],
          [-m, 0],
          [0, m],
          [0, -m],
        ].every(([ox, oz]) => dry(x + ox!, z + oz!))
      )
        continue;
      const tight = k > 40 ? 0.7 : 1;
      if (!this.clear(x, z, rad * tight)) continue;
      if (this.fromStreet(x, z) < rad * (inside ? 0.45 : 0.8) * tight) continue;
      // Outside, clear of the roads that go on into the country.
      if (
        !inside &&
        k < 50 &&
        (this.i.roads ?? []).some(
          (b) => Math.cos(a - b) > 0 && Math.abs(Math.sin(a - b)) * d < rad * 0.95,
        )
      )
        continue;
      this.taken.push({ x, z, r: rad });
      return { x, z, a };
    }
    return null;
  }

  /**
   * Finds and takes a place for a famous building, in or outside the town, as near as may be to the
   * side it really stands on (`dir`): it turns aside, then stands on the other side of the edge, then
   * shrinks (`size`), rather than be left out.
   */
  towards(
    outside: boolean,
    rad: number,
    dir = this.i.r() * TAU,
  ): { x: number; z: number; a: number; size: number } | null {
    const roads = this.i.roads ?? [];
    const fits = (x: number, z: number, a: number, r: number, out: boolean, loose: boolean) => {
      const d = Math.hypot(x, z);
      if (!this.clear(x, z, r)) return false;
      for (let i = 0; i < 9; i++) {
        const q = i ? r * 0.85 : 0;
        const b = (i / 8) * TAU;
        if (!this.i.dry(x + Math.cos(b) * q, z + Math.sin(b) * q)) return false;
      }
      if (this.fromStreet(x, z) < r * (loose ? 0.3 : out ? 0.8 : 0.5)) return false;
      return (
        !out ||
        loose ||
        roads.every((b) => Math.cos(a - b) <= 0 || Math.abs(Math.sin(a - b)) * d >= r * 0.95)
      );
    };
    for (const [out, size, turn, loose] of [
      [outside, 1, 0.8, false],
      [outside, 0.8, 1.2, false],
      [!outside, 0.9, 0.8, false],
      [outside, 0.7, 3.2, false],
      [true, 0.9, 3.2, false],
      [false, 0.55, 3.2, false],
      [true, 0.7, 3.2, true],
      [false, 0.45, 3.2, true],
      [true, 0.4, 3.2, true],
    ] as const) {
      const r = rad * size;
      let best: { x: number; z: number; a: number } | null = null;
      let least = Infinity;
      for (let i = 0; i * 0.1 <= turn; i++)
        for (const s of i ? [1, -1] : [1]) {
          const a = dir + s * i * 0.1;
          const e = this.edge(a);
          const want = out ? e + r + 0.03 : Math.min(e - r - WALL_ROOM, e * 0.72);
          for (let k = 0; k < 14; k++) {
            // Out in the country further off; in the town nearer the middle, and nearer the edge.
            const d = out ? want + k * 0.022 : want + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.016;
            const bad = i * 0.1 + Math.abs(d - want) * (out ? 3 : 4);
            if (bad >= least || (!out && (d < 0 || d > e - r - WALL_ROOM))) continue;
            const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
            if (fits(x, z, a, r, out, loose)) [best, least] = [{ x, z, a }, bad];
          }
        }
      if (best) {
        this.taken.push({ x: best.x, z: best.z, r });
        return { ...best, size };
      }
    }
    return null;
  }

  /**
   * A trodden path from the gate nearest to a wonder outside the town: up to its front (`before` lies
   * just clear of it), round the rest of it (`r` from its middle), never through water or houses. To
   * a wonder out in the water it ends at the shore.
   */
  pathTo(at: Disc, front: Pt, before: Pt, w: number, sea = false): Pt[] | null {
    const { dry } = this.i;
    const face = Math.atan2(before[1] - at.z, before[0] - at.x);
    let best: { pts: Pt[]; long: number } | null = null;
    for (const g of this.gates) {
      const e = this.edge(g);
      const gate = (d: number): Pt => [Math.cos(g) * d, Math.sin(g) * d];
      const [out, end] = [gate(e + 0.05), gate(e)];
      const way = turnOf(Math.atan2(out[1] - at.z, out[0] - at.x) - face);
      for (const turn of sea ? [0] : [way, way - Math.sign(way || 1) * TAU]) {
        const pts: Pt[] = sea ? [[at.x, at.z]] : [front, before];
        // Round it, until the gate can be seen past its side.
        const round = Math.max(0, Math.abs(turn) - 1.1);
        for (let a = 0.35; a < round; a += 0.35) {
          const b = face + Math.sign(turn) * a;
          pts.push([at.x + Math.cos(b) * at.r, at.z + Math.sin(b) * at.r]);
        }
        const [lx, lz] = pts.at(-1)!;
        const n = Math.max(2, Math.ceil(Math.hypot(out[0] - lx, out[1] - lz) / 0.06));
        for (let i = 1; i <= n; i++)
          pts.push([lx + ((out[0] - lx) * i) / n, lz + ((out[1] - lz) * i) / n]);
        // (Along the walls or the last houses, not through them.)
        const free = pts.map(([px, pz], i): Pt => {
          const [ox, oz] = [px - at.x, pz - at.z];
          const near = Math.hypot(ox, oz);
          const s = i > 1 && !sea && near > 1e-6 && near < at.r ? at.r / near : 1;
          const [x, z] = [at.x + ox * s, at.z + oz * s];
          const d = Math.hypot(x, z);
          const k = i < 2 && !sea ? 0 : this.edge(Math.atan2(z, x)) + 0.04;
          return d > 1e-6 && d < k ? [(x / d) * k, (z / d) * k] : [x, z];
        });
        free.push(end);
        let line = soften(free);
        if (sea) {
          let i = line.length;
          while (i > 0 && dry(...line[i - 1]!)) i--;
          line = line.slice(i);
        } else if (!line.every(([x, z]) => dry(x, z))) continue;
        const long = line.reduce(
          (s, p, i) => (i ? s + Math.hypot(p[0] - line[i - 1]![0], p[1] - line[i - 1]![1]) : 0),
          0,
        );
        if (line.length > 2 && (!best || long < best.long)) best = { pts: line, long };
      }
    }
    if (!best) return null;
    // (From the gate outwards, as the streets run.)
    const pts = best.pts.reverse();
    this.streets.push({ pts, w, path: true });
    return pts;
  }

  /** A few houses beside the path to a wonder, away from the town (an inn, a keeper's house). */
  beside(path: readonly Pt[], at: Disc, most: number): void {
    const { r } = this.i;
    const cap = this.plots.length + most;
    for (let k = 0; k < 24 && this.plots.length < cap; k++) {
      const i = 1 + Math.floor((0.25 + r() * 0.6) * (path.length - 2));
      const [[ax, az], [bx, bz]] = [path[i - 1]!, path[i]!];
      const rot = -Math.atan2(bz - az, bx - ax);
      const side = r() < 0.5 ? 1 : -1;
      const [x, z] = [ax + Math.sin(rot) * 0.026 * side, az + Math.cos(rot) * 0.026 * side];
      if (Math.hypot(x, z) < this.edge(Math.atan2(z, x)) + 0.03) continue;
      if (Math.hypot(x - at.x, z - at.z) < at.r + 0.012) continue;
      const w = 0.026 + r() * 0.01;
      this.add(
        { x, z, rot: rot + (side > 0 ? Math.PI : 0), w, d: 0.021, suburb: true },
        cap,
        0.004,
      );
    }
  }

  /** Lays out the houses in what room is left. `size` scales the houses, `fill` 0–1 their number. */
  settle(size: number, fill: number): void {
    const { family, tier } = this.i;
    const cap = Math.round(HOUSE_CAP[tier - 1]! * fill * (family === 'grid' ? 1.35 : 1));
    if (family === 'grid') this.wards(size, cap);
    else if (family === 'street') {
      this.along(size, cap);
      // Back lanes behind the street fronts, so even a small town reads as one from afar.
      if (this.plots.length < cap) this.rows(size, cap);
    } else if (family === 'yards') this.households(size, cap);
    else if (family === 'camp') this.tents(size, cap);
    else this.rows(size, cap);
  }

  /** Would something here stand in the town wall? */
  private inWall(x: number, z: number): boolean {
    return this.i.walled && Math.abs(Math.hypot(x, z) - this.edge(Math.atan2(z, x))) < 0.019;
  }

  private add(p: Plot, cap: number, gap: number): boolean {
    if (this.plots.length >= cap || this.inWall(p.x, p.z)) return false;
    const rad = Math.min(p.w, p.d) / 2;
    for (const q of this.plots) {
      const near = rad + Math.min(q.w, q.d) / 2 + gap;
      if (near > 0 && (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < near * near) return false;
    }
    if (!this.clear(p.x, p.z, rad * 0.9) || this.fromStreet(p.x, p.z) < rad * 0.72) return false;
    if (!this.i.dry(p.x, p.z)) return false;
    this.plots.push(p);
    return true;
  }

  /** Rows of houses along winding lanes that follow the town's edge. */
  private rows(size: number, cap: number): void {
    const { r, walled, core, order = 0 } = this.i;
    const R = this.reach;
    const depth = 0.029 * size;
    let t = core + depth * 0.7;
    for (let row = 0; t < R * 1.12 && this.plots.length < cap; row++) {
      let a = r() * TAU;
      const end = a + TAU;
      while (a < end) {
        const w = (0.028 + r() * 0.016) * size;
        const e = this.edge(a);
        const d = (t * e) / R + (r() - 0.5) * 0.006 * (1 - order);
        const step = w / Math.max(0.04, d);
        a += step / 2;
        if (d < e - (walled ? WALL_ROOM : 0.012) && r() > 0.09) {
          const b = a + 0.02;
          const e2 = (t * this.edge(b)) / R;
          const x = Math.cos(a) * d;
          const z = Math.sin(a) * d;
          // Along the lane, the front to the lane (rows stand back to back).
          const along = Math.atan2(
            Math.sin(b) * e2 - Math.sin(a) * ((t * e) / R),
            Math.cos(b) * e2 - Math.cos(a) * ((t * e) / R),
          );
          const rot = -along + (row % 2 ? Math.PI : 0) + (r() - 0.5) * 0.22 * (1 - order);
          this.add({ x, z, rot, w: w * 0.96, d: depth * (0.86 + r() * 0.2) }, cap, -0.002);
        }
        a += step / 2 + (r() < 0.12 ? 0.012 / Math.max(0.05, d) : 0);
      }
      t += depth * (row % 2 ? 1.04 : 1.55);
    }
    this.suburbs(size);
  }

  /** Houses along the roads outside the gates of larger towns. */
  suburbs(size: number, most = 0): void {
    const { tier, r, walled } = this.i;
    if (!walled || (tier < 4 && !most)) return;
    const n = Math.max(most, tier - 2);
    const cap = this.plots.length + this.gates.length * n * 2;
    for (const s of this.streets) {
      let placed = 0;
      for (let i = 1; i < s.pts.length && placed < n; i++) {
        const [ax, az] = s.pts[i - 1]!;
        const [bx, bz] = s.pts[i]!;
        const a = Math.atan2(bz, bx);
        if (Math.hypot(ax, az) < this.edge(a) + 0.012) continue;
        const rot = -Math.atan2(bz - az, bx - ax);
        for (const side of [1, -1]) {
          const o = 0.026 * size * side;
          const x = (ax + bx) / 2 + Math.sin(rot) * o;
          const z = (az + bz) / 2 + Math.cos(rot) * o;
          const w = (0.026 + r() * 0.014) * size;
          if (
            r() < 0.85 &&
            this.add(
              { x, z, rot: rot + (side > 0 ? Math.PI : 0), w, d: 0.024 * size, suburb: true },
              cap,
              0,
            )
          )
            placed++;
        }
      }
    }
  }

  /** A village along its road, thicker towards the middle. */
  private along(size: number, cap: number): void {
    const { r } = this.i;
    const lanes = [0.027, 0.064, 0.1];
    for (const lane of lanes)
      for (const s of this.streets) {
        let left = 0;
        for (let i = 1; i < s.pts.length; i++) {
          const [ax, az] = s.pts[i - 1]!;
          const [bx, bz] = s.pts[i]!;
          const len = Math.hypot(bx - ax, bz - az);
          const rot = -Math.atan2(bz - az, bx - ax);
          for (let d = left; d < len;) {
            const w = (0.028 + r() * 0.016) * size;
            const u = d / len;
            for (const side of [1, -1]) {
              const o = (lane * size + r() * 0.006) * side;
              const x = ax + (bx - ax) * u + Math.sin(rot) * o;
              const z = az + (bz - az) * u + Math.cos(rot) * o;
              const out = Math.hypot(x, z) / this.edge(Math.atan2(z, x));
              if (out > 1.05 || r() < 0.12 + 0.3 * out) continue;
              this.add(
                {
                  x,
                  z,
                  rot: rot + (side > 0 ? Math.PI : 0) + (r() - 0.5) * 0.2,
                  w,
                  d: 0.027 * size,
                },
                cap,
                0.002,
              );
            }
            d += w + 0.008 + r() * 0.012;
            left = Math.max(0, d - len);
          }
        }
      }
  }

  /** Wards of a planned city: rows of halls facing south, block by block. */
  private wards(size: number, cap: number): void {
    const { r, tier } = this.i;
    const S = this.reach * 0.94 - WALL_ROOM;
    const dz = 0.036 * size;
    const small = tier <= 2;
    const all: Plot[] = [];
    for (let z = -S + dz / 2; z < S; z += dz)
      for (let x = -S + 0.02; x < S;) {
        const w = (0.032 + r() * 0.018) * size;
        const px = x + w / 2;
        x += w + 0.004;
        if (px + w / 2 > S || r() < (small ? 0.35 : 0.08)) continue;
        if (Math.hypot(px, z) > this.edge(Math.atan2(z, px)) - WALL_ROOM) continue;
        all.push({ x: px, z, rot: 0, w: w * 0.94, d: 0.021 * size });
        // Side wings make a courtyard.
        if (r() < 0.4)
          all.push({
            x: px - w * 0.36,
            z: z + dz * 0.5,
            rot: Math.PI / 2,
            w: dz * 0.5,
            d: 0.012 * size,
          });
      }
    // Fill from the middle, so a small town is a tight one.
    all.sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z));
    for (const p of all) this.add(p, cap, -0.008);
    this.suburbs(size);
  }

  /** Households: a few houses round a yard, with open ground, paths and trees between. */
  private households(size: number, cap: number): void {
    const { r, tier } = this.i;
    const yr = (0.043 - 0.0022 * Math.min(5, tier)) * size;
    const golden = 2.399963;
    const n = Math.ceil(cap * 1.1);
    for (let i = 0; i < n && this.plots.length < cap; i++) {
      const a = i * golden + this.turn;
      const u = Math.sqrt((i + 0.5) / n);
      const e = this.edge(a);
      const d = (this.i.core + 0.03) * (1 - u) + (e - yr * (this.i.walled ? 1.15 : 0.8)) * u;
      const x = Math.cos(a) * d + (r() - 0.5) * 0.02;
      const z = Math.sin(a) * d + (r() - 0.5) * 0.02;
      if (!this.i.dry(x, z) || !this.clear(x, z, yr * 0.85) || this.fromStreet(x, z) < yr * 0.7)
        continue;
      if (this.yards.some((y) => Math.hypot(y.x - x, y.z - z) < yr * 1.72)) continue;
      const order = this.i.order ?? 0;
      const rot = order > 0.5 ? this.turn : r() * TAU;
      this.yards.push({ x, z, r: yr, rot });
      const k = 2 + Math.floor(r() * 2.4);
      for (let h = 0; h < k; h++) {
        const b = (order > 0.5 ? h * (Math.PI / 2) : (h / k) * TAU + r() * 0.5) + rot;
        const hx = x + Math.cos(b) * yr * 0.62;
        const hz = z + Math.sin(b) * yr * 0.62;
        if (this.plots.length >= cap || !this.i.dry(hx, hz) || this.inWall(hx, hz)) continue;
        this.plots.push({
          x: hx,
          z: hz,
          rot: -b - Math.PI / 2,
          w: (0.025 + r() * 0.01) * size,
          d: 0.02 * size,
        });
      }
    }
  }

  /** Rings of tents round the ruler's own. */
  private tents(size: number, cap: number): void {
    const { r, R, core, walled } = this.i;
    const most = walled ? R - WALL_ROOM - 0.012 : R * 1.05;
    for (let t = core + 0.045; t < most; t += 0.058) {
      const n = Math.max(5, Math.floor((TAU * t) / (0.056 * size)));
      const off = r() * TAU;
      for (let i = 0; i < n; i++) {
        if (r() < 0.18) continue;
        const a = off + (i / n) * TAU;
        const d = (t * this.edge(a)) / R + (r() - 0.5) * 0.012;
        const s = (0.03 + r() * 0.008) * size;
        this.add({ x: Math.cos(a) * d, z: Math.sin(a) * d, rot: -a, w: s, d: s }, cap, 0.006);
      }
    }
  }
}

/** A line with its corners rounded. */
function soften(pts: readonly Pt[]): Pt[] {
  let line = [...pts];
  for (let pass = 0; pass < 2; pass++) {
    const out: Pt[] = [line[0]!];
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1]!, line[i]!];
      out.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25]);
      out.push([ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    out.push(line.at(-1)!);
    line = out;
  }
  return line;
}

/** An angle between −π and π. */
export function turnOf(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
