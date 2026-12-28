/**
 * Buildings that belong to one culture, part 2: the steppe, Africa south of the Sahara, southern
 * and eastern Asia, Oceania and the Americas. Same rules as part 1.
 */
import type { Draw } from './chains.ts';
import type { K } from './kit.ts';
import {
  BLUE,
  BRICK,
  DARK,
  DARKWOOD,
  GOLD,
  GREEN,
  GREY,
  MUD,
  RED,
  STONE,
  TEAL,
  THATCH,
  WATER,
  WHITE,
  WOOD,
  darken,
  lighten,
  q,
  range,
} from './kit.ts';
import { hall, lotus, stair, sweep, tower } from './halls.ts';
import {
  anvil,
  boat,
  bolt,
  camel,
  cart,
  fence,
  field,
  flag,
  flame,
  heap,
  horse,
  jar,
  jetty,
  kiln,
  llama,
  mount,
  ox,
  plant,
  sack,
  scroll,
  sheep,
  smoke,
  spear,
  tiers,
  tree,
  water,
} from './things.ts';
import { cross } from './things.ts';
import { in_, mandapa, pagoda, shikhara, vimana } from './worship.ts';
import { loom, scales } from './uniqueWest.ts';

const land = (k: K, y: number, c: string): K =>
  k.p(q`M-80 ${y + 4}Q50 ${y - 6} 180 ${y + 4}V112H-80z`, c, k.fine ? 0 : 1);

/** A round mud house with a cone of thatch. */
const hut = (k: K, x: number, y: number, w: number, c = '#c4844f'): K =>
  k
    .b_(x, y, w * 0.8, w * 0.42, c)
    .o(x - 5, x + 5, y, w * 0.2, w * 0.3)
    .t(x, y - w * 0.38, w * 1.26, w * 0.62, THATCH);

const felt = (k: K, x: number, y: number, w: number, c = '#efe6d2', band = RED): K =>
  k
    .p(
      q`M${x - w / 2} ${y}v${-w * 0.32}Q${x - w * 0.36} ${y - w * 0.62} ${x} ${y - w * 0.7}Q${x + w * 0.36} ${y - w * 0.62} ${x + w / 2} ${y - w * 0.32}v${w * 0.32}z`,
      c,
    )
    .l(
      q`M${x - w * 0.48} ${y - w * 0.31}Q${x} ${y - w * 0.38} ${x + w * 0.48} ${y - w * 0.31}`,
      band,
      w * 0.07,
    )
    .b_(x, y, w * 0.2, w * 0.27, band, 'none', 0.8);

// ---------------------------------------------------------------------------
// The steppe and the northern courts

const ordu: Draw = (k) => {
  // The ruler's golden tent, horse-tail standards and wagon-borne felt houses.
  k.land = 'dry';
  k.pole('M14 82V30M86 82V30', DARKWOOD, 2.4).p(
    'M9 34h10l-2 16q-3 6 -6 0zM81 34h10l-2 16q-3 6 -6 0z',
    DARK,
    0.8,
  );
  k.p('M18 82V58Q30 28 50 22Q70 28 82 58V82z', '#ecc458')
    .l('M20 60Q50 50 80 60M50 24Q36 40 34 82M50 24Q64 40 66 82', '#a8352b', k.fine ? 1.4 : 2.6)
    .b_(50, 82, 14, 20, RED)
    .c(50, 20, 4, GOLD);
  for (const x of [14, 86]) {
    felt(k, x, 92, 24);
    k.b_(x, 95, 28, 4, WOOD)
      .c(x - 8, 97, 4.4, WOOD)
      .c(x + 8, 97, 4.4, WOOD);
  }
};

const herdOffice: Draw = (k, v) => {
  k.land = 'dry';
  if (v === 1) {
    felt(k, 24, 70, 36);
    horse(k, 60, 82, 34, '#d9c8a4');
    k.many((x, y) => sheep(k, x, y, 24), 26, 96, [
      [2, 92],
      [14, 98],
      [96, 94],
    ]);
    ox(k, 78, 98, 24);
  } else {
    k.as('steppe', () => hall(k, 50, 60, 50, 30, { rich: 1 }));
    flag(k, 14, 62, 40, '#2e6c70');
    horse(k, 18, 82, 30, '#6a4028');
    horse(k, 80, 80, 30, '#efe6d6');
    // The branding iron and the tally board.
    k.many((x, y) => horse(k, x, y, 36, '#a8693a'), 40, 99, [
      [-20, 90],
      [118, 90],
    ]);
    k.p('M70 98V76h22V98z', '#f0dca6').l('M75 82h12M75 87h12M75 92h8', DARK, 1.8);
  }
};

const nabo: Draw = (k, v) => {
  // Tents by the hunting lake; wild geese overhead.
  k.land = 'coast';
  k.light = 'dawn';
  k.p(
    'M58 26q6 -9 10 0q5 -8 11 -3q-7 6 -13 8zM24 16q5 -7 8 0q4 -6 9 -2q-6 5 -11 6z',
    '#5f6a72',
    0.8,
  );
  water(k, 62, k.fine ? 12 : 16, '#a9c9d6');
  land(k, 74, '#b7ab6a');
  if (v === 1) {
    felt(k, 34, 92, 48, '#efe6d2', '#2f6f8f');
    felt(k, 80, 86, 28, '#efe6d2', '#2f6f8f');
    k.p('M64 98l14 -6l4 5z', '#8a5a34');
  } else {
    k.p('M22 94V72L50 40L78 72V94z', '#d9b060')
      .l('M22 73Q50 64 78 73M50 42L38 94M50 42L62 94', RED, k.fine ? 1.4 : 2.4)
      .b_(50, 94, 12, 18, RED);
    for (const x of [10, 90]) felt(k, x, 88, 26, '#efe6d2', '#2f6f8f');
    for (const x of [28, 72]) flag(k, x, 72, 28, '#2f6f8f', true);
  }
};

const dualCourt: Draw = (k, v) => {
  // Two seals of one realm: the tent and the tiled hall stand side by side.
  if (v === 1) {
    felt(k, 24, 76, 42);
    k.as('east_asia', () => hall(k, 76, 76, 32, 18, { open: 2 }));
    scroll(k, 50, 98, 28, '#f5ecd2');
  } else {
    k.land = 'court';
    k.b_(50, 78, 108, 7, STONE, 'stone');
    k.p('M2 72V52Q12 30 26 26Q40 30 50 52V72z', '#ecc458')
      .l('M4 54Q26 46 48 54', RED, 3)
      .b_(26, 72, 10, 16, RED);
    k.as('east_asia', () => hall(k, 76, 72, 38, 22, { open: 3, rich: 1 }));
    k.b_(32, 98, 14, 12, RED)
      .b_(32, 86, 7, 6, GOLD)
      .b_(68, 98, 14, 12, TEAL)
      .b_(68, 86, 7, 6, GOLD);
  }
};

const seasons: Draw = (k, v) => {
  k.land = 'dry';
  if (v === 1) {
    // Winter quarters in the shelter of a snowy hill.
    k.light = 'dawn';
    mount(k, 50, 72, 116, 52, '#a9b4bc', true);
    k.p('M-80 74Q50 62 180 74V112H-80z', '#eef0ee', k.fine ? 0 : 1);
    felt(k, 30, 90, 40);
    felt(k, 74, 90, 34);
    smoke(k, 30, 60, 22);
  } else {
    // Snow on one side of the year, grass on the other.
    k.p('M-80 60H50V112H-80z', '#eef0ee', 0).p('M50 60H180V112H50z', '#93ad58', 0);
    mount(k, 16, 62, 60, 40, '#a9b4bc', true);
    mount(k, 84, 62, 60, 40, '#6f9457');
    k.l('M50 60V100', '#a8946a', 2.4);
    felt(k, 24, 84, 34);
    sheep(k, 66, 80, 18);
    sheep(k, 88, 78, 18);
    k.many((x, y) => horse(k, x, y, 34, '#8a5a34'), 74, 99, [[104, 92]]);
    k.many((x, y) => camel(k, x, y, 30, RED), 26, 100, [[-16, 94]]);
  }
};

const gompa: Draw = (k, v) => {
  k.land = 'hills';
  mount(k, 50, 80, v === 1 ? 110 : 130, v === 1 ? 62 : 76, '#8b929c', true);
  const white = (x: number, y: number, w: number, h: number, red = false) =>
    k
      .p(
        q`M${x - w / 2 - 2} ${y}L${x - w / 2 + 1} ${y - h}h${w - 2}L${x + w / 2 + 2} ${y}z`,
        red ? '#9a3a2e' : '#f5f0e4',
      )
      .l(q`M${x - w / 2 + 1} ${y - h + 2}h${w - 2}`, '#7a2a22', 3)
      .o(
        x - w * 0.42,
        x + w * 0.42,
        y - h * 0.3,
        3.6,
        h * 0.26,
        Math.max(2, Math.round(w / 11)),
        'trap',
      );
  if (v === 1) {
    white(50, 88, 50, 30);
    white(50, 59, 26, 14, true);
    k.c(50, 42, 3, GOLD, 0.8);
  } else {
    k.p('M-12 100L14 70H86L112 100z', '#a08f74');
    white(20, 80, 36, 26);
    white(80, 80, 36, 26);
    white(50, 80, 46, 44);
    white(50, 37, 30, 14, true);
    k.p('M40 24l10 -8l10 8z', GOLD).c(50, 13, 2.4, GOLD, 0.7);
  }
  k.l(v === 1 ? 'M24 60L6 88M76 60L94 88' : 'M32 30L-4 76M68 30L104 76', DARKWOOD, 0.9);
  k.l(
    v === 1
      ? 'M20 66l-2 3M15 74l-2 3M80 66l2 3M85 74l2 3'
      : 'M22 43l-3 4M12 55l-3 4M78 43l3 4M88 55l3 4',
    '#3f86c0',
    4,
  );
};

// ---------------------------------------------------------------------------
// Africa south of the Sahara

const sahelTown: Draw = (k) => {
  // Flat-roofed houses of the merchants, slabs of salt and a resting caravan.
  k.land = 'dry';
  k.as('sahel', () => {
    hall(k, 22, 66, 38, 24, { open: 1 });
    hall(k, 78, 66, 38, 24, { open: 1 });
    tower(k, 50, 66, 18, 40);
  });
  for (const [x, y] of [
    [18, 97],
    [36, 97],
    [27, 89],
  ] as const)
    k.p(q`M${x - 9} ${y}v-7h18v7z`, '#f2f0ea');
  camel(k, 72, 98, 38, '#2a3f6a');
};

const rockChurch: Draw = (k) => {
  // A doorway of old Aksumite shape cut into a red cliff.
  const r = '#c06a4a';
  k.land = 'hills';
  k.p('M-20 92L-6 40L16 22L48 14L80 24L104 44L120 92z', r).dim('M80 24L104 44L120 92H92z', 0.2);
  k.p('M20 90V40H80V90z', darken(r, 0.4)).b_(50, 88, 50, 44, lighten(r, 0.16), 'stone');
  k.l('M26 78h48M26 66h48M26 54h48', darken(r, 0.4), k.fine ? 0.9 : 2);
  k.b_(50, 88, 18, 24, DARK).l('M39 88V64M61 88V64M37 64h26', '#e8b48c', 3);
  k.p('M47 48h6v5h5v5h-5v5h-6v-5h-5v-5h5z', WHITE, 0.7);
};

const stoneTown: Draw = (k) => {
  // Coral houses with roof terraces and a great carved door.
  const w = '#f4efe2';
  k.land = 'coast';
  k.b_(24, 74, 44, 40, w).b_(76, 74, 48, 32, darken(w, 0.05)).b_(50, 74, 34, 52, w);
  k.cren(2, 46, 34, 4, w)
    .cren(52, 100, 42, 4, w)
    .o(6, 34, 60, 5, 10, 3)
    .o(70, 96, 60, 5, 10, 3)
    .o(37, 63, 42, 5, 9, 2);
  k.b_(50, 74, 20, 27, '#7a4526')
    .p('M41 47q9 -10 18 0z', '#a8693a')
    .l('M50 74V48M44 54h2M44 61h2M54 54h2M54 61h2', GOLD, 2);
  water(k, 78);
  boat(k, 80, 92, 34, 'dhow');
};

const smiths: Draw = (k, v) => {
  k.land = 'dry';
  const furnace = (x: number, y: number, h: number) => {
    k.p(
      q`M${x - h * 0.28} ${y}Q${x - h * 0.24} ${y - h * 0.6} ${x - h * 0.13} ${y - h}h${h * 0.26}Q${x + h * 0.24} ${y - h * 0.6} ${x + h * 0.28} ${y}z`,
      '#b0693f',
    )
      .l(
        q`M${x - h * 0.23} ${y - h * 0.4}h${h * 0.46}M${x - h * 0.18} ${y - h * 0.7}h${h * 0.36}`,
        '#7a4226',
        1.8,
      )
      .o(x - 6, x + 6, y, h * 0.2, h * 0.26);
    flame(k, x, y - 0.5, h * 0.2);
    flame(k, x, y - h + 2, h * 0.24);
  };
  if (v === 1) {
    furnace(34, 88, 56);
    anvil(k, 74, 92, 30);
  } else {
    hut(k, 82, 66, 34);
    for (const x of [16, 40]) furnace(x, 74, 46);
    furnace(64, 78, 52);
    anvil(k, 34, 98, 22);
    k.pole('M58 97L84 87', WOOD, 2.4)
      .p('M84 80l14 6l-10 8z', '#7a838a')
      .p('M8 96q0 -7 8 -7t8 7z', '#5f676e');
  }
};

const kafu: Draw = (k, v) => {
  if (v === 1) {
    // The low meeting roof of stacked thatch under the great tree.
    k.land = 'country';
    tree(k, 80, 80, 74, 'oak');
    k.pole('M14 92V70M30 92V70M46 92V70M62 92V70', DARKWOOD, 4.4);
    k.p('M4 72Q6 54 12 50H64Q70 54 72 72z', THATCH).l(
      'M6 64H70M8 57H68',
      darken(THATCH, 0.4),
      k.fine ? 0.8 : 1.8,
    );
  } else {
    k.b_(50, 80, 60, 28, '#c4844f')
      .l('M22 66l7 -7l7 7l7 -7l7 7l7 -7l7 7l7 -7l7 7', WHITE, 2)
      .o(42, 58, 80, 12, 20)
      .p('M12 54Q38 22 50 16Q62 22 88 54Q50 62 12 54z', THATCH)
      .c(50, 15, 3.4, WHITE);
    for (const x of [12, 88]) hut(k, x, 88, 24);
    // A herald's lute-harp stands for the oath-keeper.
    k.p('M40 98q0 -9 9 -9t9 9z', '#b5793a').pole('M56 90L70 78', WOOD, 2);
  }
};

const saltCaravan: Draw = (k, v) => {
  k.land = 'dry';
  k.light = 'dusk';
  k.p('M-80 74Q-20 48 24 64Q70 44 112 60Q150 52 180 66V112H-80z', '#dcae68', k.fine ? 0 : 1);
  if (v === 1) {
    k.many((x, y) => camel(k, x, y, 50, WHITE), 46, 92, [
      [6, 88],
      [84, 90],
    ]);
    for (const x of [84, 94]) k.p(q`M${x - 4} 98l2 -20h5l2 20z`, '#f2f0ea', 0.8);
  } else {
    k.b_(50, 60, 92, 22, MUD)
      .cren(4, 96, 38, 5, MUD, 'pt')
      .b_(50, 60, 24, 34, lighten(MUD, 0.12))
      .o(42, 58, 60, 12, 20)
      .cren(38, 62, 26, 4, MUD, 'pt');
    k.many((x, y) => camel(k, x, y, 38, WHITE), 24, 94, [
      [-20, 90],
      [2, 92],
    ]);
    camel(k, 72, 94, 38, '#2a3f6a');
    tree(k, 98, 64, 40, 'palm');
  }
};

const quilted: Draw = (k, v) => {
  k.land = 'dry';
  if (v === 1) {
    hut(k, 82, 66, 30);
    k.many((x, y) => horse(k, x, y, 50, '#7a4a2c'), 42, 88, [
      [84, 86],
      [4, 82],
    ]);
    fence(k, k.fine ? -40 : -4, k.fine ? 140 : 104, 98, 14);
  } else {
    k.b_(50, 60, 100, 24, '#b5633f', 'brick')
      .cren(0, 100, 36, 5, '#b5633f', 'pt')
      .o(2, 98, 60, 11, 16, 6);
    horse(k, 44, 95, 54, '#8a5a34');
    // Quilted armour of coloured patches.
    if (k.fine) k.g(43, 86, 0.55, () => quilt(k));
    else k.g(42, 79, 1, () => quilt(k));
    spear(k, 88, 97, 44);
  }
};
function quilt(k: K): void {
  k.p('M-20 -16H12L16 12H-24z', RED).p(
    'M-20 -16h8v9h-9zM-4 -16h8v9h-8zM-12 -7h8v9h-9zM4 -7h9v9h-9zM-22 2h9v10h-11zM-4 2h8v10h-8z',
    '#f0d080',
    0,
  );
}

const goldMarket: Draw = (k, v) => {
  k.land = 'town';
  if (v === 1) {
    hut(k, 50, 58, 40);
    scales(k, 40, 96, 46);
    k.many((x, y) => heap(k, x, y, 18, GOLD, 12), 82, 96, []);
  } else {
    k.as('sahel', () => {
      hall(k, 50, 62, 74, 26, { open: 4 });
      tower(k, 50, 62, 16, 40);
    });
    k.b_(50, 97, 92, 9, '#8a3a2a');
    scales(k, 50, 88, 30);
    heap(k, 16, 88, 24, GOLD, 16);
    heap(k, 84, 88, 24, GOLD, 16);
  }
};

const birni: Draw = (k, v) => {
  k.land = 'dry';
  k.bare = v > 1;
  const c = '#b5683f';
  if (v === 1) {
    for (const x of [30, 52, 74]) hut(k, x, 66, 26);
    k.p('M-10 92L4 68H38V92zM110 92L96 68H62V92z', c);
    k.p('M-80 92H180V100H-80z', '#8f6a3e', k.fine ? 0 : 1);
  } else {
    const [a, b] = k.fine ? [-76, 176] : [-4, 104];
    k.p(
      q`M${a} 86L${a + 4} 50q10 -12 20 0q10 -12 20 0H${b - 44}q10 -12 20 0q10 -12 20 0L${b} 86z`,
      c,
    ).l(q`M${a} 68H${b}`, darken(c, 0.35), 2);
    for (const x of [22, 78])
      k.p(q`M${x - 12} 88L${x - 9} 36Q${x} 20 ${x + 9} 36L${x + 12} 88z`, lighten(c, 0.1));
    k.b_(50, 88, 34, 42, lighten(c, 0.06)).o(38, 62, 88, 18, 28, 1).cren(33, 67, 46, 5, c, 'pt');
  }
};

const saqiya: Draw = (k, v) => {
  k.land = 'dry';
  const wheelAt = (x: number, y: number, r: number) => {
    // An upright wheel with a chain of pots, turned by oxen.
    k.l(
      q`M${x} ${y - r}m${-r} 0a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`,
      WOOD,
      r * 0.2,
    ).l(
      q`M${x - r} ${y - r}h${r * 2}M${x} ${y - r * 2}v${r * 2}M${x - r * 0.7} ${y - r * 1.7}l${r * 1.4} ${r * 1.4}M${x - r * 0.7} ${y - r * 0.3}l${r * 1.4} ${-r * 1.4}`,
      DARKWOOD,
      r * 0.09,
    );
    for (const [dx, dy] of [
      [0, -1],
      [0.87, -0.5],
      [0.87, 0.5],
      [0, 1],
      [-0.87, 0.5],
      [-0.87, -0.5],
    ] as const)
      k.c(x + dx * r, y - r + dy * r, r * 0.17, BRICK, 0.8);
  };
  if (v === 1) {
    k.p('M-80 84H180V112H-80z', WATER, k.fine ? 0 : 1);
    k.p('M-80 74H26V92H-80zM60 74H180V92H60z', '#b98a52', k.fine ? 0 : 1);
    wheelAt(43, 96, 28);
    ox(k, 82, 74, 26);
  } else {
    field(k, -10, 110, 52, 100, '#9ab85a', 7);
    k.p('M54 60H66L88 100H62z', '#5fb0c4');
    k.as('nubia', () => hall(k, 82, 54, 36, 14, { open: 2 }));
    tree(k, 14, 60, 44, 'palm');
    tree(k, 98, 70, 40, 'palm');
    wheelAt(36, 76, 21);
    ox(k, 20, 97, 24);
  }
};

const amba: Draw = (k, v) => {
  // A flat-topped mountain whose only path is a stair and a rope.
  k.land = 'hills';
  const c = '#a8765a';
  k.p('M-6 96L8 48L14 40H86L92 48L106 96z', c)
    .dim('M66 40H86L92 48L106 96H76z', 0.2)
    .l('M10 56H50M8 68H62M90 60H70M4 82H40', darken(c, 0.35), k.fine ? 0.8 : 1.8)
    .l('M12 40H88', '#7f9a52', 4);
  if (v === 1) {
    hut(k, 34, 38, 24, '#cfa878');
    hut(k, 64, 38, 24, '#cfa878');
  } else {
    k.b_(50, 38, 54, 13, '#cbb08a', 'stone').cren(23, 77, 25, 4, '#cbb08a');
    k.b_(70, 28, 15, 18, '#cbb08a', 'stone').dome(70, 10, 7, 6, '#d9c6a0');
    k.b_(36, 25, 22, 8, WHITE).t(36, 17, 30, 9, THATCH);
    cross(k, 36, 9, 7);
  }
  k.pole('M56 96L46 78L58 62L50 42', '#e0c090', 2.6);
};

const dhowHarbour: Draw = (k, v) => {
  k.land = 'coast';
  if (v === 1) {
    tree(k, 14, 66, 52, 'palm');
    water(k, 58, k.fine ? 28 : 30);
    k.p('M-80 86Q50 78 180 86V112H-80z', '#e6cf98', k.fine ? 0 : 1);
    boat(k, 58, 76, 62, 'dhow');
    jar(k, 18, 98, 18);
  } else {
    k.b_(22, 54, 36, 24, '#f4efe2')
      .cren(4, 40, 30, 4, '#f4efe2')
      .o(8, 36, 54, 6, 12, 3)
      .b_(80, 54, 34, 18, '#f4efe2')
      .cren(63, 97, 36, 4, '#f4efe2')
      .o(66, 94, 54, 6, 11, 3);
    water(k, 56);
    boat(k, 26, 74, 42, 'dhow');
    boat(k, 74, 76, 46, 'dhow');
    boat(k, 48, 95, 54, 'dhow');
  }
};

const enclosure: Draw = (k, v) => {
  k.land = 'hills';
  const c = '#a39a88';
  if (v === 1) {
    k.p('M-10 96Q10 56 50 52Q90 56 110 96z', '#8f9b5c');
    hut(k, 40, 66, 24);
    hut(k, 64, 68, 24);
    k.p('M12 90Q14 74 26 74H44V90zM88 90Q86 74 74 74H58V90z', c).l(
      'M16 82h26M60 82h24',
      darken(c, 0.4),
      k.fine ? 0.7 : 1.6,
    );
    ox(k, 82, 100, 20);
  } else {
    // A high curving wall of dressed stone; the narrow way leads inside.
    hut(k, 32, 52, 28);
    hut(k, 70, 54, 24);
    k.p('M-6 92V46Q10 38 40 42L44 92z', c).p('M106 92V46Q90 38 58 40L54 92z', darken(c, 0.12));
    k.l(
      'M-4 58Q14 50 41 54M-4 70Q14 62 42 66M-4 82Q14 74 43 78M104 58Q88 50 57 52M104 70Q88 62 56 66M104 82Q88 74 55 78',
      darken(c, 0.4),
      k.fine ? 0.6 : 1.4,
    ).l('M2 46l4 -5l4 5l4 -5l4 5l4 -5l4 5l4 -5l4 5', WHITE, 1.6);
    k.p('M44 92V44H54V92z', DARK);
    k.p('M44 100h10l-2 -8h-6z', '#d9c6a0', 0.7);
  }
};

const songhai: Draw = (k, v) => {
  k.land = 'river';
  const pirogue = (x: number, y: number, s: number, load: string) =>
    k
      .p(q`M${x - s * 0.24} ${y - s * 0.1}q${s * 0.22} ${-s * 0.3} ${s * 0.46} 0z`, load)
      .p(
        q`M${x - s / 2} ${y - s * 0.2}Q${x} ${y - s * 0.02} ${x + s / 2} ${y - s * 0.2}Q${x + s * 0.32} ${y + s * 0.08} ${x} ${y + s * 0.08}T${x - s / 2} ${y - s * 0.2}z`,
        '#7a4a2a',
      )
      .l(q`M${x - s * 0.3} ${y - s * 0.03}h${s * 0.6}`, '#f0d080', s * 0.04);
  if (v === 1) {
    hut(k, 24, 60, 34);
    water(k, 66);
    pirogue(56, 84, 76, '#d8b680');
    k.pole('M84 92L92 44', WOOD, 2.2);
  } else {
    k.as('sahel', () => {
      hall(k, 26, 56, 42, 22, { open: 2 });
      tower(k, 60, 56, 16, 36);
      hall(k, 86, 56, 26, 16, { open: 1 });
    });
    water(k, 60);
    pirogue(26, 72, 46, '#f2f0ea');
    pirogue(78, 76, 48, '#d8b680');
    pirogue(48, 94, 72, '#b0603a');
  }
};

const beads: Draw = (k, v) => {
  const string = (y: number, list: readonly string[], r: number, sag: number) => {
    k.l(q`M8 ${y}Q50 ${y + sag * 2} 92 ${y}`, DARKWOOD, 1.2);
    for (const [i, c] of list.entries()) {
      const t = (i + 0.5) / list.length;
      k.c(8 + 84 * t, y + sag * 4 * t * (1 - t), r, c, 0.9);
    }
  };
  if (v === 1) {
    hut(k, 50, 60, 48);
    k.b_(50, 98, 92, 6, WOOD);
    string(72, [BLUE, GOLD, BLUE, RED, BLUE, GOLD, BLUE], 6, 9);
  } else {
    k.as('sahel', () => hall(k, 74, 58, 48, 18, { open: 2 }));
    kiln(k, 24, 60, 17, '#c06a44', 34);
    string(66, [BLUE, TEAL, GOLD, BLUE, RED, GOLD, TEAL, BLUE], 5.4, 7);
    string(80, [RED, BLUE, GOLD, TEAL, TEAL, GOLD, BLUE, RED], 5.4, 8);
    k.p('M44 66h12v-9q-6 -8 -12 0z', '#8fd0e0');
  }
};

// ---------------------------------------------------------------------------
// Southern and south-eastern Asia

const templeTank: Draw = (k) => {
  k.land = 'court';
  vimana(k, 82, 50, 28, 34, '#d98a5a', 4);
  k.p('M-6 48H106L114 100H-14z', '#d9b98a').l(
    'M0 56H100M-3 64H103',
    darken('#d9b98a', 0.35),
    k.fine ? 0.8 : 1.8,
  );
  k.p('M8 70H92L98 97H2z', '#4f9fb0').l('M14 84h12M74 90h12', WHITE, 1.8);
  k.b_(50, 84, 26, 5, STONE)
    .pole('M41 79V64M59 79V64M50 79V64', '#e6c79a', 2.4)
    .p('M36 65L42 58H58L64 65z', '#c98a5a')
    .dome(50, 58, 7, 9, '#d98a5a');
};

const baray: Draw = (k) => {
  // A lake dug by thousands, an island shrine and the sluice that feeds the rice.
  k.land = 'coast';
  k.bare = true;
  k.p('M-80 50H180V84H-80z', WATER, k.fine ? 0 : 1).l('M8 58h16M70 66h18M20 74h14', WHITE, 1.8);
  for (const x of k.fine ? [-50, -20, 124, 154] : [8, 92]) tree(k, x, 52, 34, 'palm');
  k.b_(50, 66, 38, 8, STONE, 'stone').b_(50, 58, 18, 10, '#c4aa7c');
  lotus(k, 50, 49, 9, 26, '#c4aa7c');
  k.p('M-80 84H180V92H-80z', '#b98a52', k.fine ? 0.6 : 1)
    .b_(50, 94, 20, 12, STONE, 'stone')
    .o(43, 57, 94, 9, 8, 1, 'flat', '#3a6a88');
  k.p('M-80 92H180V112H-80z', '#8dbb62', k.fine ? 0 : 1).p('M46 94h8l3 8H43z', WATER, 0.7);
};

const arogya: Draw = (k, v) => {
  // A hospital chapel with its tower, medicine jars and healing plants.
  const c = '#b08a68';
  k.as('khmer', () => {
    if (v === 1) hall(k, 50, 62, 48, 22, { open: 2 });
    else hall(k, 38, 62, 62, 24, { open: 4, rich: 1 });
  });
  if (v > 1) {
    k.b_(88, 62, 18, 16, c, 'stone').o(80, 96, 62, 8, 12, 1, 'flat');
    lotus(k, 88, 47, 9, 26, c);
  }
  jar(k, 24, 97, 28, '#6f8a5a', GOLD);
  jar(k, 44, 97, 24, '#a8623a', GOLD);
  plant(k, 70, 97, 30, 'taro');
  if (v > 1) k.p('M78 97h20l-3 -9h-14z', STONE).e(88, 88, 7.6, 2.4, GREEN, 0.8);
};

const fireHouse: Draw = (k, v) => {
  // Rest houses with one long window side, a fire always burning, by the royal road.
  k.land = 'country';
  const c = '#a8583e';
  const inn = (x: number, y: number, w: number) =>
    k
      .b_(x, y, w, w * 0.34, c, 'brick')
      .o(x - w * 0.46, x + w * 0.2, y - w * 0.06, w * 0.08, w * 0.17, 4, 'flat')
      .p(
        q`M${x - w / 2 - 2} ${y - w * 0.32}Q${x} ${y - w * 0.52} ${x + w / 2 + 2} ${y - w * 0.32}z`,
        '#8f7a5a',
      )
      .b_(x + w * 0.34, y, w * 0.22, w * 0.5, c, 'brick')
      .dome(x + w * 0.34, y - w * 0.48, w * 0.13, w * 0.26, '#8f7a5a', 'spire');
  if (v === 1) {
    inn(48, 76, 76);
    flame(k, 28, 98, 24);
  } else {
    k.p('M30 50Q70 66 14 100H60Q100 70 44 50z', '#d9b98a', 0.8);
    inn(32, 52, 44);
    inn(74, 76, 50);
    k.g(24, 100, 1, () => cart(k, 0, 0, 38, THATCH));
    flame(k, 88, 98, 20);
  }
};

const subak: Draw = (k, v) => {
  k.land = 'hills';
  const rows = v === 1 ? 4 : 7;
  if (v > 1) mount(k, 60, 40, 80, 34, '#6f8f86');
  const top = v === 1 ? 56 : 32;
  for (const i of range(rows)) {
    const y = top + ((98 - top) * i) / rows;
    const s = i % 2 ? 1 : -1;
    k.p(
      q`M-80 ${y + 6 * s}Q10 ${y - 9 * s} 50 ${y}T180 ${y - 6 * s}V112H-80z`,
      i % 3 === 1 ? '#a4cfc0' : i % 3 ? '#9fcb62' : '#7fb552',
      k.fine ? 0.6 : 0.9,
    );
  }
  if (v === 1) {
    // The small shrine of the water society.
    k.b_(50, 58, 14, 14, STONE, 'stone').b_(50, 44, 9, 8, WOOD).t(50, 37, 26, 14, '#5a4a34');
    tree(k, 86, 60, 48, 'palm');
  } else {
    k.b_(28, 46, 10, 8, WOOD);
    for (const i of range(4)) k.t(28, 39 - i * 7, 24 - i * 5, 9, '#5a4a34');
    tree(k, 88, 54, 40, 'palm');
    tree(k, 76, 50, 32, 'palm');
  }
};

const pepper: Draw = (k, v) => {
  k.land = 'country';
  const vine = (x: number, y: number, h: number) => {
    k.pole(q`M${x} ${y}V${y - h}`, WOOD, 2.4);
    k.p(
      q`M${x - h * 0.16} ${y - h * 0.08}Q${x - h * 0.3} ${y - h * 0.6} ${x} ${y - h * 1.02}Q${x + h * 0.3} ${y - h * 0.6} ${x + h * 0.16} ${y - h * 0.08}z`,
      '#4f8a3f',
    ).l(
      q`M${x - h * 0.08} ${y - h * 0.62}v${h * 0.2}M${x + h * 0.08} ${y - h * 0.48}v${h * 0.2}M${x - h * 0.02} ${y - h * 0.3}v${h * 0.16}`,
      '#b8402e',
      h * 0.07,
    );
  };
  if (v === 1) {
    for (const x of [20, 48]) vine(x, 88, 60);
    sack(k, 80, 96, 34);
    k.many((x, y) => heap(k, x, y, 22, '#4a3a34', 10), 66, 99, []);
  } else {
    k.as('malay', () => hall(k, 72, 52, 40, 20, { open: 2 }));
    for (const x of [8, 26, 44]) vine(x, 62, 40);
    for (const x of [14, 36, 58]) vine(x, 92, 46);
    sack(k, 78, 97, 26);
    sack(k, 92, 97, 26);
    heap(k, 85, 98, 16, '#4a3a34', 8);
  }
};

const ghat: Draw = (k, v) => {
  k.land = 'river';
  const c = '#d9b184';
  if (v === 1) {
    k.p('M8 70L20 48H80L92 70z', c).l(
      'M17 54h66M13 60h74M10 66h80',
      darken(c, 0.35),
      k.fine ? 0.8 : 1.6,
    );
    shikhara(k, 50, 48, 20, 28, '#c98a5a', RED);
    water(k, 70);
    boat(k, 62, 90, 44, 'indian');
  } else {
    k.b_(20, 46, 38, 26, '#cf9a68')
      .o(4, 36, 44, 6, 12, 3, 'ogee')
      .b_(84, 46, 34, 30, '#cf9a68')
      .o(69, 99, 44, 6, 12, 3, 'ogee');
    shikhara(k, 53, 46, 22, 36, '#c9744a', GOLD);
    k.p('M-80 76L-66 44H166L180 76z', c).l(
      'M-70 51H170M-72 58H172M-76 65H176M-78 71H178',
      darken(c, 0.35),
      k.fine ? 0.8 : 1.6,
    );
    for (const x of [16, 84])
      k.p(q`M${x - 12} 66q12 -14 24 0z`, x < 50 ? RED : '#e0b14a').pole(q`M${x} 74V58`, WOOD, 1.8);
    water(k, 76);
    boat(k, 30, 94, 36, 'indian');
    for (const x of [62, 74, 88]) k.c(x, 92, 3, '#ffd76a', 0.7);
  }
};

const treasury: Draw = (k, v) => {
  const c = '#cfa27a';
  const store = (x: number, y: number, s: number) =>
    k
      .b_(x, y, s, s * 0.7, c, 'stone')
      .o(x - s * 0.2, x + s * 0.2, y, s * 0.24, s * 0.42, 1, 'flat')
      .dome(x, y - s * 0.68, s * 0.52, s * 0.4, lighten(c, 0.08))
      .pole(q`M${x} ${y - s * 1.08}v${-s * 0.1}`, GOLD, 2);
  if (v === 1) {
    store(50, 72, 46);
    sack(k, 16, 96, 26);
    jar(k, 84, 96, 30, '#c9a13a', RED);
  } else {
    vimana(k, 84, 62, 30, 42, '#d98a5a', 5);
    store(36, 66, 54);
    k.b_(48, 98, 92, 8, STONE, 'stone');
    heap(k, 20, 90, 26, GOLD, 16);
    heap(k, 48, 90, 22, '#e6cf96', 14);
    // Bronze lamp stand.
    k.pole('M80 90V68M72 90h16M72 78h16', GOLD, 2.4);
    for (const x of [72, 80, 88]) flame(k, x, x === 80 ? 67 : 77, 7);
  }
};

const ghatika: Draw = (k, v) => {
  const leaves = (x: number, y: number, m: number) => {
    for (const i of range(m))
      k.p(q`M${x - 17} ${y - i * 5}h34v-4h-34z`, i % 2 ? '#d8b878' : '#f0dca6', 0.8);
    k.l(q`M${x - 7} ${y}v${-m * 5 + 1}M${x + 7} ${y}v${-m * 5 + 1}`, RED, 1.8);
  };
  if (v === 1) {
    mandapa(k, 50, 66, 58, 22, '#d9a878', THATCH);
    leaves(36, 97, 4);
    k.p('M66 97h16l-3 -9h-10z', GOLD).pole('M74 88V74', GOLD, 2);
    flame(k, 74, 74, 10);
  } else {
    k.b_(50, 60, 100, 9, STONE, 'stone');
    mandapa(k, 24, 52, 40, 24, '#d9a878');
    mandapa(k, 76, 52, 40, 24, '#d9a878');
    vimana(k, 50, 60, 28, 44, '#d98a5a', 5);
    k.p('M18 66H82L94 100H6z', '#e0c496', 0.8);
    leaves(30, 97, 3);
    leaves(70, 97, 3);
    k.l('M50 70v10M50 86v10', RED, 3);
  }
};

const weavers: Draw = (k, v) => {
  if (v === 1) {
    k.b_(50, 52, 58, 18, '#dcb584')
      .o(26, 74, 52, 9, 13, 3, 'ogee')
      .p('M14 36L22 24H78L86 36z', '#b9694a');
    // A pit loom seen from the front, with checked cotton.
    k.p('M22 62H78V84H22z', WHITE)
      .l(
        'M22 68H78M22 74H78M22 80H78M32 62V84M44 62V84M56 62V84M68 62V84',
        '#a8352b',
        k.fine ? 1 : 2.2,
      )
      .pole('M16 62H84M16 84H84M16 98V58M84 98V58', WOOD, 3);
  } else {
    k.as('south_asia', () => hall(k, 50, 54, 86, 24, { open: 4, rich: 1 }));
    loom(k, 26, 98, 40, '#f0d9a8', RED);
    k.pole('M56 98V62M100 98V62M54 64H102', WOOD, 2.4);
    for (const [x, c] of [
      [62, '#e8b54a'],
      [73, '#a83a6a'],
      [84, '#2f8f8a'],
      [94, '#c4553c'],
    ] as const)
      k.p(q`M${x - 4.6} 64h9.2v26q-4.6 3 -9.2 0z`, c, 0.8);
  }
};

const stepwell: Draw = (k, v) => {
  k.land = 'dry';
  const c = '#d6a878';
  if (v === 1) {
    k.p('M4 46H96L78 98H22z', darken(c, 0.4))
      .l('M10 56H90M14 68H86M18 80H82', c, 4)
      .p('M30 90H70L67 98H33z', '#4f9fb0');
    k.pole('M12 46V26M36 46V26M64 46V26M88 46V26', c, 3)
      .b_(50, 27, 88, 5, c)
      .dome(50, 23, 10, 8, c);
  } else {
    k.p('M-6 30H106L84 99H16z', darken(c, 0.45));
    for (const [y, m, w] of [
      [44, 7, 100],
      [60, 6, 86],
      [76, 5, 72],
    ] as const) {
      k.b_(50, y + 2, w, 4, c);
      for (const i of range(m))
        k.p(
          q`M${50 - w / 2 + (w / m) * i + 1} ${y + 14}l${w / m / 2 - 1} -10l${w / m / 2 - 1} 10z`,
          lighten(c, 0.12),
          0.7,
        );
    }
    k.p('M28 92H72L70 99H30z', '#4f9fb0');
    k.b_(50, 31, 116, 5, c);
    for (const x of [16, 50, 84])
      k.pole(q`M${x - 9} 28V18M${x + 9} 28V18`, c, 2.4).dome(
        x,
        18,
        12,
        11,
        x === 50 ? GOLD : lighten(c, 0.1),
      );
  }
};

const guildHall: Draw = (k, v) => {
  if (v === 1) {
    mandapa(k, 50, 66, 64, 24, '#d6a272', '#b9694a');
    scales(k, 36, 97, 34, '#4a3a34');
    bolt(k, 74, 97, 28, 11, '#a83a6a');
  } else {
    k.land = 'coast';
    k.b_(50, 58, 96, 8, STONE, 'stone');
    mandapa(k, 50, 51, 88, 22, '#d6a272', '#b9694a');
    k.b_(50, 24, 34, 9, '#d6a272').dome(50, 15, 12, 9, GOLD);
    // The guild's banner of five hundred: bull and moon are left plain here. [U]
    flag(k, 8, 30, 26, RED, true);
    flag(k, 86, 30, 26, '#2f8f8a', true);
    water(k, 62);
    boat(k, 34, 86, 54, 'indian');
    k.b_(80, 84, 40, 6, WOOD).c(70, 74, 6, '#e6cf96', 0.8);
    sack(k, 84, 79, 18);
  }
};

const templeMountain: Draw = (k, v) => {
  const c = '#b89a70';
  if (v === 1) {
    k.land = 'woods';
    tiers(k, 50, 90, 86, 30, 3, c, 0.5);
    k.b_(50, 61, 26, 12, c, 'stone').o(43, 57, 61, 10, 10, 1, 'flat');
    lotus(k, 50, 50, 14, 34, c);
    stair(k, 50, 92, 14, 31, c);
  } else {
    // The long west front with three gates, lotus towers rising behind.
    k.land = 'coast';
    lotus(k, 50, 44, 11, 34, c);
    for (const x of [30, 70]) lotus(k, x, 50, 8, 26, c);
    k.b_(50, 60, 60, 14, c, 'stone');
    k.b_(50, 76, 110, 17, lighten(c, 0.08), 'stone')
      .l(
        range(18)
          .map((i) => q`M${-2 + i * 6.2} 74v-10`)
          .join(''),
        darken(c, 0.5),
        2,
      )
      .p('M-8 60Q50 52 108 60z', '#a07a5a');
    for (const x of [18, 50, 82])
      k.b_(x, 76, 13, 20, c)
        .o(x - 5, x + 5, 76, 7, 13, 1, 'flat')
        .t(x, 57, 18, 12, '#a07a5a');
    water(k, 80);
    k.p('M42 78H58L66 101H34z', STONE);
  }
};

const entrepot: Draw = (k, v) => {
  k.land = 'coast';
  if (v === 1) {
    k.as('malay', () => hall(k, 28, 68, 44, 24, { open: 2 }));
    water(k, 66);
    jetty(k, 0, 56, 74, 10);
    boat(k, 74, 88, 48, 'jong');
    jar(k, 40, 71, 14);
  } else {
    k.as('malay', () => {
      hall(k, 16, 54, 34, 24, { open: 2, rich: 1 });
      hall(k, 50, 54, 30, 20, { open: 2 });
      hall(k, 86, 54, 34, 24, { open: 2, rich: 1 });
    });
    water(k, 54);
    jetty(k, -10, 110, 60, 10);
    boat(k, 22, 80, 38, 'junk');
    boat(k, 80, 80, 38, 'dhow');
    boat(k, 50, 96, 46, 'jong');
  }
};

const donDien: Draw = (k, v) => {
  k.land = 'country';
  field(k, k.fine ? -50 : -10, k.fine ? 150 : 110, 54, 100, '#93c069', k.fine ? 12 : 6);
  if (v === 1) {
    tower(k, 22, 62, 14, 30);
    k.p('M34 60v-14l3 -4l3 4v14zM41 60v-14l3 -4l3 4v14zM48 60v-14l3 -4l3 4v14z', WOOD, 0.8);
    ox(k, 60, 88, 40, '#5e5a58');
    spear(k, 92, 92, 44);
  } else {
    k.p('M-10 88H110V94H-10zM38 54h6L30 100H18z', '#c9a66a', 0.8);
    k.as('vietnam', () => {
      hall(k, 50, 56, 40, 18, { open: 3 });
      tower(k, 12, 58, 14, 38);
      tower(k, 88, 58, 14, 38);
    });
    ox(k, 70, 86, 28, '#5e5a58');
    flag(k, 30, 88, 32, RED, true);
    plant(k, 10, 98, 26, 'rice');
    plant(k, 94, 98, 26, 'rice');
  }
};

const chua: Draw = (k, v) => {
  const [w, r] = ['#c98a4a', '#9a4632'];
  if (v === 1) {
    // A village pagoda: a gate with a bell and a banyan beside the pond.
    tree(k, 82, 66, 54, 'oak');
    k.as('vietnam', () => hall(k, 38, 66, 48, 18, { open: 3 }));
    k.p('M4 98Q10 80 50 80Q90 80 96 98z', '#5fa0ac')
      .e(30, 91, 8, 2.6, '#6f9a52', 0.7)
      .e(68, 94, 8, 2.6, '#6f9a52', 0.7)
      .p('M66 91q0 -9 5 -11q5 2 5 11q-5 3 -10 0z', '#eaa6b8', 0.8);
  } else {
    k.land = 'court';
    pagoda(k, 24, 76, 26, 58, 5, w, r, GOLD);
    k.as('vietnam', () => hall(k, 72, 76, 46, 22, { open: 3, rich: 1 }));
    k.p('M4 98Q10 84 50 84Q90 84 96 98z', '#5fa0ac');
    for (const x of [26, 50, 74])
      k.p(q`M${x - 5} 95q0 -9 5 -11q5 2 5 11q-5 3 -10 0z`, '#eaa6b8', 0.8);
  }
};

const dykes: Draw = (k, v) => {
  k.land = 'river';
  k.bare = true;
  const [a, b] = k.fine ? [-80, 180] : [-6, 106];
  k.p(q`M${a} 40H${b}V72H${a}z`, WATER, k.fine ? 0 : 1).l(
    'M12 50q8 -5 16 0M60 56q8 -5 16 0M30 63q8 -5 16 0',
    WHITE,
    1.8,
  );
  if (v === 1) {
    k.p(q`M${a} 80L${a} 66H${b}V80z`, '#b98a52').p(
      q`M${a} 78H${b}V112H${a}z`,
      '#93c069',
      k.fine ? 0 : 1,
    );
    k.pole(
      range(k.fine ? 24 : 11)
        .map((i) => q`M${a + 4 + i * 11} 72V56`)
        .join(''),
      WOOD,
      2.6,
    );
    k.p('M60 98q0 -8 9 -8t9 8zM64 88l12 -4l6 6l-12 5z', '#c9a058')
      .pole('M30 98L48 74', WOOD, 2.4)
      .p('M44 78l8 -10l6 5l-7 9z', '#7a838a');
  } else {
    k.p(q`M${a} 84V58H${b}V84z`, '#a8a08c').l(
      q`M${a} 66H${b}M${a} 75H${b}`,
      '#7f7665',
      k.fine ? 0.8 : 1.6,
    );
    // A sluice with lifting gates under a tiled roof.
    k.b_(50, 88, 58, 40, STONE, 'stone');
    for (const x of [32, 50, 68])
      k.b_(x, 88, 13, 28, DARK, 'none', 0.8)
        .b_(x, 74, 12, 16, WOOD, 'plank', 0.8)
        .p(q`M${x - 6} 88h12l3 13h-18z`, '#8fc4d8', 0.7);
    k.pole('M32 58V44M50 58V44M68 58V44', WOOD, 2.4);
    sweep(k, 50, 46, 80, 13, '#9a4632', 7, GOLD);
    k.p(q`M${a} 84H20V112H${a}zM80 84H${b}V112H80z`, '#93c069', k.fine ? 0 : 1);
  }
};

// ---------------------------------------------------------------------------
// Eastern Asia

const granary: Draw = (k) => {
  // Round grain towers with straw hats and the official measuring box.
  const g = (x: number, y: number, w: number) =>
    k
      .b_(x, y, w, w * 0.92, '#dcc08a')
      .l(
        q`M${x - w / 2 + 1} ${y - w * 0.3}h${w - 2}M${x - w / 2 + 1} ${y - w * 0.62}h${w - 2}`,
        '#8a6a3a',
        2,
      )
      .t(x, y - w * 0.88, w * 1.4, w * 0.6, THATCH)
      .b_(x, y - w * 0.5, w * 0.26, w * 0.24, DARKWOOD, 'none', 0.8);
  g(20, 72, 30);
  g(80, 72, 30);
  g(50, 80, 38);
  k.p('M22 98l3 -14h20l3 14z', WOOD).p('M24 85q11 -12 22 0z', '#f0d070');
  sack(k, 72, 98, 22);
  sack(k, 88, 98, 22);
};

const maritime: Draw = (k, v) => {
  k.land = 'coast';
  if (v === 1) {
    k.as('east_asia', () => hall(k, 30, 60, 38, 18, { open: 3 }));
    water(k, 62);
    boat(k, 64, 84, 56, 'junk');
    k.b_(16, 97, 26, 9, WOOD).c(10, 84, 4.4, WHITE).c(20, 84, 4.4, WHITE);
  } else {
    k.as('east_asia', () => {
      hall(k, 44, 56, 60, 14, { open: 5, rich: 1 });
      tower(k, 92, 56, 13, 30);
    });
    k.p('M-80 54H180V62H-80z', STONE, k.fine ? 0.5 : 1);
    water(k, 62);
    boat(k, 20, 82, 40, 'junk');
    boat(k, 80, 82, 36, 'dhow');
    // Celadon and blue bowls stacked for the voyage.
    k.b_(50, 100, 56, 7, WOOD);
    for (const [x, c] of [
      [32, '#9cc4a4'],
      [44, WHITE],
      [56, '#9cc4a4'],
      [68, WHITE],
    ] as const)
      k.p(q`M${x - 6} 84h12q-1 9 -6 9t-6 -9z`, c, 0.9);
  }
};

const pharmacy: Draw = (k, v) => {
  const drawers = (x: number, y: number, w: number, rows: number, cols: number) => {
    const s = w / cols;
    k.b_(x, y, w + 4, rows * s * 0.8 + 4, DARKWOOD);
    let d = '';
    for (const r of range(rows))
      for (const c of range(cols))
        d += q`M${x - w / 2 + c * s + 1} ${y - 3 - r * s * 0.8}v${-s * 0.8 + 1.6}h${s - 2}v${s * 0.8 - 1.6}z`;
    k.p(d, '#b5793a', 0.6);
  };
  const gourd = (x: number, y: number, s: number) =>
    k
      .c(x, y - s * 0.3, s * 0.32, '#d9a24a')
      .c(x, y - s * 0.74, s * 0.2, '#d9a24a')
      .l(q`M${x - s * 0.2} ${y - s * 0.56}h${s * 0.4}`, RED, s * 0.1)
      .pole(q`M${x} ${y - s * 0.94}v${-s * 0.1}`, GREEN, 2);
  if (v === 1) {
    drawers(40, 94, 56, 4, 4);
    gourd(84, 95, 36);
    k.b_(40, 42, 66, 5, WOOD);
    sweep(k, 42, 38, 80, 18, '#4c6470', 6);
  } else {
    k.as('east_asia', () => hall(k, 50, 60, 74, 15, { open: 5, rich: 1 }));
    drawers(26, 98, 42, 3, 4);
    drawers(80, 98, 32, 3, 3);
    gourd(56, 97, 30);
  }
};

const examHall: Draw = (k, v) => {
  if (v === 1) {
    k.as('east_asia', () => hall(k, 50, 58, 62, 22, { open: 5 }));
    k.b_(50, 92, 70, 6, WOOD).pole('M20 98V92M80 98V92', WOOD, 3);
    scroll(k, 40, 86, 24, '#f5ecd2');
    k.pole('M66 86L74 64', '#c9a058', 2.4).p('M64 88l1 -8l5 2z', DARK, 0.6).b_(82, 87, 11, 5, DARK);
  } else {
    // Long rows of narrow cells below the watching tower.
    k.land = 'court';
    k.as('east_asia', () => tower(k, 50, 56, 26, 44, 1));
    for (const [y, w] of [
      [60, 84],
      [76, 98],
      [94, 114],
    ] as const) {
      k.b_(50, y, w, 11, '#efe4c8')
        .l(
          range(Math.round(w / 8))
            .map((i) => q`M${50 - w / 2 + 4 + i * 8} ${y}v-9`)
            .join(''),
          DARKWOOD,
          2.6,
        )
        .p(q`M${50 - w / 2 - 3} ${y - 9}l3 -6h${w}l3 6z`, '#4c6470');
    }
    k.p('M45 60H55L60 101H40z', '#d9c69c');
  }
};

const kokuga: Draw = (k, v) => {
  k.as('japan', () => {
    if (v === 1) {
      hall(k, 50, 72, 50, 24, { open: 3 });
      k.p('M-6 96V80H38V96zM106 96V80H62V96z', '#f0e6cf').p(
        'M-8 82l3 -6H39v6zM108 82l-3 -6H61v6z',
        '#6d5140',
      );
      k.pole('M38 98V72M62 98V72M34 74H66', WOOD, 3);
    } else {
      hall(k, 18, 64, 30, 18, { open: 2 });
      hall(k, 82, 64, 30, 18, { open: 2 });
      hall(k, 50, 58, 50, 26, { open: 4, rich: 1 });
      k.p('M20 70H80L92 100H8z', '#e6dcc0', 0.8);
      k.p('M40 90L44 72h12L60 90z', '#8a5a34', 0.8);
      flag(k, 12, 98, 34, '#6a2f5e');
      flag(k, 84, 98, 34, '#2a5a4a');
    }
  });
};

const swordsmith: Draw = (k, v) => {
  const katana = (x: number, y: number, s: number) => {
    k.p(
      q`M${x - s * 0.5} ${y}Q${x} ${y - s * 0.17} ${x + s * 0.34} ${y - s * 0.09}l${-s * 0.01} ${s * 0.07}Q${x} ${y - s * 0.09} ${x - s * 0.5} ${y}z`,
      '#e4eaed',
      0.8,
    )
      .l(q`M${x + s * 0.34} ${y - s * 0.13}v${s * 0.15}`, GOLD, 2.6)
      .pole(q`M${x + s * 0.36} ${y - s * 0.05}l${s * 0.18} ${s * 0.04}`, DARK, s * 0.05);
  };
  if (v === 1) {
    k.as('japan', () => hall(k, 34, 62, 48, 22, { open: 2 }));
    kiln(k, 80, 72, 15, '#8a7a6a', 26);
    anvil(k, 24, 97, 22);
    k.g(66, 94, 1, () => katana(0, 0, 62));
  } else {
    k.as('japan', () => hall(k, 50, 58, 72, 18, { open: 4, rich: 1 }));
    // A rack of blades and the maker's straw rope.
    k.pole('M14 99V62M86 99V62M10 98H20M80 98H90', DARKWOOD, 3.4);
    for (const y of [72, 83, 94]) katana(50, y, 74);
    k.l('M20 60q7 6 14 0q7 6 14 0q7 6 14 0q7 6 16 0', '#e0c07a', 3);
  }
};

const shoen: Draw = (k, v) => {
  k.land = 'country';
  field(
    k,
    k.fine ? -50 : -10,
    k.fine ? 150 : 110,
    v === 1 ? 62 : 56,
    100,
    '#a4cfa0',
    k.fine ? 12 : 5,
  );
  k.l(v === 1 ? 'M-10 80H110' : 'M-10 70H110M-10 86H110', '#c9a66a', 3);
  if (v === 1) {
    k.p('M22 58L36 34H60L74 58z', THATCH)
      .b_(48, 68, 40, 12, '#f0e6cf')
      .o(32, 64, 68, 9, 10, 2, 'flat')
      .l('M36 34H60', DARKWOOD, 3);
    tree(k, 88, 68, 44, 'pine');
    plant(k, 24, 97, 26, 'rice');
    plant(k, 72, 97, 26, 'rice');
  } else {
    k.as('japan', () => {
      hall(k, 42, 58, 52, 24, { open: 4, rich: 1 });
      hall(k, 88, 60, 24, 14, { open: 1 });
    });
    tree(k, 8, 64, 48, 'pine');
    ox(k, 24, 97, 26, '#5e4a3a');
    k.p('M54 97h14l-2 -12h-10z', '#d9b26a')
      .p('M74 97h14l-2 -12h-10z', '#d9b26a')
      .p('M64 85h14l-2 -10h-10z', '#d9b26a');
  }
};

const sanseong: Draw = (k, v) => {
  k.land = 'hills';
  k.bare = v > 1;
  const c = '#b3ab98';
  if (v === 1) {
    k.p('M-10 100L28 46L52 28L78 48L110 100z', '#6f8f62');
    k.p('M0 84L30 60L52 48L76 62L100 84V95L76 74L52 60L30 72L0 95z', c).l(
      'M14 78v9M30 63v7M42 56v7M64 58v7M78 66v8M90 77v9',
      '#7a7262',
      1.4,
    );
    k.as('korea', () => {
      k.b_(52, 62, 22, 14, c);
      k.o(46, 58, 62, 9, 10);
      k.b_(52, 49, 18, 6, '#efe6d0');
      sweep(k, 52, 45, 34, 11, '#56606a', 5);
    });
  } else {
    k.p('M-80 100L-40 50L10 60L50 20L92 56L140 40L180 100z', '#6f8f62', k.fine ? 0.5 : 1);
    k.p(
      'M-80 88L-40 62L10 72L30 50L50 38L72 50L92 70L140 54L180 88V98L140 66L92 82L70 62L50 50L32 62L12 84L-40 74L-80 98z',
      c,
      0.9,
    );
    k.as('korea', () => {
      k.b_(50, 42, 20, 12, '#efe6d0');
      sweep(k, 50, 32, 38, 11, '#56606a', 5);
      k.b_(50, 98, 62, 26, c, 'stone').o(40, 60, 98, 16, 19).cren(19, 81, 72, 4, c);
      hall(k, 50, 74, 38, 13, { open: 4 });
    });
    flag(k, 8, 80, 28, RED, true);
    flag(k, 84, 78, 28, '#2a5a6a', true);
  }
};

const yeok: Draw = (k, v) => {
  k.land = 'country';
  k.p('M-80 86Q50 78 180 86V96Q50 90 -80 96z', '#d9b98a', k.fine ? 0 : 0.8);
  k.as('korea', () => {
    if (v === 1) hall(k, 34, 68, 44, 18, { open: 3 });
    else {
      hall(k, 42, 64, 62, 14, { open: 5, rich: 1 });
      hall(k, 92, 64, 24, 14, { open: 1 });
    }
  });
  k.many((x, y) => horse(k, x, y, 40, '#8a5a34', RED), v === 1 ? 72 : 30, 95, [[120, 92]]);
  if (v > 1) horse(k, 78, 96, 40, '#efe6d6', '#2a5a6a');
  else {
    // The bronze disc with horses that gives the right to mounts.
    k.c(18, 88, 10, GOLD).c(18, 88, 6.4, darken(GOLD, 0.25), 0.7).l('M18 78v-7', RED, 2.4);
  }
};

const celadon: Draw = (k, v) => {
  const g = '#8fbf9f';
  const vase = (x: number, y: number, s: number) =>
    k
      .p(
        q`M${x - s * 0.12} ${y - s}h${s * 0.24}l${-s * 0.03} ${s * 0.1}Q${x + s * 0.5} ${y - s * 0.76} ${x + s * 0.26} ${y - s * 0.36}Q${x + s * 0.16} ${y - s * 0.14} ${x + s * 0.2} ${y}h${-s * 0.4}Q${x - s * 0.16} ${y - s * 0.14} ${x - s * 0.26} ${y - s * 0.36}Q${x - s * 0.5} ${y - s * 0.76} ${x - s * 0.09} ${y - s * 0.9}z`,
        g,
      )
      .l(
        q`M${x - s * 0.1} ${y - s * 0.66}q${s * 0.1} ${-s * 0.12} ${s * 0.2} 0q${-s * 0.1} ${s * 0.12} ${-s * 0.2} 0`,
        WHITE,
        s * 0.045,
      );
  k.land = 'hills';
  if (v === 1) {
    kiln(k, 32, 88, 25, '#a8785a', 42);
    vase(76, 96, 48);
  } else {
    // A long kiln of chambers climbs the slope.
    k.p('M-10 92L104 30V92z', '#7f9a62');
    for (const [i, x] of [18, 38, 58, 78].entries()) {
      const y = 82 - i * 12;
      k.dome(x, y, 13, 21, '#a8785a').o(x - 4, x + 4, y, 7, 9);
      if (i < 2) flame(k, x, y, 7);
    }
    smoke(k, 88, 28, 24);
    k.b_(52, 100, 92, 6, WOOD);
    vase(26, 94, 32);
    vase(54, 94, 36);
    vase(82, 94, 32);
  }
};

// ---------------------------------------------------------------------------
// Oceania

const ceremonialMound: Draw = (k) => {
  k.land = 'coast';
  water(k, 66, k.fine ? 8 : 34);
  land(k, 76, '#84a95c');
  k.p('M4 92L20 62H80L96 92z', '#7f9a52')
    .b_(50, 94, 98, 9, GREY, 'stone')
    .b_(50, 63, 64, 5, GREY, 'stone');
  k.p('M42 92L45 62H55L58 92z', '#c9b58a');
  k.p('M26 46Q28 30 40 28H60Q72 30 74 46Q50 52 26 46z', THATCH).pole(
    'M32 58V47M44 58V48M56 58V48M68 58V47',
    WOOD,
    2.6,
  );
  tree(k, 92, 78, 56, 'palm');
};

const canoes: Draw = (k, v) => {
  k.land = 'coast';
  const shed = (x: number, y: number, w: number) =>
    k
      .pole(q`M${x - w * 0.36} ${y}V${y - w * 0.4}M${x + w * 0.36} ${y}V${y - w * 0.4}`, WOOD, 2.4)
      .p(
        q`M${x - w * 0.56} ${y - w * 0.28}Q${x - w * 0.3} ${y - w * 0.7} ${x} ${y - w * 0.86}Q${x + w * 0.3} ${y - w * 0.7} ${x + w * 0.56} ${y - w * 0.28}Q${x} ${y - w * 0.4} ${x - w * 0.56} ${y - w * 0.28}z`,
        THATCH,
      );
  const hull = (x: number, y: number, s: number) =>
    k
      .p(
        q`M${x - s / 2} ${y - s * 0.22}Q${x} ${y - s * 0.02} ${x + s / 2} ${y - s * 0.22}Q${x + s * 0.3} ${y + s * 0.02} ${x} ${y + s * 0.02}T${x - s / 2} ${y - s * 0.22}z`,
        '#8a5230',
      )
      .l(
        q`M${x - s * 0.24} ${y - s * 0.05}l${s * 0.08} ${-s * 0.03}l${s * 0.08} ${s * 0.03}l${s * 0.08} ${-s * 0.03}l${s * 0.08} ${s * 0.03}l${s * 0.08} ${-s * 0.03}l${s * 0.08} ${s * 0.03}`,
        WHITE,
        s * 0.02,
      );
  if (v === 1) {
    water(k, 84);
    k.p('M-80 74H180V86H-80z', '#e0cc98', k.fine ? 0 : 1);
    shed(50, 78, 62);
    hull(50, 82, 60);
  } else {
    shed(18, 62, 40);
    shed(82, 62, 40);
    for (const x of [18, 82]) hull(x, 65, 30);
    water(k, 70);
    boat(k, 50, 94, 62, 'voyaging_canoe');
  }
};

const tapa: Draw = (k, v) => {
  const cloth = (x: number, y: number, w: number, h: number, c: string) => {
    k.p(q`M${x - w / 2} ${y}h${w}v${h}h${-w}z`, '#ecd9ac');
    const m = Math.max(2, Math.round(w / 12));
    const s = w / m;
    let d = '';
    for (const i of range(m))
      for (const j of range(Math.round(h / s)))
        d +=
          (i + j) % 2
            ? q`M${x - w / 2 + i * s} ${y + j * s}h${s}v${s}z`
            : q`M${x - w / 2 + (i + 0.5) * s} ${y + (j + 0.2) * s}l${s * 0.3} ${s * 0.3}l${-s * 0.3} ${s * 0.3}l${-s * 0.3} ${-s * 0.3}z`;
    k.p(d, c, 0);
  };
  if (v === 1) {
    k.as('polynesia', () => hall(k, 50, 56, 50, 20, { open: 2 }));
    cloth(40, 64, 58, 30, '#7a3f22');
    // The beating board and grooved mallet.
    k.p('M72 96h26v-6h-26z', WOOD)
      .pole('M80 86L94 68', WOOD, 3)
      .p('M88 74l8 -12l6 4l-8 12z', '#7a4a2a');
  } else {
    k.as('polynesia', () => {
      hall(k, 24, 54, 34, 18, { open: 2 });
      hall(k, 76, 54, 34, 18, { open: 2 });
    });
    k.pole('M4 98V58M50 98V58M96 98V58M2 60H98', WOOD, 2.6);
    cloth(27, 60, 38, 32, '#7a3f22');
    cloth(73, 60, 38, 32, '#a85a2c');
  }
};

const marae: Draw = (k, v) => {
  k.land = 'coast';
  const c = '#77736a';
  const slab = (x: number, y: number, h: number) =>
    k.p(
      q`M${x - 5} ${y}V${y - h * 0.8}Q${x} ${y - h * 1.1} ${x + 5} ${y - h * 0.8}V${y}z`,
      lighten(c, 0.14),
    );
  if (v === 1) {
    tree(k, 86, 74, 58, 'palm');
    k.p('M8 72H92L104 98H-4z', '#b7ab8c').l(
      'M4 80H96M0 89H100M30 72L24 98M50 72V98M70 72L76 98',
      '#8f8468',
      k.fine ? 0.7 : 1.5,
    );
    k.b_(50, 72, 70, 9, c, 'stone');
    for (const x of [28, 50, 72]) slab(x, 64, x === 50 ? 26 : 20);
  } else {
    // A raised altar table, a drum and tall carved boards. [U]
    k.b_(50, 76, 104, 11, c, 'stone').b_(50, 65, 76, 9, lighten(c, 0.08), 'stone');
    for (const x of [18, 34, 66, 82])
      k.p(q`M${x - 4} 57V32l4 -8l4 8V57z`, '#9a5f34').l(q`M${x} 52V34M${x - 3} 42h6`, WHITE, 1.4);
    k.pole('M42 58V42M58 58V42M38 42H62', WOOD, 3)
      .c(50, 37, 4, GREEN, 0.8)
      .c(44, 38, 3, '#e8b54a', 0.8)
      .c(56, 38, 3, '#e8b54a', 0.8);
    k.b_(50, 98, 18, 18, '#8a5230').e(50, 80, 9, 3, '#f0e0b8');
    slab(18, 98, 20);
    slab(82, 98, 20);
  }
};

// ---------------------------------------------------------------------------
// The Americas

const ballcourt: Draw = (k) => {
  const c = '#e2d5b2';
  k.land = 'court';
  k.b_(50, 52, 30, 12, c).o(40, 60, 52, 6, 9, 2, 'flat').b_(50, 41, 36, 6, RED);
  k.p('M34 58H66L84 100H16z', '#d2b57c').l('M50 58V100', WHITE, 2);
  k.p('M-20 100V44H20L34 58L16 100z', c)
    .p('M120 100V44H80L66 58L84 100z', darken(c, 0.12))
    .l('M-20 56H28M-20 72H24M120 56H72M120 72H76', darken(c, 0.35), k.fine ? 0.8 : 1.6);
  for (const x of [25, 75])
    k.l(q`M${x} 56a6 6 0 1 0 .1 0z`, INKY, k.fine ? 5 : 6.4).l(
      q`M${x} 56a6 6 0 1 0 .1 0z`,
      STONE,
      3.4,
    );
  k.c(54, 86, 8, '#5a3f34').c(52, 83, 2, '#8a6a5a', 0);
};
const INKY = '#2a1a12';

const terraces: Draw = (k) => {
  k.land = 'hills';
  mount(k, 74, 50, 80, 44, '#8d97a2', true);
  for (const i of range(5)) {
    const y = 40 + i * 12;
    k.p(
      q`M-80 ${y + 10}Q20 ${y - 8 + i} 50 ${y}T180 ${y - 8}V112H-80z`,
      i % 2 ? '#b9b552' : '#7fae52',
      k.fine ? 0.5 : 0.8,
    ).l(q`M-80 ${y + 12}Q20 ${y - 6 + i} 50 ${y + 2}T180 ${y - 6}`, '#a39682', k.fine ? 2.6 : 4.4);
  }
  k.pole('M60 96L52 82L64 70L56 58L66 46', '#d9c69c', 2.4);
  k.as('andes', () => hall(k, 24, 50, 24, 10, { open: 1 }));
  llama(k, 84, 97, 28);
};

const popolNaj: Draw = (k, v) => {
  const mat = (x: number, y: number, w: number, h: number) => {
    // The woven mat, sign of council.
    k.b_(x, y, w, h, '#e8c878');
    let d = '';
    for (let i = 0; i < w - 5; i += 9)
      d += q`M${x - w / 2 + 2 + i} ${y - 1}l7 ${-h + 2}M${x - w / 2 + 9 + i} ${y - 1}l-7 ${-h + 2}`;
    k.l(d, '#a86a2c', k.fine ? 1.2 : 2.4);
  };
  const c = '#e6d8b6';
  if (v === 1) {
    tiers(k, 50, 92, 90, 14, 2, c, 0.84);
    k.b_(50, 78, 64, 22, c).o(22, 78, 78, 10, 17, 3, 'flat');
    mat(50, 57, 64, 12);
    k.p('M14 47L30 24H70L86 47z', THATCH);
  } else {
    k.land = 'court';
    tiers(k, 50, 96, 106, 28, 3, c, 0.78);
    stair(k, 50, 98, 26, 30, c);
    k.b_(50, 69, 78, 20, c).o(13, 87, 69, 9, 15, 5, 'flat');
    mat(50, 50, 82, 15);
    k.b_(50, 36, 86, 4, c);
    for (const x of [18, 34, 50, 66, 82])
      k.p(q`M${x - 5} 33v-9l5 -6l5 6v9z`, x === 50 ? GOLD : '#c4553c', 0.8);
  }
};

const saltBeds: Draw = (k, v) => {
  k.land = 'coast';
  water(k, 48, k.fine ? 14 : 14);
  k.p('M-80 60H180V112H-80z', '#d9bf8a', k.fine ? 0 : 1);
  const pan = (x: number, y: number, w: number, c: string) =>
    k.p(q`M${x - w * 0.42} ${y - w * 0.3}h${w * 0.84}l${w * 0.12} ${w * 0.3}h${-w * 1.08}z`, c);
  const cone = (x: number, y: number, s: number) => k.t(x, y, s, s * 0.9, '#f6f4ee');
  if (v === 1) {
    pan(26, 80, 38, '#bfe0e4');
    pan(74, 80, 38, '#e6eef0');
    pan(26, 98, 44, '#e6eef0');
    pan(76, 98, 44, '#bfe0e4');
    cone(50, 88, 26);
  } else {
    for (const [x, y, w] of [
      [14, 72, 26],
      [42, 72, 26],
      [70, 72, 26],
      [97, 72, 26],
      [10, 84, 30],
      [90, 84, 30],
    ] as const)
      pan(x, y, w, (x + y) % 4 < 2 ? '#bfe0e4' : '#e6eef0');
    k.b_(84, 62, 30, 10, '#caa06a', 'plank').p('M66 53L76 38H92L102 53z', THATCH);
    cone(30, 98, 34);
    cone(56, 98, 40);
    k.p('M72 98h22l-2 -14h-18z', '#c9a058').p('M74 85q9 -9 18 0z', '#f6f4ee');
  }
};

const sacbe: Draw = (k, v) => {
  k.land = 'woods';
  k.p('M-80 54H180V112H-80z', '#5f8a48', k.fine ? 0 : 1);
  for (const [x, y, h] of [
    [8, 62, 40],
    [24, 58, 34],
    [78, 58, 34],
    [94, 62, 40],
  ] as const)
    tree(k, x, y, h);
  k.p('M45 48H55L92 101H8z', '#f6f1e2').p(
    'M45 48L8 101H-2L42 50zM55 48L92 101H102L58 50z',
    '#c9bd9c',
    0.8,
  );
  if (v === 1) {
    k.b_(50, 50, 20, 8, '#e6d8b6').t(50, 43, 26, 11, THATCH);
    k.pole('M40 78h26M44 78v8M62 78v8', WOOD, 1.8);
  } else {
    // A stone arch where the road enters the town, and a farther pyramid.
    tiers(k, 50, 50, 40, 24, 4, '#e6d8b6', 0.4);
    k.b_(50, 27, 12, 7, RED);
    k.p('M20 90V46H80V90H66V68L50 54L34 68V90z', '#e6d8b6')
      .b_(50, 47, 66, 5, '#c4553c')
      .l('M26 56h10M64 56h10M26 62h6M68 62h6', '#2f8f8a', 2.4);
  }
};

const chinampa: Draw = (k, v) => {
  k.land = 'coast';
  k.bare = true;
  k.folk = 0;
  water(k, 44, 68, '#4f9fb0');
  const plot = (x: number, y: number, w: number, h: number, c: string) => {
    k.p(q`M${x - w / 2} ${y}h${w}v${h}h${-w}z`, '#7a5636')
      .p(q`M${x - w / 2} ${y - 3}h${w}v${h - 3}h${-w}z`, c)
      .l(q`M${x - w / 2 + 3} ${y + h * 0.3}h${w - 6}`, darken(c, 0.3), 1.6);
  };
  if (v === 1) {
    plot(24, 60, 40, 14, '#7fb552');
    plot(78, 60, 40, 14, '#a4b84a');
    plot(24, 86, 44, 16, '#a4b84a');
    for (const x of [10, 24, 38]) plant(k, x, 88, 30, 'maize');
    tree(k, 94, 60, 40, 'cypress', '#6f9a52');
    k.p('M52 84Q74 92 96 84Q90 95 74 95T52 84z', '#8a5230')
      .c(68, 84, 4, RED, 0.8)
      .c(76, 84, 4, GOLD, 0.8)
      .c(83, 85, 3.6, GREEN, 0.8);
  } else {
    mount(k, 24, 46, 60, 34, '#8f9ab0', true);
    mount(k, 74, 46, 60, 28, '#9aa4b4', true);
    // The long dyke parts sweet water from salt.
    k.p('M-80 46H180V56H-80z', '#b3a68c', k.fine ? 0.6 : 1)
      .l('M-80 51H180', '#7f7462', 1.4)
      .b_(50, 58, 16, 14, '#b3a68c')
      .o(44, 56, 58, 8, 9, 1, 'flat', '#3a6a88');
    for (const [x, y] of [
      [16, 66],
      [50, 66],
      [84, 66],
      [16, 84],
      [50, 84],
      [84, 84],
    ] as const)
      plot(x, y, 28, 12, (x + y) % 8 ? '#7fb552' : '#b9b84a');
    for (const x of [2, 32, 66, 99]) tree(k, x, 80, 28, 'cypress', '#6f9a52');
  }
};

const telpochcalli: Draw = (k, v) => {
  const obsidian = (x: number, y: number, s: number, lean: number) =>
    k
      .pole(q`M${x} ${y}L${x + lean * 0.4} ${y - s * 0.4}`, WOOD, 3)
      .p(
        q`M${x + lean * 0.4 - 4} ${y - s * 0.38}L${x + lean - 5} ${y - s}h9L${x + lean * 0.4 + 4} ${y - s * 0.38}z`,
        '#b5793a',
      )
      .l(
        q`M${x + lean * 0.4 - 5} ${y - s * 0.42}L${x + lean - 6} ${y - s}M${x + lean * 0.4 + 5} ${y - s * 0.42}L${x + lean + 5} ${y - s}`,
        '#2f3a40',
        2.6,
      );
  const feather = (x: number, y: number, r: number, c: string) =>
    k
      .p(
        q`M${x - r * 0.8} ${y}l${r * 0.2} ${r * 1.5}l${r * 0.3} ${-r * 0.4}l${r * 0.3} ${r * 0.6}l${r * 0.3} ${-r * 0.6}l${r * 0.3} ${r * 0.4}l${r * 0.2} ${-r * 1.5}z`,
        '#3f8f5a',
        0.8,
      )
      .c(x, y, r, c)
      .c(x, y, r * 0.5, GOLD, 0.7);
  k.as('mesoamerica', () => {
    if (v === 1) hall(k, 50, 66, 54, 26, { open: 2 });
    else {
      hall(k, 20, 64, 36, 22, { open: 2 });
      hall(k, 80, 64, 36, 22, { open: 2 });
      hall(k, 50, 60, 36, 30, { open: 2, rich: 1 });
    }
  });
  if (v === 1) {
    feather(34, 82, 11, '#2f8f9d');
    obsidian(58, 98, 32, 16);
  } else {
    k.p('M14 70H86L98 100H2z', '#d9c493', 0.8);
    feather(20, 82, 9, '#2f8f9d');
    feather(50, 82, 9, RED);
    feather(80, 82, 9, '#e8b54a');
    obsidian(30, 99, 24, 10);
    obsidian(62, 99, 24, 10);
  }
};

const artisans: Draw = (k, v) => {
  // Feather work, turquoise mosaic and fine clay.
  const fan = (x: number, y: number, s: number) => {
    for (const [dx, c] of [
      [-0.6, '#3f8f5a'],
      [-0.32, '#2f8f9d'],
      [0, RED],
      [0.32, '#2f8f9d'],
      [0.6, '#3f8f5a'],
    ] as const)
      k.p(
        q`M${x} ${y}Q${x + dx * s - s * 0.16} ${y - s * 0.6} ${x + dx * s} ${y - s * (1 - Math.abs(dx) * 0.4)}Q${x + dx * s + s * 0.16} ${y - s * 0.6} ${x} ${y}z`,
        c,
        0.8,
      );
    k.c(x, y, s * 0.14, GOLD);
  };
  if (v === 1) {
    k.as('mesoamerica', () => hall(k, 34, 60, 48, 20, { open: 2 }));
    fan(72, 78, 40);
    k.pole('M72 82V98', WOOD, 2.6);
    jar(k, 28, 97, 30, '#c4643f', GOLD);
  } else {
    k.as('mesoamerica', () => {
      hall(k, 26, 54, 44, 20, { open: 2, rich: 1 });
      hall(k, 76, 54, 44, 20, { open: 2, rich: 1 });
    });
    k.b_(50, 99, 100, 11, WOOD, 'plank');
    fan(22, 86, 28);
    // A turquoise disc on the bench.
    k.c(52, 76, 12, '#3fb0a8')
      .c(52, 76, 6, GOLD, 0.7)
      .l('M52 64v5M52 83v5M40 76h5M59 76h5', '#1f6f6a', 2);
    jar(k, 78, 88, 26, '#c4643f', GOLD);
    jar(k, 93, 88, 20, '#e6d0a0', RED);
  }
};

const llamas: Draw = (k, v) => {
  k.land = 'hills';
  mount(k, 66, 66, 100, 48, '#8d97a2', true);
  land(k, 64, '#b9ad62');
  if (v === 1) {
    llama(k, 36, 92, 56);
    k.many((x, y) => llama(k, x, y, 38, '#a8764a'), 78, 86, [
      [10, 80],
      [100, 82],
    ]);
  } else {
    // Stone corrals and laden beasts on the road.
    k.p('M2 72Q4 60 22 60Q42 60 44 72Q42 80 22 80Q4 80 2 72z', '#a3978a').e(
      23,
      71,
      15,
      6,
      '#c9b57a',
      0.8,
    );
    llama(k, 22, 74, 20);
    k.as('andes', () => hall(k, 80, 68, 30, 12, { open: 1 }));
    k.p('M-80 86Q50 80 180 86V98Q50 94 -80 98z', '#dcc79a', k.fine ? 0 : 0.8);
    for (const [x, c, l] of [
      [20, '#efe5d2', RED],
      [50, '#a8764a', '#6a3f74'],
      [80, '#efe5d2', '#2a6a6a'],
    ] as const)
      llama(k, x, 97, 36, c, l);
  }
};

const qullqa: Draw = (k, v) => {
  k.land = 'hills';
  const store = (x: number, y: number, w: number) =>
    k
      .b_(x, y, w, w * 0.62, '#b3a68f', 'stone')
      .b_(x, y - w * 0.12, w * 0.26, w * 0.3, DARK, 'none', 0.6)
      .t(x, y - w * 0.58, w * 1.3, w * 0.6, THATCH);
  if (v === 1) {
    store(28, 78, 34);
    store(72, 78, 34);
    k.p('M34 98h18l-2 -12h-14z', '#c9a058').p('M36 87q7 -8 14 0z', '#f0c24a');
    k.c(64, 95, 4, '#a8784a').c(72, 95, 4, '#8a5a7a').c(68, 88, 4, '#a8784a');
  } else {
    k.p('M-80 100L-30 74L20 48L70 22L110 30L180 72V112H-80z', '#a8a062', k.fine ? 0 : 1);
    for (const [y, x0, m] of [
      [44, 50, 4],
      [66, 14, 6],
      [90, 2, 6],
    ] as const)
      for (const i of range(m)) store(x0 + i * 18, y, 15);
  }
};

const greatHouse: Draw = (k, v) => {
  const c = '#c98f5f';
  k.land = 'dry';
  const block = (x: number, y: number, w: number, h: number) => {
    k.b_(x, y, w, h, c, 'stone').o(
      x - w * 0.46,
      x + w * 0.46,
      y - h * 0.4,
      4,
      5.4,
      Math.max(2, Math.round(w / 12)),
      'flat',
    );
    k.l(
      range(Math.round(w / 9))
        .map((i) => q`M${x - w / 2 + 5 + i * 9} ${y - h + 4}h.1`)
        .join(''),
      WOOD,
      3,
    );
  };
  k.p('M-20 56L-10 30H26L34 20H70L78 34H112L124 56z', '#c4744a', 0.8);
  if (v === 1) {
    block(50, 84, 86, 20);
    block(38, 65, 58, 17);
    block(28, 49, 34, 15);
    k.pole('M78 92L70 62M86 92L78 62M76 84h8M74 74h8', WOOD, 2.2);
  } else {
    // Curved rows of rooms round a plaza with sunken round chambers.
    k.p('M-4 92Q-8 34 50 32Q108 34 104 92z', c).l(
      'M6 70Q8 48 50 46Q92 48 94 70',
      darken(c, 0.35),
      k.fine ? 1 : 2,
    );
    k.o(14, 86, 45, 4, 5.4, 6, 'flat').o(4, 26, 62, 4, 6, 2, 'flat').o(74, 96, 62, 4, 6, 2, 'flat');
    k.p('M14 92Q14 60 50 60Q86 60 86 92z', '#e3bd8a').p('M-4 92H104V99H-4z', c);
    for (const [x, y, r] of [
      [34, 80, 13],
      [66, 80, 13],
      [50, 68, 8],
    ] as const)
      k.e(x, y, r, r * 0.42, STONE).e(x, y + 1, r * 0.74, r * 0.27, darken(c, 0.55), 0.7);
  }
};

const darkEarth: Draw = (k, v) => {
  k.land = 'woods';
  const mound = (x: number, y: number, w: number) => {
    k.p(
      q`M${x - w / 2} ${y}Q${x - w * 0.34} ${y - w * 0.36} ${x} ${y - w * 0.38}Q${x + w * 0.34} ${y - w * 0.36} ${x + w / 2} ${y}z`,
      '#5a4030',
    );
    k.pole(
      q`M${x} ${y - w * 0.36}V${y - w * 0.94}M${x} ${y - w * 0.6}l${-w * 0.26} ${-w * 0.18}M${x} ${y - w * 0.7}l${w * 0.26} ${-w * 0.16}`,
      '#8a6a3a',
      w * 0.05,
    );
    for (const [dx, dy] of [
      [-0.28, 0.84],
      [0.28, 0.92],
      [0, 1.04],
    ] as const)
      k.p(
        q`M${x + dx * w} ${y - dy * w + w * 0.12}l${-w * 0.2} ${-w * 0.02}l${w * 0.12} ${-w * 0.08}l${-w * 0.02} ${-w * 0.14}l${w * 0.1} ${w * 0.09}l${w * 0.1} ${-w * 0.09}l${-w * 0.02} ${w * 0.14}l${w * 0.12} ${w * 0.08}z`,
        '#5b9a48',
        0.8,
      );
  };
  if (v === 1) {
    mound(28, 88, 44);
    mound(74, 92, 42);
  } else {
    // The black soil shows in the cut bank, orchards and fields above.
    tree(k, 12, 58, 46, 'palm');
    tree(k, 90, 58, 50, 'oak');
    k.p('M34 56Q36 34 52 30Q68 34 70 56z', '#c9a058').o(46, 58, 56, 8, 13);
    k.p('M-80 58H180V84H-80z', '#4a3428', k.fine ? 0 : 1).l('M-80 58H180', '#6fa04a', 5);
    for (const x of k.fine ? [-40, -10, 20, 50, 80, 110, 140] : [16, 50, 84])
      k.p(q`M${x - 3} 64q-7 9 0 15q8 -5 6 -15z`, '#e6d0a0', 0.8).l(q`M${x} 62v-9`, '#6fa04a', 2.4);
    k.p('M-80 84H180V112H-80z', '#c08a55', k.fine ? 0 : 1).p(
      'M30 90l8 -2l4 4l-7 3zM58 92l10 1l-3 5l-8 -2z',
      BRICK,
      0.7,
    );
  }
};

export const UNIQUE_EAST: Record<string, Draw> = {
  steppe_ordu: ordu,
  sahelian_market_town: sahelTown,
  nile_rock_church: rockChurch,
  swahili_stone_town: stoneTown,
  south_asia_temple_tank: templeTank,
  east_asia_granary: granary,
  southeast_asia_baray: baray,
  mesoamerica_ballcourt: ballcourt,
  andes_terraces: terraces,
  oceania_ceremonial_mound: ceremonialMound,
  mande_numu_smiths_workshop: smiths,
  mande_kafu_council_hall: kafu,
  central_sudanic_caravan_hall: saltCaravan,
  central_sudanic_horse_pastures: quilted,
  maya_popol_naj: popolNaj,
  maya_coastal_salt_works: saltBeds,
  central_mexican_chinampa_dyke: chinampa,
  central_mexican_telpochcalli_school: telpochcalli,
  andes_llama_caravan_pastures: llamas,
  andes_qullqa_granary: qullqa,
  polynesian_canoe_harbour: canoes,
  polynesian_tapa_workshop: tapa,
  chinese_maritime_trade_harbour: maritime,
  chinese_huimin_pharmacy: pharmacy,
  japanese_kokuga_hall: kokuga,
  japanese_swordsmith_workshop: swordsmith,
  korean_sanseong_fortress: sanseong,
  korean_post_station: yeok,
  mongolic_herding_pastures: herdOffice,
  mongolic_nabo_camp: nabo,
  mainland_sea_arogyasala_hall: arogya,
  mainland_sea_vahnigrha_rest_house: fireHouse,
  malay_javanese_subak_terraces: subak,
  malay_javanese_pepper_gardens: pepper,
  vietic_don_dien_fields: in_('vietnam', donDien),
  vietic_pagoda_temple: chua,
  north_indian_weavers_workshop: weavers,
  north_indian_river_ghat: ghat,
  dravidian_temple_treasury: treasury,
  dravidian_ghatika_school: ghatika,
  north_indian_stepwell: stepwell,
  dravidian_merchant_guild_hall: guildHall,
  chinese_examination_hall: examHall,
  japanese_shoen_estate: shoen,
  korean_celadon_kiln: celadon,
  tibetan_gompa: gompa,
  mainland_sea_temple_mountain: templeMountain,
  vietic_dyke_works: dykes,
  malay_javanese_entrepot: entrepot,
  maya_sacbe: sacbe,
  central_mexican_artisans_quarter: artisans,
  north_american_great_house: greatHouse,
  caribbean_amazonian_dark_earth: darkEarth,
  polynesian_marae: marae,
  songhai_river_harbour: songhai,
  yoruba_bead_workshop: beads,
  turkic_steppe_seasonal_pastures: seasons,
  mongolic_dual_chancellery: dualCourt,
  mande_gold_market: goldMarket,
  central_sudanic_birni_walls: birni,
  nubian_saqiya_fields: saqiya,
  ethiopian_amba_stronghold: amba,
  swahili_dhow_harbour: dhowHarbour,
  southern_bantu_hill_enclosure: enclosure,
};
