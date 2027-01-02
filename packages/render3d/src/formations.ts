/**
 * How an army stands (January 2027, display only). Which of its troops are shown, and where each of
 * them stands: a band in a loose knot, a field army in its ranks, a great host in blocks with wings.
 * Every kind of troop it has is seen, in about its true share, and none it has not. Peoples draw up
 * in their own ways: a close shield wall, a crescent with riders ahead, squares as if drawn with a
 * ruler, a loose swarm, elephants in front, or bands that keep apart.
 *
 * Measures are the army's own (a person is 0.092 tall); x is forward and z to the right. The same
 * army always stands the same way.
 */
import type { ArmyMarker } from '@anno/render';
import type { Troop } from './bodies.ts';

export type Order = 'wall' | 'crescent' | 'drill' | 'swarm' | 'beasts' | 'bands';

const ORDERS: Readonly<Record<string, Order>> = {
  latin_west: 'wall',
  norse_gaelic: 'wall',
  slavic_carpathian: 'wall',
  byzantine_caucasus: 'drill',
  arab_andalusi: 'crescent',
  persianate_turkic: 'crescent',
  steppe: 'swarm',
  sahelian: 'crescent',
  nile_horn: 'crescent',
  swahili_southern: 'bands',
  south_asia: 'beasts',
  east_asia: 'drill',
  southeast_asia: 'beasts',
  mesoamerica: 'bands',
  andes: 'drill',
  americas_oceania: 'bands',
};
export const orderOf = (group: string | undefined): Order =>
  ORDERS[group ?? 'latin_west'] ?? 'wall';

interface Manner {
  /** Room for one on foot and one rider, beside the ordinary. */
  room: number;
  /** How far anyone stands out of line. */
  loose: number;
  /** How far he may be turned aside (radians). */
  aside: number;
  /** How far the ends of the line come forward (the front bends like a bow). */
  bend: number;
  /** Riders on both wings are so far ahead of the line. */
  ahead: number;
}
export const MANNERS: Readonly<Record<Order, Manner>> = {
  wall: { room: 1, loose: 0.004, aside: 0.2, bend: 0, ahead: -0.03 },
  crescent: { room: 1.1, loose: 0.007, aside: 0.26, bend: 1.3, ahead: 0.05 },
  drill: { room: 1.02, loose: 0.0008, aside: 0.06, bend: 0, ahead: 0 },
  swarm: { room: 1.3, loose: 0.021, aside: 0.5, bend: -0.9, ahead: 0.06 },
  beasts: { room: 1.05, loose: 0.007, aside: 0.22, bend: 0, ahead: -0.02 },
  bands: { room: 1.16, loose: 0.013, aside: 0.45, bend: 0.5, ahead: 0 },
};

/** Foot first, archers behind them, then riders, the great beasts and the engines. */
const RANK: readonly Troop[] = [
  'spear',
  'infantry',
  'archer',
  'horseArcher',
  'cavalry',
  'camel',
  'elephant',
  'siege',
];
/** Room for one: along the front, and front to back. */
const ROOM: Readonly<Record<Troop, readonly [wide: number, deep: number]>> = {
  spear: [0.054, 0.066],
  infantry: [0.054, 0.066],
  archer: [0.058, 0.066],
  horseArcher: [0.074, 0.128],
  cavalry: [0.074, 0.128],
  camel: [0.08, 0.142],
  elephant: [0.152, 0.225],
  siege: [0.185, 0.21],
};

/** Most figures in one army, and most of the largest kinds. */
const MOST = 21;
const MOST_BIG = 3;
/** How many figures stand for `units` units: a band is a handful, a great host fills its square. */
export const figuresFor = (units: number): number =>
  Math.min(MOST, Math.max(3, Math.round(2.4 + units * 0.93)));

/** One of those shown: `unit` is his unit's place in the army's list. */
export interface Place {
  kind: Troop;
  x: number;
  z: number;
  unit: number;
}

/** Who is shown: each kind by its share of the army, and at least one of each. */
function shown(a: Pick<ArmyMarker, 'kinds' | 'units'>): Map<Troop, number[]> {
  const has = new Map<Troop, number[]>();
  (a.kinds ?? []).forEach((k, unit) => has.set(k, [...(has.get(k) ?? []), unit]));
  if (!has.size) has.set('spear', [0]);
  const all = [...has.values()].reduce((n, l) => n + l.length, 0);
  const n = Math.max(figuresFor(a.units), has.size);
  const list = RANK.filter((k) => has.has(k)).map((kind) => {
    const due = (has.get(kind)!.length / all) * n;
    return { kind, due, got: Math.max(1, Math.floor(due)) };
  });
  // What is left over goes to those who have lost most by the rounding, and too much is taken back.
  const sum = () => list.reduce((s, l) => s + l.got, 0);
  const most = (f: (l: (typeof list)[number]) => number) =>
    list.reduce((best, l) => (f(l) > f(best) + 1e-9 ? l : best));
  while (sum() < n) most((l) => l.due - l.got).got++;
  while (sum() > n) most((l) => (l.got > 1 ? l.got - l.due : -Infinity)).got--;
  const out = new Map<Troop, number[]>();
  for (const { kind, got } of list) {
    const units = has.get(kind)!;
    const k = kind === 'elephant' || kind === 'siege' ? Math.min(got, MOST_BIG, units.length) : got;
    // (Spread over the units of this kind, so that the guard is seen as well as the villagers.)
    out.set(
      kind,
      Array.from({ length: k }, (_, i) => units[Math.floor(((i + 0.5) * units.length) / k)]!),
    );
  }
  return out;
}

/** Rows one behind the other: `back` is where the last one ends. */
interface Block {
  men: Place[];
  back: number;
  half: number;
}
/** Draws a list up in rows of at most `most`, the first at `front`, about the middle line `z`. */
function rows(
  list: readonly { kind: Troop; unit: number }[],
  most: number,
  room: number,
  front = 0,
  z = 0,
): Block {
  const men: Place[] = [];
  const n = Math.ceil(list.length / most);
  let back = front;
  let half = 0;
  let from = 0;
  for (let r = 0; r < n; r++) {
    // (Rows as even as can be, the fuller ones in front.)
    const size = Math.ceil((list.length - from) / (n - r));
    const row = list.slice(from, from + size);
    from += size;
    const wide = Math.max(...row.map((m) => ROOM[m.kind][0])) * room;
    const deep = Math.max(...row.map((m) => ROOM[m.kind][1])) * (1 + (room - 1) * 0.6);
    // Every other row looks through the gaps of the one before.
    const gap = r % 2 && row.length > 1 ? wide * 0.22 : 0;
    row.forEach((m, i) =>
      men.push({ ...m, x: back - deep / 2, z: z + (i - (row.length - 1) / 2) * wide + gap }),
    );
    half = Math.max(half, (row.length * wide) / 2);
    back -= deep;
  }
  return { men, back, half };
}

/** A number from −0.5 to 0.5, the same every time. */
const off = (i: number, k: number): number => ((i * 0.618034 + k * 0.414214 + 0.17) % 1) - 0.5;

export interface Formation {
  men: Place[];
  /** Where the standard is carried: behind the front, in the middle. */
  pole: readonly [x: number, z: number];
  /** Half its depth and half its width. */
  half: readonly [x: number, z: number];
}

export function formation(a: Pick<ArmyMarker, 'kinds' | 'units' | 'group'>): Formation {
  const order = orderOf(a.group);
  const { room, loose, bend, ahead } = MANNERS[order];
  const who = shown(a);
  const of = (...kinds: Troop[]) =>
    kinds.flatMap((kind) => (who.get(kind) ?? []).map((unit) => ({ kind, unit })));
  const foot = of('spear', 'infantry');
  const archers = of('archer');
  const riders = of('horseArcher', 'cavalry', 'camel');
  const beasts = of('elephant');
  const engines = of('siege');
  const men: Place[] = [];
  /** Where the next block begins, and how wide the army is so far. */
  let x = 0;
  let half = 0;
  let pole: [number, number] | null = null;
  const put = (b: Block) => {
    men.push(...b.men);
    x = Math.min(x, b.back);
    half = Math.max(half, b.half);
  };
  /** The standard goes behind what stands so far, with room of its own. */
  const standard = () => {
    if (pole || !men.length) return;
    pole = [x - 0.034, 0];
    x -= 0.072;
  };
  const many = foot.length + archers.length;
  const line = order === 'bands' ? 4 : many > 12 ? 7 : many > 7 ? 5 : many > 4 ? 4 : 3;
  const wings = riders.length >= 4 && many >= 3;
  if (order === 'beasts' && beasts.length) {
    put(rows(beasts, 3, room));
    standard();
  }
  if (order === 'swarm' && riders.length) {
    // Riders are the army: whoever walks comes after them.
    put(rows(riders, riders.length > 9 ? 5 : riders.length > 4 ? 4 : 3, room));
    standard();
  }
  const front = x;
  if (order === 'bands' && foot.length > 5) {
    // Two bands side by side, one of them a step ahead.
    const cut = Math.ceil(foot.length / 2);
    const side = (ROOM.spear[0] * room * 3) / 2 + 0.03;
    const one = rows(foot.slice(0, cut), 3, room, front, -side);
    const two = rows(foot.slice(cut), 3, room, front - 0.05, side);
    put(one);
    put(two);
    half = Math.max(half, side * 2);
  } else if (foot.length) put(rows(foot, line, room));
  else if (archers.length) put(rows(archers, line, room));
  if (foot.length || archers.length) standard();
  if (foot.length && archers.length) put(rows(archers, line, room, x));
  if (order !== 'swarm' && riders.length) {
    if (wings) {
      // On both wings, two abreast.
      const cut = Math.ceil(riders.length / 2);
      const side = half + ROOM.cavalry[0] * room + 0.03;
      const at = front + ahead;
      const back = x;
      for (const [list, z] of [
        [riders.slice(0, cut), -side],
        [riders.slice(cut), side],
      ] as const)
        put(rows(list, 2, room, at, z));
      x = Math.min(back, x);
      half = side + ROOM.cavalry[0] * room;
    } else {
      put(rows(riders, 4, room, x));
      standard();
    }
  }
  if (order !== 'beasts' && beasts.length) {
    put(rows(beasts, 2, room, x));
    standard();
  }
  if (engines.length) put(rows(engines, 2, room, x - 0.02));
  if (!pole) pole = [x - 0.03, 0];

  men.forEach((m, i) => {
    // (The large ones keep their place: they would stand in others.)
    const k = ROOM[m.kind][0] > 0.1 ? 0.2 : 1;
    m.x += bend * m.z * m.z + off(i, 1) * 2 * loose * k;
    m.z += off(i, 2) * 2 * loose * k;
  });
  // Whoever has come too near another steps aside.
  for (let pass = 0; pass < 6; pass++)
    men.forEach((a, i) => {
      for (const b of men.slice(i + 1)) {
        const need = Math.max(ROOM[a.kind][0], ROOM[b.kind][0]) * 0.84;
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const d = Math.hypot(dx, dz);
        if (d >= need || d < 1e-6) continue;
        const k = ((need - d) / d / 2) * 1.02;
        a.x -= dx * k;
        a.z -= dz * k;
        b.x += dx * k;
        b.z += dz * k;
      }
    });
  // Centred on the army's place.
  const ends = (l: number[], room: number) =>
    [Math.min(...l) - room, Math.max(...l) + room] as const;
  const [x0, x1] = ends([...men.map((m) => m.x), pole[0]], 0.03);
  const [z0, z1] = ends([...men.map((m) => m.z), pole[1]], 0.025);
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  for (const m of men) {
    m.x -= mx;
    m.z -= mz;
  }
  return {
    men,
    pole: [pole[0] - mx, pole[1] - mz],
    half: [(x1 - x0) / 2, (z1 - z0) / 2],
  };
}

/** Which figures stand in the army and where. */
export const ranks = (a: Pick<ArmyMarker, 'kinds' | 'units' | 'group'>): Place[] =>
  formation(a).men;
