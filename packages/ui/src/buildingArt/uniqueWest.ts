/**
 * Buildings that belong to one culture, part 1: Europe, the Caucasus, western Asia and North
 * Africa. Each keeps its own region's manner in every town; the higher level shows more.
 */
import { type Draw } from './chains.ts';
import {
  BLUE,
  BRICK,
  DARK,
  DARKWOOD,
  GOLD,
  GREEN,
  GREY,
  LEAD,
  RED,
  STONE,
  TEAL,
  THATCH,
  WATER,
  WHITE,
  WOOD,
  Y,
  darken,
  lighten,
  openPath,
  q,
  range,
  type K,
} from './kit.ts';
import { curtain, gate, hall, tower } from './halls.ts';
import {
  banner,
  barrel,
  boat,
  bolt,
  book,
  camel,
  cart,
  chest,
  crane,
  field,
  flag,
  flame,
  hammer,
  heap,
  horse,
  jar,
  jetty,
  kiln,
  millWheel,
  mount,
  ox,
  pick,
  rock,
  sack,
  sheep,
  shield,
  smoke,
  spear,
  stall,
  sword,
  tent,
  tree,
  water,
  well,
} from './things.ts';
import { cross, scroll } from './things.ts';
import { georgianChurch, in_, steeple } from './worship.ts';

/** Ground over the whole width: a meadow, a beach, a yard. */
const land = (k: K, y: number, c: string): K =>
  k.p(q`M-80 ${y + 4}Q50 ${y - 6} 180 ${y + 4}V112H-80z`, c, k.fine ? 0 : 1);

/** A pair of scales hanging from a beam. */
export function scales(k: K, x: number, y: number, s: number, fill = GOLD): void {
  s = k.z(s) * (k.fine ? 1.3 : 1);
  k.pole(
    q`M${x} ${y}V${y - s}M${x - s * 0.55} ${y - s * 0.86}H${x + s * 0.55}M${x - s * 0.22} ${y}h${s * 0.44}`,
    GOLD,
    s * 0.06,
  );
  for (const d of [-0.55, 0.55]) {
    k.l(
      q`M${x + d * s} ${y - s * 0.86}l${-s * 0.2} ${s * 0.42}M${x + d * s} ${y - s * 0.86}l${s * 0.2} ${s * 0.42}`,
      DARK,
      k.fine ? 0.5 : 1.2,
    );
    heap(k, x + d * s, y - s * 0.42, s * 0.3, fill, s * 0.14);
    k.p(
      q`M${x + d * s - s * 0.26} ${y - s * 0.44}h${s * 0.52}q${-s * 0.06} ${s * 0.18} ${-s * 0.26} ${s * 0.18}t${-s * 0.26} ${-s * 0.18}z`,
      GOLD,
    );
  }
}

/** A written charter with a hanging seal. */
export function charter(k: K, x: number, y: number, s: number, seal = RED): void {
  s = k.z(s) * (k.fine ? 1.3 : 1);
  k.p(q`M${x - s * 0.36} ${y - s}h${s * 0.72}v${s * 0.78}h${-s * 0.72}z`, '#f5ecd2');
  k.l(
    range(4)
      .map((i) => q`M${x - s * 0.24} ${y - s * (0.84 - i * 0.15)}h${s * (i === 3 ? 0.3 : 0.48)}`)
      .join(''),
    '#5a4636',
    s * 0.045,
  );
  k.l(q`M${x} ${y - s * 0.22}v${s * 0.12}`, seal, s * 0.06).c(x, y - s * 0.02, s * 0.14, seal);
}

/** A tall house front with a stepped gable. */
function stepGable(k: K, x: number, y: number, w: number, h: number, c: string): void {
  const s = w / 6;
  k.p(
    q`M${x - w / 2} ${y}V${y - h}h${s}v${-s * 1.3}h${s}v${-s * 1.3}h${s * 2}v${s * 1.3}h${s}v${s * 1.3}h${s}V${y}z`,
    c,
  );
  k.o(x - w * 0.4, x + w * 0.4, y - h * 0.3, w * 0.14, h * 0.2, 3, 'point')
    .o(x - w * 0.4, x + w * 0.4, y - h * 0.66, w * 0.14, h * 0.18, 3, 'point')
    .o(x - 5, x + 5, y, w * 0.26, h * 0.22, 1, 'round');
}

/** Hull ribs on the stocks. */
function ribs(k: K, x: number, y: number, w: number): void {
  k.pole(
    q`M${x - w / 2} ${y - w * 0.3}Q${x - w * 0.44} ${y - 2} ${x - w * 0.2} ${y - 2}H${x + w * 0.24}Q${x + w * 0.46} ${y - 2} ${x + w / 2} ${y - w * 0.36}`,
    WOOD,
    3.4,
  );
  k.pole(
    range(6)
      .map((i) => q`M${x - w * 0.3 + i * w * 0.12} ${y - 2}q${-w * 0.07} ${-w * 0.1} 0 ${-w * 0.3}`)
      .join(''),
    lighten(WOOD, 0.2),
    2.2,
  );
  k.l(
    q`M${x - w * 0.44} ${y - w * 0.14}Q${x} ${y - w * 0.06} ${x + w * 0.44} ${y - w * 0.16}`,
    WOOD,
    2.6,
  );
  k.pole(
    q`M${x - w * 0.24} ${y - 2}l${-w * 0.08} ${w * 0.1}M${x + w * 0.24} ${y - 2}l${w * 0.08} ${w * 0.1}`,
    DARKWOOD,
    2.4,
  );
}

function loom(k: K, x: number, y: number, w: number, c: string, band: string): void {
  const h = w * 0.86;
  k.p(q`M${x - w * 0.36} ${y - h * 0.84}h${w * 0.72}v${h * 0.66}h${-w * 0.72}z`, WHITE);
  k.l(
    range(7)
      .map((i) => q`M${x - w * 0.3 + i * w * 0.1} ${y - h * 0.84}v${h * 0.3}`)
      .join(''),
    '#b7a98c',
    k.fine ? 0.5 : 1,
  );
  k.p(q`M${x - w * 0.36} ${y - h * 0.56}h${w * 0.72}v${h * 0.4}h${-w * 0.72}z`, c);
  k.l(
    q`M${x - w * 0.32} ${y - h * 0.36}l${w * 0.08} ${-h * 0.08}l${w * 0.08} ${h * 0.08}l${w * 0.08} ${-h * 0.08}l${w * 0.08} ${h * 0.08}l${w * 0.08} ${-h * 0.08}l${w * 0.08} ${h * 0.08}l${w * 0.08} ${-h * 0.08}l${w * 0.08} ${h * 0.08}`,
    band,
    w * 0.05,
  );
  k.pole(
    q`M${x - w * 0.44} ${y}V${y - h}M${x + w * 0.44} ${y}V${y - h}M${x - w / 2} ${y - h * 0.88}h${w}M${x - w / 2} ${y - h * 0.14}h${w}`,
    WOOD,
    w * 0.06,
  );
}
export { loom, stepGable };

function vines(k: K, y: number, xs: readonly number[], fruit = '#7a3f78'): void {
  for (const x of xs) {
    k.pole(q`M${x} ${y}V${y - 20}`, WOOD, 1.8);
    k.c(x - 5, y - 15, 5, GREEN, 0.8)
      .c(x + 5, y - 18, 5, GREEN, 0.8)
      .p(q`M${x - 4} ${y - 12}h8l-4 8z`, fruit, 0.7);
  }
}

const chapter: Draw = (k) => {
  // An eight-sided chapter house with a tent of lead, by the cloister walk.
  const w = '#e2d8bf';
  k.b_(24, 82, 48, 22, w, 'stone')
    .o(2, 46, 82, 8, 15, 4, 'point')
    .roof(24, 61, 54, 8, '#a8473a', 0.9);
  k.p('M48 84V44H92V84z', w)
    .dim('M80 84V44H92V84z', 0.16)
    .o(50, 90, 74, 8, 24, 3, 'point', '#4f74b0');
  k.p('M43 46L70 12L97 46z', LEAD)
    .l('M70 12L58 46M70 12L82 46', darken(LEAD, 0.4), k.fine ? 0.7 : 1.6)
    .pole('M70 12v-6', GOLD, 2);
};

const thing: Draw = (k) => {
  // The law rock above a ring of stones.
  land(k, 66, '#7d9a55');
  k.p('M22 70L34 44L56 38L76 50L84 70z', '#8a857a').dim('M56 38L76 50L84 70H62z', 0.2);
  flag(k, 50, 42, 30, RED);
  for (const [x, y] of [
    [8, 80],
    [20, 90],
    [40, 96],
    [62, 96],
    [82, 90],
    [94, 80],
  ] as const)
    k.p(q`M${x - 5} ${y}l1 -12q4 -5 8 0l1 12z`, GREY);
};

const gord: Draw = (k) => {
  k.pole('M-4 58H104', DARKWOOD, 2);
  k.p(
    range(14)
      .map((i) => q`M${-2 + i * 7.6} 72v-28l3.8 -6l3.8 6v28z`)
      .join(''),
    WOOD,
  );
  tower(k, 50, 72, 24, 40);
  k.o(42, 58, 72, 13, 20);
  stall(k, 20, 97, 32, 26, RED);
  stall(k, 80, 97, 32, 26, '#2e5a7a');
};

const goldWorkshop: Draw = (k) => {
  // Glass furnace and a mosaic peacock-blue panel under a brick vault.
  k.b_(50, 74, 92, 44, '#e3c6a4', 'band')
    .p(openPath(28, 74, 32, 36, 'round'), DARK, 0.8)
    .dome(50, 31, 22, 18, LEAD);
  kiln(k, 28, 78, 14, BRICK, 26);
  k.b_(72, 72, 32, 32, GOLD);
  k.c(72, 56, 11, '#2f6fa0', 0.7).c(72, 56, 6, GOLD, 0.6).c(72, 56, 2.4, RED, 0);
  k.l('M59 43h2M83 43h2M59 69h2M83 69h2M72 42h.1M72 70h.1M58 56h.1M86 56h.1', RED, 3);
  chest(k, 76, 98, 22);
  k.c(48, 94, 5, '#5fb0c4', 0.8).c(38, 95, 4, '#a84a7a', 0.8);
};

const qaysariyya: Draw = (k) => {
  const w = '#ecdcb6';
  k.b_(50, 80, 100, 50, w).cren(0, 100, 30, 5, w, 'pt').l('M2 38h96', RED, 2.6);
  k.p(openPath(50, 80, 38, 44, 'horse'), '#5a4030', 0.8).p(
    openPath(50, 80, 20, 26, 'horse'),
    '#ffd98a',
    0.6,
  );
  for (const x of [14, 86]) k.p(openPath(x, 80, 20, 28, 'horse'), DARK, 0.7);
  for (const [i, c] of ['#8a2a6a', '#2f8f9d', GOLD].entries())
    bolt(k, 12 + (i % 2) * 6, 97 - i * 7, 26, 8, c);
  for (const [i, c] of [RED, '#3f7f5c'].entries()) bolt(k, 84, 97 - i * 7, 26, 8, c);
};

const caravanserai: Draw = (k) => {
  const w = '#d6b07c';
  k.land = 'dry';
  k.b_(50, 72, 104, 30, w, 'brick')
    .cren(-2, 102, 42, 4, w, 'pt')
    .o(2, 32, 72, 8, 16, 2, 'point')
    .o(68, 98, 72, 8, 16, 2, 'point');
  k.b_(50, 72, 32, 50, lighten(w, 0.1), 'brick')
    .p(openPath(50, 72, 22, 42, 'point'), TEAL, 0.8)
    .o(43, 57, 72, 12, 26, 1, 'point');
  k.many((x, y) => camel(k, x, y, 34, RED), 26, 97, [
    [-18, 92],
    [4, 95],
  ]);
  camel(k, 72, 97, 34, '#2f6fa0');
};

const wool: Draw = (k, v) => {
  if (v === 1) {
    k.land = 'country';
    tree(k, 14, 66, 40, 'round');
    sack(k, 74, 72, 38, '#efe6d2');
    sack(k, 92, 78, 28, '#efe6d2');
    k.many((x, y) => sheep(k, x, y, 46), 38, 92, [
      [12, 82],
      [56, 80],
      [84, 90],
    ]);
  } else {
    k.as('latin', () => hall(k, 50, 62, 76, 26, { open: 5, rich: 1 }));
    sack(k, 14, 97, 30, '#efe6d2');
    sack(k, 28, 97, 26, '#e2d6ba');
    scales(k, 60, 97, 42, '#efe6d2');
    k.many((x, y) => sheep(k, x, y, 22), 90, 97, [[100, 92]]);
  }
};

const shire: Draw = (k, v) => {
  if (v === 1) {
    // Benches round the old oak on its mound.
    k.land = 'country';
    land(k, 72, '#7d9a4a');
    tree(k, 50, 74, 66, 'oak');
    k.pole('M12 88H40M16 88v8M36 88v8M60 88H88M64 88v8M84 88v8', WOOD, 3);
    k.p('M44 90q6 -12 12 0z', GREY);
  } else {
    k.as('latin', () => {
      hall(k, 46, 74, 66, 28, { open: 3, rich: 1 });
      tower(k, 88, 74, 14, 44);
    });
    scales(k, 46, 98, 36);
  }
};

const fair: Draw = (k, v) => {
  k.land = 'country';
  tent(k, 26, 78, 40, 44, RED, GOLD);
  tent(k, 76, 78, 40, 44, BLUE, v > 1 ? RED : undefined);
  if (v === 1) {
    barrel(k, 48, 96, 20);
    sack(k, 66, 96, 20);
    return;
  }
  tent(k, 50, 74, 38, 58, '#e0b14a', RED);
  stall(k, 24, 99, 36, 26, '#3f7f5c');
  k.b_(74, 97, 40, 12, '#3f7f5c')
    .c(64, 84, 4, GOLD, 0.8)
    .c(73, 84, 4, GOLD, 0.8)
    .c(82, 84, 4, '#cfd6da', 0.8);
};

const bailliage: Draw = (k, v) => {
  const w = '#e6dcc4';
  const turret = (x: number, h: number) =>
    k.b_(x, Y, 13, h, w, 'stone').t(x, Y - h + 1, 18, 18, LEAD);
  if (v === 1) {
    k.b_(46, Y, 46, 32, w, 'stone')
      .o(28, 64, Y - 16, 6, 10, 3)
      .o(40, 52, Y, 10, 14)
      .roof(46, Y - 31, 50, 20, LEAD, 0.76);
    turret(74, 40);
  } else {
    turret(18, 48);
    turret(82, 48);
    k.b_(50, Y, 58, 34, w, 'stone')
      .o(24, 76, Y - 17, 6, 11, 4, 'point')
      .roof(50, Y - 33, 62, 22, LEAD, 0.8)
      .o(42, 58, Y, 12, 15);
  }
  charter(k, v === 1 ? 24 : 50, 98, v === 1 ? 32 : 30);
};

const kontor: Draw = (k, v) => {
  const b = '#a9553c';
  if (v === 1) {
    stepGable(k, 44, Y, 44, 40, b);
    barrel(k, 76, 92, 20);
    barrel(k, 90, 94, 16);
  } else {
    k.land = 'coast';
    stepGable(k, 16, 66, 34, 32, b);
    stepGable(k, 50, 66, 34, 38, '#c4794f');
    stepGable(k, 84, 66, 34, 32, '#8f4a38');
    k.p('M-80 66H180V73H-80z', STONE, k.fine ? 0.6 : 1);
    water(k, 73);
    boat(k, 44, 92, 50, 'cog');
    crane(k, 82, 70, 34);
  }
};

const mineCamp =
  (silver: boolean): Draw =>
  (k, v) => {
    k.land = 'hills';
    if (silver) {
      // An adit in the hill; from the ore come bright ingots.
      rock(k, 40, 80, 88, v === 1 ? 52 : 60, '#9c8f7c');
      k.o(26, 54, 80, 20, 26).pole('M28 80V54H52V80', WOOD, 3.4);
      if (v === 1) {
        hammer(k, 70, 96, 40, 0.3);
        heap(k, 88, 96, 24, '#b8bec4', 14);
      } else {
        kiln(k, 80, 84, 15, BRICK, 34);
        smoke(k, 80, 48, 34);
        for (const [x, y] of [
          [20, 97],
          [38, 97],
          [29, 90],
        ] as const)
          k.p(q`M${x - 10} ${y}l3 -7h14l3 7z`, '#d8dee2');
        k.c(58, 95, 5, '#d8dee2', 0.8).c(67, 97, 5, '#d8dee2', 0.8);
      }
    } else {
      // A windlass house over the shaft.
      k.p('M18 84L40 40H60L82 84z', '#8f8274').b_(50, 42, 22, 5, WOOD);
      k.pole('M34 42L50 14L66 42M40 30H60', WOOD, 3.4)
        .c(50, 30, 5, DARKWOOD)
        .l('M50 34V44', DARK, 1.6);
      if (v === 1) {
        tent(k, 86, 84, 24, 24, '#c9a878');
        cart(k, 24, 97, 26, '#6f6d68');
      } else {
        for (const x of [14, 86]) {
          k.b_(x, 88, 24, 20, '#efe4cc')
            .pole(q`M${x - 11} 78h22M${x - 5} 88V69M${x + 5} 88V69`, DARKWOOD, 1.4)
            .t(x, 69, 32, 18, '#a8473a');
        }
        pick(k, 58, 99, 32, -0.5);
        hammer(k, 42, 99, 32, 0.5);
      }
    }
  };

const mesta: Draw = (k, v) => {
  k.land = 'country';
  mount(k, 24, 62, 70, 34, '#b0a07a');
  mount(k, 82, 62, 60, 26, '#bcae88');
  land(k, 62, '#b5a45a');
  if (v === 1) {
    k.many((x, y) => sheep(k, x, y, 32), 34, 86, [
      [6, 80],
      [90, 78],
    ]);
    sheep(k, 70, 92, 32);
    k.pole('M52 72V40q0 -7 7 -7q6 1 5 8', WOOD, 2.6);
  } else {
    for (const [x, y] of [
      [14, 76],
      [34, 72],
      [56, 74],
      [80, 74],
    ] as const)
      sheep(k, x, y, 20);
    k.many((x, y) => sheep(k, x, y, 30), 26, 96, [
      [-20, 90],
      [120, 92],
    ]);
    sheep(k, 62, 96, 30);
    k.p('M82 96V60q7 -8 14 0V96z', STONE).l('M86 68h6M89 64v14', RED, 2.4);
  }
};

const commandery: Draw = (k, v) => {
  k.land = 'dry';
  if (v === 1) {
    k.b_(38, Y, 34, 54, '#cdb385', 'stone')
      .cren(20, 56, Y - 54, 6, '#cdb385')
      .o(30, 46, Y - 28, 6, 12)
      .o(31, 45, Y, 11, 17);
    k.as('iberia', () => hall(k, 76, Y, 36, 18, { open: 2 }));
  } else {
    k.p('M-10 100Q20 74 50 74Q80 74 110 100z', '#a8935a');
    k.as('iberia', () => curtain(k, 6, 94, 82, 28));
    for (const x of [10, 90])
      k.dome(x, 82, 0.1, 0.1, STONE)
        .b_(x, 82, 17, 44, '#cdb385', 'stone')
        .cren(x - 9, x + 9, 38, 4, '#cdb385');
    k.b_(50, 60, 26, 42, '#d9c090', 'stone').cren(36, 64, 18, 5, '#d9c090').o(43, 57, 82, 13, 18);
  }
  k.g(v === 1 ? 38 : 50, v === 1 ? 48 : 44, 1, () => shield(k, 0, 0, 20, WHITE)).l(
    v === 1 ? 'M38 40v15M33 46h10' : 'M50 36v15M45 42h10',
    RED,
    2.6,
  );
};

const italianArsenal: Draw = (k, v) => {
  k.land = 'coast';
  if (v === 1) {
    water(k, 84);
    k.p('M-80 78H180V86H-80z', '#cdb384', k.fine ? 0 : 1);
    ribs(k, 46, 78, 78);
    crane(k, 80, 80, 44, WOOD);
  } else {
    for (const x of [18, 50, 82])
      k.p(q`M${x - 16} 66V40L${x} 26L${x + 16} 40V66z`, BRICK)
        .p(openPath(x, 66, 22, 24, 'round'), DARK, 0.7)
        .pole(q`M${x - 18} 42L${x} 25L${x + 18} 42`, '#7a3a2a', 2);
    water(k, 66);
    ribs(k, 18, 66, 18);
    boat(k, 50, 86, 74, 'galley');
  }
};

const studium: Draw = (k, v) => {
  const w = '#e8cfa4';
  if (v === 1) {
    k.b_(50, 74, 70, 40, w)
      .o(16, 84, 74, 13, 20, 4)
      .o(18, 82, 46, 6, 10, 4)
      .roof(50, 35, 78, 11, '#bd6542', 0.84);
    book(k, 50, 98, 30, '#2a5a7a');
  } else {
    for (const [x, h] of [
      [34, 56],
      [64, 46],
    ] as const)
      k.b_(x, 60, 10, h, '#b9694a', 'brick').cren(x - 6, x + 6, 60 - h, 3, '#b9694a');
    k.b_(50, 74, 104, 32, w)
      .o(0, 100, 74, 12, 20, 7)
      .o(2, 98, 50, 5, 7, 7)
      .roof(50, 43, 110, 9, '#bd6542', 0.92);
    for (const [x, c] of [
      [24, RED],
      [50, '#2a5a7a'],
      [76, '#3f7f5c'],
    ] as const)
      book(k, x, 98, 20, c);
  }
};

const kaupang: Draw = (k, v) => {
  k.land = 'coast';
  water(k, 72);
  if (v === 1) {
    for (const [x, c] of [
      [20, '#c9a878'],
      [50, '#b98a5a'],
    ] as const)
      k.b_(x, 74, 24, 12, WOOD, 'plank').t(x, 63, 34, 20, c);
    boat(k, 72, 90, 46, 'longship');
    jetty(k, -6, 40, 82);
  } else {
    for (const [x, c] of [
      [8, RED],
      [28, '#e0b14a'],
      [48, '#efe6d2'],
      [68, RED],
      [88, '#5b7a8a'],
    ] as const)
      k.b_(x, 72, 19, 28, c, 'plank')
        .t(x, 45, 24, 16, '#5b5c44')
        .o(x - 6, x + 6, 58, 5, 8, 1, 'flat');
    jetty(k, -6, 106, 74, 8);
    boat(k, 48, 94, 46, 'cog');
  }
};

const varde: Draw = (k, v) => {
  k.land = 'hills';
  k.light = 'night';
  k.folk = v;
  const fire = (x: number, y: number, s: number) => {
    k.p(
      q`M${x - s * 0.5} ${y}L${x - s * 0.24} ${y - s * 0.6}h${s * 0.48}L${x + s * 0.5} ${y}z`,
      GREY,
    );
    flame(k, x, y - s * 0.56, s * 0.9);
  };
  if (v === 1) {
    k.p('M-10 100Q20 60 50 60Q80 60 110 100z', '#6b8060');
    fire(50, 78, 50);
  } else {
    k.p('M-80 100L-50 70L0 50L30 78L70 34L110 74L180 60V112H-80z', '#6b8060', k.fine ? 0.6 : 1);
    fire(2, 54, 18);
    fire(70, 40, 22);
    fire(100, 70, 16);
    fire(32, 96, 40);
  }
};

const saltChamber: Draw = (k, v) => {
  const block = (x: number, y: number, s: number) =>
    k
      .p(
        q`M${x - s} ${y}V${y - s}l${s * 0.5} ${-s * 0.4}h${s * 1.5}V${y - s * 0.4}l${-s * 0.5} ${s * 0.4}z`,
        '#f2f0ea',
      )
      .l(
        q`M${x - s} ${y - s}h${s * 1.5}V${y}M${x + s * 0.5} ${y - s}l${s * 0.5} ${-s * 0.4}`,
        '#aab4b8',
        k.fine ? 0.6 : 1.4,
      );
  if (v === 1) {
    k.b_(50, 72, 56, 24, WOOD, 'log')
      .o(42, 58, 72, 12, 17, 1, 'flat')
      .roof(50, 49, 66, 22, '#8a7a5a', 0.7);
    for (const [x, y] of [
      [22, 97],
      [48, 97],
      [36, 86],
    ] as const)
      block(x, y, 11);
    pick(k, 76, 98, 36, 0.3);
  } else {
    k.as('latin', () => hall(k, 50, 60, 84, 24, { open: 4, rich: 1 }));
    for (const [x, y] of [
      [14, 96],
      [36, 96],
      [58, 96],
      [25, 85],
      [47, 85],
      [36, 74],
    ] as const)
      block(x, y, 10);
    cart(k, 84, 97, 30, '#f2f0ea');
  }
};

const hospes: Draw = (k, v) => {
  const house = (x: number, y: number, c: string) =>
    k
      .b_(x, y, 24, 15, '#f0e6cf')
      .o(x - 5, x + 5, y, 7, 10, 1, 'flat')
      .t(x, y - 14, 32, 17, c);
  if (v === 1) {
    steeple(k, 50, 66, 16, 24, '#e6dcc4', '#8a4a3a', 16);
    house(18, 74, THATCH);
    house(82, 74, THATCH);
    house(34, 92, THATCH);
  } else {
    steeple(k, 52, 60, 16, 30, '#e6dcc4', '#8a4a3a', 16);
    for (const [x, c] of [
      [14, '#a8473a'],
      [34, '#8a4a3a'],
      [70, '#a8473a'],
      [88, '#8a4a3a'],
    ] as const)
      house(x, 66, c);
    k.as('latin', () => {
      curtain(k, -6, 106, 84, 20);
      gate(k, 30, 84, 22, 32, 1);
    });
  }
  charter(k, 74, 99, 36);
};

const detinets: Draw = (k, v) => {
  if (v === 1) {
    k.as('slavic', () => {
      curtain(k, -6, 106, 82, 26);
      tower(k, 14, 82, 20, 44);
      tower(k, 86, 82, 20, 44);
      tower(k, 50, 82, 22, 44);
    });
    k.o(42, 58, 82, 13, 20);
  } else {
    const w = '#f0e6d4';
    k.dome(50, 42, 9, 18, GOLD, 'onion').b_(50, 60, 24, 20, WHITE);
    cross(k, 50, 24, 9);
    k.b_(50, 86, 112, 28, w, 'stone').cren(-6, 106, 58, 6, w);
    for (const x of [14, 86])
      k.b_(x, 88, 22, 46, w, 'stone')
        .b_(x, 44, 26, 6, w)
        .t(x, 38, 28, 26, '#4f7a52')
        .o(x - 8, x + 8, 64, 5, 9);
    k.o(40, 60, 86, 17, 21);
  }
};

const pogost: Draw = (k, v) => {
  k.land = 'woods';
  const y = v === 1 ? 84 : 66;
  k.b_(38, y, 42, 22, '#a87444', 'log')
    .o(31, 45, y, 10, 14, 1, 'flat')
    .t(38, y - 21, 56, 24, '#6b5a44');
  k.b_(38, y - 38, 7, 8, '#a87444').dome(38, y - 45, 6, 12, '#7f8a72', 'onion');
  cross(k, 38, y - 56, 7);
  k.pole(q`M70 ${y}V${y - 34}M92 ${y}V${y - 34}M66 ${y - 32}H96`, WOOD, 3).p(
    q`M75 ${y - 12}q2 -5 2 -10q4 -7 8 0q0 5 2 10z`,
    GOLD,
  );
  if (v > 1) {
    stall(k, 22, 98, 34, 28, RED);
    stall(k, 62, 98, 34, 28, '#2e5a7a');
    barrel(k, 90, 98, 18);
  }
};

const lavra: Draw = (k, v) => {
  const b = '#e2b088';
  k.land = v === 1 ? 'country' : 'hills';
  const [y, s] = v === 1 ? [82, 1] : [76, 1.1];
  k.b_(50, y, 48 * s, 24 * s, b, 'band')
    .o(32, 68, y, 8, 15, 3)
    .dome(50 - 15 * s, y - 24 * s, 9, 8, LEAD)
    .dome(50 + 15 * s, y - 24 * s, 9, 8, LEAD);
  k.b_(50, y - 24 * s, 18, 11, b, 'band').dome(50, y - 24 * s - 11, 11, 12, LEAD);
  cross(k, 50, y - 24 * s - 22, 9);
  if (v === 1)
    for (const x of [12, 90]) {
      tree(k, x, 90, 36, 'round', '#6f8f3f');
      k.c(x - 5, 68, 2.4, '#7a3f78', 0).c(x + 5, 72, 2.4, '#7a3f78', 0);
    }
  else {
    k.b_(12, 82, 18, 50, '#d9c6a0', 'stone').t(12, 33, 24, 13, '#a8573a').o(4, 20, 50, 5, 9, 2);
    k.b_(50, 98, 112, 17, '#d9c6a0', 'stone')
      .o(42, 58, 98, 12, 14)
      .roof(50, 82, 116, 5, '#a8573a', 0.98);
  }
};

const xenon: Draw = (k, v) => {
  k.as('byzantine', () =>
    hall(k, 50, 66, v === 1 ? 56 : 88, 26, { open: v === 1 ? 3 : 5, rich: v - 1 }),
  );
  // Medicine: a mortar, glass phials, herbs.
  const x = v === 1 ? 50 : 40;
  k.pole(q`M${x + 4} 80L${x + 16} 64`, WOOD, 3).p(
    q`M${x - 14} 78h28q-1 12 -8 14l2 5h-16l2 -5q-7 -2 -8 -14z`,
    STONE,
  );
  for (const [dx, c] of [
    [-28, '#3f8fa8'],
    [28, '#a84a7a'],
  ] as const)
    k.p(q`M${x + dx - 3} 76h6v8q6 4 5 13h-16q-1 -9 5 -13z`, c);
  if (v > 1) for (const y of [97, 91, 85]) k.b_(88, y, 20, 6, WHITE, 'none', 0.9);
};

const kommerkion: Draw = (k, v) => {
  k.land = v > 1 ? 'coast' : 'town';
  if (v === 1) {
    k.as('byzantine', () => tower(k, 24, 84, 20, 40));
    k.pole('M36 60L92 52M88 84V52', RED, 3.4);
    scales(k, 64, 97, 38);
    return;
  }
  k.as('byzantine', () => hall(k, 46, 62, 78, 24, { open: 5, rich: 1 }));
  k.p('M-80 62H180V70H-80z', STONE, k.fine ? 0.5 : 1);
  water(k, 70);
  boat(k, 82, 88, 34, 'galley');
  k.b_(28, 98, 62, 14, WOOD, 'plank');
  chest(k, 16, 86, 18);
  k.c(42, 78, 9, '#8f8a84').c(42, 78, 6, '#b7b2aa', 0.6).l('M42 74v8M38 78h8', '#5f5a52', 1.8);
};

const svan: Draw = (k, v) => {
  k.land = 'hills';
  mount(k, 72, 82, 80, 62, '#8a94a0', true);
  if (v > 1) mount(k, 18, 82, 70, 52, '#97a0a8', true);
  land(k, 84, '#86984c');
  k.as('caucasus', () => {
    if (v === 1) tower(k, 42, 90, 22, 62);
    else {
      tower(k, 18, 86, 15, 46);
      tower(k, 80, 86, 15, 50);
      tower(k, 48, 88, 18, 64);
      for (const x of [34, 64])
        k.b_(x, 96, 24, 14, '#bda780', 'stone').roof(x, 83, 28, 8, '#6f6558', 0.8);
    }
  });
};

const marani: Draw = (k, v) => {
  k.land = 'country';
  const pot = (x: number, y: number, s: number) =>
    k
      .p(
        q`M${x - s * 0.34} ${y - s}h${s * 0.68}l${-s * 0.06} ${s * 0.14}Q${x + s * 0.62} ${y - s * 0.5} ${x} ${y}Q${x - s * 0.62} ${y - s * 0.5} ${x - s * 0.28} ${y - s * 0.86}z`,
        '#b8623e',
      )
      .e(x, y - s, s * 0.34, s * 0.09, '#5a1f2e', 0.8);
  if (v === 1) {
    vines(k, 62, [14, 38, 62, 86]);
    k.p('M-80 66H180V112H-80z', '#9a744c', 0).l('M-80 66H180', '#5f8a3f', 3);
    for (const x of [26, 74]) pot(x, 99, 36);
    pot(50, 99, 40);
  } else {
    k.b_(50, 92, 100, 56, '#c9b28a', 'stone')
      .p('M6 92V62Q50 26 94 62V92z', '#5a4030', 0.8)
      .l('M6 62Q50 26 94 62', '#e2cfa4', 3);
    k.p('M0 78H100V102H0z', '#9a744c');
    for (const x of [16, 38, 62, 84])
      k.e(x, 85, 9, 3.4, '#b8623e').e(x, 84.6, 6, 2, '#5a1f2e', 0.6);
    pot(30, 78, 26);
    pot(70, 78, 26);
    vines(k, 40, [10, 90]);
    k.p('M44 97q6 6 12 0l3 -10h-18z', GOLD);
  }
};

const tiraz: Draw = (k, v) => {
  if (v === 1) {
    k.as('egypt', () => hall(k, 50, 56, 60, 18, { open: 3 }));
    loom(k, 50, 98, 54, '#2f6f8f', GOLD);
  } else {
    k.as('egypt', () => hall(k, 50, 60, 92, 26, { open: 5, rich: 1 }));
    loom(k, 24, 98, 38, '#2f6f8f', GOLD);
    loom(k, 64, 98, 38, '#7a2a4a', GOLD);
    for (const [i, c] of [GOLD, '#3f7f5c', RED].entries()) bolt(k, 92, 97 - i * 8, 16, 9, c);
  }
};

const barid: Draw = (k, v) => {
  k.land = 'dry';
  const loft = (x: number, y: number, h: number) => {
    // A tower for carrier pigeons.
    k.p(q`M${x - 9} ${y}L${x - 7} ${y - h}h14L${x + 9} ${y}z`, '#e0c28e')
      .dome(x, y - h, 8, 7, WHITE)
      .o(x - 6, x + 6, y - h * 0.6, 2.6, 4, 3)
      .o(x - 6, x + 6, y - h * 0.78, 2.6, 4, 3);
    k.p(q`M${x + 14} ${y - h - 2}q5 -7 8 0q4 -6 9 -3q-5 6 -11 7z`, WHITE, 0.8);
  };
  if (v === 1) {
    loft(22, 74, 40);
    k.b_(70, 72, 46, 20, '#dcc08a')
      .o(50, 90, 72, 10, 15, 3, 'point')
      .cren(47, 93, 52, 4, '#dcc08a', 'pt');
    k.many((x, y) => horse(k, x, y, 38, '#9a5f34', RED), 46, 97, [[84, 94]]);
  } else {
    k.b_(50, 68, 104, 24, '#dcc08a')
      .o(0, 100, 68, 10, 16, 7, 'point')
      .cren(-2, 102, 44, 4, '#dcc08a', 'pt');
    loft(14, 68, 52);
    k.b_(58, 68, 26, 38, '#e8d2a2').p(openPath(58, 68, 17, 30, 'point'), DARK, 0.8);
    horse(k, 28, 97, 36, '#efe6d6', '#2a6a6a');
    horse(k, 74, 97, 36, '#7a4a2c', RED);
  }
};

const paper: Draw = (k, v) => {
  k.land = v > 1 ? 'river' : 'town';
  const sheets = (y: number, x0: number, x1: number) => {
    k.pole(q`M${x0} ${y}H${x1}`, WOOD, 2);
    for (let x = x0 + 9; x < x1 - 4; x += 15) k.p(q`M${x - 5.5} ${y - 1}h11v17h-11z`, WHITE, 0.8);
  };
  if (v === 1) {
    k.as('islamic_west', () => hall(k, 50, 52, 62, 18, { open: 4 }));
    k.pole('M10 98V56M90 98V56', WOOD, 3);
    sheets(60, 8, 92);
    k.b_(50, 99, 56, 14, WOOD, 'plank').e(50, 85, 28, 5, '#dfe6e2');
  } else {
    k.as('islamic_west', () => hall(k, 34, 66, 56, 26, { open: 3, rich: 1 }));
    sheets(30, 60, 102);
    k.pole('M62 60V28M100 60V28', WOOD, 3);
    water(k, 84);
    millWheel(k, 76, 94, 19);
    for (const i of range(4)) k.p(q`M8 ${92 - i * 4}h32l3 -4h-32z`, i % 2 ? '#e8dcc0' : WHITE, 0.7);
  }
};

const daralSinaa: Draw = (k, v) => {
  const w = '#e2c394';
  k.land = 'coast';
  if (v === 1) {
    k.b_(50, 66, 56, 34, w)
      .p(openPath(50, 66, 34, 28, 'horse'), DARK, 0.8)
      .cren(22, 78, 32, 5, w, 'pt');
    water(k, 72);
    k.p('M34 66H66L74 86H26z', STONE, 0.8);
    boat(k, 50, 80, 40, 'galley');
  } else {
    k.b_(50, 60, 106, 28, w).cren(-3, 103, 32, 5, w, 'pt');
    for (const x of [12, 37, 63, 88]) k.p(openPath(x, 60, 19, 22, 'horse'), DARK, 0.7);
    k.b_(90, 40, 16, 26, w).cren(81, 99, 14, 4, w, 'pt');
    water(k, 60);
    boat(k, 28, 78, 48, 'galley');
    boat(k, 70, 94, 56, 'galley');
  }
};

const ribat: Draw = (k, v) => {
  const w = '#dcb884';
  k.land = 'coast';
  const y = 82;
  const round = (x: number, r: number, h: number) =>
    k.b_(x, y, r * 2, h, lighten(w, 0.06), 'stone').cren(x - r - 1, x + r + 1, y - h, 4, w);
  if (v === 1) {
    k.b_(50, y, 70, 32, w, 'stone').cren(15, 85, y - 32, 5, w);
    round(16, 9, 38);
    round(84, 9, 38);
    k.o(40, 60, y, 14, 21, 1, 'horse');
  } else {
    k.b_(50, y, 90, 36, w, 'stone')
      .cren(5, 95, y - 36, 5, w)
      .o(12, 88, y - 18, 4, 9, 6);
    for (const x of [6, 94]) round(x, 9, 44);
    // The signal tower looks out to sea.
    k.b_(72, y - 34, 13, 34, w)
      .cren(64, 80, 14, 3.6, w)
      .o(66, 78, 32, 4, 8);
    flame(k, 72, 14, 11);
    k.b_(40, y, 24, 46, lighten(w, 0.1))
      .o(32, 48, y, 14, 24, 1, 'horse')
      .cren(28, 52, y - 46, 4, w);
  }
  land(k, 86, '#c8b070');
};

const sikka: Draw = (k, v) => {
  const coin = (x: number, y: number, r: number, c = GOLD) =>
    k
      .c(x, y, r, c)
      .c(x, y, r * 0.66, lighten(c, 0.2), 0.6)
      .l(
        q`M${x - r * 0.36} ${y - r * 0.14}h${r * 0.72}M${x - r * 0.36} ${y + r * 0.2}h${r * 0.72}`,
        darken(c, 0.5),
        r * 0.12,
      );
  if (v === 1) {
    k.as('islamic_west', () => hall(k, 50, 54, 58, 20, { open: 3 }));
    k.b_(38, 97, 24, 18, DARKWOOD).b_(38, 79, 12, 8, '#8a939a').pole('M38 72V56', '#5f676e', 5);
    hammer(k, 66, 86, 34, -0.5);
    coin(78, 88, 10);
  } else {
    k.as('islamic_west', () => {
      hall(k, 50, 60, 70, 26, { open: 5 });
      tower(k, 92, 60, 13, 40);
      tower(k, 8, 60, 13, 40);
    });
    for (const [x, y] of [
      [18, 92],
      [34, 94],
      [26, 80],
      [84, 92],
      [68, 94],
      [76, 80],
    ] as const)
      coin(x, y, 9);
    coin(51, 84, 15);
  }
};

const rasad: Draw = (k, v) => {
  k.light = 'night';
  k.land = 'hills';
  const arm = (x: number, y: number, r: number) => {
    k.pole(q`M${x} ${y}V${y - r * 0.6}M${x - r * 0.6} ${y}h${r * 1.2}`, WOOD, 3);
    k.c(x, y - r * 1.5, r, '#26345c')
      .e(x, y - r * 1.5, r, r * 0.34, 'none')
      .c(x, y - r * 1.5, r * 0.18, GOLD, 0.6);
    k.l(
      q`M${x - r} ${y - r * 1.5}a${r} ${r * 0.34} 0 0 0 ${r * 2} 0M${x} ${y - r * 2.5}a${r * 0.34} ${r} 0 0 0 0 ${r * 2}M${x - r * 0.7} ${y - r * 0.8}L${x + r * 0.7} ${y - r * 2.2}`,
      GOLD,
      r * 0.12,
    );
  };
  if (v === 1) {
    k.as('persia', () => hall(k, 34, 84, 52, 20, { open: 2 }));
    arm(74, 94, 20);
  } else {
    // A drum-shaped house cut by a great measuring arc.
    k.p('M8 84V46Q50 32 92 46V84z', '#d9ba86')
      .o(12, 88, 84, 10, 20, 5, 'point')
      .l('M8 58Q50 44 92 58', TEAL, 3);
    k.p('M42 60V22L78 60z', '#f1e2bc')
      .l('M42 24Q48 54 76 60', RED, 2.6)
      .l('M42 32h4M44 42h5M50 51l3 -4M60 57l2 -4', DARK, k.fine ? 0.8 : 1.6);
    arm(24, 98, 11);
    k.p('M80 14l2 5l5 1l-4 3l1 5l-4 -3l-4 3l1 -5l-4 -3l5 -1z', '#ffe08a', 0.6).c(
      22,
      20,
      3,
      '#ffe08a',
      0.5,
    );
  }
};

const bazaar: Draw = (k, v) => {
  const w = '#d9b27c';
  const goods = (x: number, c: string) => heap(k, x, 96, 15, c, 11);
  if (v === 1) {
    k.b_(50, 76, 84, 32, w, 'brick').l('M8 48h84', TEAL, 2.6);
    for (const x of [22, 50, 78])
      k.p(openPath(x, 76, 20, 24, 'point'), DARK, 0.7).b_(x, 76, 17, 9, WOOD, 'plank');
    for (const [x, c] of [
      [20, RED],
      [40, GOLD],
      [60, '#8a4a2a'],
      [80, '#3f7f5c'],
    ] as const)
      goods(x, c);
  } else {
    for (const x of [2, 26, 50, 74, 98]) k.dome(x, 46, 12.6, 13, w).c(x, 32, 2.4, TEAL, 0.7);
    k.b_(50, 78, 112, 34, w, 'brick').l('M-6 49h112', TEAL, 2.6);
    for (const x of [14, 86])
      k.p(openPath(x, 78, 20, 24, 'point'), DARK, 0.7).p(
        q`M${x - 12} 62h24l2 6h-28z`,
        x < 50 ? RED : '#2f6fa0',
        0.8,
      );
    k.b_(50, 78, 34, 46, TEAL)
      .p(openPath(50, 78, 24, 38, 'point'), '#f6dfa6', 0.8)
      .p(openPath(50, 78, 12, 24, 'point'), DARK, 0.6);
    bolt(k, 14, 97, 24, 9, '#8a2a6a');
    for (const [x, c] of [
      [38, GOLD],
      [56, RED],
      [74, '#8a4a2a'],
    ] as const)
      goods(x, c);
    jar(k, 92, 97, 20, '#3f8fa8', WHITE);
  }
};

const nubianScript: Draw = (k, v) => {
  k.land = 'dry';
  k.as('nubia', () =>
    hall(k, 50, 60, v === 1 ? 46 : 84, 24, { open: v === 1 ? 2 : 4, rich: v - 1 }),
  );
  if (v > 1) {
    k.as('nubia', () => tower(k, 90, 60, 14, 44));
    cross(k, 90, 11, 8);
  }
  // Written leaves, a reed pen and an ink pot.
  k.g(v === 1 ? 46 : 36, 97, 1, () =>
    k
      .p('M-26 0L-20 -26L4 -30L-2 -3z', '#f3e3b8')
      .p('M-4 1L0 -27L24 -24L22 3z', '#faf0d2')
      .l(
        'M4 -20l15 2M3 -14l15 2M2 -8l15 2M-16 -20l14 -2M-18 -14l14 -2M-19 -8l14 -2',
        '#4a3020',
        1.8,
      ),
  );
  k.pole('M84 74L70 94', '#c9a058', 2.6);
  k.p('M78 98q-3 -10 6 -11q9 1 6 11z', '#2f4a7a');
};

const nubianPots: Draw = (k, v) => {
  k.land = 'dry';
  const pot = (x: number, y: number, s: number, c: string) => {
    jar(k, x, y, s, c, '#7a2a20');
    const t = k.z(s);
    k.l(
      q`M${x - t * 0.2} ${y - t * 0.3}l${t * 0.07} ${-t * 0.09}l${t * 0.07} ${t * 0.09}l${t * 0.07} ${-t * 0.09}l${t * 0.07} ${t * 0.09}l${t * 0.07} ${-t * 0.09}`,
      '#5a2a1a',
      t * 0.045,
    );
  };
  if (v === 1) {
    kiln(k, 32, 86, 24, '#c98a5a', 46);
    pot(74, 96, 46, '#efd9ae');
  } else {
    k.as('nubia', () => hall(k, 76, 56, 44, 16, { open: 2 }));
    kiln(k, 24, 74, 20, '#c98a5a', 44);
    kiln(k, 56, 72, 14, '#b8744a', 30);
    smoke(k, 24, 30, 24);
    for (const [x, c] of [
      [14, '#efd9ae'],
      [38, '#c4643f'],
      [62, '#efd9ae'],
      [86, '#c4643f'],
    ] as const)
      pot(x, 98, 32, c);
  }
};

const turkoMadrasa: Draw = (k, v) => {
  const w = '#dcbc88';
  if (v === 1) {
    k.b_(50, 82, 86, 24, w, 'brick')
      .o(8, 34, 82, 9, 15, 2, 'point')
      .o(66, 92, 82, 9, 15, 2, 'point')
      .dome(18, 58, 9, 10, TEAL)
      .dome(82, 58, 9, 10, TEAL);
    k.b_(50, 82, 32, 48, lighten(w, 0.1))
      .p(openPath(50, 82, 22, 40, 'point'), '#a87a4a', 0.8)
      .l('M38 40l4 4l4 -4l4 4l4 -4l4 4l4 -4', TEAL, 2.4)
      .o(44, 56, 82, 10, 20, 1, 'point');
  } else {
    // Twin fluted brick towers over a deep carved gate.
    for (const x of [30, 70]) {
      k.b_(x, 50, 12, 40, '#c4703f')
        .l(q`M${x - 3} 48v-36M${x + 2} 48v-36`, TEAL, 1.6)
        .b_(x, 13, 17, 4, '#efe0b8')
        .t(x, 9, 9, 8, TEAL);
    }
    k.b_(50, 84, 100, 26, w, 'brick')
      .o(4, 28, 84, 9, 16, 2, 'point')
      .o(72, 96, 84, 9, 16, 2, 'point');
    k.b_(50, 84, 48, 42, lighten(w, 0.12))
      .l('M29 48h42', TEAL, 2.4)
      .p(openPath(50, 84, 28, 34, 'point'), darken(w, 0.3), 0.8);
    k.l('M42 62l8 -8l8 8M44 68l6 -6l6 6', WHITE, 2).o(43, 57, 84, 12, 18, 1, 'point');
  }
};

const maydan: Draw = (k, v) => {
  k.land = 'dry';
  const y = v === 1 ? 60 : 64;
  if (v > 1) {
    k.b_(50, 60, 106, 20, '#d9ba86', 'brick').o(-2, 102, 60, 8, 14, 9, 'point');
    k.pole('M34 40V22M50 40V22M66 40V22', '#8a4a2a', 3)
      .b_(50, 60, 46, 22, '#e6cfa0')
      .o(30, 70, 60, 9, 15, 3, 'point')
      .b_(50, 22, 44, 5, TEAL);
    flag(k, 14, 40, 26, RED);
    flag(k, 86, 40, 26, '#2f6fa0');
  }
  k.p(q`M10 ${y}H90L108 101H-8z`, '#a9b466', 0.8);
  k.pole(v === 1 ? 'M12 74V46M24 74V46' : 'M6 82V60M16 82V60', WHITE, 3);
  horse(k, 54, 90, v === 1 ? 46 : 36, '#8a4a2c', '#2f6fa0');
  k.pole('M66 66L84 92h7', WOOD, 2).c(94, 95, 3, WHITE, 0.8);
};

const frankishAbbey: Draw = (k, v) => {
  const w = '#e6dcc2';
  if (v === 1) {
    k.b_(56, 82, 48, 22, w, 'stone').o(34, 78, 80, 5, 13, 4).roof(56, 61, 54, 13, '#a8473a', 0.9);
    steeple(k, 30, 82, 15, 34, w, '#a8473a', 18);
    k.b_(90, 88, 15, 24, w).dome(90, 65, 9, 11, '#a8473a', 'cone').o(85, 95, 80, 3, 4, 3);
  } else {
    // The rounded east end: chapels, tiers of windows and flying arches.
    k.p('M8 86V66q0 -6 10 -6h64q10 0 10 6V86z', w).o(10, 90, 82, 9, 17, 5, 'point', '#4f74b0');
    k.p('M22 60V38Q50 28 78 38V60z', w)
      .o(24, 76, 56, 7, 15, 5, 'point', '#4f74b0')
      .p('M18 40Q50 8 82 40Q50 30 18 40z', LEAD);
    k.pole('M10 62V46L24 42M90 62V46L76 42', w, 3);
    k.pole('M50 24V8', LEAD, 3);
    cross(k, 50, 10, 7);
    for (const x of [8, 29, 50, 71, 92]) k.t(x, 62, 12, 8, LEAD);
  }
};

const pfalz: Draw = (k, v) => {
  const w = '#d9b08a';
  if (v === 1) {
    k.b_(52, Y, 66, 28, w, 'stone')
      .o(28, 82, Y - 13, 6, 10, 6)
      .roof(52, Y - 27, 72, 18, '#7a5a44', 0.86)
      .o(60, 72, Y, 9, 12);
    k.p(q`M12 ${Y}L28 ${Y - 14}H38V${Y}z`, STONE).d(
      q`M16 ${Y - 4}h22M21 ${Y - 8}h17M26 ${Y - 12}h12`,
      darken(STONE, 0.4),
      0.6,
    );
  } else {
    k.b_(36, Y, 66, 36, w, 'stone')
      .o(6, 66, Y - 18, 5, 12, 8)
      .o(8, 64, Y, 8, 13, 4)
      .roof(36, Y - 35, 72, 16, '#7a5a44', 0.88);
    // The eight-sided palace chapel.
    k.p(q`M66 ${Y}V48H98V${Y}z`, lighten(w, 0.16))
      .dim(q`M88 ${Y}V48H98V${Y}z`, 0.16)
      .o(68, 96, Y - 8, 6, 16, 3)
      .b_(82, 48, 20, 12, w)
      .o(73, 91, 47, 4, 8, 3)
      .dome(82, 37, 13, 18, LEAD, 'cone');
    k.c(82, 17, 2.6, GOLD, 0.8);
    banner(k, 12, 99, 40, '#e0b14a', DARK);
  }
};

const loggia: Draw = (k, v) => {
  const w = '#ead2a4';
  k.land = v > 1 ? 'coast' : 'town';
  if (v === 1) {
    k.b_(50, 82, 76, 38, w)
      .p([26, 50, 74].map((x) => openPath(x, 82, 19, 29, 'round')).join(''), '#5a4030', 0.8)
      .roof(50, 45, 84, 10, '#bd6542', 0.86);
    k.b_(50, 82, 60, 8, WOOD, 'plank')
      .c(36, 71, 3, GOLD, 0.7)
      .c(43, 71, 3, GOLD, 0.7)
      .c(62, 71, 3, '#d8dee2', 0.7);
  } else if (v === 2) {
    k.b_(50, 70, 92, 46, w)
      .o(6, 94, 70, 11, 18, 6)
      .o(6, 94, 44, 6, 12, 9, 'point')
      .cren(4, 96, 24, 4, WHITE, 'pt')
      .l('M5 49h90', '#b04a34', 2);
    water(k, 74);
    boat(k, 36, 90, 38, 'galley');
    bolt(k, 80, 78, 22, 9, RED);
    bolt(k, 82, 70, 18, 8, BLUE);
  } else {
    k.b_(20, 62, 14, 52, '#b9694a', 'brick')
      .cren(12, 28, 10, 4, '#b9694a')
      .b_(84, 62, 14, 40, '#b9694a', 'brick')
      .cren(76, 92, 22, 4, '#b9694a');
    k.b_(50, 62, 56, 36, w).o(24, 76, 62, 11, 17, 4).o(26, 74, 40, 6, 9, 4).cren(22, 78, 26, 4, w);
    // The banker's bench with its cloth, coins and ledger.
    k.b_(50, 98, 88, 16, '#3f7f5c').b_(50, 82, 94, 5, WOOD);
    heap(k, 20, 77, 20, GOLD, 12);
    heap(k, 82, 77, 18, '#d8dee2', 10);
    book(k, 50, 80, 24, RED);
  }
};

const puebla: Draw = (k, v) => {
  k.land = 'dry';
  k.as('iberia', () => {
    if (v === 1) {
      hall(k, 22, 70, 30, 14, { open: 1 });
      hall(k, 80, 74, 30, 14, { open: 1 });
      well(k, 26, 98, 28, '#bd6542');
    } else {
      steeple(k, 50, 56, 15, 26, '#ead8b0', '#bd6542', 9);
      hall(k, 20, 62, 32, 14, { open: 2 });
      hall(k, 80, 62, 32, 14, { open: 2 });
      curtain(k, -6, 106, 82, 18);
      gate(k, 24, 82, 22, 28, 0);
    }
  });
  charter(k, v === 1 ? 56 : 68, 99, 44, '#8a6a2a');
};

const burh: Draw = (k, v) => {
  k.land = 'country';
  // A ditch and turf bank with a timber wall. The town grows inside.
  const y = v === 1 ? 76 : 80;
  if (v > 1) {
    steeple(k, 72, 56, 13, 24, '#ddd0b2', '#6f5a40', 12);
    for (const x of [10, 30, 52, 92]) k.b_(x, 58, 20, 12, '#efe2c4').t(x, 47, 26, 15, THATCH);
  }
  k.p(
    range(15)
      .map((i) => q`M${-4 + i * 7.4} ${y - 6}v-16l3.7 -5l3.7 5v16z`)
      .join(''),
    WOOD,
    0.9,
  );
  k.p(
    q`M-80 ${y + 10}Q-10 ${y - 12} 10 ${y - 10}H90Q110 ${y - 12} 180 ${y + 10}z`,
    '#7f9f4c',
    k.fine ? 0.5 : 1,
  );
  k.p(q`M-80 ${y + 10}H180V${y + 18}Q50 ${y + 26} -80 ${y + 18}z`, WATER, k.fine ? 0.5 : 1);
  k.b_(50, y + 6, 22, 44, darken(WOOD, 0.1), 'plank')
    .o(42, 58, y + 6, 13, 20, 1, 'flat')
    .cren(38, 62, y - 38, 5, WOOD);
  k.p(q`M42 ${y + 6}H58L62 101H38z`, lighten(WOOD, 0.14), 0.8);
};

const naust: Draw = (k, v) => {
  k.land = 'coast';
  const house = (x: number, w: number) => {
    k.p(
      q`M${x - w / 2} 78V${78 - w * 0.36}L${x} ${78 - w * 0.86}L${x + w / 2} ${78 - w * 0.36}V78z`,
      '#8a5a34',
    ).p(
      q`M${x - w * 0.34} 78V${78 - w * 0.3}L${x} ${78 - w * 0.6}L${x + w * 0.34} ${78 - w * 0.3}V78z`,
      DARK,
      0.8,
    );
    k.pole(
      q`M${x - w * 0.6} ${78 - w * 0.26}L${x} ${78 - w * 0.92}L${x + w * 0.6} ${78 - w * 0.26}`,
      '#6f8a4c',
      4,
    );
    // The prow in the doorway.
    k.p(
      q`M${x - w * 0.2} 82Q${x - w * 0.24} ${78 - w * 0.2} ${x} ${78 - w * 0.28}Q${x + w * 0.24} ${78 - w * 0.2} ${x + w * 0.2} 82Q${x} 90 ${x - w * 0.2} 82z`,
      '#a8743f',
    ).pole(q`M${x} 84V${78 - w * 0.4}q0 -5 5 -5`, '#c98f4f', 2.6);
    k.l(
      q`M${x - w * 0.18} ${78 - w * 0.06}Q${x} 82 ${x + w * 0.18} ${78 - w * 0.06}`,
      DARKWOOD,
      1.4,
    );
  };
  if (v === 1) house(50, 64);
  else {
    house(25, 46);
    house(75, 46);
  }
  water(k, 88);
  k.pole(v === 1 ? 'M36 92V84M64 92V84' : 'M14 92V84M36 92V84M64 92V84M86 92V84', WOOD, 2.4);
  if (v > 1) {
    shield(k, 50, 70, 14, RED, 'round');
    spear(k, 50, 60, 22);
  }
};

/** A harp, the sign of the poets. */
function harp(k: K, x: number, y: number, s: number): void {
  s = k.z(s);
  k.l(
    range(5)
      .map(
        (i) =>
          q`M${x - s * (0.2 - i * 0.12)} ${y - s * (0.92 - i * 0.06)}V${y - s * (0.32 + i * 0.09)}`,
      )
      .join(''),
    '#e8dcc0',
    Math.max(0.6, s * 0.025),
  );
  k.pole(
    q`M${x - s * 0.32} ${y}V${y - s}Q${x - s * 0.1} ${y - s * 0.78} ${x + s * 0.12} ${y - s * 0.92}Q${x + s * 0.36} ${y - s * 1.02} ${x + s * 0.42} ${y - s * 0.78}Q${x + s * 0.3} ${y - s * 0.36} ${x - s * 0.32} ${y}`,
    '#b5793a',
    s * 0.1,
  );
}

const bardic: Draw = (k, v) => {
  k.land = 'country';
  if (v === 1) {
    k.dome(34, 76, 24, 32, GREY, 'tall')
      .d('M12 70h44M12 63h44M14 56h40M18 50h32', darken(GREY, 0.4), 0.5)
      .o(26, 42, 76, 11, 17, 1, 'flat');
    harp(k, 74, 96, 52);
  } else {
    k.b_(50, 64, 82, 18, '#efe8d6')
      .o(12, 88, 64, 8, 13, 4, 'flat')
      .p('M4 48Q50 38 96 48L82 26Q50 18 18 26z', THATCH);
    k.b_(92, 68, 13, 48, GREY, 'stone').t(92, 21, 16, 13, darken(GREY, 0.2));
    harp(k, 26, 98, 46);
    book(k, 66, 98, 36, '#3f7f5c');
  }
};

const palatium: Draw = (k, v) => {
  const w = '#cfc4ac';
  const rotunda = (x: number, y: number, s: number) =>
    k
      .b_(x, y, s, s * 0.7, w, 'stone')
      .o(x - s * 0.4, x + s * 0.4, y - s * 0.2, s * 0.13, s * 0.3, 3)
      .dome(x, y - s * 0.69, s * 0.56, s * 0.42, '#8a4a3a', 'cone')
      .b_(x, y - s, s * 0.3, s * 0.2, w)
      .t(x, y - s * 1.18, s * 0.42, s * 0.26, '#8a4a3a');
  k.land = v > 1 ? 'coast' : 'country';
  if (v === 1) {
    rotunda(56, 66, 30);
    k.p('M-10 92Q4 66 24 66H76Q96 66 110 92z', '#7f9a52');
    k.p(
      range(13)
        .map((i) => q`M${4 + i * 7} 80v-15l3.5 -5l3.5 5v15z`)
        .join(''),
      WOOD,
    );
    k.b_(50, 84, 22, 32, darken(WOOD, 0.1), 'log')
      .o(42, 58, 84, 12, 17, 1, 'flat')
      .t(50, 53, 30, 13, '#6f7a4a');
  } else {
    water(k, 82);
    k.p('M-20 92Q0 76 20 76H80Q100 76 120 92z', '#7f9a52');
    k.b_(34, 80, 58, 30, w, 'stone')
      .o(8, 60, 66, 6, 11, 5)
      .roof(34, 51, 64, 14, '#8a4a3a', 0.86)
      .o(28, 40, 80, 9, 12);
    rotunda(80, 80, 32);
    flag(k, 34, 40, 30, RED);
  }
};

const veche: Draw = (k, v) => {
  const bell = (x: number, y: number, s: number) => {
    k.pole(
      q`M${x - s * 0.6} ${y}V${y - s * 1.24}M${x + s * 0.6} ${y}V${y - s * 1.24}M${x - s * 0.74} ${y - s * 1.2}h${s * 1.48}`,
      WOOD,
      s * 0.09,
    );
    k.t(x, y - s * 1.24, s * 1.7, s * 0.4, '#5c7242');
    k.p(
      q`M${x - s * 0.44} ${y - s * 0.24}q${s * 0.16} ${-s * 0.14} ${s * 0.18} ${-s * 0.5}q${s * 0.26} ${-s * 0.4} ${s * 0.52} 0q${s * 0.02} ${s * 0.36} ${s * 0.18} ${s * 0.5}z`,
      GOLD,
    ).c(x, y - s * 0.2, s * 0.09, darken(GOLD, 0.4), 0.7);
  };
  if (v === 1) bell(50, 90, 52);
  else {
    k.b_(22, 62, 34, 24, WHITE)
      .o(8, 36, 62, 7, 13, 2)
      .dome(22, 32, 7, 16, GOLD, 'onion')
      .b_(22, 38, 9, 7, WHITE);
    cross(k, 22, 17, 7);
    k.as('slavic', () => hall(k, 82, 62, 34, 18, { open: 2 }));
    k.b_(50, 97, 84, 10, WOOD, 'plank').b_(50, 88, 64, 8, lighten(WOOD, 0.1), 'plank');
    bell(50, 82, 34);
    scales(k, 90, 99, 18);
  }
};

const glagolitic: Draw = (k, v) => {
  const w = '#d8c8a4';
  // Signs in the spirit of the old round letters, not a real text.
  const signs = (x: number, y: number, s: number) =>
    (k.l(
      q`M${x - s * 1.2} ${y}h${s}M${x - s * 0.7} ${y - s * 0.5}v${s}M${x + s * 0.4} ${y - s * 0.4}l${s * 0.5} ${s * 0.8}h${-s}zM${x - s * 1.1} ${y + s * 1.2}h${s * 0.8}v${s * 0.7}M${x + s * 0.5} ${y + s * 1.6}v${s * 0.4}`,
      '#5a4a38',
      s * 0.18,
    ).out +=
      `<circle cx="${Math.round(x + s * 0.5)}" cy="${Math.round(y + s * 1.3)}" r="${Math.round(s * 3) / 10}" fill="none" stroke="#5a4a38" stroke-width="${Math.round(s * 1.8) / 10}"/>`);
  if (v === 1) {
    k.b_(28, 76, 36, 24, w, 'stone').t(28, 53, 44, 17, '#a8573a').o(20, 36, 76, 10, 15);
    cross(k, 28, 37, 9);
    k.p('M54 96V52Q71 40 88 52V96z', '#e6ddc6');
    signs(71, 62, 11);
  } else {
    k.b_(50, 60, 90, 24, w, 'stone').o(6, 94, 60, 8, 15, 6).roof(50, 37, 96, 11, '#a8573a', 0.9);
    steeple(k, 16, 60, 15, 34, w, '#a8573a', 11);
    k.p('M18 98L24 68H46L50 72L54 68H76L82 98L50 94z', '#f5ecd2').l('M50 72V94', '#8a6a4a', 1.6);
    signs(35, 77, 7);
    signs(65, 77, 7);
  }
};

const ispan: Draw = (k, v) => {
  k.land = 'country';
  if (v === 1) {
    k.p('M-10 96L10 60H90L110 96z', '#8f8a52').dim('M60 60H90L110 96H70z', 0.16);
    k.p(
      range(11)
        .map((i) => q`M${12 + i * 7} 62v-13l3.5 -4l3.5 4v13z`)
        .join(''),
      WOOD,
    );
    k.b_(50, 60, 24, 34, WOOD, 'log').o(44, 56, 46, 7, 9, 1, 'flat').t(50, 27, 34, 15, '#7a5a3a');
    k.p('M44 96L46 62H54L58 96z', '#c9a670', 0.8);
  } else {
    k.p('M-10 100Q14 66 32 66H68Q86 66 110 100z', '#8f8a52');
    k.b_(50, 72, 36, 50, STONE, 'stone')
      .cren(31, 69, 22, 6, STONE)
      .o(36, 64, 44, 5, 11, 2)
      .o(43, 57, 72, 11, 15);
    k.as('latin', () => curtain(k, 0, 100, 90, 16));
    k.b_(6, 90, 15, 30, STONE, 'stone')
      .t(6, 61, 20, 13, '#8a4a3a')
      .b_(94, 90, 15, 30, STONE, 'stone')
      .t(94, 61, 20, 13, '#8a4a3a');
    flag(k, 50, 20, 18, RED);
  }
};

const kastron: Draw = (k, v) => {
  k.land = 'hills';
  k.as('byzantine', () => {
    if (v === 1) {
      k.p('M-10 100L16 72H84L110 100z', '#a89a70');
      curtain(k, 14, 86, 78, 28);
      for (const x of [16, 84])
        k.b_(x, 80, 17, 40, '#d9b894', 'band').cren(x - 9, x + 9, 40, 4, '#d9b894');
      gate(k, 50, 78, 26, 36, 0);
    } else {
      hall(k, 50, 52, 44, 18, { open: 3, rich: 1 });
      curtain(k, -4, 104, 82, 30);
      for (const x of [6, 32, 68, 94])
        k.b_(x, 84, 14, 40, '#d9b894', 'band').cren(x - 8, x + 8, 44, 4, '#d9b894');
      k.o(42, 58, 82, 13, 20);
      banner(k, 20, 99, 36, '#7a2140', GOLD);
      banner(k, 80, 99, 36, '#7a2140', GOLD);
    }
  });
  if (v === 1) banner(k, 50, 44, 30, '#7a2140', GOLD);
};

const georgianAcademy: Draw = (k, v) => {
  k.land = 'hills';
  if (v === 1) {
    k.g(30, 18, 0.62, () => georgianChurch(k, 1, '#e2cb9c', '#7a6a52'));
    k.b_(18, 74, 34, 16, '#dfc598', 'stone')
      .o(4, 32, 74, 7, 11, 3)
      .roof(18, 59, 38, 8, '#a8573a', 0.84);
    book(k, 54, 98, 30, '#8a2a2a');
  } else {
    k.g(24, 2, 0.72, () => georgianChurch(k, 2, '#e2cb9c', '#4f8a78'));
    for (const x of [8, 92])
      k.b_(x, 78, 32, 24, '#dfc598', 'stone')
        .o(x - 13, x + 13, 78, 8, 15, 3)
        .roof(x, 55, 36, 9, '#a8573a', 0.84);
    k.p('M20 80H80L86 99H14z', '#d9c69c', 0.8);
    book(k, 34, 97, 24, '#8a2a2a');
    scroll(k, 68, 97, 24, '#f5ecd2', '#2a4a6a');
  }
};

const furs: Draw = (k, v) => {
  k.land = 'woods';
  const pelt = (x: number, y: number, s: number, c: string) => {
    k.pole(
      q`M${x - s * 0.4} ${y}V${y - s * 1.1}M${x + s * 0.4} ${y}V${y - s * 1.1}M${x - s * 0.5} ${y - s}h${s}`,
      WOOD,
      2.4,
    );
    k.p(
      q`M${x - s * 0.24} ${y - s * 0.94}l${s * 0.1} ${s * 0.06}h${s * 0.28}l${s * 0.1} ${-s * 0.06}l${s * 0.04} ${s * 0.2}l${-s * 0.1} ${s * 0.06}v${s * 0.24}l${s * 0.1} ${s * 0.14}l${-s * 0.18} ${-s * 0.02}l${-s * 0.1} ${s * 0.22}l${-s * 0.1} ${-s * 0.22}l${-s * 0.18} ${s * 0.02}l${s * 0.1} ${-s * 0.14}v${-s * 0.24}l${-s * 0.1} ${-s * 0.06}z`,
      c,
    );
  };
  if (v === 1) {
    pelt(28, 92, 50, '#8a5230');
    pelt(74, 92, 50, '#efe9dc');
  } else {
    k.b_(50, 60, 60, 20, '#a87444', 'log')
      .o(42, 58, 60, 12, 14, 1, 'flat')
      .roof(50, 41, 70, 18, '#6f7a5a', 0.7);
    pelt(14, 96, 40, '#8a5230');
    pelt(50, 98, 40, '#5a3a28');
    pelt(86, 96, 40, '#efe9dc');
    k.b_(32, 98, 14, 9, '#c9782f').b_(68, 98, 14, 9, '#c9782f');
  }
};

const amber: Draw = (k, v) => {
  k.land = 'coast';
  const lump = (x: number, y: number, s: number) =>
    k
      .p(
        q`M${x - s * 0.5} ${y}l${-s * 0.06} ${-s * 0.4}l${s * 0.3} ${-s * 0.34}l${s * 0.42} ${s * 0.06}l${s * 0.34} ${s * 0.36}l${-s * 0.1} ${s * 0.32}z`,
        '#e8942c',
      )
      .p(
        q`M${x - s * 0.3} ${y - s * 0.4}l${s * 0.18} ${-s * 0.2}l${s * 0.2} ${s * 0.04}l${-s * 0.14} ${s * 0.2}z`,
        '#ffd98a',
        0,
      );
  if (v === 1) {
    water(k, 62, k.fine ? 10 : 38);
    land(k, 72, '#e0cc98');
    lump(38, 94, 44);
    lump(78, 96, 28);
  } else {
    k.b_(50, 58, 64, 20, '#a87444', 'log')
      .o(20, 80, 58, 10, 14, 3, 'flat')
      .roof(50, 39, 74, 18, '#8a7a4a', 0.7);
    k.b_(50, 98, 96, 12, WOOD, 'plank');
    // A string of beads over raw lumps.
    k.l('M10 70Q50 102 90 70', DARKWOOD, 1.4);
    for (const [x, y] of [
      [14, 73],
      [26, 79],
      [38, 83],
      [50, 85],
      [62, 83],
      [74, 79],
      [86, 73],
    ] as const)
      k.c(x, y, x === 50 ? 8 : 6, '#e8942c').c(x - 1.6, y - 2, 1.8, '#ffe0a0', 0);
  }
};

const llys: Draw = (k, v) => {
  k.land = 'hills';
  if (v === 1) {
    for (const [x, y] of [
      [20, 72],
      [80, 72],
    ] as const)
      k.b_(x, y, 26, 12, GREY, 'stone').t(x, y - 11, 36, 20, THATCH);
    k.b_(50, 90, 34, 14, GREY, 'stone').t(50, 77, 46, 24, THATCH).o(43, 57, 90, 10, 13, 1, 'flat');
    ox(k, 88, 96, 22);
  } else {
    k.p('M-6 100Q0 76 24 74H76Q100 76 106 100z', '#7d9a55');
    k.b_(48, 80, 62, 24, '#a7a294', 'stone')
      .o(20, 76, 80, 8, 15, 4, 'point')
      .roof(48, 57, 70, 20, '#5f6d74', 0.84);
    k.b_(88, 82, 20, 46, '#a7a294', 'stone').cren(77, 99, 36, 5, '#a7a294').o(81, 95, 56, 5, 10);
    harp(k, 18, 98, 34);
    banner(k, 60, 99, 30, RED, WHITE);
  }
};

const zozan: Draw = (k, v) => {
  k.land = 'hills';
  mount(k, 24, 66, 76, 50, '#8f9a9c', true);
  mount(k, 78, 66, 72, v > 1 ? 58 : 40, '#97a29c', true);
  land(k, 64, '#8fae5a');
  const black = (x: number, y: number, w: number) =>
    k
      .pole(q`M${x - w * 0.24} ${y}V${y - w * 0.44}M${x + w * 0.24} ${y}V${y - w * 0.44}`, WOOD, 2)
      .p(
        q`M${x - w / 2} ${y - 2}L${x - w * 0.24} ${y - w * 0.42}Q${x} ${y - w * 0.3} ${x + w * 0.24} ${y - w * 0.42}L${x + w / 2} ${y - 2}Q${x} ${y - w * 0.12} ${x - w / 2} ${y - 2}z`,
        '#3c3533',
      )
      .l(
        q`M${x - w * 0.34} ${y - w * 0.18}Q${x} ${y - w * 0.16} ${x + w * 0.34} ${y - w * 0.18}`,
        RED,
        2,
      );
  if (v === 1) {
    black(38, 84, 56);
    k.many((x, y) => sheep(k, x, y, 24), 80, 92, [
      [92, 82],
      [66, 96],
    ]);
  } else {
    black(24, 78, 44);
    black(74, 78, 44);
    black(48, 96, 40);
    sheep(k, 14, 97, 20);
    k.many((x, y) => sheep(k, x, y, 20), 84, 97, [
      [-10, 86],
      [104, 88],
    ]);
  }
};

const munya: Draw = (k, v) => {
  const orange = (x: number, y: number, h: number) => {
    tree(k, x, y, h, 'round', '#3f7a3a');
    for (const [dx, dy] of [
      [-0.14, 0.62],
      [0.12, 0.74],
      [0.08, 0.5],
    ] as const)
      k.c(x + dx * h, y - dy * h, h * 0.06, '#f08a2c', 0.5);
  };
  if (v === 1) {
    k.as('islamic_west', () => hall(k, 50, 62, 46, 20, { open: 3 }));
    k.p('M36 66H64L72 98H28z', STONE).p('M42 70H58L64 94H36z', '#5fb0c4', 0.7);
    orange(16, 92, 44);
    orange(86, 92, 44);
  } else {
    k.as('islamic_west', () => hall(k, 62, 58, 62, 26, { open: 5, rich: 1 }));
    millWheel(k, 17, 66, 21);
    k.p('M0 68H100V74H0z', STONE)
      .p('M4 78H96L106 101H-6z', '#7fae5a')
      .p('M46 78H54L60 101H40zM-2 87H102L104 92H-4z', '#5fb0c4', 0.8);
    orange(20, 90, 22);
    orange(80, 90, 22);
    orange(14, 101, 20);
    orange(86, 101, 20);
  }
};

const agadir: Draw = (k, v) => {
  const c = '#cf9560';
  k.land = 'hills';
  const cell = (x: number, y: number, w: number, h: number) =>
    k
      .p(
        q`M${x - w / 2} ${y}V${y - h * 0.6}Q${x - w / 2} ${y - h} ${x} ${y - h}Q${x + w / 2} ${y - h} ${x + w / 2} ${y - h * 0.6}V${y}z`,
        c,
      )
      .b_(x, y - h * 0.16, w * 0.36, h * 0.44, DARKWOOD, 'none', 0.7);
  if (v === 1) {
    for (const x of [26, 50, 74]) cell(x, 86, 25, 26);
    for (const x of [38, 62]) cell(x, 61, 25, 24);
    k.pole('M18 88L34 60', WOOD, 2.6);
  } else {
    for (const x of [8, 29, 50, 71, 92]) cell(x, 90, 22, 23);
    for (const x of [8, 29, 50, 71, 92]) cell(x, 68, 22, 22);
    for (const x of [18, 39, 60, 81]) cell(x, 47, 22, 21);
    k.p('M44 27V8h12V27z', lighten(c, 0.1)).cren(43, 57, 8, 3, c, 'pt');
    k.pole('M2 92L20 66M80 90L66 46', WOOD, 2.6);
  }
};

const bimaristan: Draw = (k, v) => {
  if (v === 1) {
    k.as('egypt', () => hall(k, 50, 62, 66, 26, { open: 3 }));
    // A fountain in the court, for quiet and clean water.
    k.p('M22 82H78L72 97H28z', STONE)
      .e(50, 82, 28, 6, '#5fb0c4')
      .pole('M50 82V72', STONE, 4)
      .l('M50 70q-10 -6 -13 9M50 70q10 -6 13 9M50 70v-6', '#8fd0e0', 2.4);
  } else {
    k.as('egypt', () => {
      hall(k, 40, 60, 74, 28, { open: 5, rich: 1 });
      tower(k, 90, 60, 13, 34, 1);
    });
    book(k, 28, 98, 32, '#2a6a6a');
    k.pole('M66 78L78 62', WOOD, 3).p('M56 76h26q-1 11 -7 13l2 7h-16l2 -7q-6 -2 -7 -13z', GOLD);
    k.p('M88 78h6v6q5 4 4 12h-14q-1 -8 4 -12z', '#a84a7a');
  }
};

const qanat: Draw = (k, v) => {
  k.land = 'dry';
  k.bare = true;
  // The hill cut open: shafts stand over a sloping tunnel that brings water to the fields.
  const [a, b] = k.fine ? [-80, 180] : [-6, 106];
  k.p(q`M${a} 58L20 46L${b} 74V110H${a}z`, '#cfa468', 0.9);
  k.p(q`M${a} 80L74 88V95L${a} 88z`, WATER, 0.8);
  const n = [2, 3, 4][v - 1]!;
  for (const i of range(n)) {
    const x = 10 + (i * 54) / Math.max(1, n - 1);
    const y = 47 + Math.abs(x - 20) * 0.32;
    k.b_(x, 84 + x * 0.05, 5, 82 - y + x * 0.05, '#4a3524', 'none', 0.6).p(
      q`M${x - 9} ${y + 2}q5 -9 9 -4q4 -5 9 4z`,
      '#b0824a',
    );
  }
  if (v === 1) {
    k.pole('M4 46V28M16 46V28M2 30H18', WOOD, 2.4).l('M10 30v24', DARK, 1.2);
    tree(k, 90, 80, 40, 'palm');
  } else if (v === 2) {
    field(k, 70, 108, 84, 102, '#8fb35a', 4);
    tree(k, 80, 86, 40, 'palm');
    tree(k, 96, 88, 34, 'palm');
  } else {
    mount(k, 6, 50, 50, 34, '#a08f78', true);
    k.as('persia', () => hall(k, 86, 76, 30, 16, { open: 1 }));
    field(k, 62, 110, 84, 102, '#8fb35a', 5);
    tree(k, 66, 88, 36, 'palm');
  }
};

const palaceGuard: Draw = (k, v) => {
  const mace = (x: number, y: number, h: number, lean: number) =>
    k
      .pole(q`M${x} ${y}L${x + lean} ${y - h}`, WOOD, 2.6)
      .c(x + lean, y - h, 6, GOLD)
      .l(q`M${x + lean - 6} ${y - h}h12M${x + lean} ${y - h - 6}v12`, darken(GOLD, 0.4), 1.4);
  k.as('persia', () =>
    hall(k, 50, 70, v === 1 ? 58 : 90, 24, { open: v === 1 ? 2 : 4, rich: v - 1 }),
  );
  if (v === 1) {
    mace(32, 98, 46, 34);
    mace(68, 98, 46, -34);
    return;
  }
  k.as('persia', () => [8, 92].forEach((x) => tower(k, x, 70, 12, 42)));
  for (const x of [20, 80]) shield(k, x, 86, 20, '#2f6fa0', 'round');
  for (const x of [35, 65]) mace(x, 99, 34, 0);
  sword(k, 50, 99, 30, 0.1);
};

export const UNIQUE_WEST: Record<string, Draw> = {
  latin_cathedral_chapter: chapter,
  norse_thing_site: thing,
  slavic_gord_market: in_('slavic', gord),
  byzantine_imperial_workshop: goldWorkshop,
  andalusi_qaysariyya: qaysariyya,
  persianate_caravanserai: caravanserai,
  english_wool_staple: wool,
  english_shire_court: shire,
  frankish_fair_grounds: fair,
  frankish_bailliage: bailliage,
  german_hanse_kontor: kontor,
  german_mining_works: mineCamp(false),
  iberian_mesta_pastures: mesta,
  iberian_encomienda_castle: commandery,
  italian_arsenal_harbour: italianArsenal,
  italian_studium_school: studium,
  norse_kaupang: kaupang,
  norse_varde_beacon: varde,
  magyar_salt_chamber: saltChamber,
  magyar_hospes_charter: hospes,
  east_slavic_detinets_fortress: detinets,
  east_slavic_pogost: pogost,
  south_slavic_mining_works: mineCamp(true),
  south_slavic_lavra_church: lavra,
  greek_xenon: xenon,
  greek_kommerkion: kommerkion,
  caucasian_tower_stronghold: svan,
  caucasian_marani: marani,
  arab_dar_al_tiraz_workshop: tiraz,
  arab_barid_station: barid,
  andalusi_paper_workshop: paper,
  andalusi_arsenal_harbour: daralSinaa,
  berber_ribat_fortress: ribat,
  berber_dar_al_sikka: sikka,
  persian_rasadkhana: rasad,
  persian_bazaar: bazaar,
  nubian_scriptorium_school: nubianScript,
  nubian_pottery_kiln: nubianPots,
  turko_persian_madrasa_school: turkoMadrasa,
  turko_persian_maydan: maydan,
  frankish_royal_abbey: frankishAbbey,
  german_pfalz: pfalz,
  italian_merchant_loggia: loggia,
  iberian_repopulation_charter: puebla,
  english_burh: burh,
  norse_naust: naust,
  gaelic_bardic_school: bardic,
  west_slavic_ducal_palatium: palatium,
  east_slavic_veche_square: veche,
  south_slavic_glagolitic_school: glagolitic,
  magyar_ispan_castle: ispan,
  greek_theme_fortress: kastron,
  caucasian_monastic_academy: georgianAcademy,
  finnic_fur_market: furs,
  baltic_amber_workshop: amber,
  brythonic_llys: llys,
  kurdish_zozan_pastures: zozan,
  andalusi_munya: munya,
  berber_agadir: agadir,
  arab_bimaristan: bimaristan,
  persian_qanat: qanat,
  turko_persian_palace_guard: palaceGuard,
};
