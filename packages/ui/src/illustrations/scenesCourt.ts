/**
 * Phase 19 (W13): event scenes of courts, faith, learning, trade and building. Each draws the
 * whole painted area. No prophet, no god and no named holy person is ever shown; every faith gets
 * the same calm treatment.
 */
import { d, darken, lighten } from '../portraits/color.ts';
import { crenel, cross, house, town, walls, worship, worshipKind } from './buildings.ts';
import {
  GOLD,
  INK,
  X0,
  X1,
  Y0,
  Y1,
  bolt,
  camel,
  chest,
  elephant,
  figure,
  hills,
  horse,
  jar,
  mountains,
  ox,
  person,
  sack,
  ship,
  sky,
  star,
  tent,
  tree,
  water,
  yurt,
  type Ctx,
} from './kit.ts';
import {
  HORSE_COLS,
  PAPER,
  PLAIN_ROBE,
  SAFFRON,
  STONE,
  WOOD,
  WOOD_DARK,
  S,
  back,
  backs,
  basket,
  bay,
  block,
  box,
  carpet,
  cloth,
  copse,
  dot,
  even,
  floor,
  greatTree,
  ground,
  group,
  hasHorses,
  lamp,
  ln,
  near,
  oval,
  parasol,
  poly,
  poleLoad,
  reeds,
  rider,
  sheet,
  table,
  times,
  tufts,
  view,
  wheel,
} from './sceneKit.ts';

// ---------------------------------------------------------------------------
// Courts and law

/** An open-air court under one great tree: a judge on a bench, benches of listeners. */
export function mootTree(c: Ctx): string {
  let out = view(c, 128, { amp: 10 });
  out += town(c, 312, 404, 126, 18);
  out += oval(c, 172, 166, 140, 16, darken(c.s.earth, 0.22), false);
  out += greatTree(c, 172, 150, 124);
  out += box(c, 146, 150, 52, 8, WOOD);
  out += near(c, 172, 152, 54, 0, { pose: 'sit' });
  out += ln(c, 'M198 160 V104', WOOD_DARK, 1.8);
  for (const k of [-1, 1])
    out += times(4, (i) =>
      person(c, 172 + k * (62 + i * 25), 164 + i * 7, 44, i + (k > 0 ? 4 : 0), {
        pose: 'sit',
        head: i % 2 ? c.s.headF : c.s.head,
      }),
    );
  out += near(c, 146, 188, 58, 2, { pose: 'raise' });
  out += near(c, 208, 188, 58, 3, { pose: 'raise', flip: true });
  return out + near(c, 392, 190, 56, 5, { pose: 'staff', flip: true });
}

/** An assembly in open country: a speaker on a rock against the sky, listeners from behind. */
export function thingRock(c: Ctx): string {
  let out = sky(c);
  out += mountains(c, 96, c.s.far, 5, 52);
  out += water(c, 92, c.s.water, 112);
  out += ground(c, 110);
  out += times(4, (i) => tent(c.p, 40 + i * 44, 128 + (i % 2) * 5, 32, cloth(c, i), '#efe6d2'));
  out += poly(
    c,
    '#8a8478',
    [238, 164, 250, 96, 282, 78, 330, 66, 368, 74, 390, 100, 411, 112, 411, 172],
  );
  out += ln(
    c,
    'M258 104 L290 96 L330 100 M282 82 L300 120 L286 150 M350 76 L346 118 L372 150 M270 130 H320',
    '#4e4a42',
    0.8,
    0.8,
  );
  out += near(c, 330, 70, 48, 0, { pose: 'raise', flip: true });
  out += person(c, 362, 78, 34, 3, { pose: 'staff', flip: true });
  out += person(c, 296, 82, 34, 4, { pose: 'spear', head: c.s.soldierHead });
  out += times(9, (i) => back(c, 26 + i * 27, 160 + (i % 2) * 3, 42, i));
  return out + backs(c, 20, 400, 198, 60);
}

/** Knights kneel before a golden shrine in a church doorway, their swords laid down. */
export function relicOath(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, c.s.wall);
  for (let y = 22; y < 160; y += 14)
    out += ln(c, d`M${X0} ${y} H${X1}`, darken(c.s.wall, 0.2), 0.4, 0.6);
  // A great doorway of nested arches.
  [74, 64, 55, 47].forEach((w, i) => {
    out += bay(
      c,
      210,
      160,
      w,
      146 - i * 9,
      [darken(c.s.wall, 0.12), cloth(c, 0), lighten(c.s.wall, 0.2), '#3a2a20'][i]!,
    );
  });
  for (const x of [52, 368])
    out += bay(c, x, 120, 18, 74, '#4a3a2e') + ln(c, d`M${x} 48 V118`, darken(c.s.wall, 0.3), 1);
  out += floor(c, 158, '#a89a80');
  // The shrine on its altar, with a lamp on each side.
  out += box(c, 170, 128, 80, 34, cloth(c, 1)) + box(c, 166, 124, 88, 6, PAPER);
  out +=
    box(c, 186, 102, 48, 22, GOLD) +
    poly(c, '#e2c064', [182, 102, 196, 84, 224, 84, 238, 102]) +
    times(4, (i) => dot(193 + i * 11.4, 113, 3, cloth(c, i), 0.4));
  out += lamp(c, 156, 40, 104, 5) + lamp(c, 264, 40, 104, 5);
  out += near(c, 270, 166, 70, 1, { pose: 'book', flip: true, cloth: PAPER });
  out += near(c, 150, 166, 70, 4, { pose: 'raise', cloth: PAPER });
  const kneel = (x: number, y: number, h: number, i: number, flip = false) =>
    person(c, x, y, h, i, { pose: 'sit', head: c.s.soldierHead, flip });
  out += kneel(96, 176, 58, 0) + kneel(48, 184, 62, 1);
  out += kneel(324, 176, 58, 2, true) + kneel(372, 184, 62, 3, true);
  // Swords laid on the floor.
  for (const [x, k] of [
    [120, 1],
    [168, 1],
    [292, -1],
    [246, -1],
  ] as const)
    out +=
      ln(c, d`M${x} 186 L${x + k * 34} 180`, '#d8dce0', 2.4) +
      ln(c, d`M${x + k * 3} 181.5 L${x + k * 5} 189`, GOLD, 1.8);
  return out;
}

/** A ruler hands a staff of office to a kneeling churchman or officer; clerks wait in line. */
export function investiture(c: Ctx): string {
  const w = c.s.wall;
  let out = box(c, X0, Y0, X1 - X0, 146, w);
  out += box(c, X0, Y0, X1 - X0, 14, c.s.roof);
  // One tall window; its light falls across the hall.
  out += bay(c, 330, 112, 34, 82, '#cfe0ea');
  out += ln(c, 'M330 32 V112 M298 74 H362', darken(w, 0.35), 1.4);
  out += c.p.shape('M300 40 H360 L250 191 H130 Z', '#fff6d8', { line: false, op: 0.3 });
  out += S(c, 'M9 23 H140 V44 Q74 62 9 44 Z', cloth(c, 0));
  out += times(6, (i) => S(c, d`M${16 + i * 21} 52 l5 9 l5 -9 Z`, GOLD, 0.4));
  out += floor(c, 150, '#b89a6a', 60);
  // Steps, throne in profile, and the ruler.
  out += box(c, X0, 160, 118, 14, STONE) + box(c, X0, 146, 92, 14, lighten(STONE, 0.15));
  out += S(c, 'M18 146 V66 Q30 54 42 66 V112 H78 V146 Z', GOLD, 0.6);
  out += near(c, 62, 146, 82, 0, { pose: 'offer', head: 'crown' });
  out += ln(c, 'M96 150 L112 74', WOOD_DARK, 2.2) + dot(112.6, 71, 4, GOLD);
  out += near(c, 142, 186, 78, 1, { pose: 'sit', flip: true, cloth: PAPER, trim: cloth(c, 2) });
  out += times(3, (i) =>
    near(c, 214 + i * 52, 188 - (i % 2) * 5, 74, i + 2, {
      pose: i === 1 ? 'book' : 'staff',
      flip: true,
      trim: cloth(c, i),
    }),
  );
  return out + person(c, 384, 184, 64, 5, { pose: 'spear', head: c.s.soldierHead, flip: true });
}

/** A treaty on a table, seen close: the sheet, its hanging seal, and the two sides behind it. */
export function sealDocument(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, c.s.wall);
  // A window on the harbour.
  out += box(c, 142, 20, 136, 76, '#cfdde6');
  out += box(c, 142, 66, 136, 30, c.s.water);
  out += ship(c, c.pic.ship ?? c.s.ship, 210, 84, 58);
  out += ln(c, 'M210 20 V96', darken(c.s.wall, 0.3), 2.2);
  out += ln(c, 'M138 16 H282 V98 H138 Z', WOOD_DARK, 3);
  for (const x of [X0, 372])
    out += S(c, d`M${x} 9 H${x + 39} V120 Q${x + 20} 132 ${x} 120 Z`, cloth(c, 0));
  out += near(c, 88, 214, 176, 1);
  out += near(c, 334, 214, 176, 0, { flip: true, head: 'cap' });
  // The table top, near the eye.
  out += poly(c, '#7a4e2e', [X0, 142, X1, 142, X1, Y1, X0, Y1], 0.7);
  out += ln(c, 'M9 158 H411 M9 176 H411 M60 142 L40 191 M360 142 L380 191', '#4e2f1a', 0.6, 0.6);
  out += poly(c, PAPER, [150, 130, 272, 130, 288, 178, 134, 178], 0.6);
  for (let i = 0; i < 6; i++)
    out += ln(
      c,
      d`M${156 - i * 2.4} ${138 + i * 6} H${(i === 5 ? 214 : 266) + i * 2.4}`,
      '#3a2a1e',
      1,
      0.75,
    );
  out += ln(c, 'M211 176 Q214 182 210 184', '#a8352b', 2) + dot(210, 183, 7, GOLD, 0.7);
  out += dot(210, 183, 4, '#e8cd7a', 0.4);
  // Ink, pen, wax and coin.
  out += jar(c.p, 312, 164, 18, '#3a3430') + ln(c, 'M314 148 L330 122', PAPER, 2.4);
  out += box(c, 86, 152, 30, 18, '#8a2a22') + dot(101, 152, 4, GOLD);
  return out + times(5, (i) => dot(338 + i * 9, 176 - (i % 2) * 5, 4.4, '#d8dce0', 0.4));
}

/** Two halls under one ruler: felt tents and herds on the left, a tiled office on the right. */
export function twinHalls(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 100, c.s.far, { bumps: 3, amp: 12, strata: false });
  out += poly(c, '#b8a560', [X0, 112, 210, 108, 210, Y1, X0, Y1], 0.6);
  out += poly(c, '#8fa35c', [210, 108, X1, 112, X1, Y1, 210, Y1], 0.6);
  // Left: the steppe office.
  out += yurt(c.p, 70, 150, 86) + yurt(c.p, 148, 128, 34);
  out += times(3, (i) => rider(c, 128 + i * 24, 146 + i * 7, 17, i, { head: 'conical' }));
  out += carpet(c, 26, 162, 110, 22, '#a8352b');
  out += near(c, 56, 180, 48, 0, { pose: 'sit', head: 'conical' });
  out += near(c, 104, 182, 48, 3, { pose: 'sit', head: 'conical', flip: true });
  // Right: the office of the farming lands.
  for (let i = 0; i < 4; i++)
    out += ln(c, d`M${232 + i * 12} ${118 + i * 4} H411`, '#6a7f3e', 0.7, 0.6);
  out += house(c, 348, 152, 92, 0, 'chinese');
  out += table(c, 296, 164, 84, 18);
  out += near(c, 318, 186, 48, 1, { pose: 'sit', head: 'black_cap' });
  out += near(c, 364, 186, 48, 2, { pose: 'book', head: 'black_cap', flip: true });
  out += times(3, (i) => box(c, 304 + i * 6, 160 - i * 3, 18, 3, PAPER, 0.3));
  // Between them the ruler under one canopy.
  out += ln(c, 'M184 178 V96 M236 178 V96', GOLD, 2.4);
  out += S(c, 'M174 98 Q210 60 246 98 Q210 88 174 98 Z', '#a8352b', 0.6);
  out += box(c, 188, 168, 44, 12, GOLD);
  return out + near(c, 210, 170, 68, 4, { pose: 'sit', head: 'conical' });
}

/** A palace seen from above with its roof left out, as in painted handscrolls. */
export function rooflessPalace(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, '#e6d8b4');
  // Garden, veranda and matted rooms, all on one slant.
  out += poly(c, '#8fa86a', [X0, 128, 120, 191, X0, 191]);
  out += poly(c, '#b08a5a', [X0, 92, 188, 191, 120, 191, X0, 128]);
  out += poly(c, '#c9c08a', [X0, 9, 70, 9, 396, 191, 188, 191, X0, 92]);
  out += times(8, (i) =>
    ln(c, d`M${-40 + i * 52} ${66 + i * 29 - 100} l-96 74`, '#5a6a3a', 1.3, 0.7),
  );
  out += ln(c, 'M9 50 L268 191 M40 9 L340 175', '#5a6a3a', 1.3, 0.7);
  // The far wall: painted sliding screens.
  out += poly(c, '#efe4c4', [70, 9, 411, 9, 411, 199, 396, 191]);
  for (let i = 0; i < 6; i++) {
    const x = 96 + i * 54;
    const y = 23 + i * 30;
    out += poly(c, i % 2 ? '#dfe4cc' : '#f0e6c8', [
      x,
      y,
      x,
      y - 52,
      x + 50,
      y - 24,
      x + 50,
      y + 28,
    ]);
    out += ln(c, d`M${x + 8} ${y - 8} q12 -22 20 -4 q10 -10 16 10`, '#6a8a6a', 0.9);
  }
  // A lowered blind before the inner seat.
  out += poly(c, '#a8b060', [196, 34, 196, 78, 288, 128, 288, 84]);
  out += times(8, (i) => ln(c, d`M196 ${39 + i * 5} L288 ${89 + i * 5}`, '#6a7030', 0.6, 0.8));
  out += ln(c, 'M196 34 L288 84', '#6a2f5e', 3) + ln(c, 'M226 52 V94 M258 69 V112', '#6a2f5e', 2);
  // Beams over it all.
  out += ln(c, 'M9 62 L236 191 M150 9 L9 112 M330 60 L196 160', '#5a3e2a', 3.2);
  // The minister bows before the blind; ladies sit further in.
  const sit = (x: number, y: number, h: number, i: number, o = {}) =>
    near(c, x, y, h, i, { pose: 'sit', ...o });
  out += sit(214, 146, 52, 0) + sit(150, 122, 46, 2) + sit(108, 92, 42, 4);
  out += sit(318, 160, 44, 3, { head: 'hair', flip: true });
  out += sit(352, 178, 44, 1, { head: 'hair', flip: true });
  out += person(c, 62, 134, 40, 3, { pose: 'lantern' });
  out += tree(c, 40, 186, 46);
  // Bands of gold cloud close the corners.
  const cloud = (x: number, y: number, w: number) =>
    S(
      c,
      d`M${x} ${y} Q${x + w * 0.1} ${y - 14} ${x + w * 0.35} ${y - 8} Q${x + w * 0.6} ${y - 18} ${x + w * 0.8} ${y - 6} Q${x + w} ${y - 6} ${x + w} ${y + 4} Q${x + w * 0.8} ${y + 14} ${x + w * 0.55} ${y + 8} Q${x + w * 0.3} ${y + 18} ${x} ${y} Z`,
      '#e2c064',
      0.4,
    );
  return (
    out + cloud(-10, 30, 130) + cloud(300, 26, 140) + cloud(250, 186, 180) + cloud(60, 190, 90)
  );
}

/** A ruler gives audience in the shade of a savanna tree, a musician-poet at his side. */
export function savannaCourt(c: Ctx): string {
  let out = view(c, 126, { ground: c.s.earth, amp: 8 });
  out += town(c, 262, 404, 124, 26);
  out += tree(c, 104, 152, 142, 'baobab');
  out += oval(c, 118, 164, 104, 12, darken(c.s.earth, 0.2), false);
  out += box(c, 78, 152, 66, 12, '#8a5a34');
  out += parasol(c, 134, 158, 92, cloth(c, 0));
  out += near(c, 110, 154, 66, 1, { pose: 'sit', head: 'cap', trim: GOLD });
  // The poet with a long-necked lute.
  out += near(c, 176, 184, 62, 3, { pose: 'sit' });
  out +=
    ln(c, 'M176 160 L208 138', WOOD_DARK, 2.4) +
    oval(c, 173, 164, 10, 8, '#c49a62') +
    dot(173, 164, 2, INK);
  out += times(3, (i) =>
    near(c, 222 + i * 26, 188 - (i % 2) * 6, 54, i + 2, { pose: 'sit', flip: true }),
  );
  out += times(4, (i) =>
    rider(c, 304 + i * 31, 160 + (i % 2) * 15, 28, i, { flip: true, lance: i % 2 === 0 }),
  );
  out += near(c, 34, 186, 58, 0, { pose: 'spear' });
  return out + jar(c.p, 66, 188, 20) + basket(c, 146, 190, 14, '#d9b24a');
}

/** A long pillared council house seen straight on; lords sit between the columns. */
export function matHouse(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 74, c.s.far, { bumps: 3, amp: 12, strata: false });
  out += copse(c, [22, 44, 380, 400], 96, 46);
  out += ground(c, 96, '#d8c49a');
  // A platform with steps, a colonnade and a painted frieze.
  out += box(c, 40, 142, 340, 14, '#e0d0b0') + box(c, 28, 154, 364, 12, '#cdbb98');
  out += times(3, (i) => box(c, 176 - i * 8, 142 + i * 8, 68 + i * 16, 8, '#efe2c4'));
  out += box(c, 52, 84, 316, 58, '#5a2a20');
  out += box(c, 46, 60, 328, 24, '#e8dabb');
  // A woven-mat pattern on the frieze.
  out += times(17, (i) =>
    ln(
      c,
      d`M${54 + i * 18.6} 80 l7 -16 M${61 + i * 18.6} 80 l-7 -16`,
      i % 2 ? '#a8352b' : '#2a8a8a',
      2,
    ),
  );
  out += times(9, (i) =>
    poly(c, '#d8c8a4', [66 + i * 34, 60, 72 + i * 34, 44, 86 + i * 34, 44, 92 + i * 34, 60]),
  );
  out += times(6, (i) => near(c, 81 + i * 51.6, 142, 50, i, { pose: 'sit', flip: i > 2 }));
  out += times(7, (i) => box(c, 51 + i * 51.6, 84, 9, 58, '#efe2c4'));
  // A scribe with a folded book, and messengers on the plaza.
  out += near(c, 120, 188, 56, 3, { pose: 'sit', head: 'hair' });
  out += times(5, (i) =>
    poly(
      c,
      i % 2 ? '#f0e4c8' : '#dccba2',
      [138 + i * 10, 184, 148 + i * 10, 181, 148 + i * 10, 169, 138 + i * 10, 172],
      0.4,
    ),
  );
  out += near(c, 268, 190, 58, 4, { pose: 'offer', flip: true });
  return out + near(c, 306, 190, 56, 1, { pose: 'carry', flip: true }) + jar(c.p, 340, 188, 22);
}

/** A charter is read from the steps of a market cross to the people of a town. */
export function charterReading(c: Ctx): string {
  let out = sky(c);
  // Tall house fronts close the square.
  out += times(6, (i) => house(c, 34 + i * 71, 138, 104 + ((i * 7) % 3) * 12, i));
  out += ground(c, 136, '#b8a888');
  out += times(4, (i) =>
    box(c, 150 + i * 9, 158 - i * 7, 120 - i * 18, 8, lighten(STONE, i * 0.07)),
  );
  out += box(c, 236, 40, 8, 98, STONE) + box(c, 230, 34, 20, 8, STONE);
  if ((c.pic.faith ?? c.s.faith) === 'christian') out += cross(c, 240, 34, 18);
  else out += dot(240, 28, 6, GOLD);
  out += near(c, 202, 139, 66, 0, { pose: 'offer', head: 'cap' });
  out += sheet(c, 214, 78, 26, 38, true);
  out += near(c, 172, 146, 52, 3, { pose: 'banner', flag: cloth(c, 1), flip: true });
  out += backs(c, 24, 148, 178, 48) + backs(c, 272, 404, 178, 48);
  return out + backs(c, 16, 410, 200, 60);
}

/** Two parties face each other across a boundary stone, a judge between them. */
export function boundaryStone(c: Ctx): string {
  let out = view(c, 98, { amp: 10 });
  const cols = ['#c9b060', '#8aa04a', '#b8c06a', '#a8884a'];
  for (let i = 0; i < 9; i++) {
    const a = 210 + (i - 4.5) * 26;
    const b = 210 + (i - 4.5) * 96;
    out += poly(c, cols[i % 4]!, [a, 99, a + 26, 99, b + 96, 150, b, 150], 0.4);
  }
  out += town(c, 34, 110, 100, 18) + town(c, 316, 390, 100, 18);
  out += ground(c, 146);
  out += tufts(c, 156, 188, 24);
  out += S(c, 'M192 178 Q190 128 210 122 Q230 128 228 178 Z', '#b8b0a0', 0.7);
  out += ln(c, 'M202 140 H218 M210 134 V152 M200 162 H220', '#5a5448', 1.4);
  out += times(4, (i) =>
    near(c, 160 - i * 36, 186 - (i % 2) * 7, 64 - i * 3, i, {
      pose: (['raise', 'stand', 'staff', 'spear'] as const)[i]!,
      head: i === 3 ? c.s.soldierHead : c.s.head,
    }),
  );
  out += times(4, (i) =>
    near(c, 262 + i * 36, 186 - (i % 2) * 7, 64 - i * 3, i + 3, {
      pose: (['raise', 'stand', 'staff', 'spear'] as const)[i]!,
      flip: true,
      head: i === 3 ? c.s.soldierHead : c.s.head,
    }),
  );
  return out + near(c, 210, 140, 50, 2, { pose: 'book' });
}

/** Rich and poor land: a walled great house on its hill, small plots and cottages below. */
export function greatEstate(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 88, c.s.far, { bumps: 3, amp: 12, strata: false });
  out += S(c, 'M170 191 Q210 92 300 78 Q370 74 411 92 V191 Z', c.s.hill, 0.7);
  // The great house: walls, a tower, a chapel, orchards in rows.
  out += walls(c, 238, 404, 104, 24, { gateAt: 262 });
  out +=
    house(c, 300, 84, 46, 1) +
    house(c, 350, 82, 40, 0) +
    worship(c, worshipKind(c.setting, c.s.faith), 388, 82, 40);
  for (let r = 0; r < 3; r++)
    out += times(6, (i) => tree(c, 252 + i * 27 - r * 9, 126 + r * 15, 20, 'round'));
  out += S(c, 'M9 122 Q90 114 186 124 L150 191 H9 Z', c.s.earth, 0.6);
  // Small strips, cottages, one ox between two families.
  out += times(5, (i) =>
    poly(
      c,
      i % 2 ? '#b8a45a' : '#93a452',
      [14 + i * 30, 146, 40 + i * 30, 144, 34 + i * 30, 160, 8 + i * 30, 162],
      0.4,
    ),
  );
  out += house(c, 36, 136, 24, 0) + house(c, 72, 134, 20, 1) + house(c, 112, 134, 22, 2);
  out += ox(c.p, 70, 184, 30) + person(c, 108, 188, 38, 2, { pose: 'tool' });
  out += person(c, 32, 190, 38, 4, { pose: 'carry', head: c.s.headF });
  // The tax officer with his book, between the two.
  out += near(c, 178, 190, 62, 0, { pose: 'book', flip: true });
  out += rider(c, 246, 186, 40, 1, { flip: true });
  return out + person(c, 300, 188, 42, 3, { pose: 'staff', flip: true });
}

/** The heir between a tutor with books and a captain with a practice sword. */
export function tutorGarden(c: Ctx): string {
  let out = view(c, 112, { amp: 8 });
  // A palace wing on the left, a yard with targets on the right.
  out += box(c, X0, 30, 128, 92, c.s.wall) + box(c, X0, 20, 134, 12, c.s.roof);
  out += times(3, (i) => bay(c, 32 + i * 40, 120, 14, 64, '#3a2a20'));
  out += copse(c, [164, 190], 118, 42);
  out +=
    box(c, 350, 84, 6, 60, WOOD_DARK) +
    dot(353, 84, 20, '#e6d8b0') +
    dot(353, 84, 13, '#a8352b') +
    dot(353, 84, 5, GOLD);
  out += ln(c, 'M340 76 L322 66 M346 92 L326 98', WOOD_DARK, 1.4);
  if (hasHorses(c)) out += rider(c, 252, 136, 38, 1, { cloth: cloth(c, 0) });
  else out += house(c, 288, 140, 46, 1);
  out += ln(c, 'M210 126 L222 191', darken(c.s.earth, 0.25), 1, 0.7);
  out += table(c, 18, 156, 78, 30);
  if (c.s.arch === 'thatch' || c.s.arch === 'andes')
    // Lessons by word of mouth, with shells or knotted cords to count on.
    out +=
      times(7, (i) => dot(28 + i * 9.6, 152 - (i % 2) * 3, 3, i % 3 ? PAPER : '#c98a5a')) +
      ln(c, 'M24 144 Q56 136 90 144 M36 141 V150 M56 139 V149 M76 141 V150', '#a8352b', 1.4);
  else
    out +=
      box(c, 26, 148, 26, 8, '#8a2a22') +
      box(c, 30, 141, 24, 7, '#2f4f7a') +
      sheet(c, 62, 146, 26, 11);
  out += near(c, 122, 190, 80, 2, { pose: 'book' });
  out += near(c, 208, 188, 54, 0, { pose: 'stand', trim: GOLD });
  out += near(c, 302, 190, 82, 4, { pose: 'stand', head: c.s.soldierHead, flip: true });
  out += ln(c, 'M286 146 L252 122', '#c9a878', 3) + ln(c, 'M282 138 L276 150', WOOD_DARK, 2.4);
  return (
    out +
    basket(c, 380, 190, 24) +
    ln(c, 'M372 176 L366 156 M380 176 V152 M388 176 L394 158', WOOD, 1.8)
  );
}

// ---------------------------------------------------------------------------
// Faith

/** The inside of a place of prayer in deep perspective: lamps, a reader, the people behind. */
export function churchInterior(c: Ctx): string {
  const w = c.s.wall;
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, darken(w, 0.1));
  // Side arcades run back to a gold end wall.
  out += poly(c, lighten(w, 0.05), [X0, Y0, 150, 44, 150, 128, X0, Y1]);
  out += poly(c, lighten(w, 0.05), [X1, Y0, 270, 44, 270, 128, X1, Y1]);
  out += poly(c, '#6a4a3a', [X0, Y0, X1, Y0, 270, 44, 150, 44]);
  out += times(7, (i) => ln(c, d`M${40 + i * 57} 9 L${156 + i * 18} 44`, '#4a3028', 1.2, 0.8));
  for (const k of [-1, 1])
    for (const [t, h] of [
      [0.12, 0.92],
      [0.42, 0.72],
      [0.68, 0.55],
    ] as const) {
      const x = 210 + k * (201 - t * 158);
      const base = 191 - t * 92;
      const wide = 26 * h;
      out += bay(c, x + k * -4, base, wide * 0.7, 118 * h, k < 0 ? '#6a5648' : '#5a483c');
      out += box(c, x - k * wide - 3 * h, base - 104 * h, 7 * h, 104 * h, lighten(w, 0.3));
      out += box(c, x - k * wide - 6 * h, base - 110 * h, 13 * h, 7 * h, GOLD);
    }
  out += box(c, 150, 44, 120, 84, lighten(w, 0.16));
  out += S(c, 'M176 128 V84 Q176 50 210 50 Q244 50 244 84 V128 Z', GOLD, 0.6);
  out += times(5, (i) => ln(c, d`M210 84 L${182 + i * 14} 60`, '#a8843a', 0.8, 0.8));
  out += bay(c, 196, 100, 5, 22, '#cfe0ea') + bay(c, 224, 100, 5, 22, '#cfe0ea');
  out += poly(c, '#a08a6a', [150, 128, 270, 128, X1, Y1, X0, Y1]);
  out += ln(
    c,
    'M180 128 L104 191 M210 128 V191 M240 128 L316 191 M134 141 H286 M88 162 H332',
    '#7a6648',
    0.6,
    0.7,
  );
  out += box(c, 192, 114, 36, 14, cloth(c, 0)) + box(c, 189, 111, 42, 4, PAPER);
  out += near(c, 210, 144, 50, 1, { pose: 'book', cloth: PAPER, trim: cloth(c, 0) });
  out += person(c, 176, 144, 40, 3, { pose: 'lantern', cloth: PAPER });
  out += person(c, 246, 144, 40, 4, { pose: 'lantern', cloth: PAPER, flip: true });
  out += lamp(c, 150, 12, 62, 5) + lamp(c, 270, 12, 62, 5) + lamp(c, 210, 10, 36, 6);
  return out + backs(c, 24, 170, 196, 58) + backs(c, 252, 404, 196, 58);
}

/** Masons at work close up: a half-built arch on its timber form and a wheel-driven hoist. */
export function buildingYard(c: Ctx): string {
  let out = view(c, 120, { peaks: 46 });
  // The rising wall with its unfinished arch.
  out += poly(c, STONE, [150, 168, 150, 58, 172, 58, 172, 46, 196, 46, 196, 168]);
  out += poly(
    c,
    STONE,
    [300, 168, 300, 72, 324, 72, 324, 88, 350, 88, 350, 110, 372, 110, 372, 168],
  );
  for (let y = 60; y < 168; y += 11)
    out += ln(c, d`M151 ${y} H195 M301 ${Math.max(y, 74)} H323`, darken(STONE, 0.25), 0.5, 0.8);
  out += S(c, 'M196 94 Q248 24 300 94 L288 100 Q248 46 208 100 Z', lighten(STONE, 0.12), 0.6);
  out += ln(
    c,
    'M212 88 L222 78 M226 66 L232 56 M248 62 V50 M266 66 L262 56 M282 88 L274 78',
    INK,
    0.5,
    0.7,
  );
  // The timber form under it.
  out += ln(
    c,
    'M208 168 V102 M288 168 V102 M208 102 H288 M248 58 V168 M208 102 L248 58 L288 102 M208 140 L248 102 L288 140',
    WOOD,
    2.6,
  );
  // The hoist: a great wheel turned by walking inside it.
  out += ln(c, 'M52 170 L96 34 M96 34 L104 170 M96 34 L222 22', WOOD, 3);
  out += wheel(c, 76, 122, 36, 10);
  out += figure(c.p, 76, 156, 30, {
    cloth: cloth(c, 1),
    skin: c.s.skin[0]!,
    head: 'cap',
    pose: 'stand',
  });
  out += ln(c, 'M96 34 L84 88 M218 22 V44', '#4a3a2a', 0.8) + block(c, 206, 56, 24, 13);
  out += ground(c, 166, '#c9b48a');
  out += times(5, (i) => block(c, 110 + i * 26, 188 - (i % 2) * 5, 22, 13));
  out += near(c, 262, 188, 62, 2, { pose: 'tool', head: 'cap' }) + block(c, 286, 190, 34, 22);
  out += near(c, 362, 190, 70, 0, { pose: 'book', flip: true });
  out += person(c, 172, 46, 30, 3, { pose: 'tool', head: 'cap' });
  return out + person(c, 334, 88, 30, 4, { pose: 'carry', head: 'cap' });
}

/** A tower rises beside a long earthen ramp; an elephant draws a stone up it. */
export function templeRamp(c: Ctx): string {
  let out = view(c, 132, { amp: 8 });
  out += copse(c, [24, 52, 396], 136, 56);
  out += worship(c, worshipKind(c.setting, c.pic.faith ?? c.s.faith), 116, 146, 100);
  // The long ramp climbs to the tower's shoulder.
  out += poly(c, '#b8895a', [130, 62, 158, 60, 411, 158, 411, 176, 250, 176, 130, 152], 0.7);
  out += poly(c, '#d0a470', [130, 62, 158, 60, 411, 158, 411, 166, 150, 72], 0.5);
  out += times(8, (i) =>
    ln(c, d`M${160 + i * 26} ${84 + i * 10} V${Math.min(174, 148 + i * 5)}`, '#8a6238', 1, 0.7),
  );
  const up = (x: number) => 60 + ((x - 158) * 98) / 253;
  out += `<g transform="rotate(21 ${300} ${up(300)})">${elephant(c.p, 300, up(300) + 2, 50, { cloth: cloth(c, 1), flip: true, rider: { cloth: cloth(c, 0), skin: c.s.skin[0]!, head: c.s.head } })}</g>`;
  out += ln(c, d`M322 ${up(322) - 14} L352 ${up(352) - 8}`, '#4a3a2a', 1.2);
  out += `<g transform="rotate(21 ${364} ${up(364)})">${block(c, 350, up(364) - 3, 30, 15)}${dot(354, up(364) - 1.5, 2, WOOD)}${dot(364, up(364) - 1.5, 2, WOOD)}${dot(374, up(364) - 1.5, 2, WOOD)}</g>`;
  out += times(3, (i) => person(c, 246 - i * 26, up(246 - i * 26), 25, i, { pose: 'carry' }));
  out += ground(c, 172);
  out += times(4, (i) =>
    person(c, 190 + i * 32, 190, 34, i + 1, { pose: i % 2 ? 'tool' : 'carry' }),
  );
  out +=
    near(c, 60, 190, 64, 0, { pose: 'offer' }) +
    near(c, 100, 190, 60, 2, { pose: 'book', flip: true });
  return out + times(3, (i) => block(c, 330 + i * 26, 190, 22, 12));
}

/** Foundations pegged out with cords; donors and builders round the first stone. */
export function foundingStone(c: Ctx): string {
  let out = view(c, 96, { amp: 16 });
  out += town(c, 280, 402, 98, 20);
  out += copse(c, [22, 46, 262], 104, 38);
  // The plan on the ground in perspective: walls as trenches, cords on pegs.
  out += poly(c, '#c9a070', [128, 110, 292, 110, 372, 172, 48, 172], 0.7);
  out += poly(c, '#8a6238', [140, 115, 280, 115, 348, 166, 72, 166]);
  out += poly(c, '#c9a070', [150, 119, 270, 119, 326, 160, 94, 160]);
  out += poly(c, '#8a6238', [186, 126, 234, 126, 252, 152, 168, 152]);
  out += poly(c, '#c9a070', [191, 129, 229, 129, 243, 148, 177, 148]);
  const pegs = [128, 110, 210, 110, 292, 110, 372, 172, 48, 172, 332, 141, 88, 141] as const;
  out += ln(c, 'M122 106 H298 L382 174 H38 Z', PAPER, 0.9);
  for (let i = 0; i < pegs.length; i += 2)
    out += ln(c, d`M${pegs[i]!} ${pegs[i + 1]! + 3} v-10`, WOOD_DARK, 2);
  out +=
    block(c, 196, 144, 26, 14, '#f0ebe0') +
    times(5, (i) => dot(199 + i * 5.4, 128 - (i % 2) * 3, 2.2, i % 2 ? '#e8a03a' : '#d85a4a', 0.3));
  out +=
    near(c, 168, 156, 54, 1, { pose: 'offer' }) +
    near(c, 254, 156, 54, 0, { pose: 'raise', flip: true });
  out += near(c, 92, 190, 66, 3, { pose: 'offer' }) + near(c, 54, 188, 60, 2, { pose: 'carry' });
  out += near(c, 330, 190, 68, 4, { pose: 'staff', flip: true });
  out += near(c, 374, 188, 62, 1, { pose: 'book', flip: true });
  return out + times(3, (i) => block(c, 190 + i * 24, 188, 20, 12, '#f0ebe0'));
}

/** A walled monastery high on a rock; the abbot shows an official the land below it. */
export function monasteryHill(c: Ctx): string {
  let out = view(c, 136, { peaks: 40 });
  out += S(
    c,
    'M176 160 Q196 128 214 116 L222 84 L246 76 L262 66 H362 L376 80 L396 90 L404 122 Q411 136 411 162 Z',
    '#a89878',
    0.8,
  );
  out += ln(
    c,
    'M222 90 L236 120 L226 146 M262 70 L270 108 L256 150 M320 70 L312 112 L330 154 M376 84 L364 118 L384 156 M286 124 H306 M340 108 H356',
    '#6a5c44',
    0.8,
    0.8,
  );
  out += walls(c, 250, 374, 72, 18, { gateAt: 268 });
  out += worship(c, worshipKind(c.setting, c.pic.faith ?? c.s.faith), 312, 60, 48);
  out += house(c, 346, 58, 20, 1) + house(c, 280, 58, 18, 0);
  // The path, zig-zag, and vines in rows below.
  out += ln(c, 'M268 72 L238 92 L276 106 L228 126 L262 144 L206 166', '#e2d2a8', 4);
  out +=
    person(c, 252, 97, 13, 2, { pose: 'carry' }) + person(c, 250, 135, 16, 1, { pose: 'staff' });
  out += ground(c, 156);
  for (let r = 0; r < 4; r++)
    out += times(9, (i) =>
      dot(232 + i * 20 - r * 6, 164 + r * 8, 2.6, i % 3 ? '#4f7a3a' : '#6a3a5a', 0.3),
    );
  out += copse(c, [26, 200, 398], 164, 48);
  out += near(c, 84, 190, 76, 0, { pose: 'raise', ...PLAIN_ROBE, head: 'hood' });
  out += near(c, 136, 190, 74, 1, { pose: 'book', flip: true });
  return out + ox(c.p, 180, 190, 26);
}

/** A temple tank with steps on every side, lamps along them, the tower beyond. */
export function templeTank(c: Ctx): string {
  let out = view(c, 100, { amp: 10 });
  out += copse(c, [24, 50, 372, 398], 108, 60);
  out += worship(c, worshipKind(c.setting, c.pic.faith ?? c.s.faith), 210, 106, 74);
  const cols = ['#d8b88a', '#c4a070', '#b08a5c', '#9a7448'];
  cols.forEach((col, i) => {
    out += poly(c, col, [
      92 + i * 14,
      108 + i * 5,
      328 - i * 14,
      108 + i * 5,
      420 - i * 26,
      198 - i * 9,
      i * 26,
      198 - i * 9,
    ]);
  });
  out += poly(c, c.s.water, [148, 128, 272, 128, 316, 162, 104, 162]);
  // The tower and the lamps mirrored in the water.
  out += c.p.shape('M196 128 L224 128 L216 154 L210 160 L204 154 Z', '#d8b88a', {
    line: false,
    op: 0.35,
  });
  out += times(6, (i) =>
    ln(c, d`M${126 + i * 28} ${140 + (i % 3) * 7} q5 -2 10 0`, lighten(c.s.water, 0.5), 0.8),
  );
  const lampAt = (x: number, y: number) =>
    `<circle cx="${x}" cy="${y}" r="5" fill="#ffe29a" opacity="0.35"/>` +
    dot(x, y, 1.7, '#f6c94a', 0.3);
  for (let i = 0; i < 12; i++) out += lampAt(106 + i * 19, 113) + lampAt(30 + i * 33, 178);
  out += times(6, (i) => lampAt(94 - i * 11, 124 + i * 9) + lampAt(326 + i * 11, 124 + i * 9));
  out +=
    near(c, 74, 186, 54, 1, { pose: 'lantern' }) +
    near(c, 346, 186, 54, 3, { pose: 'offer', flip: true });
  out += person(c, 118, 170, 36, 2, { pose: 'sit', head: c.s.headF });
  return out + person(c, 300, 170, 36, 4, { pose: 'sit' });
}

/** The arcaded court of a great mosque: a fountain, and groups of the learned in talk. */
export function mosqueCourt(c: Ctx): string {
  let out = sky(c);
  out += worship(c, worshipKind(c.setting, 'islam'), 296, 92, 92);
  // The arcade on three sides.
  out +=
    box(c, 92, 64, 236, 50, lighten(c.s.wall, 0.1)) +
    crenel(c, 92, 328, 64, 4, lighten(c.s.wall, 0.1));
  out += times(7, (i) => bay(c, 110 + i * 33.4, 114, 11, 38, '#5a4030'));
  out +=
    poly(c, c.s.wall, [X0, 28, 92, 60, 92, 114, X0, 170]) +
    poly(c, c.s.wall, [X1, 28, 328, 60, 328, 114, X1, 170]);
  for (const k of [-1, 1])
    for (const [x, y, w, h] of [
      [178, 154, 21, 92],
      [146, 132, 15, 66],
    ] as const)
      out += bay(c, 210 + k * x, y, w * 0.72, h, '#5a4030');
  out += poly(c, '#e6d8b8', [92, 114, 328, 114, X1, 170, X1, Y1, X0, Y1, X0, 170]);
  out += ln(
    c,
    'M150 114 L70 191 M210 114 V191 M270 114 L350 191 M62 134 H358 M22 158 H398',
    '#b8a682',
    0.6,
    0.8,
  );
  // The fountain basin.
  out += oval(c, 210, 148, 44, 13, '#cfc0a0') + oval(c, 210, 146, 37, 9.5, c.s.water);
  out += box(c, 206, 126, 8, 18, STONE) + oval(c, 210, 126, 14, 4, STONE);
  out += ln(c, 'M210 122 Q200 116 197 126 M210 122 Q220 116 223 126', '#cfe4ee', 1);
  out += group(c, 74, 186, 58, 4, 0) + group(c, 286, 188, 60, 4, 2);
  return (
    out +
    group(c, 128, 142, 28, 3, 1) +
    group(c, 266, 142, 28, 3, 3) +
    near(c, 206, 190, 58, 1, { pose: 'book' })
  );
}

/** A great monastery from above: cells round a square, a stupa in the middle, monks walking. */
export function monasteryCourt(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, '#7f9c52');
  // Fields and a river round it, seen from the air.
  out +=
    S(c, 'M9 9 H110 Q70 60 80 100 Q60 150 9 168 Z', '#94ad5e') +
    S(c, 'M330 9 H411 V60 Q370 40 330 9 Z', c.s.water);
  out += times(6, (i) => ln(c, d`M${14 + i * 14} 12 L${10 + i * 8} 150`, '#6a8440', 0.7, 0.7));
  // The four ranges of cells as a slanted square with thickness.
  out += poly(c, '#8a5236', [210, 22, 384, 92, 384, 104, 210, 186, 36, 104, 36, 92], 0.8);
  out += poly(c, '#b8704a', [210, 22, 384, 92, 210, 172, 36, 92], 0.8);
  out += poly(c, '#d8b88a', [210, 46, 326, 92, 210, 148, 94, 92], 0.7);
  for (let i = 1; i < 11; i++) {
    const t = i / 11;
    out += ln(
      c,
      d`M${210 + 174 * t} ${22 + 70 * t} l-15 6.5 M${210 - 174 * t} ${22 + 70 * t} l15 6.5`,
      '#6a3a26',
      0.8,
    );
    out +=
      box(c, 210 + 174 * t - 3, 178 - 78 * t, 6, 7, '#3a2418', 0.3) +
      box(c, 210 - 174 * t - 3, 178 - 78 * t, 6, 7, '#3a2418', 0.3);
  }
  // The stupa stands taller than the ranges.
  out += poly(c, '#c49a6a', [168, 104, 210, 86, 252, 104, 210, 124]);
  out += worship(c, 'stupa', 210, 112, 66);
  const monk = (x: number, y: number, flip = false) =>
    person(c, x, y, 21, 0, { ...SAFFRON, flip, pose: x % 3 ? 'stand' : 'book' });
  for (const [x, y] of [
    [136, 98],
    [150, 104],
    [164, 110],
    [178, 138],
    [272, 102],
    [286, 96],
    [246, 130],
    [232, 136],
  ] as const)
    out += monk(x, y, x > 210);
  out += copse(c, [120, 300], 88, 24) + copse(c, [22, 60, 372, 398], 182, 34);
  return out + times(3, (i) => monk(150 + i * 14, 186 + (i % 2) * 2));
}

/** Teachers step ashore with books; the harbour town and its shrine welcome them. */
export function monksArrive(c: Ctx): string {
  let out = sky(c);
  out += oval(c, 118, 92, 22, 22, '#f4d27a', false);
  out += hills(c, 96, c.s.far, { bumps: 4, amp: 12, strata: false });
  out += water(c, 98);
  out += S(c, 'M236 191 Q244 122 300 108 Q360 100 411 104 V191 Z', c.s.earth, 0.7);
  out += worship(c, 'stupa', 348, 122, 72);
  out += copse(c, [276, 398], 128, 58);
  out += ship(c, c.pic.ship ?? c.s.ship, 82, 164, 142, { crew: 2 });
  out += poly(c, '#a07a4a', [140, 156, 262, 166, 262, 172, 140, 161]);
  out += ln(c, 'M168 160 V182 M200 163 V186 M232 166 V188', WOOD_DARK, 2);
  out += near(c, 176, 160, 50, 0, { ...SAFFRON, pose: 'book' });
  out += near(c, 212, 164, 52, 1, { ...SAFFRON, pose: 'staff' });
  out += near(c, 246, 168, 52, 2, { ...SAFFRON, pose: 'carry' });
  out +=
    near(c, 304, 188, 66, 0, { pose: 'offer', flip: true }) +
    near(c, 342, 188, 62, 3, { pose: 'raise', flip: true });
  out += parasol(c, 322, 190, 96, cloth(c, 1));
  return out + near(c, 384, 190, 60, 4, { pose: 'carry', flip: true });
}

// ---------------------------------------------------------------------------
// Learning

/** A lecture under a dome: the teacher raised in a niche, rings of listeners from behind. */
export function lectureHall(c: Ctx): string {
  const w = c.s.wall;
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, w);
  out += S(c, 'M60 80 Q70 9 210 9 Q350 9 360 80 Z', darken(w, 0.12), 0.6);
  out += times(9, (i) =>
    ln(c, d`M210 9 Q${120 + i * 22} 30 ${76 + i * 33.5} 80`, darken(w, 0.35), 0.7, 0.7),
  );
  out +=
    box(c, X0, 78, X1 - X0, 10, '#2a7a7a') +
    times(40, (i) => S(c, d`M${12 + i * 10} 83 l4 -3 l4 3 l-4 3 Z`, PAPER, false));
  out += bay(c, 210, 150, 46, 104, cloth(c, 1)) + bay(c, 210, 150, 38, 94, '#efe2c2');
  for (const x of [62, 118, 302, 358]) {
    out += bay(c, x, 146, 20, 50, '#6a4a2e');
    out += times(
      6,
      (i) =>
        box(c, x - 13 + i * 4.4, 122 - (i % 2) * 2, 3.8, 14, cloth(c, i), 0.3) +
        box(c, x - 13 + i * 4.4, 138 - 4, 3.8, 10, cloth(c, i + 2), 0.3),
    );
  }
  out += floor(c, 148, '#b08a62');
  out +=
    box(c, 178, 132, 64, 22, WOOD) +
    times(4, (i) => S(c, d`M${188 + i * 15} 143 l5 -6 l5 6 l-5 6 Z`, GOLD, 0.3));
  out += near(c, 210, 134, 68, 0, { pose: 'sit' });
  out +=
    ln(c, 'M232 132 L246 108 M246 132 L232 108', WOOD_DARK, 1.6) +
    poly(c, PAPER, [226, 106, 239, 111, 252, 106, 250, 98, 239, 103, 228, 98]);
  out += lamp(c, 140, 40, 98, 6) + lamp(c, 280, 40, 98, 6);
  const ring = (n: number, y: number, h: number, spread: number) =>
    times(n, (i) => {
      const t = (i + 0.5) / n - 0.5;
      return back(c, 210 + t * spread, y - Math.abs(t) * 26, h, i, { pose: 'sit' });
    });
  return out + ring(7, 176, 46, 330) + ring(8, 198, 58, 420);
}

/** A poet recites in a garden with a water channel, before the ruler on a carpet. */
export function gardenPoet(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 84, '#c8a0a0', { bumps: 5, amp: 18, strata: false });
  out += ground(c, 92, '#6f9a5a');
  out +=
    box(c, X0, 84, X1 - X0, 12, '#d8b890') +
    times(20, (i) => ln(c, d`M${16 + i * 20} 85 V95`, '#a8805a', 0.6));
  for (let i = 0; i < 7; i++) {
    const x = 30 + i * 60;
    out += tree(c, x, 104, 66, 'cypress');
    out += tree(c, x + 30, 106, 44, 'round', i % 2 ? '#e8a8b0' : '#f0c8c0');
  }
  out += tufts(c, 110, 186, 26, '#3f6b32');
  // Rill and basin.
  out +=
    poly(c, '#e6d8b8', [196, 104, 224, 104, 262, Y1, 158, Y1]) +
    poly(c, c.s.water, [202, 104, 218, 104, 246, Y1, 174, Y1]);
  out += times(5, (i) =>
    ln(c, d`M${204 - i * 4} ${118 + i * 16} q6 -3 ${12 + i * 6} 0`, '#cfe4ee', 0.8),
  );
  out += oval(c, 210, 142, 38, 12, '#e6d8b8') + oval(c, 210, 141, 31, 8.5, c.s.water);
  out += ln(c, 'M210 140 V124 M210 124 Q201 120 198 132 M210 124 Q219 120 222 132', '#e4f0f4', 1.2);
  // The ruler under an awning on the left, the poet on the right.
  out +=
    ln(c, 'M20 170 V74 M150 170 V74', GOLD, 2.4) +
    S(c, 'M12 78 L40 56 H132 L158 78 Q86 90 12 78 Z', cloth(c, 0), 0.6);
  out += carpet(c, 12, 158, 148, 28, '#a8352b');
  out += near(c, 74, 174, 74, 1, { pose: 'sit', head: 'crown' });
  out += near(c, 128, 180, 58, 4, { pose: 'sit' }) + jar(c.p, 34, 180, 20, '#2a7a9a');
  out += near(c, 306, 186, 82, 0, { pose: 'raise', flip: true });
  out += poly(c, PAPER, [292, 134, 306, 138, 306, 150, 292, 146]);
  return (
    out +
    near(c, 358, 188, 60, 2, { pose: 'sit', flip: true }) +
    near(c, 394, 186, 56, 5, { pose: 'sit', flip: true })
  );
}

/** A scholar's own tools on a table by the window, in the manner of each part of the world. */
export function instrumentsTable(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, darken(c.s.wall, 0.12));
  out += bay(c, 210, 108, 62, 94, '#1f2c56');
  for (const [x, y, r] of [
    [176, 44, 4],
    [204, 32, 3],
    [236, 52, 4.5],
    [222, 78, 3],
    [186, 80, 3],
  ] as const)
    out += star(c.p, x, y, r);
  out += near(c, 74, 218, 180, 1) + near(c, 350, 218, 176, 0, { pose: 'raise', flip: true });
  out +=
    poly(c, '#7a4e2e', [X0, 146, X1, 146, X1, Y1, X0, Y1], 0.7) +
    ln(c, 'M9 162 H411 M9 178 H411', '#4e2f1a', 0.6, 0.6);
  const a = c.s.arch;
  if (a === 'andes') {
    // Knotted cords and a counting tray.
    out += ln(c, 'M140 112 Q206 126 270 108', '#c9a878', 3);
    out += times(11, (i) => {
      const x = 148 + i * 11.4;
      const y = 116 + (i > 2 && i < 8 ? 3 : 0);
      return (
        ln(c, d`M${x} ${y} V${y + 34 + (i % 3) * 7}`, cloth(c, i), 1.8) +
        dot(x, y + 14 + (i % 4) * 4, 2, cloth(c, i)) +
        dot(x, y + 28, 2, cloth(c, i))
      );
    });
    out +=
      box(c, 278, 152, 52, 28, '#b08a5a') +
      times(12, (i) =>
        box(
          c,
          282 + (i % 4) * 12,
          155 + Math.floor(i / 4) * 8,
          9,
          6,
          i % 3 ? '#8a6a44' : PAPER,
          0.3,
        ),
      );
  } else if (a === 'meso') {
    out += times(8, (i) =>
      poly(
        c,
        i % 2 ? PAPER : '#e0d0a8',
        [132 + i * 20, 176, 152 + i * 20, 170, 152 + i * 20, 134, 132 + i * 20, 140],
        0.6,
      ),
    );
    out += times(
      8,
      (i) =>
        dot(142 + i * 20, 150, 4, cloth(c, i + 1)) +
        ln(c, d`M${137 + i * 20} 164 h10`, '#a8352b', 1.4),
    );
  } else if (a === 'thatch') {
    // A star compass laid out with shells, and a model canoe.
    out +=
      oval(c, 196, 166, 58, 17, '#c4a05a') +
      times(16, (i) =>
        dot(
          196 + Math.cos((i * Math.PI) / 8) * 48,
          166 + Math.sin((i * Math.PI) / 8) * 13,
          2.6,
          PAPER,
        ),
      );
    out += dot(196, 166, 4, '#a8352b') + `<g>${ship(c, 'voyaging_canoe', 296, 166, 62)}</g>`;
  } else {
    // A ringed sphere, an astrolabe-like disc and books.
    out += ln(c, 'M196 172 V150 M178 174 H214', '#a8843a', 4);
    for (const [rx, ry] of [
      [32, 32],
      [32, 10],
      [11, 32],
    ] as const)
      out += `<ellipse cx="196" cy="120" rx="${rx}" ry="${ry}" fill="none" stroke="${INK}" stroke-width="3.4"/><ellipse cx="196" cy="120" rx="${rx}" ry="${ry}" fill="none" stroke="${GOLD}" stroke-width="2.4"/>`;
    out += ln(c, 'M172 96 L220 144', GOLD, 2) + dot(196, 120, 6, '#3f6b9a');
    out +=
      dot(262, 158, 20, GOLD, 0.7) +
      dot(262, 158, 14, '#e8cd7a', 0.5) +
      ln(c, 'M248 152 L276 164 M262 144 V172', '#8a6a2a', 1.3) +
      dot(262, 134, 4, GOLD);
    out +=
      box(c, 124, 166, 44, 10, '#8a2a22') +
      box(c, 128, 157, 40, 9, '#2f4f7a') +
      box(c, 122, 149, 42, 8, '#3f6b3a');
  }
  return a === 'thatch' || a === 'andes' ? out : out + sheet(c, 292, 154, 40, 26);
}

// ---------------------------------------------------------------------------
// Trade

/** A long vaulted market street: shops on both sides, light falling from the roof. */
export function coveredMarket(c: Ctx): string {
  const w = c.s.wall;
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, darken(w, 0.3));
  // Vault ribs shrink towards the far gate.
  const bays = [1, 0.74, 0.55, 0.41, 0.31];
  bays.forEach((s, i) => {
    out += bay(c, 210, 102 + 89 * s, 150 * s, 176 * s, i % 2 ? darken(w, 0.02) : darken(w, 0.16));
  });
  out += bay(c, 210, 128, 24, 42, '#cfe0ea') + tree(c, 212, 128, 26);
  out += poly(c, '#c9b48a', [186, 128, 234, 128, 340, Y1, 80, Y1]);
  // Light shafts through the roof holes.
  for (const [x, t] of [
    [196, 40],
    [232, 60],
  ] as const)
    out += c.p.shape(d`M${x} ${t} h9 l22 ${150 - t} h-40 Z`, '#fff2c4', { line: false, op: 0.32 });
  // Shops: near ones large, further ones small.
  const shop = (x: number, y: number, s: number, i: number, flip: boolean) => {
    const k = flip ? -1 : 1;
    let r = poly(c, cloth(c, i), [
      x,
      y - 56 * s,
      x + k * 58 * s,
      y - 40 * s,
      x + k * 58 * s,
      y - 32 * s,
      x,
      y - 44 * s,
    ]);
    r += box(c, x - (flip ? 50 * s : 0), y - 16 * s, 50 * s, 16 * s, '#8a5e3a');
    r += person(c, x + k * 24 * s, y - 14 * s, 38 * s, i, { pose: 'offer', flip });
    r +=
      i % 2
        ? jar(c.p, x + k * 10 * s, y - 16 * s, 16 * s, cloth(c, i + 1)) +
          jar(c.p, x + k * 42 * s, y - 16 * s, 13 * s)
        : bolt(c.p, x + k * 12 * s, y - 16 * s, 20 * s, cloth(c, i + 2)) +
          bolt(c.p, x + k * 40 * s, y - 16 * s, 16 * s, cloth(c, i + 3));
    return r;
  };
  out += shop(136, 142, 0.6, 3, false) + shop(284, 142, 0.6, 4, true);
  out += shop(88, 158, 0.92, 1, false) + shop(332, 158, 0.92, 2, true);
  out += shop(12, 184, 1.5, 0, false) + shop(408, 184, 1.5, 5, true);
  out +=
    person(c, 200, 140, 24, 1) +
    person(c, 222, 144, 26, 2, { pose: 'carry' }) +
    near(c, 176, 172, 46, 3, { pose: 'carry' });
  return (
    out + near(c, 238, 186, 64, 4, { flip: true }) + near(c, 156, 192, 68, 1, { head: c.s.headF })
  );
}

/** A street of foreign merchants: tall fronts, hung cloth, packs coming off the animals. */
export function merchantStreet(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 104, c.s.far, { bumps: 2, amp: 8, strata: false });
  out += worship(c, worshipKind(c.setting, c.s.faith), 214, 118, 54);
  out += poly(c, '#c0ac86', [170, 118, 256, 118, X1, Y1, X0, Y1]);
  // Fronts step down towards the end of the street.
  out += house(c, 176, 122, 48, 2) + house(c, 252, 122, 48, 0);
  out += house(c, 130, 138, 88, 1) + house(c, 300, 138, 88, 2);
  out += house(c, 52, 164, 150, 0) + house(c, 372, 164, 150, 0);
  // Cloth hung across the street and signs of the houses.
  out += ln(c, 'M66 62 Q210 100 356 60', WOOD_DARK, 1.2);
  out += times(6, (i) =>
    poly(c, cloth(c, i), [
      104 + i * 37,
      74 + (i < 3 ? i * 4 : (5 - i) * 4),
      124 + i * 37,
      76 + (i < 3 ? i * 4 : (5 - i) * 4),
      122 + i * 37,
      98 + (i < 3 ? i * 4 : (5 - i) * 4),
      106 + i * 37,
      97 + (i < 3 ? i * 4 : (5 - i) * 4),
    ]),
  );
  if (hasHorses(c)) out += camelOrHorse(c, 278, 178, 40);
  out +=
    times(3, (i) => sack(c.p, 316 + i * 18, 188 - (i % 2) * 4, 20)) +
    bolt(c.p, 344, 176, 24, cloth(c, 1));
  out += near(c, 238, 190, 66, 3, { pose: 'carry', head: 'cap' });
  out +=
    near(c, 176, 190, 70, 0, { pose: 'offer' }) +
    near(c, 136, 188, 66, 2, { pose: 'book', flip: true });
  out += chest(c.p, 90, 190, 34, 'silver');
  return (
    out +
    person(c, 208, 150, 32, 1) +
    person(c, 226, 154, 32, 4, { pose: 'carry' }) +
    near(c, 398, 190, 60, 5, { flip: true })
  );
}

function camelOrHorse(c: Ctx, x: number, y: number, s: number): string {
  const dry = c.s.arch === 'islamic' || c.s.arch === 'sahel' || c.s.arch === 'steppe';
  return dry
    ? camel(c.p, x, y, s * 1.3, { load: cloth(c, 2) })
    : rideless(c, x, y, s, 0, cloth(c, 2));
}

/** A gold trader's balance, close to the eye; two merchants watch the beam settle. */
export function goldScales(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 88, c.s.far, { bumps: 3, amp: 8, strata: false });
  out += town(c, 130, 292, 96, 34) + ground(c, 94);
  out +=
    near(c, 66, 224, 190, 1, { pose: 'offer' }) +
    near(c, 354, 224, 190, 3, { pose: 'offer', flip: true });
  out +=
    poly(c, '#a07848', [X0, 158, X1, 158, X1, Y1, X0, Y1], 0.7) +
    ln(c, 'M9 172 H411', '#6a4a2a', 0.6, 0.6);
  // The balance.
  out += ln(c, 'M210 164 V40', INK, 4.6) + ln(c, 'M210 164 V40', GOLD, 3.2);
  out += S(c, 'M184 168 Q210 154 236 168 Z', GOLD, 0.6) + dot(210, 38, 6, GOLD, 0.7);
  out += ln(c, 'M140 58 Q210 44 280 52', INK, 5) + ln(c, 'M140 58 Q210 44 280 52', GOLD, 3.6);
  const pan = (x: number, y0: number, y: number) =>
    ln(
      c,
      d`M${x} ${y0} L${x - 30} ${y} M${x} ${y0} L${x + 30} ${y} M${x} ${y0} V${y}`,
      WOOD_DARK,
      0.9,
    );
  out +=
    pan(140, 58, 124) +
    S(c, 'M118 124 Q140 98 162 124 Z', '#f0c94a', 0.5) +
    times(9, (i) => dot(126 + i * 3.6, 119 - ((i * 5) % 9), 1.2, '#fbe48a', 0.2));
  out += S(c, 'M106 124 H174 Q140 146 106 124 Z', '#c98a3a', 0.6);
  out +=
    pan(280, 52, 116) +
    times(3, (i) => box(c, 262 + i * 13, 106 - (i % 2) * 5, 10, 10 + (i % 2) * 5, '#8a6a3a'));
  out += S(c, 'M246 116 H314 Q280 138 246 116 Z', '#c98a3a', 0.6);
  // Nuggets, weights and pouches on the table.
  out += times(7, (i) => dot(118 + i * 11, 178 + (i % 2) * 5, 3.6 + (i % 3), '#f0c94a', 0.4));
  out += times(5, (i) => S(c, d`M${244 + i * 14} 184 l3 -9 h6 l3 9 Z`, '#8a6a3a', 0.5));
  return out + sack(c.p, 318, 188, 24, '#a8703a') + sack(c.p, 340, 186, 20, '#c9a878');
}

/** A trader shows a fine horse in a ring of rope; the buyers sit under a parasol. */
export function horseFair(c: Ctx): string {
  let out = view(c, 110, { amp: 8 });
  out += tree(c, 384, 124, 70);
  out += times(5, (i) => tent(c.p, 40 + i * 32, 114 + (i % 2) * 3, 26, cloth(c, i)));
  // Horses tethered in a line behind.
  out +=
    ln(c, 'M196 116 H372', '#5a4a3a', 1.2) +
    times(5, (i) => ln(c, d`M${200 + i * 42} 126 V110`, WOOD_DARK, 1.8));
  out += times(4, (i) => rideless(c, 224 + i * 40, 134, 22, i));
  out += oval(c, 218, 166, 112, 25, lighten(c.s.earth, 0.22), 0.6);
  out += times(12, (i) => {
    const a = (i / 12) * Math.PI * 2;
    return ln(c, d`M${218 + Math.cos(a) * 112} ${166 + Math.sin(a) * 25} v-14`, WOOD_DARK, 1.8);
  });
  out += rideless(c, 220, 178, 66, 3, cloth(c, 0));
  out +=
    near(c, 296, 184, 60, 2, { pose: 'raise', flip: true }) +
    ln(c, 'M280 132 L278 130', WOOD_DARK, 1.2);
  out += parasol(c, 36, 190, 118, cloth(c, 1));
  out +=
    near(c, 58, 186, 74, 0, { pose: 'sit', trim: GOLD }) +
    near(c, 104, 190, 64, 4, { pose: 'book' });
  return (
    out +
    near(c, 372, 190, 66, 1, { pose: 'stand', flip: true }) +
    near(c, 398, 188, 58, 5, { flip: true })
  );
}

/** A horse without a rider. */
const rideless = (c: Ctx, x: number, y: number, s: number, i: number, cover?: string): string =>
  horse(c.p, x, y, s, HORSE_COLS[i % HORSE_COLS.length]!, cover ? { cloth: cover } : {});

/** Camels resting at dusk outside the town, slabs of salt stacked beside them. */
export function caravanCamp(c: Ctx): string {
  let out = sky(c);
  out += oval(c, 330, 100, 20, 20, '#e8783a', false);
  out += hills(c, 108, '#c99a5a', { bumps: 3, amp: 16 });
  out += walls(c, 14, 188, 116, 28, { gateAt: 100 });
  out += worship(c, worshipKind(c.setting, c.s.faith), 60, 92, 40);
  out += even(c, 'M7 116 Q110 110 210 114 Q310 118 413 113 V193 H7 Z', '#d8b070');
  const kneeling = (x: number, y: number, s: number, flip: boolean, load?: string) =>
    camel(c.p, x, y + s * 0.42, s, { flip, ...(load ? { load } : {}) }) +
    S(
      c,
      d`M${x - s * 0.66} ${y + s * 0.02} Q${x} ${y - s * 0.12} ${x + s * 0.62} ${y + s * 0.02} V${y + s * 0.5} H${x - s * 0.66} Z`,
      '#d8b070',
      false,
    ) +
    ln(
      c,
      d`M${x - s * 0.5} ${y - s * 0.01} Q${x} ${y - s * 0.12} ${x + s * 0.5} ${y - s * 0.01}`,
      '#a07a42',
      1,
    );
  out +=
    kneeling(232, 134, 40, false) +
    kneeling(300, 138, 44, true, cloth(c, 0)) +
    kneeling(372, 142, 46, true);
  out += kneeling(76, 168, 74, false, cloth(c, 2));
  // Salt slabs, pale and flat, tied in pairs.
  const slab = (x: number, y: number) =>
    poly(c, '#eef0ec', [x, y, x + 34, y, x + 40, y - 6, x + 6, y - 6], 0.5) +
    box(c, x, y, 34, 5, '#d4d8d4', 0.5) +
    ln(c, d`M${x + 10} ${y + 5} V${y} l6 -6 M${x + 24} ${y + 5} V${y} l6 -6`, '#8a6a3a', 0.9);
  out += times(4, (i) => slab(168, 184 - i * 7)) + times(3, (i) => slab(214, 186 - i * 7));
  out += times(3, (i) =>
    near(c, 288 + i * 34, 186 - (i % 2) * 5, 54, i, { pose: 'sit', flip: i === 2 }),
  );
  return (
    out +
    near(c, 142, 188, 62, 3, { pose: 'staff' }) +
    near(c, 392, 188, 60, 0, { pose: 'offer', flip: true })
  );
}

/** A great walled inn on the road, looked into from above; a caravan comes to its gate. */
export function caravanserai(c: Ctx): string {
  let out = view(c, 74, { amp: 22, ground: '#cdb47c' });
  out += poly(c, '#d8b98a', [92, 76, 330, 76, 372, 138, 48, 138], 0.8);
  out += poly(c, '#e6d0a4', [112, 86, 310, 86, 340, 128, 80, 128], 0.6);
  // Cells round the yard.
  out += times(9, (i) => bay(c, 124 + i * 21.4, 102, 7, 16, '#5a4030'));
  out +=
    camel(c.p, 150, 124, 22, { load: cloth(c, 0) }) +
    camel(c.p, 196, 122, 20, { flip: true }) +
    camel(c.p, 276, 124, 22, { load: cloth(c, 1), flip: true });
  out += box(c, 224, 112, 14, 8, STONE) + oval(c, 231, 112, 7, 2.4, c.s.water);
  out += person(c, 176, 126, 14, 1) + person(c, 250, 126, 14, 2);
  // The front wall and its high gate.
  out += box(c, 48, 130, 324, 34, '#d8b98a', 0.7) + crenel(c, 48, 372, 130, 4, '#d8b98a');
  for (const x of [48, 372])
    out +=
      box(c, x - 11, 116, 22, 48, '#e0c498', 0.7) + crenel(c, x - 11, x + 11, 116, 4, '#e0c498');
  out +=
    box(c, 176, 98, 68, 66, '#e6cda0', 0.8) +
    box(c, 176, 98, 68, 7, '#2a7a9a') +
    bay(c, 210, 164, 22, 54, '#2a7a9a') +
    bay(c, 210, 164, 16, 44, '#3a2418');
  out += times(
    5,
    (i) => bay(c, 78 + i * 20, 158, 6, 18, '#b8946a') + bay(c, 262 + i * 20, 158, 6, 18, '#b8946a'),
  );
  out += S(c, 'M9 191 Q120 176 196 164 H226 Q220 180 160 191 Z', '#e2d2a4', 0.5);
  out +=
    camel(c.p, 62, 188, 32, { load: cloth(c, 3) }) +
    camel(c.p, 112, 184, 28, { load: cloth(c, 2) });
  return (
    out +
    person(c, 146, 184, 28, 0, { pose: 'staff' }) +
    near(c, 300, 190, 46, 4, { pose: 'raise', flip: true }) +
    near(c, 330, 190, 44, 2, { pose: 'book', flip: true })
  );
}

/** Goods laid out on mats in rows before a pyramid: a market without stalls. */
export function matMarket(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 64, c.s.far, { bumps: 3, amp: 12, strata: false });
  out += worship(c, worshipKind(c.setting, c.pic.faith ?? c.s.faith), 330, 84, 68);
  out += town(c, 24, 250, 80, 22);
  out += box(c, X0, 80, X1 - X0, 112, '#d8c49a', 0.6);
  out += ln(c, 'M9 104 H411 M9 134 H411', '#bfa878', 0.6, 0.7);
  const goods = (x: number, y: number, s: number, i: number) => {
    let r = poly(
      c,
      i % 2 ? '#c9a45a' : cloth(c, i),
      [x - 22 * s, y - 9 * s, x + 22 * s, y - 9 * s, x + 27 * s, y + 7 * s, x - 27 * s, y + 7 * s],
      0.5,
    );
    const kind = i % 5;
    r += times(4, (k) => {
      const gx = x + (-15 + k * 10) * s;
      const gy = y + (k % 2 ? 2 : -1) * s;
      if (kind === 0)
        return (
          dot(gx, gy, 3 * s, '#7a3a22', 0.4) + dot(gx + 3 * s, gy + 2 * s, 2.6 * s, '#8a4a2a', 0.4)
        );
      if (kind === 1)
        return poly(
          c,
          '#1f1f24',
          [gx - 3 * s, gy + 3 * s, gx, gy - 6 * s, gx + 3 * s, gy + 3 * s],
          0.4,
        );
      if (kind === 2) return jar(c.p, gx, gy + 3 * s, 11 * s, k % 2 ? '#b0603a' : '#c9a03a');
      if (kind === 3) return bolt(c.p, gx, gy + 3 * s, 10 * s, cloth(c, k));
      return basket(c, gx, gy + 4 * s, 9 * s, '#d9b24a');
    });
    return r;
  };
  [
    [96, 0.72, 58, 5],
    [124, 1, 76, 5],
    [164, 1.35, 104, 4],
  ].forEach(([y, s, step, n], row) => {
    out += times(n!, (i) => {
      const x = 48 + (row % 2) * 24 + i * step!;
      const j = i + row * 2;
      return (
        person(c, x, y! - 8 * s!, 30 * s!, j, { pose: 'sit', head: j % 2 ? c.s.headF : c.s.head }) +
        goods(x, y!, s!, j)
      );
    });
  });
  out +=
    person(c, 92, 116, 32, 1, { pose: 'carry' }) + person(c, 254, 114, 32, 4, { pose: 'staff' });
  return (
    out +
    near(c, 148, 190, 60, 2, { pose: 'carry' }) +
    near(c, 286, 192, 62, 0, { pose: 'offer' }) +
    near(c, 398, 190, 56, 3, { flip: true })
  );
}

/** Two courts exchange grain and cloth on a river bank, as an old treaty asks. */
export function boatExchange(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 78, c.s.far, { bumps: 3, amp: 12, strata: false });
  out += copse(c, [30, 70, 300, 380], 88, 34);
  out += water(c, 86, c.s.water, 152);
  out +=
    ship(c, c.pic.ship ?? c.s.ship, 104, 142, 138, { crew: 2 }) +
    ship(c, c.pic.ship ?? c.s.ship, 336, 112, 58, { flip: true });
  out += S(c, 'M9 150 Q120 140 210 148 Q320 152 411 140 V191 H9 Z', c.s.earth, 0.7);
  out += reeds(c, 372, 150, 26) + reeds(c, 14, 158, 26);
  // Mats with measured goods between the two parties.
  out += poly(c, '#c9a45a', [138, 164, 286, 164, 300, 186, 124, 186]);
  out += times(3, (i) =>
    sack(c.p, 146 + i * 17, 182 - (i % 2) * 5, 21, i % 2 ? '#d8c49a' : '#c9a878'),
  );
  out +=
    times(3, (i) => bolt(c.p, 214 + i * 6, 183 - i * 7, 30, cloth(c, i + 1))) +
    basket(c, 268, 182, 20, '#d9b24a');
  out +=
    near(c, 104, 188, 68, 0, { pose: 'book', head: 'turban', cloth: '#efe6d2' }) +
    near(c, 66, 186, 62, 1, { pose: 'carry', head: 'turban' });
  out +=
    near(c, 318, 188, 68, 2, { pose: 'offer', flip: true, trim: GOLD }) +
    near(c, 356, 186, 62, 3, { pose: 'staff', flip: true });
  return out + person(c, 178, 150, 32, 4, { pose: 'carry', head: 'turban' });
}

/** The first fruits: rows of stacked yams on a wide green before the ruler's house. */
export function firstFruits(c: Ctx): string {
  let out = sky(c, 'teal');
  out += water(c, 70, c.s.water, 90);
  out += ground(c, 88, '#6f9f4e');
  out += copse(c, [20, 46, 382, 400], 104, 62);
  // The ruler's house: a long thatch on posts, open to the green.
  out +=
    box(c, 146, 84, 128, 26, '#5a3e2a') + times(6, (i) => box(c, 144 + i * 25, 78, 5, 34, WOOD));
  out += S(c, 'M124 84 Q150 32 186 30 H234 Q270 32 296 84 Q210 74 124 84 Z', '#c4a05a', 0.7);
  out += times(9, (i) => ln(c, d`M${142 + i * 17} 78 L${176 + i * 8.6} 34`, '#8a6a34', 0.6, 0.7));
  out +=
    near(c, 210, 110, 44, 0, { pose: 'sit' }) +
    person(c, 174, 110, 32, 2, { pose: 'sit' }) +
    person(c, 246, 110, 32, 3, { pose: 'sit' });
  const heap = (x: number, y: number, s: number) => {
    let r = '';
    for (let row = 0; row < 4; row++)
      r += times(4 - row, (i) =>
        oval(
          c,
          x + (i - (3 - row) / 2) * s * 0.42,
          y - row * s * 0.24,
          s * 0.25,
          s * 0.14,
          (i + row) % 2 ? '#8a5a34' : '#a06a3e',
          0.45,
        ),
      );
    return r;
  };
  for (const [x, y, s] of [
    [70, 130, 22],
    [140, 132, 22],
    [280, 132, 22],
    [350, 130, 22],
    [54, 156, 30],
    [366, 156, 30],
  ] as const)
    out += heap(x, y, s);
  out += poleLoad(c, 104, 186, 58, 1, '#8a5a34') + poleLoad(c, 216, 188, 60, 3, '#6f8f3a');
  out += near(c, 330, 190, 62, 0, { pose: 'carry', flip: true });
  return (
    out +
    near(c, 40, 190, 58, 2, { pose: 'carry' }) +
    near(c, 386, 190, 58, 1, { pose: 'offer', flip: true })
  );
}
