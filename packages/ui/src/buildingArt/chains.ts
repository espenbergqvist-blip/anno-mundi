/**
 * The general building chains (government, walls, farms, markets, …). Each follows the building
 * manner of the town's region, and every level is larger and richer than the one before.
 */
import type { K } from './kit.ts';
import {
  BLUE,
  DARK,
  DARKWOOD,
  GOLD,
  GREEN,
  GREY,
  RED,
  STONE,
  WATER,
  WHITE,
  WOOD,
  Y,
  darken,
  lighten,
  q,
  range,
} from './kit.ts';
import { bastion, cottage, curtain, gate, hall, lookOf, stair, tower } from './halls.ts';
import {
  CROP,
  anvil,
  banner,
  barrel,
  boat,
  book,
  bow,
  camel,
  cart,
  chest,
  crane,
  elephant,
  fence,
  field,
  flag,
  flame,
  hammer,
  heap,
  horse,
  jar,
  jetty,
  kiln,
  llama,
  millWheel,
  ox,
  pick,
  plant,
  regionLeaf,
  regionShield,
  rock,
  sack,
  scroll,
  smoke,
  spear,
  stall,
  sword,
  target,
  tree,
  trebuchet,
  water,
  well,
  wheels,
} from './things.ts';

export type Draw = (k: K, level: number) => void;

const cloth = (k: K, i = 0): string => k.s.cloth[i % k.s.cloth.length]!;
/** The strongest cloth colour that is not white. */
const flagCol = (k: K, i = 0): string => {
  const c = k.s.cloth.filter((x) => x !== '#efe6d2');
  return c[i % c.length]!;
};

/** The pack or draught beast of the region. */
export function beast(k: K, x: number, y: number, s: number): void {
  switch (k.set) {
    case 'islamic_west':
    case 'egypt':
    case 'persia':
    case 'sahel':
    case 'nubia':
      return camel(k, x, y, s, flagCol(k));
    case 'andes':
      return llama(k, x, y, s, '#efe5d2', flagCol(k));
    case 'steppe':
    case 'japan':
    case 'korea':
      return horse(k, x, y, s * 0.9, '#8a5a34', flagCol(k));
    case 'mesoamerica':
    case 'polynesia': {
      // Porters carry loads where there are no draught animals: baskets on a carrying pole.
      k.pole(q`M${x - s * 0.5} ${y - s * 0.66}h${s}`, WOOD, 2);
      for (const d of [-0.42, 0.42]) {
        k.l(
          q`M${x + d * s} ${y - s * 0.66}l${-s * 0.14} ${s * 0.3}M${x + d * s} ${y - s * 0.66}l${s * 0.14} ${s * 0.3}`,
          DARKWOOD,
          1.2,
        );
        k.p(
          q`M${x + d * s - s * 0.2} ${y - s * 0.38}h${s * 0.4}l${-s * 0.06} ${s * 0.34}h${-s * 0.28}z`,
          '#c9a058',
        );
      }
      return;
    }
    case 'south_asia':
    case 'khmer':
    case 'vietnam':
    case 'malay':
      return ox(k, x, y, s * 0.86, k.set === 'south_asia' ? '#e6dccb' : '#5e5a58');
    default:
      return ox(k, x, y, s * 0.86);
  }
}

const government: Draw = (k, v) => {
  k.land = v > 3 ? 'court' : 'town';
  k.folk = 1 + v;
  const steppe = lookOf(k).form === 'yurt';
  const bh = steppe ? 26 : 16;
  if (v === 1) {
    hall(k, 48, Y, 40, bh, { open: 1 });
    flag(k, 82, Y, 34, flagCol(k));
  } else if (v === 2) {
    tower(k, 80, Y, 16, 46);
    hall(k, 40, Y, 50, bh + 6, { open: 3 });
  } else if (v === 3) {
    hall(k, 18, Y, 28, bh, { open: 1 });
    hall(k, 82, Y, 28, bh, { open: 1 });
    hall(k, 50, Y, 46, steppe ? 34 : 30, { open: 3, rich: 1 });
  } else if (v === 4) {
    for (const x of [13, 87]) tower(k, x, Y, 15, 44);
    flag(k, 27, Y - 20, 52, flagCol(k));
    hall(k, 50, Y, 58, steppe ? 38 : 30, { open: 3, rich: 1 });
  } else if (v === 5) {
    for (const x of [27, 73]) tower(k, x, Y - 8, 13, 56, 1);
    hall(k, 11, Y, 24, bh, { open: 1 });
    hall(k, 89, Y, 24, bh, { open: 1 });
    k.b_(50, Y, 66, 8, STONE, 'stone');
    hall(k, 50, Y - 7, 48, steppe ? 38 : 30, { open: 3, rich: 2 });
    stair(k, 50, Y + 2, 18, 9, STONE);
  } else {
    for (const x of [9, 91]) tower(k, x, Y, 14, 54, 2);
    k.b_(50, Y, 86, 7, STONE, 'stone').b_(50, Y - 7, 72, 7, lighten(STONE, 0.2), 'stone');
    hall(k, 27, Y - 13, 26, bh + 2, { open: 2, rich: 1 });
    hall(k, 73, Y - 13, 26, bh + 2, { open: 2, rich: 1 });
    hall(k, 50, Y - 13, 46, steppe ? 42 : 34, { open: 3, rich: 3 });
    stair(k, 50, Y + 3, 22, 16, GOLD);
  }
};

/** Pointed stakes from x0 to x1. */
function stakes(k: K, x0: number, x1: number, y: number, h: number, w = 7): void {
  let d = '';
  const m = Math.round((x1 - x0) / w);
  for (const i of range(m)) d += q`M${x0 + i * w} ${y}v${-h}l${w / 2} -7l${w / 2} 7v${h}z`;
  k.p(d, WOOD);
}

const walls: Draw = (k, v) => {
  k.land = v === 1 ? 'country' : 'town';
  k.bare = true;
  k.folk = 2;
  const [a, b] = k.fine ? [-70, 170] : [-4, 104];
  if (v === 1) {
    // A ditch, a bank and a row of stakes; the watch hut is the region's own.
    cottage(k, 76, Y - 14, 26);
    k.p(
      q`M${a} ${Y}Q${a} ${Y - 12} ${a + 10} ${Y - 12}H${b - 10}Q${b} ${Y - 12} ${b} ${Y}z`,
      k.s.earth,
    );
    stakes(k, a + 2, 34, Y - 10, 24);
    stakes(k, 54, b, Y - 10, 24);
    k.pole(q`M37 ${Y}V${Y - 42}M51 ${Y}V${Y - 42}M35 ${Y - 40}H53`, DARKWOOD, 3);
  } else if (v === 2) {
    tower(k, 78, Y, 20, 48);
    stakes(k, a + 2, b, Y, 32, 8);
    k.pole(q`M${a} ${Y - 10}H${b}M${a} ${Y - 24}H${b}`, DARKWOOD, 1.8);
    k.b_(32, Y, 26, 44, darken(WOOD, 0.12), 'plank');
    k.o(24, 40, Y, 15, 26, 1, 'round');
    if (lookOf(k).form === 'yurt') flag(k, 32, Y - 42, 24, flagCol(k));
    else k.t(32, Y - 43, 34, 16, lookOf(k).roof);
  } else if (v === 3) {
    curtain(k, a, b, Y, 30);
    gate(k, 50, Y, 30, 40, 0);
  } else if (v === 4) {
    curtain(k, a, b, Y, 34);
    if (k.fine) for (const x of [-46, 146]) bastion(k, x, Y, 20, 48);
    for (const x of [13, 87]) bastion(k, x, Y, 20, 50, true);
    gate(k, 50, Y, 32, 44, 1);
  } else {
    // Low thick angled works before a great gate: the late age of gunpowder.
    hall(k, 50, Y - 40, 34, 12, { open: 2 });
    curtain(k, a, b, Y - 10, 38);
    k.g(50, Y - 10, 0.94, () => gate(k, 0, 0, 36, 42, 2));
    const c = lighten(lookOf(k).fort, 0.12);
    const guns = !['mesoamerica', 'andes', 'polynesia'].includes(k.set);
    for (const [x, s] of [
      [8, 1],
      [92, -1],
    ] as const) {
      k.p(
        q`M${x - s * 40} ${Y + 4}L${x - s * 30} ${Y - 28}H${x + s * 10}L${x + s * 22} ${Y + 8}z`,
        c,
      );
      k.dim(
        q`M${x + 10 * s} ${Y - 28}L${x + s * 22} ${Y + 8}H${x - s * 2}L${x - s * 4} ${Y - 28}z`,
        0.2,
      );
      k.o(x - 12, x + 4, Y - 14, 5, 7, 2, 'flat');
      // Early guns, only where such weapons were known.
      if (guns) k.pole(q`M${x - 2 * s} ${Y - 31}l${s * 16} -4`, '#4a4f55', 4);
      else flag(k, x, Y - 26, 26, flagCol(k));
    }
  }
};

/** A few large plants on the tile, rows of small ones on the card. */
function crops(k: K, xs: readonly number[], y: number, s: number, x0 = -50, x1 = 150): void {
  const crop = CROP[k.set];
  if (!k.fine) {
    for (const x of xs) plant(k, x, y, s, crop);
    return;
  }
  for (const row of range(2))
    for (const i of range(Math.round((x1 - x0) / 22)))
      plant(k, x0 + 6 + i * 22 + row * 11, 74 + row * 14, 20 + row * 5, crop);
}

const FIELD: Record<string, string> = {
  wheat: '#e0b850',
  rice: '#8dbb62',
  maize: '#a8b45a',
  millet: '#c9a65a',
  taro: '#7fae62',
  potato: '#a88a5c',
  grass: '#b9b064',
};

const farms: Draw = (k, v) => {
  const crop = CROP[k.set];
  const f = FIELD[crop]!;
  const wet = crop === 'rice' || crop === 'taro';
  k.land = 'country';
  k.folk = v;
  k.bare = v < 4;
  const [a, b] = k.fine ? [-60, 160] : [-10, 110];
  if (v === 1) {
    field(k, a, b, 56, 100, f, k.fine ? 14 : 5);
    crops(k, [22, 50, 78], 82, 46);
    if (k.fine) cottage(k, 100, 56, 20);
  } else if (v === 2) {
    field(k, a, b, 44, 100, wet ? '#8fc4b0' : f, k.fine ? 14 : 6);
    crops(k, [15, 85], 86, 40);
    k.p(q`M44 44h12l16 56H28z`, WATER);
    k.l(q`M50 52v8M50 68v8M49 86v8`, WHITE, 1.6);
    // A lever for lifting water.
    k.pole(q`M32 62V28M14 40L58 20`, WOOD, 2.6);
    k.l('M58 20V44', DARK, 1).p('M54 44h8l-1 8h-6z', '#c9a058');
  } else if (v === 3) {
    const [c, d] = k.fine ? [-30, 130] : [-10, 110];
    k.p(q`M${c} 42H46L38 100H${a}z`, f)
      .p(q`M46 42H${d}L${(d + b) / 2} 68H42z`, '#7fae5a')
      .p(q`M42 68H${(d + b) / 2}L${b} 100H38z`, '#a8784a');
    let l = '';
    for (let y = 49; y < 100; y += 7)
      l += q`M${c + ((a - c) * (y - 42)) / 58} ${y}H${46 - ((y - 42) * 8) / 58}`;
    for (let y = 75; y < 100; y += 7) l += q`M41 ${y}H${b - (100 - y) * 0.5}`;
    k.l(l, '#4a3a20', k.fine ? 0.7 : 1.4);
    if (k.fine) for (const x of [-34, -16, 2, 20]) plant(k, x, 84, 26, crop);
    else plant(k, 22, 80, 46, crop);
    k.many((x, y) => beast(k, x, y, 30), 74, 66, [[100, 62]]);
  } else {
    field(k, a, b, 60, 100, f, k.fine ? 16 : 6);
    hall(k, 34, 66, 48, 20, { open: 3 });
    tower(k, 76, 66, 16, 26);
    heap(k, 88, 90, 28, '#e8c65e', 24);
    k.many((x, y) => beast(k, x, y, 26), 34, 95, [[-14, 88]]);
    if (k.fine) for (const x of [-40, 60, 116, 134]) plant(k, x, 94, 26, crop);
    else plant(k, 64, 94, 24, crop);
  }
};

const markets: Draw = (k, v) => {
  k.land = 'town';
  k.folk = 2 + v;
  if (v === 1) {
    cottage(k, 50, 58, 32);
    stall(k, 27, 86, 42, 34, flagCol(k, 0));
    stall(k, 73, 86, 42, 34, flagCol(k, 1));
  } else if (v === 2) {
    // An open hall on pillars with goods under it.
    hall(k, 50, Y, 76, 30, { open: 0 });
    k.p(q`M16 ${Y}V${Y - 21}H84V${Y}z`, darken(DARK, 0.1));
    k.pole(q`M17 ${Y}v-21M39 ${Y}v-21M61 ${Y}v-21M83 ${Y}v-21`, lighten(lookOf(k).wall, 0.1), 3);
    sack(k, 28, Y, 14);
    k.c(47, Y - 5, 5, GOLD, 0.7)
      .c(54, Y - 5, 5, RED, 0.7)
      .c(50.5, Y - 12, 5, GREEN, 0.7);
    jar(k, 72, Y, 16, '#4c84a8', WHITE);
  } else if (v === 3) {
    hall(k, 16, 66, 32, 26, { open: 2 });
    hall(k, 84, 66, 32, 26, { open: 2 });
    hall(k, 50, 64, 40, 36, { open: 2, rich: 1 });
    stall(k, 24, 94, 34, 24, flagCol(k, 0));
    stall(k, 76, 94, 34, 24, flagCol(k, 1));
    k.p('M42 64h16l8 36H34z', '#d9c69c', 0.8);
  } else {
    for (const x of [10, 90]) tower(k, x, 64, 14, 44, 1);
    hall(k, 50, 64, 76, 26, { open: 6, rich: 1 });
    hall(k, 50, 66, 34, 36, { open: 1, rich: 2 });
    for (const [i, x] of (k.fine ? [15, 50, 85] : [20, 80]).entries())
      stall(k, x, 97, 32, 24, flagCol(k, i));
  }
};

const roads: Draw = (k, v) => {
  k.land = 'country';
  k.folk = v;
  if (v === 1) {
    k.p('M58 70Q92 80 -8 100H72Q124 78 66 70z', '#c9a670', 0.7);
    k.l('M62 71Q104 80 26 99M64 71Q112 80 52 99', '#7d5c36', k.fine ? 1 : 2);
    cottage(k, 26, 70, 24);
    beast(k, 46, 92, 46);
    if (k.fine) cart(k, 22, 94, 26, k.s.cloth[0]!);
  } else if (v === 2) {
    k.p('M43 64H57L108 100H-8z', STONE);
    k.l(
      'M36 69H64M28 75H72M18 82H82M7 90H93M50 64V69M44 69V75M57 69V75M36 75V82M50 75V82M64 75V82M28 82V90M43 82V90M57 82V90M72 82V90M18 90V100M40 90V100M60 90V100M82 90V100',
      '#7f7665',
      k.fine ? 0.9 : 1.8,
    );
    cottage(k, 24, 66, 26);
    k.p('M82 78V52q6 -8 12 0V78z', lighten(GREY, 0.2)).l('M85 58h6M85 63h6', DARK, 1.4);
    beast(k, 48, 92, 48);
    if (k.fine) cart(k, 26, 88, 24, k.s.cloth[0]!);
  } else {
    // A bridge on arches carries the great road past an inn.
    k.bare = false;
    k.land = 'river';
    hall(k, 26, 48, 30, 14, { open: 2 });
    tower(k, 74, 48, 15, 30, 1);
    const arches = k.fine ? [-72, -20, 32, 84, 136] : [6, 58];
    let d = k.fine ? 'M-80 96V54Q50 40 180 54V96z' : 'M-6 94V58Q50 40 106 58V94z';
    k.p(d, STONE);
    d = '';
    for (const x of arches) d += q`M${x} 95V84Q${x + 18} 58 ${x + 36} 84V95z`;
    k.p(d, darken(WATER, 0.3));
    k.l(k.fine ? 'M-80 59Q50 45 180 59' : 'M-4 63Q50 45 104 63', darken(STONE, 0.4), 1.4);
    beast(k, 52, 54, 24);
    water(k, 90, k.fine ? 8 : 12);
  }
};

const ports: Draw = (k, v) => {
  k.land = 'coast';
  k.folk = 1 + v;
  k.bare = v === 1;
  if (v === 1) {
    water(k, 62);
    boat(k, 62, 72, 46, k.s.ship);
    jetty(k, k.fine ? -40 : -6, 44, 82);
    barrel(k, 24, 79, 13);
  } else if (v === 2) {
    hall(k, 27, 62, 40, 20, { open: 2 });
    water(k, 66);
    jetty(k, -6, 56, 68, 14);
    boat(k, 66, 84, 60, k.s.ship);
  } else {
    hall(k, 18, 52, 30, 18, { open: 2 });
    hall(k, 82, 52, 30, 18, { open: 2 });
    tower(k, 50, 52, 14, 34, 1);
    water(k, 56);
    k.p('M-70 52H170V60H-70z', STONE);
    crane(k, 8, 54, 36);
    boat(k, 32, 72, 42, k.s.ship);
    boat(k, 66, 90, 62, k.s.ship);
  }
};

const mines: Draw = (k, v) => {
  k.land = 'hills';
  k.folk = v;
  if (v === 1) {
    k.p('M-8 84Q10 56 34 58Q50 48 66 58Q92 56 108 84L108 100H-8z', '#a98a5e');
    k.p('M14 86Q26 68 50 70Q76 68 86 86Q50 98 14 86z', '#5a4630');
    k.p('M26 86Q36 77 50 78Q66 77 74 86Q50 92 26 86z', '#3a2c20', 0.6);
    heap(k, 78, 68, 24, '#8f8274', 15);
    pick(k, 60, 82, 48, -0.42);
  } else if (v === 2) {
    rock(k, 50, 88, 120, 74, '#a89a80');
    k.o(30, 70, 88, 30, 34, 1, 'round');
    k.pole('M33 88V56H67V88M30 55H70', WOOD, 4);
    k.l('M43 88L30 100M57 88L70 100', '#4f4a44', 2);
    cart(k, 78, 94, 24, '#8f8274');
    cottage(k, 14, 66, 22);
  } else {
    rock(k, 74, 80, 90, 72, '#a89a80');
    k.o(74, 98, 80, 16, 22, 1).pole('M77 80V58H95V80', WOOD, 3);
    hall(k, 26, 72, 40, 18, { open: 1 });
    if (wheels(k)) millWheel(k, 52, 90, 18);
    else kiln(k, 54, 92, 14, '#b9694a', 30);
    kiln(k, 82, 95, 14, '#b9694a', 26);
    smoke(k, 82, 66, 30);
    pick(k, 22, 97, 26, 0.4);
    hammer(k, 26, 97, 26, -0.4);
  }
};

const health: Draw = (k, v) => {
  k.land = v === 2 ? 'hills' : 'town';
  k.folk = 1 + v;
  if (v === 1) {
    cottage(k, 82, 64, 28);
    well(k, 44, 86, 58, lookOf(k).roof);
    jar(k, 80, 90, 24, '#c4794f', WHITE);
  } else if (v === 2) {
    const c = lighten(lookOf(k).fort, 0.2);
    k.bare = true;
    const [a, m] = k.fine ? [-76, 11] : [-12, 5];
    for (const i of range(m)) {
      const x = a + 12.5 + i * 25;
      k.p(q`M${x - 12.5} 90V34H${x + 12.5}V90H${x + 8}V54Q${x} 38 ${x - 8} 54V90z`, c);
    }
    k.b_(k.fine ? 50 : 50, 36, k.fine ? 270 : 126, 9, darken(c, 0.08), 'stone');
    k.l(k.fine ? 'M-80 29H180' : 'M-10 29H110', WATER, 4);
    cottage(k, 74, 96, 26);
  } else {
    hall(k, 50, 58, 80, 26, { open: 5, rich: 1 });
    k.p('M4 66H96L106 96H-6z', STONE).p('M13 70H87L94 91H6z', '#5fb0c4');
    k.l('M24 78h16M56 84h18M30 87h10', WHITE, 1.8);
    smoke(k, 24, 36, 24);
    smoke(k, 78, 36, 22);
  }
};

const eastern = (k: K): boolean => ['east_asia', 'korea', 'japan', 'vietnam'].includes(k.set);

/** What people write on in the region. */
export function writing(k: K, x: number, y: number, s: number): void {
  if (eastern(k)) scroll(k, x, y, s);
  else if (['south_asia', 'khmer', 'malay'].includes(k.set)) {
    // Palm-leaf book on a cord.
    for (const i of range(4))
      k.p(
        q`M${x - s * 0.6} ${y - i * s * 0.16}h${s * 1.2}v${-s * 0.13}h${-s * 1.2}z`,
        i % 2 ? '#e6cf96' : '#d8b878',
        0.8,
      );
    k.pole(q`M${x} ${y}V${y - s * 0.62}`, RED, s * 0.07);
  } else if (k.set === 'andes') {
    // A knotted-cord record.
    k.pole(q`M${x - s * 0.6} ${y - s * 0.7}h${s * 1.2}`, '#c9a058', s * 0.08);
    for (const i of range(6)) {
      const xx = x - s * 0.5 + i * s * 0.2;
      k.pole(q`M${xx} ${y - s * 0.68}v${s * (0.5 + (i % 3) * 0.1)}`, cloth(k, i), s * 0.05);
      k.c(xx, y - s * (0.42 - (i % 2) * 0.16), s * 0.06, cloth(k, i), 0.6);
    }
  } else if (k.set === 'mesoamerica') {
    // A screenfold book.
    k.p(
      q`M${x - s * 0.7} ${y - s * 0.08}l${s * 0.28} ${s * 0.08}l${s * 0.28} ${-s * 0.08}l${s * 0.28} ${s * 0.08}l${s * 0.28} ${-s * 0.08}l${s * 0.28} ${s * 0.08}v${-s * 0.6}l${-s * 0.28} ${-s * 0.08}l${-s * 0.28} ${s * 0.08}l${-s * 0.28} ${-s * 0.08}l${-s * 0.28} ${s * 0.08}l${-s * 0.28} ${-s * 0.08}z`,
      '#f3e6c4',
    );
    for (const i of range(5))
      k.c(x - s * 0.56 + i * s * 0.28, y - s * 0.34, s * 0.08, [RED, '#2f8f8a', GOLD][i % 3]!, 0.5);
  } else if (k.set === 'polynesia') {
    // A carved board for chanted genealogies. [U]
    k.p(
      q`M${x - s * 0.5} ${y - s * 0.1}q0 ${-s * 0.5} ${s * 0.5} ${-s * 0.56}q${s * 0.5} ${s * 0.06} ${s * 0.5} ${s * 0.56}z`,
      '#8a5a34',
    );
    k.l(
      q`M${x - s * 0.3} ${y - s * 0.2}q${s * 0.1} ${-s * 0.2} ${s * 0.2} 0q${s * 0.1} ${-s * 0.2} ${s * 0.2} 0q${s * 0.1} ${-s * 0.2} ${s * 0.2} 0M${x - s * 0.2} ${y - s * 0.42}q${s * 0.1} ${-s * 0.14} ${s * 0.2} 0q${s * 0.1} ${-s * 0.14} ${s * 0.2} 0`,
      '#ecd9ac',
      s * 0.05,
    );
  } else book(k, x, y, s, cloth(k, 1) === '#efe6d2' ? RED : cloth(k, 1));
}

const learning: Draw = (k, v) => {
  k.land = v > 2 ? 'court' : 'town';
  k.folk = 1 + v;
  if (v === 1) {
    hall(k, 50, 60, 42, 16, { open: 2 });
    writing(k, 50, 94, 44);
  } else if (v === 2) {
    tower(k, 82, 66, 15, 42);
    hall(k, 40, 66, 60, 24, { open: 4, rich: 1 });
    writing(k, 34, 96, 34);
    tree(k, 78, 96, 30, regionLeaf(k));
  } else {
    // A court with halls on three sides.
    for (const x of [12, 88]) tower(k, x, 62, 14, 46, 2);
    hall(k, 50, 60, 48, 28, { open: 3, rich: 2 });
    k.p('M16 64H84L96 98H4z', '#dfcfa8', 0.8);
    hall(k, 8, 88, 28, 16, { open: 2 });
    hall(k, 92, 88, 28, 16, { open: 2 });
    writing(k, 50, 94, 30);
  }
};

const barracks: Draw = (k, v) => {
  k.land = 'dry';
  k.folk = 1 + v;
  if (v === 1) {
    spear(k, 22, 88, 48, -5);
    spear(k, 32, 88, 52, -2);
    spear(k, 70, 88, 52, 2);
    spear(k, 80, 88, 48, 5);
    k.pole('M16 66H86', WOOD, 2);
    banner(k, 51, 90, 74, flagCol(k));
    regionShield(k, 51, 80, 24, flagCol(k, 1));
  } else if (v === 2) {
    hall(k, 50, 74, 66, 22, { open: 3 });
    regionShield(k, 26, 84, 22, flagCol(k, 0));
    regionShield(k, 74, 84, 22, flagCol(k, 1));
    spear(k, 92, 92, 52);
  } else if (v === 3) {
    curtain(k, k.fine ? -40 : -6, k.fine ? 140 : 106, 72, 24);
    bastion(k, 14, 72, 20, 42, true);
    bastion(k, 86, 72, 20, 42, true);
    hall(k, 50, 74, 42, 28, { open: 3, rich: 1 });
    for (const [i, x] of [26, 50, 74].entries()) regionShield(k, x, 88, 19, flagCol(k, i));
  } else {
    hall(k, 50, 58, 72, 24, { open: 4, rich: 2 });
    k.b_(50, 94, 84, 34, darken(WOOD, 0.2), 'plank');
    sword(k, 24, 94, 32, k.set === 'latin' || k.set === 'norse' || k.set === 'iberia' ? 0 : 0.08);
    regionShield(k, 50, 78, 30, flagCol(k));
    k.p('M66 92V78q0 -12 11 -12t11 12V92l-7 -5v-9h-8v9z', '#a9b3b9');
    k.l('M77 67v11', DARK, 1.2);
  }
};

const eastBow = (k: K): boolean =>
  ![
    'latin',
    'iberia',
    'norse',
    'south_asia',
    'khmer',
    'malay',
    'mesoamerica',
    'andes',
    'polynesia',
    'sahel',
    'nubia',
  ].includes(k.set);

const archery: Draw = (k, v) => {
  k.land = v < 3 ? 'country' : 'town';
  k.folk = v;
  if (v === 1) {
    k.p('M-6 86Q16 62 50 66Q84 62 106 86z', k.s.hill);
    target(k, 34, 90, 21);
    bow(k, 74, 90, 58, eastBow(k));
  } else if (v === 2) {
    hall(k, 28, 70, 44, 18, { open: 2 });
    target(k, 62, 88, 12);
    target(k, 86, 95, 12);
    bow(k, 34, 96, 40, eastBow(k));
  } else if (v === 3) {
    hall(k, 50, 66, 64, 22, { open: 3, rich: 0 });
    k.pole('M10 92H90M16 92V70M84 92V70', WOOD, 2.6);
    for (const x of [28, 48, 68]) bow(k, x, 94, 34, eastBow(k));
  } else {
    tower(k, 86, 66, 16, 40, 1);
    hall(k, 40, 66, 58, 26, { open: 3, rich: 2 });
    k.p('M12 97L16 70H34L38 97z', '#8a4a2c');
    for (const x of [18, 25, 32]) {
      k.pole(q`M${x} 72V52`, '#d8b880', 1.4);
      k.p(q`M${x - 3} 58l3 -10l3 10l-3 3z`, WHITE, 0.7);
    }
    bow(k, 62, 98, 50, eastBow(k));
    target(k, 88, 96, 10);
  }
};

const stables: Draw = (k, v) => {
  k.land = 'country';
  k.folk = v;
  if (v === 1) {
    k.many((x, y) => horse(k, x, y, 52), 46, 86, [
      [96, 78],
      [6, 80],
      [74, 90],
    ]);
    fence(k, k.fine ? -40 : -4, k.fine ? 140 : 104, 94, 20);
  } else if (v === 2) {
    hall(k, 50, 74, 80, 26, { open: 0 });
    k.o(14, 86, 74, 17, 22, 3, 'flat');
    horse(k, 48, 95, 36, '#9a5f34');
  } else if (v === 3) {
    hall(k, 28, 58, 46, 18, { open: 3 });
    horse(k, 66, 78, 32, '#d9c8a4');
    horse(k, 32, 92, 44, '#6a4028');
    fence(k, k.fine ? -40 : -4, k.fine ? 140 : 104, 98, 14);
  } else {
    tower(k, 12, 64, 14, 42, 2);
    hall(k, 56, 64, 72, 26, { open: 4, rich: 2 });
    horse(k, 46, 95, 56, '#efe6d6', flagCol(k));
  }
};

const siege: Draw = (k, v) => {
  k.land = 'dry';
  k.folk = v;
  if (v === 1) {
    cottage(k, 74, 62, 34);
    for (const [x, y] of [
      [22, 90],
      [36, 90],
      [29, 78],
    ] as const)
      k.b_(x + 22, y + 3, 46, 11, WOOD)
        .c(x, y - 2.5, 6.6, '#d8b47c')
        .c(x, y - 2.5, 2.6, WOOD, 0);
    k.p('M74 94L92 70L98 74L82 96z', '#c2cacf').pole('M92 70l6 -6', WOOD, 3);
  } else if (v === 2) {
    hall(k, 26, 62, 42, 18, { open: 1 });
    trebuchet(k, 56, 92, 66);
  } else {
    hall(k, 50, 54, 76, 24, { open: 4, rich: 1 });
    trebuchet(k, 38, 95, 60, true);
    // A covered ram on wheels.
    k.t(82, 80, 36, 24, '#8a3a2a').b_(82, 90, 30, 11, WOOD, 'plank');
    k.c(72, 93, 5, WOOD).c(92, 93, 5, WOOD).pole('M60 86H78', '#5f676e', 4);
  }
};

const elephants: Draw = (k, v) => {
  k.land = 'country';
  k.folk = 1 + v;
  if (v === 1) {
    k.many((x, y) => elephant(k, x, y, 52), 46, 88, [
      [100, 84],
      [-10, 86],
    ]);
    fence(k, k.fine ? -40 : -4, k.fine ? 140 : 104, 96, 18);
  } else {
    hall(k, 50, 66, 78, 34, { open: 0, rich: 1 });
    k.o(14, 86, 66, 26, 28, 2, 'flat');
    elephant(k, 44, 95, 56, flagCol(k));
  }
};

export const CHAINS: Record<string, Draw> = {
  core_government: government,
  walls,
  farms,
  markets,
  roads,
  ports,
  mines,
  health,
  learning,
  barracks,
  archery,
  stables,
  siege_works: siege,
  elephant_stables: elephants,
};

export { BLUE, anvil, chest, flagCol, flame };
