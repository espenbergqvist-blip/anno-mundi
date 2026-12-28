/**
 * The landmark every realm may raise and the great foundation of every faith. Each has a drawing
 * of its own; where a wonder of the same name has a card of its own (packages/ui/src/monuments)
 * the view here is another one: a gate, a corner, a court or the work that went on inside.
 */
import type { Draw } from './chains.ts';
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
import { hall, lotus, stair, sweep } from './halls.ts';
import {
  banner,
  boat,
  book,
  chest,
  flame,
  horse,
  jar,
  mount,
  rock,
  tiers,
  tree,
  water,
} from './things.ts';
import {
  georgianChurch,
  in_,
  mandapa,
  pagoda,
  shikhara,
  steeple,
  stupa,
  vimana,
} from './worship.ts';
import { cross } from './things.ts';

const court = (k: K, c = '#dfcfa8'): K => k.p('M12 72H88L104 100H-4z', c, 0.7);

const england: Draw = (k) => {
  // A long church with a tower over the crossing, and the cloister garth before it.
  const w = '#e2d8bf';
  k.b_(50, 70, 92, 24, w, 'stone').o(6, 94, 66, 6, 15, 7, 'point').roof(50, 47, 98, 10, LEAD, 0.94);
  k.b_(56, 48, 20, 32, w, 'stone').o(48, 64, 40, 5, 14, 2, 'point').cren(45, 67, 16, 4, w);
  k.p('M10 74H90L98 96H2z', w).p('M22 79H78L83 91H17z', '#7fae5a');
  tree(k, 50, 91, 18, 'cypress');
};

const france: Draw = (k) => {
  // One tall northern spire beside a lower southern tower.
  const w = '#eadfc2';
  k.b_(50, Y, 56, 42, w, 'stone').cren(22, 78, Y - 42, 4, w);
  k.o(24, 76, Y, 11, 22, 3).c(50, 52, 8, '#4f74b0').c(50, 52, 3, GOLD, 0.6);
  steeple(k, 29, 45, 18, 14, w, LEAD, 22);
  k.b_(71, 43, 18, 14, w, 'stone').o(63, 79, 41, 5, 9, 2).cren(61, 81, 29, 4, w);
  banner(k, 92, 92, 44, '#b03a2e', GOLD);
};

const empire: Draw = (k) => {
  // A Romanesque church with an apse at both ends and round towers.
  const w = '#d9a888';
  k.b_(50, Y, 70, 26, w, 'stone')
    .roof(50, Y - 25, 74, 12, LEAD, 0.92)
    .o(20, 80, Y - 8, 6, 13, 5);
  k.p(q`M4 ${Y}V${Y - 20}q12 -8 14 0V${Y}zM96 ${Y}V${Y - 20}q-12 -8 -14 0V${Y}z`, lighten(w, 0.1));
  for (const x of [18, 82]) {
    k.b_(x, Y, 11, 48, w, 'stone')
      .o(x - 5, x + 5, 48, 3.6, 8, 2)
      .dome(x, 37, 7.5, 16, LEAD, 'cone');
  }
  k.b_(50, 49, 26, 15, w)
    .o(38, 62, 47, 5, 9, 3)
    .dome(50, 35, 16, 20, LEAD, 'cone')
    .c(50, 13, 2.6, GOLD, 0.7);
};

const denmark: Draw = (k) => {
  // The ring seen from above: four gates and four houses round a cross of streets.
  k.bare = true;
  k.land = 'country';
  k.e(50, 62, 50, 31, '#6f9150').e(50, 60, 42, 25, WOOD).e(50, 61, 37, 21, '#cdb67e', 0.8);
  k.l('M50 38V84M12 61H88', '#8f7142', k.fine ? 3 : 5);
  for (const [x, y] of [
    [33, 54],
    [67, 54],
    [32, 74],
    [68, 74],
  ] as const)
    k.p(q`M${x - 12} ${y}q-1 -10 3 -11q9 -4 18 0q4 1 3 11q-12 3 -24 0z`, '#5b5c44');
  for (const [x, y] of [
    [50, 36],
    [50, 90],
    [5, 64],
    [95, 64],
  ] as const)
    k.b_(x, y, 10, 11, darken(WOOD, 0.2)).t(x, y - 10, 15, 7, '#7a5a3a');
};

const venice: Draw = (k) => {
  // Two brick towers guard the water gate; a galley comes out between them.
  const b = '#b9694a';
  k.land = 'coast';
  k.b_(50, 74, 112, 22, b, 'brick').cren(-6, 106, 52, 5, b, 'pt');
  k.o(35, 65, 74, 26, 20, 1, 'round', '#3a5f78');
  for (const x of [22, 78])
    k.b_(x, 76, 20, 54, b, 'brick')
      .cren(x - 11, x + 11, 22, 5, b, 'pt')
      .o(x - 8, x + 8, 48, 6, 12)
      .b_(x, 58, 12, 8, WHITE);
  water(k, 74);
  boat(k, 50, 91, 50, 'galley');
};

const byzantium: Draw = (k) => {
  // Domed workshops, purple silk on the beam and gold on the bench.
  const w = '#e3c6a4';
  k.b_(50, 66, 88, 28, w, 'band');
  for (const x of [20, 50, 80])
    k.dome(x, 39, x === 50 ? 15 : 11, x === 50 ? 16 : 11, x === 50 ? GOLD : LEAD).o(
      x - 7,
      x + 7,
      66,
      11,
      19,
    );
  k.pole('M10 96V68M62 96V68M8 70H64', WOOD, 3);
  k.p('M14 71H58V92Q36 97 14 92z', '#7a2458');
  for (const x of [24, 36, 48]) k.c(x, 82, 4, GOLD, 0.5);
  chest(k, 82, 96, 24);
};

const bulgaria: Draw = (k) => {
  // A brick church with an open upper gallery between two towers, over the lake.
  const b = '#cf9a72';
  k.land = 'coast';
  water(k, 80);
  k.p('M-80 84Q50 70 180 84V88H-80z', '#7f9a52', 0);
  k.b_(50, 80, 64, 34, b, 'band').o(20, 80, 79, 9, 15, 4).o(20, 80, 59, 7, 9, 5);
  k.b_(50, 47, 72, 4, BRICK);
  for (const x of [22, 78]) {
    k.b_(x, 80, 16, 44, b, 'band')
      .o(x - 6, x + 6, 50, 4, 9, 2)
      .dome(x, 37, 9, 10, LEAD);
    cross(k, x, 27, 9);
  }
  k.b_(50, 45, 20, 8, b).dome(50, 38, 13, 14, LEAD);
  cross(k, 50, 24, 11);
};

const rus: Draw = (k) => {
  // The first stone church among log houses, with many low helmets of lead.
  const w = '#ead6b8';
  k.b_(52, Y, 72, 32, w, 'band').o(20, 84, Y, 9, 19, 4);
  k.b_(52, Y - 31, 50, 12, w, 'band');
  for (const [x, y, r] of [
    [22, 52, 8],
    [82, 52, 8],
    [36, 41, 8],
    [68, 41, 8],
    [52, 38, 13],
  ] as const) {
    k.b_(x, y, r * 1.5, r * 0.9, w).dome(
      x,
      y - r * 0.8,
      r,
      r * 1.05,
      x === 52 ? GOLD : LEAD,
      'tall',
    );
    cross(k, x, y - r * 1.8, 7);
  }
  k.as('slavic', () => hall(k, 10, 95, 26, 12, { open: 1 }));
};

const hungary: Draw = (k) => {
  // Four corner towers and the crown of the realm.
  const w = '#ddd0b2';
  k.b_(50, Y, 62, 26, w, 'stone')
    .o(28, 72, Y, 9, 18, 3)
    .roof(50, Y - 25, 68, 10, '#8a4a3a', 0.86);
  for (const [x, h] of [
    [14, 50],
    [86, 50],
    [30, 56],
    [70, 56],
  ] as const)
    k.b_(x, Y, 13, h, w, 'stone')
      .o(x - 5, x + 5, Y - h + 14, 4, 8, 2)
      .t(x, Y - h + 1, 17, 14, '#8a4a3a');
  k.p('M36 40V26l6 6l8 -10l8 10l6 -6V40z', GOLD)
    .c(42, 36, 2, RED, 0)
    .c(50, 35, 2.4, BLUE, 0)
    .c(58, 36, 2, RED, 0);
  cross(k, 50, 22, 9);
};

const georgia: Draw = (k) => {
  k.land = 'hills';
  k.p('M-14 100Q10 72 50 72Q90 72 114 100z', '#7f9650');
  k.g(6, 4, 0.88, () => georgianChurch(k, 3, '#ead3a6', '#5f8a6c'));
};

const leon: Draw = (k) => {
  // Low painted vaults on short pillars over the kings' plain tombs.
  const w = '#e9d6ae';
  k.land = 'court';
  k.b_(50, Y + 4, 100, 66, w, 'stone');
  for (const x of [20, 50, 80]) {
    k.p(openPath(x, Y + 4, 25, 46, 'round'), '#5a4236', 0.8);
    k.p(q`M${x - 12} 54A12 12 0 0 1 ${x + 12} 54z`, WHITE, 0.6)
      .l(q`M${x - 7} 52a7 7 0 0 1 14 0`, RED, 2)
      .c(x, 48, 2.2, BLUE, 0);
    k.p(q`M${x - 9} 88v-11l3 -5h12l3 5v11z`, STONE);
  }
  k.b_(50, 22, 108, 6, '#bd6542');
  k.pole('M35 88V58M65 88V58', lighten(w, 0.3), 3);
};

const cordoba: Draw = (k) => {
  // Within the new bays: arches over arches of red and white.
  k.bare = false;
  k.land = 'court';
  k.b_(50, 88, 104, 78, '#ecdcb6').cren(-2, 102, 10, 6, '#ecdcb6', 'pt');
  k.b_(50, 88, 96, 66, '#6a4a3a');
  const ring = (x: number, y: number, r: number) => {
    k.l(q`M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}`, WHITE, 5.6);
    k.out += `<path d="${q`M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}`}" fill="none" stroke="${RED}" stroke-width="5.6" stroke-dasharray="4 4" stroke-linecap="butt"/>`;
  };
  for (const x of [18, 50, 82]) {
    ring(x, 38, 13);
    ring(x, 56, 13);
  }
  k.pole('M4 88V38M34 88V38M66 88V38M96 88V38', '#e6d8ba', 3.6);
  k.c(50, 72, 4, '#ffd76a', 0.7).l('M50 58V68', GOLD, 1.2);
};

const fatimids: Draw = (k) => {
  hall(k, 50, 62, 78, 26, { open: 5, rich: 1 });
  book(k, 32, 96, 30, '#3f7f5c');
  // A brass globe of the stars.
  k.c(74, 78, 13, GOLD)
    .e(74, 78, 13, 4.6, 'none')
    .l('M65 69Q74 78 65 87M83 69Q74 78 83 87', darken(GOLD, 0.45), k.fine ? 0.7 : 1.6)
    .pole('M74 91v7M66 98h16', WOOD, 2);
};

const zirids: Draw = (k) => {
  // The old court with its ribbed dome and buttressed wall, seen past the tower's foot.
  const w = '#e2c08c';
  k.land = 'dry';
  k.b_(60, Y, 86, 26, w, 'brick')
    .o(20, 100, Y, 8, 17, 6, 'horse')
    .cren(17, 103, Y - 26, 4, w);
  k.p(q`M2 ${Y}V28H30V${Y}z`, lighten(w, 0.08))
    .b_(16, 29, 20, 14, w)
    .b_(16, 16, 12, 8, w)
    .dome(16, 9, 6, 6, WHITE);
  k.cren(1, 31, 28, 4, w)
    .cren(6, 26, 15, 3, w)
    .o(8, 24, 48, 7, 10, 1, 'horse')
    .o(8, 24, 70, 7, 10, 1, 'horse');
  k.b_(68, Y - 26, 24, 9, w)
    .dome(68, Y - 34, 14, 15, WHITE)
    .l('M61 48Q63 38 68 36Q73 38 75 48M68 36V49', darken(w, 0.2), k.fine ? 0.8 : 1.8);
};

const buyids: Draw = (k) => {
  hall(k, 50, 58, 88, 22, { open: 5 });
  court(k);
  // Medicine jars and a physician's bowl before the great arch.
  jar(k, 22, 96, 32, '#3f8fa8', WHITE);
  jar(k, 78, 96, 32, '#e9dfc8', BLUE);
  k.p('M36 78H64Q62 95 50 95Q38 95 36 78z', GOLD)
    .l('M56 78L66 62', DARKWOOD, 3)
    .e(50, 78, 14, 3.4, '#7fae5a');
};

const ghaznavids: Draw = (k) => {
  // A star-shaped brick tower in two stages. [U] the upper stage follows old drawings
  const b = '#cf9460';
  k.land = 'dry';
  k.b_(50, Y + 4, 48, 8, STONE, 'stone');
  k.p('M32 81L35 40H65L68 81z', b).dim('M38 81L40 40h5L44 81zM56 81V40h5L63 81z', 0.2);
  k.l('M34 50h32M33 66h34', '#f0d8a8', 3).l('M35 58l5 -4l5 4l5 -4l5 4l5 -4l5 4', TEAL, 2);
  k.b_(50, 41, 38, 5, lighten(b, 0.2)).p('M40 37L43 12H57L60 37z', b).l('M42 24h16', TEAL, 2.4);
  k.b_(50, 13, 20, 4, lighten(b, 0.2)).dome(50, 10, 7, 7, b);
  rock(k, 86, 92, 24, 14);
};

const karakhanids: Draw = (k) => {
  // The great minaret at dusk with its lamp lit for the caravans.
  const b = '#c98f5a';
  k.light = 'dusk';
  k.land = 'dry';
  k.p('M58 90L62 24H80L84 90z', b).l('M60 74h22M61 62h20M62 50h18M62 38h17', '#efd6a4', 2.6);
  k.b_(71, 25, 25, 4, lighten(b, 0.2))
    .b_(71, 22, 20, 12, b)
    .o(62, 80, 21, 4, 8, 3, 'point', '#ffd76a')
    .b_(71, 11, 24, 3, b)
    .dome(71, 9, 6, 6, TEAL);
  k.as('persia', () => hall(k, 25, 88, 46, 18, { open: 3 }));
};

const chola: Draw = (k) => {
  // The resting bull before the temple tower.
  vimana(k, 68, 80, 48, 58, '#d9a070', 6);
  k.b_(28, 96, 50, 9, STONE, 'stone');
  // Lying down in profile: hump, folded legs, short curved horns and a long muzzle.
  k.p(
    'M4 87Q0 68 14 64Q20 56 27 62L36 60Q38 50 46 49L58 55Q61 58 57 61L48 62Q47 70 50 76Q56 78 57 87z',
    '#8f8578',
  );
  k.pole('M43 49Q38 43 43 38M48 50Q48 43 53 40', '#e6dcc4', 1.8).p(
    'M41 53l-9 -1l6 6z',
    '#7b7165',
    0.8,
  );
  k.c(49, 54.5, 1.3, DARK, 0).l(
    'M12 87q0 -10 14 -10M32 87h12q8 0 8 -6',
    '#5f574d',
    k.fine ? 0.9 : 2,
  );
  k.l('M35 64q6 6 13 1', GOLD, 2.8);
};

const chalukyas: Draw = (k) => {
  // A row of small dark-stone temples on one low terrace.
  const c = '#b58a6a';
  k.b_(50, 92, 108, 10, darken(c, 0.2), 'stone');
  for (const [x, w, h] of [
    [16, 22, 26],
    [84, 22, 26],
  ] as const) {
    k.b_(x, 83, w, 14, c).o(x - 7, x + 7, 83, 7, 10);
    vimana(k, x, 70, w, h, c, 3);
  }
  mandapa(k, 50, 83, 36, 18, c);
  shikhara(k, 50, 60, 28, 40, lighten(c, 0.1), GOLD);
};

const pala: Draw = (k) => {
  // Brick terraces shaped like a cross, inside a square of monks' cells.
  const b = '#c26f4c';
  k.b_(50, 60, 108, 12, b, 'brick').o(0, 100, 60, 5, 8, 9);
  court(k, '#a9b06a');
  tiers(k, 50, 95, 80, 36, 3, b, 0.5);
  k.b_(50, 95, 26, 24, lighten(b, 0.12), 'brick').o(43, 57, 95, 10, 16, 1);
  k.b_(50, 60, 22, 12, b).dome(50, 49, 11, 12, WHITE).t(50, 39, 9, 18, GOLD);
};

const song: Draw = (k) => {
  k.land = 'court';
  hall(k, 50, 60, 60, 24, { open: 5, rich: 1 });
  // The round pool and bridge of a school, and a scholar's cap.
  k.e(50, 84, 50, 14, STONE).e(50, 84, 43, 10.6, WATER);
  k.p('M42 62H58L66 100H34z', lighten(STONE, 0.15), 0.8);
  k.p('M36 90q0 -13 14 -13t14 13z', '#2c2a2e').pole('M36 86H14M64 86H86', '#2c2a2e', 2.6);
};

const liao: Draw = (k) => {
  // The great timber pagoda, near at hand: the foot with its double roof fills the view.
  const w = '#a5563a';
  k.b_(50, 94, 78, 8, STONE, 'stone').b_(50, 87, 58, 20, w).o(22, 78, 87, 9, 14, 4, 'flat');
  sweep(k, 50, 70, 92, 13, '#5c6a62', 5);
  k.b_(50, 60, 46, 12, w).o(28, 72, 60, 6, 9, 5, 'flat');
  sweep(k, 50, 50, 76, 12, '#5c6a62', 5);
  k.b_(50, 40, 36, 11, w).o(32, 68, 40, 6, 8, 4, 'flat');
  sweep(k, 50, 31, 60, 14, '#5c6a62', 5);
  k.pole('M50 17V4', GOLD, 2.6);
};

const goryeo: Draw = (k) => {
  // Slatted store halls and, large, one carved printing block.
  k.land = 'woods';
  k.as('korea', () => hall(k, 50, 62, 88, 20, { open: 0 }));
  k.l(
    range(13)
      .map((i) => q`M${10 + i * 6.6} 57v-11`)
      .join(''),
    DARKWOOD,
    2,
  );
  k.b_(50, 95, 76, 24, WOOD, 'none')
    .b_(9, 97, 8, 28, darken(WOOD, 0.25))
    .b_(91, 97, 8, 28, darken(WOOD, 0.25));
  k.l(
    range(9)
      .map((i) => q`M${20 + i * 7.6} 76v${i % 2 ? 12 : 15}`)
      .join(''),
    '#f2ddb0',
    k.fine ? 1.6 : 3,
  );
};

const japan: Draw = (k) => {
  // The end pavilion on its stilts over the pond, a bronze phoenix on the ridge.
  k.land = 'coast';
  water(k, 72);
  const red = '#b8432e';
  k.pole('M14 82V48M30 82V48M46 82V48M62 78V52M80 78V52M98 78V52', red, 3);
  k.b_(30, 54, 40, 4, red).b_(30, 50, 32, 12, WHITE).b_(82, 56, 52, 4, red);
  sweep(k, 84, 48, 60, 10, '#5d6a6c', 3);
  sweep(k, 30, 40, 62, 17, '#5d6a6c', 7);
  k.p('M22 22q2 -8 8 -8q-1 -6 4 -7l3 2l-3 1q2 6 -1 9q5 -7 11 -7q-4 8 -13 13h-6z', GOLD);
  k.e(66, 92, 8, 3, '#6f9a52', 0.8).p('M60 90q0 -8 6 -10q6 2 6 10q-6 3 -12 0z', '#eaa6b8', 0.8);
};

const daiCoViet: Draw = (k) => {
  // A gate pavilion with a round window, and record stones carried by tortoises.
  const red = '#b04a34';
  k.land = 'court';
  k.b_(50, 66, 34, 22, '#dcb684').o(42, 58, 66, 11, 15);
  k.b_(50, 45, 26, 14, red).c(50, 38, 5.4, '#ffd98a', 0.8).l('M50 31v14M43 38h14', red, 1.4);
  sweep(k, 50, 47, 48, 7, '#8a3a2a', 4);
  sweep(k, 50, 31, 44, 12, '#8a3a2a', 6, GOLD);
  for (const x of [16, 84]) {
    k.p(q`M${x - 13} 95Q${x} 80 ${x + 13} 95z`, GREY).c(
      x + (x < 50 ? 15 : -15),
      92,
      3.4,
      GREY,
      0.8,
    );
    k.p(q`M${x - 8} 87V56Q${x} 48 ${x + 8} 56V87z`, STONE).l(
      q`M${x - 3} 62v18M${x + 3} 62v18`,
      '#6f675a',
      1.4,
    );
  }
};

const khmer: Draw = (k) => {
  // One steep stepped temple beyond a causeway with serpent rails.
  k.land = 'coast';
  water(k, 80);
  tiers(k, 50, 82, 88, 34, 4, '#b89a70', 0.42);
  k.b_(50, 49, 22, 12, '#c4aa7c').o(44, 56, 49, 8, 9, 1, 'flat');
  lotus(k, 50, 38, 11, 30, '#c4aa7c');
  k.p('M44 48L38 82H62L56 48z', lighten('#b89a70', 0.2), 0.8).p('M40 82H60L74 100H26z', STONE);
  k.pole('M37 82L20 97M63 82L80 97', '#a08a66', 3);
  k.p('M14 98q-4 -14 6 -16q10 2 6 16zM86 98q4 -14 -6 -16q-10 2 -6 16z', '#a08a66');
};

const srivijaya: Draw = (k) => {
  // Red-brick shrines beside the river, reached by ship.
  const b = '#b95f42';
  k.land = 'coast';
  water(k, 72);
  tiers(k, 34, 74, 62, 14, 2, b, 0.8);
  k.b_(34, 61, 30, 16, b, 'brick')
    .o(27, 41, 61, 10, 12)
    .dome(34, 46, 14, 22, b, 'bell')
    .t(34, 27, 7, 14, GOLD);
  tiers(k, 82, 74, 28, 10, 2, b, 0.7);
  k.dome(82, 65, 9, 14, b, 'bell').t(82, 53, 4, 9, GOLD);
  boat(k, 60, 92, 50, 'jong');
};

const ghana: Draw = (k) => {
  // Round domed houses behind the king's wall, by a grove.
  const c = '#c98f5a';
  k.land = 'dry';
  tree(k, 88, 70, 48, 'oak');
  for (const [x, y, r] of [
    [26, 74, 17],
    [70, 74, 17],
    [48, 68, 23],
  ] as const)
    k.dome(x, y, r, r * 1.5, c, 'tall').b_(x, y, 7, 12, DARK, 'none', 0.6);
  k.b_(50, 92, 106, 18, darken(c, 0.12)).o(38, 62, 92, 14, 15, 1);
  k.l('M2 82h30M68 82h30', WOOD, 2.4);
  k.pole('M48 34v-10', GOLD, 2.4).c(48, 22, 3.6, GOLD, 0.8);
};

const kanem: Draw = (k) => {
  // Fired red brick, a rarity by the lake, in walls within walls.
  const b = '#b4523a';
  k.land = 'dry';
  k.b_(50, 70, 60, 40, lighten(b, 0.08), 'brick')
    .o(24, 76, 68, 7, 14, 4, 'point')
    .cren(20, 80, 30, 6, b, 'pt');
  k.b_(50, 32, 22, 14, b, 'brick').cren(39, 61, 18, 5, b, 'pt');
  k.b_(50, 92, 104, 26, b, 'brick')
    .cren(-2, 102, 66, 5, b, 'pt')
    .l('M0 74h36M64 74h36', '#e3a27a', 2.4);
  k.b_(50, 94, 24, 34, lighten(b, 0.14), 'brick').o(40, 60, 94, 13, 22, 1, 'point');
};

const makuria: Draw = (k) => {
  // The high hall on its crag, entered by a long stair to the upper floor.
  const w = '#f1e6cf';
  k.land = 'dry';
  k.p('M-10 100L10 70H92L112 100z', '#b58a5c');
  k.b_(60, 72, 60, 44, w).o(34, 86, 64, 6, 10, 4).l('M31 50h58', RED, 2.4);
  k.b_(60, 28, 60, 4, '#c9a878').o(33, 87, 44, 8, 11, 5).cren(30, 90, 25, 4, w);
  k.p('M6 96L36 48H44V54L20 98z', lighten(STONE, 0.1)).l(
    'M12 90l9 5M17 82l9 5M22 74l9 5M27 66l9 5M32 58l9 5',
    '#7f7665',
    k.fine ? 0.8 : 1.8,
  );
};

const toltec: Draw = (k) => {
  // Four tall stone columns carved as warriors on a stepped platform.
  const c = '#cdbb94';
  k.land = 'dry';
  tiers(k, 50, 96, 108, 40, 4, c, 0.72);
  stair(k, 50, 98, 22, 41, c);
  for (const x of [20, 40, 60, 80]) {
    k.b_(x, 57, 11, 26, '#a89672', 'stone')
      .b_(x, 48, 13, 5, '#8f7d5c')
      .b_(x, 32, 9, 9, '#b9a680')
      .p(q`M${x - 7} 24h14l-2 -9h-10z`, '#8f7d5c');
    k.p(q`M${x - 4} 40l4 5l4 -5z`, TEAL, 0.6);
  }
};

const chichen: Draw = (k) => {
  // The stair itself, with the serpent's head at its foot.
  const c = '#e2d6b4';
  k.land = 'dry';
  k.p('M-20 100L30 22H70L120 100z', darken(c, 0.12)).l(
    'M-10 84H110M0 68H100M10 52H90M20 37H80',
    darken(c, 0.4),
    k.fine ? 0.8 : 1.8,
  );
  k.b_(50, 24, 30, 14, c).o(38, 62, 24, 6, 9, 2, 'flat').b_(50, 11, 34, 4, darken(c, 0.1));
  stair(k, 56, 100, 34, 76, c);
  k.p('M2 100V82Q4 70 18 70L38 72Q48 72 46 79L26 85V89H46L42 100z', '#cdbd92');
  k.p('M30 84l2 5l3 -6zM38 81l2 5l3 -6z', WHITE, 0.6).c(17, 78, 3.6, RED, 0.7);
  k.l('M26 91H50l4 -3M50 91l4 2', RED, k.fine ? 1.2 : 2.4).l(
    'M4 76q-4 -10 4 -13M10 72q-1 -8 6 -10',
    TEAL,
    3,
  );
};

const tiwanaku: Draw = (k) => {
  // The sunken court with heads set in its walls, and the terraced hill beyond.
  const c = '#b77a5c';
  k.land = 'hills';
  tiers(k, 50, 62, 100, 34, 4, '#a3978a', 0.4);
  k.p('M2 66H98L110 96H-10z', c)
    .p('M16 73H84L92 94H8z', darken(c, 0.4), 0.8)
    .p('M20 84H80L86 94H14z', '#cfae82', 0.7);
  for (const x of [26, 38, 62, 74]) k.b_(x, 81, 6, 6, STONE, 'none', 0.6);
  k.p('M45 94V62q5 -6 10 0V94z', '#8f8478').l('M47 72h6M47 78h6', '#5f574d', 1.4);
};

const tonga: Draw = (k) => {
  // Three great blocks of coral stone, near the shore at daybreak.
  k.land = 'coast';
  k.light = 'dawn';
  water(k, 66, k.fine ? 8 : 34);
  k.p('M-80 74Q50 64 180 74V112H-80z', '#84a95c', k.fine ? 0 : 1);
  tree(k, 90, 80, 62, 'palm');
  k.p('M14 94L17 48L30 46L33 94zM56 94L59 46L72 48L75 94z', '#a39b8a').dim(
    'M26 94L25 47L30 46L33 94zM68 94L67 47L72 48L75 94z',
    0.2,
  );
  k.p('M8 50L12 36L78 34L83 48z', '#b3ab99').l('M30 42l6 -3l6 3l6 -3', '#6f675a', 1.4);
};

export const LANDMARKS: Record<string, Draw> = {
  landmark_england: in_('latin', england),
  landmark_france: in_('latin', france),
  landmark_hre: in_('latin', empire),
  landmark_denmark: in_('norse', denmark),
  landmark_venice: in_('latin', venice),
  landmark_byzantium: in_('byzantine', byzantium),
  landmark_bulgaria: in_('byzantine', bulgaria),
  landmark_rus: in_('slavic', rus),
  landmark_hungary: in_('latin', hungary),
  landmark_georgia: in_('caucasus', georgia),
  landmark_leon: in_('iberia', leon),
  landmark_cordoba: in_('islamic_west', cordoba),
  landmark_fatimids: in_('egypt', fatimids),
  landmark_zirids: in_('islamic_west', zirids),
  landmark_buyids: in_('persia', buyids),
  landmark_ghaznavids: in_('persia', ghaznavids),
  landmark_karakhanids: in_('persia', karakhanids),
  landmark_chola: in_('south_asia', chola),
  landmark_chalukyas: in_('south_asia', chalukyas),
  landmark_pala: in_('south_asia', pala),
  landmark_song: in_('east_asia', song),
  landmark_liao: in_('east_asia', liao),
  landmark_goryeo: in_('korea', goryeo),
  landmark_japan: in_('japan', japan),
  landmark_daicoviet: in_('vietnam', daiCoViet),
  landmark_khmer: in_('khmer', khmer),
  landmark_srivijaya: in_('malay', srivijaya),
  landmark_ghana: in_('sahel', ghana),
  landmark_kanem: in_('sahel', kanem),
  landmark_makuria: in_('nubia', makuria),
  landmark_toltec: in_('mesoamerica', toltec),
  landmark_chichen: in_('mesoamerica', chichen),
  landmark_tiwanaku: in_('andes', tiwanaku),
  landmark_tonga: in_('polynesia', tonga),
};

// ---------------------------------------------------------------------------
// The great foundation of each faith

const gathering: Draw = (k) => {
  // Bough shelters and small fires under the first stars. [U]
  k.land = 'dry';
  k.light = 'night';
  k.bare = true;
  k.folk = 0;
  k.p('M-80 66Q50 58 180 66V112H-80z', '#a8653e', 0);
  tree(k, 14, 74, 52, 'oak', '#7f9464');
  const shelter = (x: number, y: number, s: number) =>
    k
      .p(
        q`M${x - s / 2} ${y}Q${x - s * 0.4} ${y - s * 0.6} ${x} ${y - s * 0.62}Q${x + s * 0.4} ${y - s * 0.6} ${x + s / 2} ${y}z`,
        '#8a6a42',
      )
      .p(q`M${x - s * 0.22} ${y}q${s * 0.22} ${-s * 0.5} ${s * 0.44} 0z`, DARK, 0.6);
  shelter(44, 74, 26);
  shelter(74, 74, 26);
  shelter(92, 86, 28);
  for (const [x, y, s] of [
    [28, 92, 20],
    [54, 88, 15],
    [68, 97, 20],
  ] as const)
    flame(k, x, y, s);
};

const oracle: Draw = (k) => {
  // A painted adobe temple above the ocean, with a tall banded staff of stone.
  k.land = 'coast';
  water(k, 58);
  k.p('M-80 74H180V110H-80z', '#d9b27c', 0);
  tiers(k, 54, 92, 92, 36, 3, '#d3745a', 0.62);
  k.l('M12 88h20M76 88h20M20 76h16M72 76h16', '#f0d080', 3);
  k.p('M44 94L48 57H60L64 94z', '#ecc58e');
  k.b_(54, 57, 44, 15, '#e6bd84').o(36, 72, 57, 7, 11, 3, 'trap').roof(54, 43, 54, 11, THATCH, 0.7);
  k.b_(10, 94, 6, 42, WOOD).l('M8 84h4M8 74h4M8 64h4', GOLD, 2.4);
};

const rain: Draw = (k) => {
  // Pots set out on the hill as the rain comes.
  k.land = 'hills';
  rock(k, 50, 92, 108, 40, '#a89a84');
  k.p(
    'M20 32q-14 -2 -10 -13q4 -8 14 -5q4 -12 18 -9q8 -8 18 0q14 -4 17 7q12 2 6 13q-2 7 -10 7z',
    '#66788f',
  );
  k.l('M28 38l-4 11M42 38l-4 11M56 38l-4 11M70 38l-4 11', '#8fb6d6', 2.4);
  k.b_(74, 66, 22, 12, '#c98f5a').t(74, 56, 34, 15, THATCH).o(69, 79, 66, 7, 9);
  jar(k, 22, 92, 30, '#a8543a', WHITE);
  jar(k, 44, 96, 36, '#8a4a34', WHITE);
};

const monasticUniversity: Draw = (k) => {
  // Tiers of monks' cells round a court, stupas and palm-leaf books.
  const b = '#c46f4a';
  k.land = 'court';
  k.b_(50, 60, 100, 32, b, 'brick').o(4, 96, 59, 6, 10, 7).o(4, 96, 43, 6, 10, 7);
  k.b_(50, 60, 24, 42, lighten(b, 0.12), 'brick').o(42, 58, 60, 11, 20).dome(50, 19, 10, 10, WHITE);
  court(k);
  stupa(k, 18, 96, 13);
  stupa(k, 82, 96, 13);
  for (const i of range(3))
    k.p(q`M36 ${96 - i * 5}h28v-4h-28z`, i % 2 ? '#d8b878' : '#f0dca6', 0.8);
  k.pole('M50 96v-14', RED, 1.8);
};

const altarOfHeaven: Draw = (k) => {
  // The round open altar in white marble.
  k.land = 'court';
  k.light = 'dawn';
  for (const [y, rx] of [
    [86, 52],
    [74, 38],
    [62, 24],
  ] as const)
    k.p(
      q`M${50 - rx} ${y - 8}V${y}A${rx} ${rx * 0.24} 0 0 0 ${50 + rx} ${y}V${y - 8}z`,
      darken(WHITE, 0.12),
    ).e(50, y - 8, rx, rx * 0.24, WHITE);
  stair(k, 50, 99, 16, 40, WHITE);
  k.p('M42 53h16l-3 -8h-10z', '#a8843a').pole('M44 53v4M56 53v4', '#a8843a', 2);
  k.l('M50 44q-6 -8 0 -16q6 -7 0 -14', '#e8e2d6', 3);
  k.pole('M4 78V42M18 72V40M2 48H20M96 78V42M82 72V40M80 48H98', RED, 3);
};

const eastSchool: Draw = (k) => {
  const c = '#cf9b66';
  k.b_(50, 62, 88, 26, c, 'brick').o(8, 92, 62, 9, 17, 6, 'point').l('M8 40h84', TEAL, 2.4);
  k.b_(50, 36, 22, 10, c).dome(50, 27, 12, 10, TEAL);
  cross(k, 50, 17, 12);
  k.p('M20 72H80L92 98H8z', darken(WOOD, 0.05));
  for (const [x, c2] of [
    [30, RED],
    [70, BLUE],
  ] as const)
    book(k, x, 94, 26, c2);
  k.p('M47 92l2 -18l3 0l-1 18z', WHITE, 0.8).e(49, 94, 6, 3, DARK);
};

const imperialMonastery: Draw = (k) => {
  // A walled monastery on a sea cliff with a red church inside.
  k.land = 'coast';
  water(k, 78);
  k.p('M-6 100L4 60H94L108 100z', '#a49a86').dim('M60 60H94L108 100H70z', 0.2);
  k.b_(50, 62, 88, 26, '#e6d6b4', 'stone')
    .o(8, 92, 50, 5, 7, 8)
    .b_(14, 62, 18, 46, '#e6d6b4', 'stone')
    .cren(4, 24, 16, 5, '#e6d6b4');
  k.b_(60, 42, 44, 12, '#a83a2c');
  for (const [x, y, r] of [
    [46, 31, 7],
    [74, 31, 7],
    [60, 28, 11],
  ] as const)
    k.dome(x, y, r, r, LEAD);
  cross(k, 60, 17, 11);
  k.pole('M80 45h12v14', WOOD, 2);
};

const templeCollege: Draw = (k) => {
  // Lessons under the banyan beside the gate tower.
  vimana(k, 24, 76, 40, 50, '#d98a5a', 5);
  k.p('M70 88V60h12V88z', DARKWOOD).pole('M58 88V52M92 88V54M64 88V54M88 88V54', DARKWOOD, 2);
  k.p('M44 56q-8 -14 6 -20q2 -14 20 -13q10 -8 20 2q16 2 13 16q6 14 -8 16z', '#4c7a3f');
  k.b_(74, 95, 46, 7, STONE, 'stone');
  for (const i of range(3))
    k.p(q`M20 ${98 - i * 5}h30v-4h-30z`, i % 2 ? '#d8b878' : '#f0dca6', 0.8);
};

const learnedCircle: Draw = (k) => {
  // Mats in a ring before a white hall in the oasis.
  const w = '#f5efe0';
  k.land = 'dry';
  tree(k, 12, 70, 56, 'palm');
  tree(k, 90, 70, 60, 'palm');
  k.p('M24 64L27 38H75L78 64z', w)
    .o(30, 72, 64, 8, 16, 3)
    .p('M46 39L48 18q3 -5 6 0L56 39z', lighten(w, 0.3));
  k.e(50, 84, 44, 13, '#e0c08a');
  for (const [x, y] of [
    [18, 82],
    [32, 91],
    [50, 94],
    [68, 91],
    [82, 82],
    [34, 76],
    [66, 76],
  ] as const)
    k.e(x, y, 6.4, 2.8, x === 50 || x === 34 || x === 66 ? '#33707a' : RED, 0.8);
  k.c(50, 82, 4, GOLD, 0.7);
};

const manuscripts: Draw = (k) => {
  // Shelves of palm-leaf books wrapped in red cloth, under white marble arches.
  const m = '#f4eee2';
  k.dome(50, 26, 15, 14, m).pole('M50 12V4', GOLD, 2);
  k.b_(50, Y + 6, 92, 64, m, 'stone').cren(4, 96, 26, 4, m, 'pt');
  for (const x of [22, 50, 78]) {
    k.p(openPath(x, 88, 24, 50, 'ogee'), '#6a4a34', 0.8);
    for (const i of range(3))
      k.b_(x, 87 - i * 12, 18, 7, i % 2 ? '#e6cf96' : RED, 'none', 0.7).l(
        q`M${x} ${87 - i * 12}v-7`,
        GOLD,
        1.6,
      );
  }
};

const yeshiva: Draw = (k) => {
  hall(k, 50, 58, 72, 24, { open: 4 });
  // A long study table with an open scroll and lamps.
  k.b_(50, 88, 88, 8, WOOD, 'plank').pole('M12 98V88M88 98V88', DARKWOOD, 4);
  k.g(50, 82, 1, () => {
    k.p('M-24 0V-19H24V0z', '#f7eed2').l('M-17 -14H17M-17 -9.5H17M-17 -5H10', '#4a3a30', 1.6);
    k.pole('M-25 3V-24M25 3V-24', '#a8743f', 4.6);
  });
  for (const x of [13, 87]) {
    k.p(q`M${x - 6} 80h12l-3 -5h-6z`, GOLD);
    flame(k, x, 76, 11);
  }
};

const greatAbbey: Draw = (k) => {
  // Church, cloister walk and vineyard of a mother house.
  const w = '#e4d9be';
  k.land = 'country';
  k.b_(56, 58, 70, 20, w, 'stone').o(24, 90, 55, 5, 11, 6).roof(56, 39, 76, 13, '#a8473a', 0.92);
  steeple(k, 22, 58, 18, 32, w, '#a8473a', 16);
  steeple(k, 66, 40, 13, 12, w, '#a8473a', 12);
  k.b_(50, 76, 100, 15, w).o(0, 100, 76, 7, 10, 9);
  k.p('M-6 79H106V101H-6z', '#7f9a48', 0.8);
  for (const x of [10, 30, 50, 70, 90]) {
    k.pole(q`M${x} 98V82`, WOOD, 1.6);
    k.c(x - 3, 86, 3.4, GREEN, 0.7);
    k.c(x + 3, 90, 3.4, '#7a3f78', 0.7);
  }
};

const ceremonialSchool: Draw = (k) => {
  // A sunken court between two long halls, with paper banners and a shell trumpet.
  const c = '#e6d8b6';
  k.as('mesoamerica', () => {
    hall(k, 22, 62, 38, 22, { open: 2 });
    hall(k, 78, 62, 38, 22, { open: 2 });
  });
  court(k, '#d9c493');
  stair(k, 50, 74, 20, 14, c);
  for (const [x, c2] of [
    [6, RED],
    [94, '#2f8f8a'],
  ] as const) {
    k.pole(q`M${x} 98V60`, WOOD, 2);
    k.b_(x, 78, 9, 17, c2, 'none', 0.8);
  }
  k.p('M30 90Q32 76 48 76Q66 76 74 86L78 92Q70 90 66 96Q48 102 30 90z', '#f4dcc0').l(
    'M44 78q-6 8 0 17M54 78q-5 9 1 17M62 80q-3 7 1 13',
    '#c98a70',
    k.fine ? 0.9 : 2,
  );
};

const desertMonastery: Draw = (k) => {
  // High blind walls, a keep and palms among the sands.
  const w = '#e8d3a4';
  k.land = 'dry';
  k.p('M-80 74Q-20 66 10 54Q30 58 50 62Q80 40 180 70V100H-80z', '#dcb878', k.fine ? 0 : 1);
  for (const x of [36, 58]) {
    k.dome(x, 58, 10, 12, WHITE);
    cross(k, x, 47, 10);
  }
  k.b_(80, 60, 20, 34, w).o(72, 88, 44, 4, 7, 2).cren(69, 91, 26, 4, w);
  tree(k, 16, 64, 38, 'palm');
  k.b_(50, 90, 92, 32, lighten(w, 0.1))
    .l('M5 80h38M57 80h38', darken(w, 0.25), 1.6)
    .b_(50, 90, 16, 18, darken(w, 0.1))
    .o(44, 56, 90, 8, 12);
};

const assemblyHall: Draw = (k) => {
  // A vast hall with a row of shields and high seats' pillars at the door.
  k.land = 'coast';
  water(k, 70);
  k.p('M-80 80Q50 70 180 80V110H-80z', '#6f9150', k.fine ? 0 : 1);
  k.as('norse', () => hall(k, 50, 88, 96, 24, { open: 0, rich: 1 }));
  k.o(42, 58, 88, 13, 21);
  k.pole('M36 90V54M64 90V54', '#a8743f', 4).c(36, 52, 4, GOLD, 0.8).c(64, 52, 4, GOLD, 0.8);
  for (const [i, x] of [12, 25, 75, 88].entries())
    k.c(x, 78, 6, i % 2 ? '#e0b14a' : RED).c(x, 78, 1.8, WHITE, 0.5);
};

const northPlaza: Draw = (k) => {
  // A great round, half-buried council chamber in the plaza, terraced houses behind.
  const c = '#c98f5f';
  k.land = 'dry';
  k.b_(50, 58, 100, 16, c, 'stone')
    .b_(56, 43, 76, 14, lighten(c, 0.1), 'stone')
    .b_(66, 30, 46, 12, c, 'stone');
  k.o(4, 96, 56, 5, 7, 7, 'flat').o(24, 90, 41, 5, 6, 5, 'flat').o(48, 86, 28, 4, 6, 3, 'flat');
  k.e(50, 82, 46, 16, STONE)
    .e(50, 83, 38, 12, darken(c, 0.45), 0.8)
    .e(50, 85, 14, 4, '#e3b98a', 0.7);
  k.pole('M32 86V66M68 86V66M32 67H68M44 88L50 66M56 88L52 66', WOOD, 2.6);
};

const voyagers: Draw = (k) => {
  // The altar stones on the shore and a double canoe made ready.
  k.land = 'coast';
  k.light = 'dawn';
  water(k, 58);
  mount(k, 78, 58, 60, 34, '#5f8a62');
  boat(k, 36, 78, 66, 'voyaging_canoe');
  k.p('M-80 88Q50 80 180 88V112H-80z', '#d9c08a', k.fine ? 0 : 1);
  for (const [x, h] of [
    [70, 22],
    [81, 30],
    [92, 22],
  ] as const)
    k.p(q`M${x - 4} 95V${95 - h}q4 -6 8 0V95z`, GREY);
  k.b_(81, 99, 40, 6, '#6f6d68', 'stone');
};

const houseOfKnowledge: Draw = (k) => {
  // A blue-tiled reading house round a pool, lamps and an astrolabe.
  const t = '#2f6fa0';
  k.b_(50, 60, 90, 28, '#e6cfa0')
    .o(6, 34, 60, 8, 17, 2, 'point', '#ffd98a')
    .o(66, 94, 60, 8, 17, 2, 'point', '#ffd98a');
  k.dome(50, 24, 13, 15, '#3f7f5c', 'tall')
    .b_(50, 60, 32, 38, t)
    .p(openPath(50, 60, 22, 32, 'point'), '#e6cfa0', 0.8);
  k.p('M14 66H86L96 80H4z', '#5fb0c4');
  k.c(50, 82, 16, GOLD)
    .c(50, 82, 11, '#f2dca0', 0.7)
    .l('M50 70V94M38 82H62M42 75L58 89', '#7a5a1e', k.fine ? 0.9 : 2)
    .c(50, 64, 3, GOLD, 0.7);
};

const provincialTemple: Draw = (k) => {
  // A very tall pagoda and the great hall of a province's temple.
  const [w, r] = ['#c8553a', '#566270'];
  k.land = 'woods';
  pagoda(k, 24, 84, 28, 62, 5, '#f0e6cf', r, GOLD);
  k.as('japan', () => hall(k, 70, 84, 50, 26, { open: 3, rich: 1, roof: r, wall: w }));
  k.b_(50, 98, 7, 8, GREY)
    .b_(50, 91, 13, 8, STONE)
    .t(50, 84, 20, 7, GREY)
    .c(50, 87, 2.6, '#ffd76a', 0);
};

const horseOracle: Draw = (k) => {
  // The white horse led between crossed spears before a red-roofed sanctuary.
  k.land = 'coast';
  water(k, 58, k.fine ? 12 : 42);
  k.p('M-80 66Q50 54 180 66V112H-80z', '#7f9a52', k.fine ? 0 : 1);
  k.b_(72, 66, 34, 18, WOOD, 'plank')
    .p('M46 50L60 26H84L98 50z', '#a8352b')
    .o(66, 78, 66, 9, 14, 1, 'flat');
  k.pole('M4 96L24 62M24 96L4 62M76 98L96 66M96 98L76 66', WOOD, 2.6);
  horse(k, 46, 94, 50, '#f5f0e4', RED);
};

const roundPlaza: Draw = (k) => {
  // Roads run out from a great ring of houses in the forest, seen from above.
  k.land = 'woods';
  k.bare = true;
  k.p(
    'M-80 24q8 -10 18 -3q8 -9 18 0q10 -8 18 1q8 -9 18 -1q8 -8 18 0q10 -8 18 0q8 -9 18 0q10 -8 18 1q8 -9 18 0q10 -8 18 0q8 -9 18 -1q10 -8 18 1q8 -8 18 0q10 -7 18 2V112H-80z',
    '#4f7a42',
    0.6,
  );
  k.l('M50 62V24M50 62L-10 92M50 62L110 92', '#d9b478', k.fine ? 5 : 8);
  k.e(50, 62, 46, 30, '#d9b478').e(50, 62, 26, 16, '#ecd2a0', 0.7);
  for (const [x, y] of [
    [50, 39],
    [24, 45],
    [76, 45],
    [9, 62],
    [91, 62],
    [20, 80],
    [80, 80],
    [50, 91],
  ] as const)
    k.dome(x, y + 6, 9.5, 12, '#c9a058', 'half').b_(x, y + 6, 3.6, 5, DARK, 'none', 0);
  k.pole('M50 66V52', RED, 3);
};

const endowedMadrasa: Draw = (k) => {
  // Two storeys of students' rooms round a tiled court with a pool.
  const w = '#e2c896';
  k.land = 'court';
  k.b_(50, 72, 100, 42, w, 'brick').l('M1 51h98M1 33h98', TEAL, 2.4);
  k.o(2, 32, 71, 8, 15, 2, 'point')
    .o(68, 98, 71, 8, 15, 2, 'point')
    .o(2, 32, 49, 8, 13, 2, 'point', '#2f6fa0')
    .o(68, 98, 49, 8, 13, 2, 'point', '#2f6fa0');
  k.b_(50, 72, 34, 56, TEAL)
    .p(openPath(50, 72, 24, 48, 'point'), w, 0.8)
    .o(43, 57, 72, 10, 22, 1, 'point')
    .l('M37 20h26', WHITE, 2);
  k.p('M20 78H80L90 97H10z', STONE).p('M29 82H71L78 93H22z', '#5fb0c4', 0.8);
};

const tengri: Draw = (k) => {
  // The snowy mountain and strips of blue silk on a line of poles.
  k.land = 'dry';
  mount(k, 56, 80, 104, 70, '#7d8a94', true);
  mount(k, 14, 80, 54, 38, '#8f9a94', true);
  for (const x of [14, 32, 50, 68, 86]) {
    k.pole(q`M${x} 94V66`, WOOD, 2);
    k.p(q`M${x} 67q9 1 14 -2q-3 8 -14 9z`, '#3f86c0', 0.8);
  }
  horse(k, 40, 98, 26, '#f3eee0');
};

const birches: Draw = (k) => {
  // White birches in a ring, cloths on the boughs and a table of offerings. [U]
  k.land = 'woods';
  k.e(50, 64, 46, 26, '#5f8a4a')
    .e(28, 48, 22, 18, '#6f9a52', 0.8)
    .e(74, 48, 24, 18, '#6f9a52', 0.8);
  k.l('M12 92V52M28 88V46M72 88V46M88 92V52', INKLINE, k.fine ? 5 : 8.6).l(
    'M12 92V52M28 88V46M72 88V46M88 92V52',
    '#f3efe4',
    k.fine ? 4 : 6,
  );
  k.l('M10 80h3M27 70h3M71 62h3M87 74h3M28 58h3M89 60h2', DARK, 1.6);
  k.l('M28 60Q50 72 72 60', RED, 2.6).l('M40 65v8M50 67v8M60 65v8', WHITE, 3.4);
  k.b_(50, 86, 34, 5, WOOD)
    .pole('M38 97V86M62 97V86', WOOD, 3)
    .p('M43 80h14q-2 -8 -7 -8t-7 8z', GOLD, 0.8);
};
const INKLINE = '#2a1a12';

const ancestors: Draw = (k) => {
  // A state umbrella over a carved stool, bronze bells and tusks of honour before the palace.
  const c = '#b5633f';
  k.b_(50, 66, 96, 22, c)
    .l('M4 58l6 -5l6 5l6 -5l6 5M72 58l6 -5l6 5l6 -5l6 5', WHITE, k.fine ? 1 : 2)
    .roof(50, 45, 104, 17, THATCH, 0.74);
  k.pole('M50 92V24', WOOD, 3)
    .p('M18 38Q22 12 50 12Q78 12 82 38l-8 5l-8 -5l-8 5l-8 -5l-8 5l-8 -5l-8 5z', RED)
    .l('M50 13V38M34 16Q28 26 26 40M66 16Q72 26 74 40', GOLD, k.fine ? 1 : 2.2);
  k.p('M34 82H66Q64 88 56 88Q56 94 66 97H34Q44 94 44 88Q36 88 34 82z', WOOD);
  for (const x of [16, 84])
    k.p(q`M${x - 8} 96q2 -5 3 -14q5 -6 10 0q1 9 3 14z`, GOLD).c(x, 97, 2.4, darken(GOLD, 0.4), 0.6);
};

const victoriousFire: Draw = (k) => {
  // The great fire of a hilltop sanctuary by its round lake.
  k.land = 'hills';
  k.light = 'dusk';
  k.e(50, 90, 52, 12, '#3f86a8').p('M4 82Q50 66 96 82Q50 92 4 82z', '#a89a6a', 0.8);
  k.b_(50, 80, 74, 9, STONE, 'stone');
  k.pole('M20 72V40M34 72V40M66 72V40M80 72V40', '#d9b27c', 5);
  k.b_(50, 41, 76, 6, '#cf9b66').dome(50, 36, 24, 20, '#dcb27c').pole('M50 16V8', GOLD, 2);
  k.b_(50, 73, 20, 7, STONE);
  flame(k, 50, 68, 30);
};

const houseOfScripture: Draw = (k) => {
  // Printed leaves on a line, a press, and the book for every reader. [U] a late form
  k.b_(50, 62, 80, 28, '#f1ebdc')
    .roof(50, 35, 88, 20, '#5f6d7a', 0.76)
    .o(14, 38, 56, 9, 15, 2, 'flat', '#5a7a94')
    .o(62, 86, 56, 9, 15, 2, 'flat', '#5a7a94')
    .o(43, 57, 62, 11, 20, 1, 'flat');
  k.pole('M8 98V66M38 98V66M6 68H40M10 90H36', WOOD, 3.4)
    .pole('M23 68V82', '#5f676e', 3)
    .b_(23, 88, 22, 5, darken(WOOD, 0.3));
  book(k, 70, 97, 34, '#3a4a6a');
};

export const FOUNDATIONS: Record<string, Draw> = {
  foundation_aboriginal_traditions: gathering,
  foundation_andean_religion: in_('andes', oracle),
  foundation_bantu_traditions: in_('sahel', rain),
  foundation_buddhism: monasticUniversity,
  foundation_chinese_religion: in_('east_asia', altarOfHeaven),
  foundation_church_of_the_east: eastSchool,
  foundation_eastern_orthodox: imperialMonastery,
  foundation_hinduism: templeCollege,
  foundation_ibadi_islam: learnedCircle,
  foundation_jainism: manuscripts,
  foundation_judaism: yeshiva,
  foundation_latin_christianity: greatAbbey,
  foundation_mesoamerican_religion: ceremonialSchool,
  foundation_miaphysite: desertMonastery,
  foundation_norse_traditional: assemblyHall,
  foundation_north_american_traditions: northPlaza,
  foundation_polynesian_oceanic: voyagers,
  foundation_shia_islam: houseOfKnowledge,
  foundation_shinto_buddhist: provincialTemple,
  foundation_slavic_baltic_traditions: horseOracle,
  foundation_south_american_lowland_traditions: roundPlaza,
  foundation_sunni_islam: endowedMadrasa,
  foundation_tengri_steppe: tengri,
  foundation_uralic_traditions: birches,
  foundation_west_african_traditional: ancestors,
  foundation_zoroastrianism: victoriousFire,
  foundation_reformed_church: houseOfScripture,
};
