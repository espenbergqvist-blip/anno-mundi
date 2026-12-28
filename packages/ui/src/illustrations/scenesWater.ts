/**
 * Phase 19 (W13): event scenes of seas, rivers, floods and water works. Floods are shown through
 * the land and the people who cope with them, not through loss of life.
 */
import { d, darken, lighten } from '../portraits/color.ts';
import { banner, house, town, walls, worship, worshipKind } from './buildings.ts';
import {
  GOLD,
  INK,
  X0,
  X1,
  Y0,
  Y1,
  bird,
  crowd,
  hills,
  mountains,
  ox,
  person,
  rr,
  ship,
  sky,
  tree,
  water,
  type Ctx,
} from './kit.ts';
import { SETTING_STYLE } from './settings.ts';
import {
  STONE,
  WOOD,
  WOOD_DARK,
  S,
  back,
  basket,
  box,
  cart,
  cloth,
  copse,
  digger,
  dot,
  even,
  ground,
  ln,
  near,
  oval,
  parasol,
  poleLoad,
  poly,
  rider,
  sheet,
  skiff,
  times,
  tufts,
  view,
  wheel,
} from './sceneKit.ts';

/** The silt-heavy water of the Yellow River in flood. */
const SILT = '#b8924e';
const DIKE = '#a88a56';

const ripples = (c: Ctx, col: string, y0: number, y1: number, n: number): string => {
  let path = '';
  for (let i = 0; i < n; i++) path += d`M${rr(c, 12, 396)} ${rr(c, y0, y1)} q4.5 -3 9 0` + ' ';
  return ln(c, path, lighten(col, 0.42), 0.8, 0.9);
};

/** Foam-edged waves, for rough water. */
function billow(c: Ctx, y: number, h: number, col: string, off = 0): string {
  let path = `M${X0} ${Y1} V${y}`;
  let foam = `M${X0} ${y}`;
  for (let x = X0 - off; x < X1; x += 56) {
    const seg = d`C${x + 18} ${y - h * 0.2} ${x + 26} ${y - h} ${x + 42} ${y - h} C${x + 36} ${y - h * 0.5} ${x + 44} ${y - h * 0.1} ${x + 56} ${y}`;
    path += ` ${seg}`;
    foam += ` ${seg}`;
  }
  return S(c, `${path} L${X1 + 60} ${Y1} Z`, col, 0.6) + ln(c, foam, '#e8f0f2', 1.4);
}

// ---------------------------------------------------------------------------
// Ships and shores

/** One of the great treasure ships close by, with small boats at its side for scale. */
export function greatShip(c: Ctx): string {
  let out = sky(c) + hills(c, 118, c.s.far, { bumps: 4, amp: 18, strata: false }) + water(c, 118);
  const kind = c.pic.ship ?? c.s.ship;
  out +=
    ship(c, kind, 44, 132, 46) +
    ship(c, kind, 372, 130, 42, { flip: true }) +
    ship(c, kind, 334, 126, 28, { flip: true });
  out += ship(c, kind, 206, 174, 246, { crew: 6 });
  // Extra detail on the great hull: ports, painted eye, stern house, streamers.
  out +=
    times(8, (i) => box(c, 136 + i * 20, 143, 9, 8, '#2a1a12', 0.5)) +
    dot(312, 146, 7, '#f2ece0', 0.8) +
    dot(313, 146, 3.2, INK, 0);
  out +=
    box(c, 88, 58, 34, 24, '#a8352b', 0.7) +
    S(c, 'M80 60 Q92 56 96 44 H114 Q118 56 130 60 Z', c.s.roof, 0.7) +
    times(3, (i) => box(c, 93 + i * 9, 64, 6, 10, '#f0d890', 0.4));
  out += ln(c, 'M168 14 q14 -5 26 2 q-10 4 -26 3 M236 14 q14 -5 26 2 q-10 4 -26 3', '#a8352b', 1.6);
  // Planking, a painted band and two smaller sails fore and aft.
  out += ln(c, 'M110 122 H314 M116 132 H318 M122 160 H300 M128 168 H292', '#3e2012', 0.9, 0.8);
  out += ln(c, 'M112 126 H316', GOLD, 2.2);
  const lugsail = (x: number, y: number, h: number) =>
    ln(c, d`M${x} ${y} V${y - h * 1.1}`, WOOD, 2.4) +
    poly(c, '#b0573a', [
      x - h * 0.3,
      y - h,
      x + h * 0.24,
      y - h * 1.05,
      x + h * 0.34,
      y - h * 0.24,
      x - h * 0.34,
      y - h * 0.2,
    ]) +
    times(4, (i) =>
      ln(c, d`M${x - h * 0.31} ${y - h * (0.84 - i * 0.16)} H${x + h * 0.28}`, '#5e2a1a', 0.9),
    );
  out += lugsail(284, 106, 64) + lugsail(140, 100, 56);
  out += skiff(c, 342, 182, 74, 3) + skiff(c, 66, 180, 66, 2);
  return out + bird(c.p, 316, 50, 6) + bird(c.p, 334, 42, 5) + bird(c.p, 50, 60, 5);
}

/** A narrow strait from a height: watchtowers on both shores, patrols among the traders. */
export function straitPatrol(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, c.s.water, false);
  out += ripples(c, c.s.water, 16, 186, 60);
  out +=
    S(
      c,
      'M9 9 H290 Q260 34 214 40 Q170 48 150 78 Q120 104 74 104 Q40 108 9 134 Z',
      '#d8c890',
      0.6,
    ) +
    S(c, 'M9 9 H278 Q250 28 206 34 Q160 42 140 70 Q112 96 70 96 Q40 98 9 122 Z', c.s.earth, 0.6);
  out +=
    S(c, 'M411 62 Q372 72 354 100 Q330 124 290 132 Q250 142 236 191 H411 Z', '#d8c890', 0.6) +
    S(c, 'M411 74 Q382 82 364 108 Q340 132 298 142 Q262 150 250 191 H411 Z', c.s.earth, 0.6);
  // Forest and hills as rounded heaps, as on old charts.
  const mound = (x: number, y: number, s: number) =>
    S(
      c,
      d`M${x - s} ${y} Q${x - s * 0.5} ${y - s * 1.2} ${x} ${y - s * 1.1} Q${x + s * 0.6} ${y - s} ${x + s} ${y} Z`,
      c.s.hill,
      0.5,
    );
  out +=
    mound(36, 40, 18) +
    mound(66, 32, 20) +
    mound(102, 38, 16) +
    mound(30, 74, 14) +
    mound(392, 126, 16) +
    mound(366, 158, 20) +
    mound(396, 176, 18);
  out += copse(c, [126, 170, 208, 60, 296, 322, 284], 60, 20);
  const tower = (x: number, y: number) =>
    poly(c, STONE, [x - 9, y, x - 6, y - 32, x + 6, y - 32, x + 9, y]) +
    box(c, x - 9, y - 38, 18, 7, WOOD, 0.6) +
    poly(c, c.s.roof, [x - 12, y - 38, x, y - 50, x + 12, y - 38]) +
    banner(c, x, y - 48, 22, cloth(c, 1));
  out += tower(122, 92) + tower(304, 156) + town(c, 24, 88, 92, 20) + town(c, 330, 402, 190, 24);
  const kind = c.pic.ship ?? c.s.ship;
  out +=
    ship(c, kind, 330, 44, 40, { flip: true }) +
    ship(c, kind, 268, 84, 52, { flip: true }) +
    ship(c, kind, 196, 130, 62, { flip: true }) +
    ship(c, kind, 104, 178, 74, { flip: true, crew: 2 });
  return (
    out +
    skiff(c, 232, 104, 32, 2) +
    skiff(c, 160, 160, 38, 2) +
    skiff(c, 214, 182, 40, 3, { head: c.s.soldierHead }) +
    skiff(c, 382, 34, 26, 1)
  );
}

/** From inside a maize field: far off, small sails on an empty sea. */
export function farShore(c: Ctx): string {
  let out = sky(c) + water(c, 88, '#3a7a9a');
  const kind = c.pic.ship ?? c.s.ship;
  out += ship(c, kind, 252, 98, 26) + ship(c, kind, 286, 95, 20) + ship(c, kind, 226, 95, 18);
  out +=
    S(c, 'M9 130 Q120 116 230 128 Q330 138 411 122 V191 H9 Z', '#e4d09a', 0.6) +
    ln(c, 'M9 128 Q120 113 230 125 Q330 135 411 119', '#f4f8f6', 2.4);
  // Canoe drawn up on the sand, nets drying, thatched houses at the left.
  out +=
    S(
      c,
      'M196 158 Q216 170 268 166 Q300 162 316 148 Q292 158 262 158 Q222 160 196 158 Z',
      WOOD,
      0.7,
    ) + ln(c, 'M206 160 Q250 166 306 154', '#a07a4a', 1);
  const isle: Ctx = { ...c, setting: 'polynesia', s: SETTING_STYLE.polynesia };
  out += house(isle, 56, 146, 60, 0) + house(isle, 108, 140, 46, 1);
  out += tree(c, 160, 146, 92, 'palm') + tree(c, 20, 150, 78, 'palm');
  const people = [
    [214, 150, 38, 0],
    [240, 154, 38, 1],
    [332, 152, 40, 2],
  ] as const;
  for (const [x, y, h, i] of people)
    out += back(c, x, y, h, i, {
      head: 'hair',
      cloth: ['#efe6d2', '#a8573a', '#c49a62'][i]!,
      skin: ['#b98257', '#a87248', '#93613c'][i]!,
      pose: i === 2 ? 'raise' : 'stand',
    });
  // Maize stalks close to the eye frame the view.
  const maize = (x: number, h: number, k: number) =>
    ln(c, d`M${x} 196 Q${x + 2 * k} ${196 - h * 0.5} ${x + k} ${196 - h}`, '#5a7a34', 3) +
    times(4, (i) => {
      const y = 190 - h * (0.18 + i * 0.2);
      const s = i % 2 ? -k : k;
      return S(
        c,
        d`M${x} ${y} Q${x + s * 16} ${y - 18} ${x + s * 34} ${y - 4} Q${x + s * 16} ${y - 9} ${x} ${y + 3} Z`,
        i % 2 ? '#6f9440' : '#5f8438',
        0.5,
      );
    }) +
    oval(c, x + 6 * k, 196 - h * 0.52, 4, 10, '#e6bc4a', 0.5) +
    ln(
      c,
      d`M${x + k} ${196 - h} l-5 -11 M${x + k} ${196 - h} v-13 M${x + k} ${196 - h} l5 -11`,
      '#c9a85a',
      1.4,
    );
  return (
    out +
    maize(22, 128, 1) +
    maize(52, 104, -1) +
    maize(82, 82, 1) +
    maize(398, 140, -1) +
    maize(368, 112, 1) +
    maize(340, 84, -1)
  );
}

/** Boat builders at work on a great double canoe under a high thatched shed. */
export function canoeYard(c: Ctx): string {
  let out =
    sky(c, 'teal') +
    water(c, 92, c.s.water, 120) +
    S(c, 'M9 116 Q210 108 411 118 V191 H9 Z', '#e0cd98', 0.7);
  out += copse(c, [22, 398], 128, 92);
  // The shed: tall posts, a sweeping thatch open at the end.
  out +=
    S(c, 'M36 92 Q80 20 150 14 H282 Q346 20 384 92 Q340 72 210 70 Q84 72 36 92 Z', '#c4a05a', 0.8) +
    times(15, (i) =>
      ln(
        c,
        d`M${52 + i * 23} ${84 - (i < 8 ? i : 14 - i) * 2} L${138 + i * 10.4} 16`,
        '#8a6a34',
        0.7,
        0.7,
      ),
    );
  for (const x of [66, 124, 296, 354]) out += box(c, x - 4, 74, 8, 86, WOOD, 0.6);
  out += ln(c, 'M66 84 H354 M124 74 L160 40 M296 74 L262 40', WOOD, 3);
  // Two hulls on chocks, joined by the first beams.
  const hull = (y: number, col: string) =>
    S(
      c,
      d`M70 ${y - 20} Q96 ${y} 150 ${y} H276 Q328 ${y} 356 ${y - 22} Q320 ${y - 11} 276 ${y - 11} H150 Q104 ${y - 11} 70 ${y - 20} Z`,
      col,
      0.8,
    );
  out +=
    hull(142, darken(WOOD, 0.14)) +
    times(6, (i) => ln(c, d`M${148 + i * 26} 132 L${142 + i * 27} 158`, '#a07a4a', 4)) +
    times(4, (i) =>
      poly(c, WOOD_DARK, [
        120 + i * 60,
        178,
        126 + i * 60,
        164,
        138 + i * 60,
        164,
        144 + i * 60,
        178,
      ]),
    ) +
    hull(168, '#8a5e38') +
    ln(c, 'M92 160 Q150 164 276 164 Q316 162 340 154', '#5a3a22', 0.8);
  out +=
    person(c, 170, 134, 42, 1, { pose: 'tool' }) +
    person(c, 246, 134, 42, 2, { pose: 'tool', flip: true });
  out +=
    near(c, 54, 190, 64, 0, { pose: 'raise' }) +
    near(c, 320, 190, 62, 3, { pose: 'tool', flip: true }) +
    near(c, 110, 192, 60, 4, { pose: 'carry' });
  // Shavings, an adze and coiled cord.
  out +=
    times(9, (i) => ln(c, d`M${168 + i * 15} ${186 + (i % 2) * 3} q3 -4 6 0`, '#e6c88a', 1.4)) +
    dot(376, 182, 8, '#c9a878', 0.6) +
    dot(376, 182, 4, '#a88a5a', 0.5);
  return out;
}

/** Home from a long voyage: a canoe grounds on the beach by day and the village runs to it. */
export function canoeLanding(c: Ctx): string {
  let out =
    sky(c, 'teal') +
    `<circle cx="78" cy="42" r="16" fill="#f6e2a0" stroke="${INK}" stroke-width="0.5"/>`;
  out +=
    S(c, 'M250 92 Q300 40 340 34 Q380 34 411 62 V98 H240 Z', '#4f8a52', 0.7) +
    ln(c, 'M300 60 L292 92 M340 36 L334 92 M372 40 L382 90', '#2f5f38', 0.8);
  out +=
    water(c, 90, '#2f8a9a') +
    ln(c, 'M9 104 q12 -6 24 0 q12 -6 24 0 q12 -6 24 0 q12 -6 24 0', '#eef8f6', 1.6);
  out +=
    S(c, 'M150 191 Q190 146 270 132 Q340 120 411 122 V191 Z', '#ecd9a6', 0.7) +
    ln(c, 'M150 188 Q190 142 270 128 Q340 116 411 118', '#f6fbfa', 2.6);
  out += ship(c, 'voyaging_canoe', 106, 176, 188, { crew: 4 });
  out += house(c, 366, 130, 44, 0, 'thatch') + copse(c, [318, 398, 340], 132, 66);
  out += near(c, 216, 182, 56, 0, { pose: 'carry' }) + near(c, 246, 176, 54, 2, { pose: 'offer' });
  out += times(6, (i) =>
    near(c, 288 + i * 22, 182 - (i % 3) * 8, 52 - (i % 3) * 4, i + 1, {
      pose: i % 2 ? 'raise' : 'stand',
      flip: true,
    }),
  );
  return (
    out +
    basket(c, 232, 190, 18, '#d9b24a') +
    basket(c, 264, 188, 16, '#a8573a') +
    bird(c.p, 200, 40, 6) +
    bird(c.p, 220, 34, 5)
  );
}

/** A steersman's view over the bow: a long white cloud above new mountains at sunrise. */
export function landfall(c: Ctx): string {
  let out =
    box(c, X0, Y0, X1 - X0, Y1 - Y0, '#e8b88a', false) +
    box(c, X0, Y0, X1 - X0, 40, '#7a90a8', false) +
    box(c, X0, 49, X1 - X0, 14, '#b8a8a0', false);
  out += `<circle cx="318" cy="92" r="24" fill="#f6d27a"/><circle cx="318" cy="92" r="34" fill="#f6d27a" opacity="0.3"/>`;
  out +=
    mountains(c, 112, '#4a6a62', 7, 48) +
    S(c, 'M9 114 Q60 98 120 104 Q200 96 270 106 Q350 98 411 106 V122 H9 Z', '#33564a', 0.6);
  // The long cloud lies along the whole coast.
  out += c.p.shape(
    'M20 66 Q40 52 74 58 Q100 44 140 54 Q176 42 214 53 Q250 42 286 54 Q330 46 352 58 Q388 54 404 66 Q330 76 210 74 Q90 78 20 66 Z',
    '#fbf6ec',
    { line: 0.4, op: 0.95 },
  );
  out +=
    water(c, 114, '#3a6a86') +
    ln(
      c,
      'M300 120 H338 M306 128 H344 M296 137 H336 M310 146 H342 M302 156 H330',
      '#f6dc9a',
      2.4,
      0.75,
    );
  // The two bows, the deck and the crew from behind.
  for (const k of [-1, 1])
    out +=
      S(
        c,
        d`M${210 + k * 84} 196 Q${210 + k * 88} 158 ${210 + k * 62} 122 Q${210 + k * 58} 112 ${210 + k * 54} 122 Q${210 + k * 48} 160 ${210 + k * 38} 196 Z`,
        k < 0 ? '#7a5232' : '#6a4428',
        0.9,
      ) +
      ln(c, d`M${210 + k * 58} 118 Q${210 + k * 62} 158 ${210 + k * 60} 194`, '#c49a62', 1.4) +
      S(
        c,
        d`M${210 + k * 58} 122 q${k * 4} -14 ${k * -4} -20 q${k * -8} 6 ${k * -4} 18 Z`,
        '#8a5e38',
        0.7,
      );
  out +=
    box(c, 130, 172, 160, 22, '#a07a4a', 0.8) +
    times(12, (i) => ln(c, d`M${136 + i * 13.4} 172 V194`, '#6a4a2a', 0.8));
  out +=
    ln(c, 'M210 194 V20', WOOD, 5) +
    S(c, 'M214 176 Q300 120 288 24 Q262 84 214 100 Z', '#e0c890', 0.8) +
    S(c, 'M206 176 Q150 130 150 38 Q168 84 206 100 Z', '#d6bc80', 0.8);
  out +=
    back(c, 168, 188, 66, 0, { pose: 'raise', head: 'hair' }) +
    back(c, 254, 188, 64, 2, { head: 'hair' });
  return (
    out +
    back(c, 210, 196, 56, 1, { head: 'hair' }) +
    bird(c.p, 90, 86, 8) +
    bird(c.p, 116, 80, 6) +
    bird(c.p, 370, 34, 6)
  );
}

/** Storm seas break over a chain of sand banks between two shores. */
export function stormShoals(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, '#5a6a76', false);
  out += times(7, (i) =>
    c.p.shape(
      d`M${-20 + i * 66} ${26 + (i % 3) * 11} q30 -26 62 -8 q30 -14 48 10 q-50 16 -110 -2 Z`,
      i % 2 ? '#3a4652' : '#48545f',
      { line: false, op: 0.9 },
    ),
  );
  out += ln(c, 'M306 20 L292 46 L304 48 L286 84', '#f6eebc', 2);
  out +=
    S(c, 'M9 96 Q40 80 92 94 L104 108 H9 Z', c.s.hill, 0.7) +
    S(c, 'M411 90 Q372 78 330 96 L318 108 H411 Z', c.s.hill, 0.7);
  out += worship(c, worshipKind(c.setting, 'hindu'), 40, 94, 48) + copse(c, [74, 370, 392], 94, 32);
  out += S(c, 'M9 106 H411 V191 H9 Z', '#3a6070', 0.6);
  // What is left of the causeway of shoals.
  out += times(9, (i) =>
    oval(
      c,
      118 + i * 25,
      112 + Math.sin(i * 0.9) * 2 + (i > 3 && i < 6 ? 60 : 0),
      11,
      3,
      '#d8c08a',
      0.5,
    ),
  );
  out += ln(
    c,
    'M106 110 q10 -9 18 0 q8 -9 16 0 M206 110 q10 -12 20 0 q8 -12 18 0 q8 -9 16 0 M286 110 q8 -9 16 0',
    '#eef4f4',
    2,
  );
  out += billow(c, 132, 22, '#466f80', 10);
  out += `<g transform="rotate(-11 210 138)">${ship(c, c.pic.ship ?? c.s.ship, 206, 142, 60, { crew: 2 })}</g>`;
  out += billow(c, 154, 26, '#3a5f70', 34) + billow(c, 182, 32, '#2e4f60', 4);
  return out;
}

// ---------------------------------------------------------------------------
// Floods

/** Water stands to the eaves; boats go from roof to roof. */
export function floodVillage(c: Ctx): string {
  const col = c.setting === 'east_asia' ? SILT : darken(c.s.water, 0.05);
  let out = sky(c) + hills(c, 80, c.s.far, { bumps: 3, amp: 14, strata: false });
  out += worship(c, worshipKind(c.setting, c.s.faith), 330, 100, 66) + town(c, 280, 330, 96, 20);
  out += even(c, 'M9 94 H411 V191 H9 Z', col) + ripples(c, col, 100, 188, 60);
  const drowned = (x: number, y: number, s: number, i: number) =>
    house(c, x, y + s * 0.34, s, i) +
    c.p.shape(
      d`M${x - s * 0.9} ${y} Q${x} ${y - 3} ${x + s * 0.9} ${y} V${y + s * 0.42} H${x - s * 0.9} Z`,
      col,
      { line: false },
    ) +
    ln(
      c,
      d`M${x - s * 0.7} ${y + 1} q${s * 0.2} -3 ${s * 0.4} 0 q${s * 0.2} 3 ${s * 0.4} 0 q${s * 0.2} -3 ${s * 0.4} 0`,
      '#eef4f4',
      1,
    );
  out +=
    drowned(150, 112, 34, 1) +
    drowned(210, 108, 30, 2) +
    drowned(74, 122, 50, 0) +
    drowned(252, 138, 58, 1) +
    drowned(372, 146, 66, 0);
  out +=
    copse(c, [124, 294], 112, 30) +
    c.p.shape('M110 104 H308 V114 H110 Z', col, { line: false, op: 0.55 });
  out +=
    person(c, 252, 108, 26, 2, { pose: 'raise' }) +
    person(c, 378, 106, 30, 4, { pose: 'raise', flip: true });
  // The near boat takes a family aboard.
  out += skiff(c, 316, 168, 66, 2) + skiff(c, 166, 176, 156, 4);
  out += ln(c, 'M104 128 L70 188', WOOD_DARK, 2.4) + box(c, 196, 158, 18, 10, '#8a6a4a');
  return (
    out +
    times(4, (i) => ln(c, d`M${30 + i * 11} 188 q1 -12 ${-3 + i * 2} -20`, '#5a7a3a', 1.4)) +
    bird(c.p, 200, 46, 5)
  );
}

/** The dike gives way: brown water pours through the gap towards the eye. */
export function dikeBreach(c: Ctx): string {
  let out = sky(c) + hills(c, 52, c.s.far, { bumps: 4, amp: 10, strata: false });
  out += S(c, 'M9 56 H411 V112 H9 Z', SILT, 0.6) + ripples(c, SILT, 62, 90, 40);
  // Two stumps of the dike and the fan of water between them.
  out +=
    S(c, 'M9 191 V150 H411 V191 Z', '#8f9c56', 0.6) +
    times(6, (i) => ln(c, d`M9 ${156 + i * 6} H411`, '#6f7f40', 0.7, 0.6));
  out += even(
    c,
    'M170 88 H262 Q276 108 306 130 Q366 156 411 164 V191 H9 V170 Q80 158 126 132 Q158 108 170 88 Z',
    '#a88242',
    0.8,
  );
  out += ln(
    c,
    'M184 92 Q176 120 120 160 M204 92 Q200 130 172 186 M224 92 Q226 130 236 188 M244 92 Q258 124 316 172 M256 92 Q280 126 380 170',
    '#dcc08a',
    1.8,
    0.9,
  );
  out += ln(
    c,
    'M150 128 q12 -10 22 0 q12 -10 22 0 q12 -10 22 0 q12 -10 22 0 q12 -10 22 0 M96 158 q14 -10 26 0 q14 -10 26 0 q14 -10 26 0 q14 -10 26 0 q14 -10 26 0 q14 -10 26 0 q14 -10 26 0',
    '#f0e2c0',
    2.2,
  );
  out +=
    poly(c, DIKE, [9, 80, 152, 78, 172, 88, 164, 100, 140, 122, 9, 128], 0.9) +
    poly(c, lighten(DIKE, 0.2), [9, 80, 152, 78, 172, 88, 9, 92], 0.6);
  out +=
    poly(c, DIKE, [411, 80, 280, 78, 260, 88, 270, 100, 296, 122, 411, 128], 0.9) +
    poly(c, lighten(DIKE, 0.2), [411, 80, 280, 78, 260, 88, 411, 92], 0.6);
  out +=
    times(5, (i) => tree(c, 24 + i * 24, 84, 26, 'round', '#6f8f4a')) +
    times(4, (i) => tree(c, 398 - i * 24, 84, 26, 'round', '#6f8f4a'));
  out +=
    times(3, (i) => person(c, 118 + i * 16, 88, 28, i, { pose: i === 1 ? 'raise' : 'carry' })) +
    times(3, (i) =>
      person(c, 316 - i * 16, 88, 28, i + 3, { pose: i ? 'carry' : 'raise', flip: true }),
    );
  // Roofs and tree tops in the path of the water.
  out +=
    house(c, 62, 186, 46, 1) +
    house(c, 354, 190, 50, 0) +
    c.p.shape(
      'M24 172 Q60 166 100 172 V191 H24 Z M314 176 Q352 170 392 176 V191 H314 Z',
      '#a88242',
      { line: false },
    ) +
    ln(
      c,
      'M30 173 q8 -4 16 0 q8 -4 16 0 q8 -4 16 0 M320 177 q8 -4 16 0 q8 -4 16 0 q8 -4 16 0',
      '#f0e2c0',
      1.4,
    );
  return out;
}

/** Soldiers dig through a dike on an order; an army waits on the far bank. */
export function dikeCut(c: Ctx): string {
  let out =
    sky(c) + hills(c, 60, c.s.far, { bumps: 3, amp: 10, strata: false }) + ground(c, 64, '#a8a868');
  // The far bank with its host.
  out +=
    crowd(c, 226, 404, 74, 13, 2, { spears: true, head: c.s.soldierHead }) +
    times(5, (i) => banner(c, 240 + i * 38, 76, 34, cloth(c, i))) +
    times(3, (i) => rider(c, 160 + i * 26, 78, 13, i, { lance: true, head: 'conical' }));
  out += S(c, 'M9 84 Q210 78 411 86 V138 L9 96 Z', SILT, 0.6) + ripples(c, SILT, 88, 104, 26);
  // The dike runs from far left to near right.
  out +=
    poly(c, DIKE, [9, 88, 411, 128, 411, 191, 230, 191, 9, 126], 0.9) +
    poly(c, lighten(DIKE, 0.22), [9, 88, 411, 128, 411, 156, 9, 104], 0.6);
  // The cut, water just starting to run.
  out +=
    poly(c, '#7a5e34', [176, 105, 236, 111, 252, 191, 142, 191], 0.8) +
    poly(c, SILT, [192, 107, 218, 109, 222, 191, 178, 191], 0.5) +
    ln(c, 'M200 112 Q196 150 200 190 M210 112 Q214 150 210 190', '#e6cfa0', 1.4);
  out +=
    digger(c, 152, 128, 40, 1) +
    digger(c, 256, 136, 42, 2, true) +
    digger(c, 124, 176, 52, 3) +
    digger(c, 274, 184, 54, 4, true);
  out +=
    person(c, 100, 122, 36, 5, { pose: 'carry' }) +
    basket(c, 90, 180, 18, '#8a6a3a') +
    S(c, 'M286 191 Q300 172 322 176 Q342 178 348 191 Z', '#8a6a3a', 0.6);
  out +=
    rider(c, 356, 158, 48, 0, { flip: true, flag: cloth(c, 0) }) +
    near(c, 396, 178, 54, 1, { pose: 'spear', head: c.s.soldierHead, flip: true });
  return (
    out +
    times(4, (i) =>
      person(c, 26 + i * 20, 104 + i * 2, 24, i, { pose: 'spear', head: c.s.soldierHead }),
    )
  );
}

/** The river has gone: boats lie on cracked mud, and people walk where it ran. */
export function dryChannel(c: Ctx): string {
  let out =
    sky(c) + hills(c, 58, c.s.far, { bumps: 3, amp: 10, strata: false }) + ground(c, 64, '#a8a868');
  out += S(
    c,
    'M411 74 Q330 70 290 80 Q250 92 200 84 Q160 78 130 86 Q190 100 250 98 Q310 88 411 92 Z',
    SILT,
    0.6,
  );
  out += town(c, 300, 396, 74, 18);
  // Banks of the old bed on both sides.
  out +=
    S(c, 'M9 96 Q130 92 178 112 Q120 130 84 191 H9 Z', '#94a058', 0.7) +
    S(c, 'M411 110 Q300 100 250 114 Q320 136 344 191 H411 Z', '#94a058', 0.7) +
    S(c, 'M178 112 Q214 104 250 114 Q320 136 344 191 H84 Q120 130 178 112 Z', '#cdb282', 0.8);
  let cracks = '';
  for (let i = 0; i < 34; i++) {
    const y = rr(c, 122, 188);
    const w = 30 + (y - 118) * 1.5;
    const x = 214 + rr(c, -w, w);
    cracks +=
      d`M${x} ${y} l${rr(c, 5, 11)} ${rr(c, -3, 3)} l${rr(c, 3, 8)} ${rr(c, 2, 6)} M${x} ${y} l${rr(c, -7, -3)} ${rr(c, 2, 5)}` +
      ' ';
  }
  out += ln(c, cracks, '#8a6a42', 0.8, 0.9);
  const hulk = (x: number, y: number, s: number, tilt: number) =>
    `<g transform="rotate(${tilt} ${x} ${y})">` +
    ln(c, d`M${x} ${y - s * 0.12} V${y - s * 0.62}`, WOOD, s * 0.03) +
    S(
      c,
      d`M${x - s * 0.5} ${y - s * 0.24} L${x - s * 0.4} ${y} H${x + s * 0.4} L${x + s * 0.5} ${y - s * 0.24} Q${x} ${y - s * 0.12} ${x - s * 0.5} ${y - s * 0.24} Z`,
      '#7a5232',
      0.7,
    ) +
    box(c, x - s * 0.24, y - s * 0.3, s * 0.26, s * 0.14, '#a07a4a', 0.5) +
    ln(c, d`M${x - s * 0.42} ${y - s * 0.09} H${x + s * 0.42}`, '#4e3018', 0.8) +
    '</g>';
  out += hulk(200, 128, 40, 8) + hulk(256, 138, 48, -12) + hulk(168, 178, 108, 11);
  out += ln(c, 'M206 184 Q250 190 268 176', '#5a4a36', 1.2);
  // Willows on the bank; people walking the bed.
  for (const [x, y, h] of [
    [40, 150, 74],
    [386, 156, 80],
    [100, 116, 36],
    [310, 118, 38],
  ] as const) {
    out += ln(
      c,
      d`M${x} ${y} Q${x + h * 0.06} ${y - h * 0.4} ${x} ${y - h * 0.62}`,
      '#6a4a2a',
      h * 0.07,
    );
    out += times(9, (i) =>
      ln(
        c,
        d`M${x} ${y - h * 0.66} Q${x + (i - 4) * h * 0.11} ${y - h * 0.86} ${x + (i - 4) * h * 0.1} ${y - h * 0.26 - (i % 2) * h * 0.08}`,
        i % 2 ? '#7f9c4a' : '#6a8a3e',
        h * 0.05,
      ),
    );
  }
  out += person(c, 224, 146, 26, 3, { pose: 'carry' }) + person(c, 212, 120, 16, 1);
  return (
    out +
    near(c, 288, 188, 60, 0, { pose: 'raise' }) +
    near(c, 322, 190, 58, 4, { pose: 'carry', flip: true }) +
    near(c, 62, 190, 52, 2, { pose: 'staff' })
  );
}

/** The plain from the air: sheets of water, a walled town left as an island, the broken line. */
export function floodPlain(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, SILT, false) + ripples(c, SILT, 14, 188, 80);
  // What still stands dry.
  const isle = (path: string) => S(c, path, '#9aa25c', 0.6);
  out +=
    isle('M9 9 H120 Q96 34 60 40 Q30 44 9 60 Z') +
    isle('M300 9 H411 V48 Q360 44 330 30 Q310 22 300 9 Z') +
    isle('M9 150 Q50 140 84 158 Q104 172 100 191 H9 Z') +
    isle('M330 191 Q340 164 374 156 Q396 152 411 158 V191 Z');
  out +=
    times(5, (i) => ln(c, d`M${16 + i * 18} 14 l-7 24`, '#76803e', 0.8, 0.7)) +
    times(4, (i) => ln(c, d`M${338 + i * 18} 12 l10 26`, '#76803e', 0.8, 0.7));
  // The dike as a long raised line with its two gaps.
  const line = (path: string) =>
    ln(c, path, INK, 9.4) + ln(c, path, DIKE, 8) + ln(c, path, lighten(DIKE, 0.35), 3);
  out +=
    line('M9 78 Q60 62 104 66') + line('M146 60 Q190 48 226 54') + line('M270 58 Q330 70 411 62');
  out += ln(
    c,
    'M112 60 Q122 84 108 108 M124 58 Q134 84 130 112 M236 54 Q246 80 236 104 M250 54 Q264 78 266 104',
    '#f0e2c0',
    1.8,
  );
  // The town within its walls, slanted.
  out +=
    oval(c, 214, 138, 96, 38, '#a8a868', 0.6) +
    poly(c, '#8a7c6a', [214, 102, 296, 136, 296, 146, 214, 180, 132, 146, 132, 136], 0.8) +
    poly(c, '#d2c298', [214, 102, 296, 136, 214, 170, 132, 136], 0.8) +
    poly(c, '#c0ad84', [214, 110, 278, 136, 214, 162, 150, 136], 0.5);
  out +=
    house(c, 214, 126, 18, 0) +
    house(c, 184, 136, 18, 1) +
    house(c, 244, 136, 18, 2) +
    house(c, 198, 150, 18, 0) +
    house(c, 230, 150, 18, 1) +
    worship(c, worshipKind(c.setting, c.s.faith), 214, 144, 34);
  for (const [x, y] of [
    [214, 104],
    [294, 140],
    [134, 140],
    [214, 176],
  ] as const)
    out +=
      box(c, x - 6, y - 12, 12, 14, '#b8aa94', 0.6) +
      poly(c, c.s.roof, [x - 10, y - 11, x, y - 20, x + 10, y - 11]);
  out += skiff(c, 336, 116, 40, 2) + skiff(c, 72, 116, 42, 2) + skiff(c, 316, 172, 30, 1);
  // Tree tops and one lost roof.
  for (const [x, y] of [
    [40, 104],
    [58, 98],
    [364, 86],
    [382, 92],
    [126, 178],
    [150, 188],
    [372, 134],
  ] as const)
    out += dot(x, y, 6, '#5f7f42', 0.5) + ln(c, d`M${x - 9} ${y + 5} h18`, '#e6cfa0', 1.2);
  out +=
    poly(c, c.s.roof, [40, 140, 50, 130, 66, 130, 76, 140]) +
    person(c, 30, 186, 24, 1, { pose: 'raise' }) +
    person(c, 48, 188, 24, 2) +
    person(c, 382, 186, 24, 3, { pose: 'raise', flip: true });
  return out;
}

/** Families walk along the crown of a dike with all they own, water on both sides. */
export function refugeesDike(c: Ctx): string {
  let out =
    sky(c) +
    hills(c, 66, c.s.far, { bumps: 4, amp: 12, strata: false }) +
    even(c, 'M9 70 H411 V191 H9 Z', SILT) +
    ripples(c, SILT, 78, 118, 50);
  out +=
    town(c, 34, 120, 82, 18) +
    c.p.shape('M20 76 H130 V86 H20 Z', SILT, { line: false }) +
    times(6, (i) => dot(240 + i * 27, 88 + (i % 2) * 8, 6, '#5f7f42', 0.5));
  out += walls(c, 330, 404, 88, 15) + skiff(c, 196, 104, 34, 2);
  // The dike's crown.
  out +=
    S(c, 'M9 132 Q200 112 411 126 V191 H9 Z', DIKE, 0.9) +
    S(c, 'M9 132 Q200 112 411 126 V152 Q200 142 9 164 Z', lighten(DIKE, 0.24), 0.6) +
    tufts(c, 164, 188, 26, '#6f7f40') +
    ln(c, 'M9 178 Q200 162 411 172', '#8a6e40', 0.8, 0.7);
  out += S(c, 'M9 186 Q210 174 411 184 V191 H9 Z', SILT, 0.6);
  out += times(4, (i) =>
    person(c, 338 + i * 17, 132, 22 - i, i, { pose: i % 2 ? 'carry' : 'stand' }),
  );
  out +=
    ox(c.p, 276, 144, 34) +
    cart(c, 226, 148, 48, '#8a6a4a') +
    box(c, 208, 108, 14, 12, '#a8352b') +
    basket(c, 236, 114, 14, '#d9b24a');
  out +=
    near(c, 304, 146, 44, 2, { pose: 'staff' }) +
    near(c, 178, 154, 48, 3, { pose: 'carry', head: c.s.headF }) +
    near(c, 156, 154, 28, 1);
  // A mother with a child by the hand, an old man, a man with a carrying pole.
  out +=
    near(c, 118, 162, 54, 4, { head: c.s.headF }) +
    near(c, 138, 162, 32, 5) +
    poleLoad(c, 30, 166, 52, 0, '#a07a4a');
  return out;
}

/** Hundreds raise a dike: baskets of earth, bundles of brushwood, a surveyor's flags. */
export function dikeWorkers(c: Ctx): string {
  let out =
    sky(c) +
    hills(c, 60, c.s.far, { bumps: 3, amp: 10, strata: false }) +
    S(c, 'M9 64 H411 V120 H9 Z', SILT, 0.6) +
    ripples(c, SILT, 70, 100, 40);
  out += skiff(c, 80, 86, 44, 2) + skiff(c, 330, 80, 36, 2);
  out += S(c, 'M9 191 V138 Q120 128 180 104 Q250 84 411 92 V191 Z', DIKE, 0.9);
  // Layers of rammed earth and brushwood show in the cut face.
  out += times(6, (i) =>
    ln(
      c,
      d`M${20 + i * 20} ${152 + i * 6} Q${180 + i * 10} ${122 + i * 12} 411 ${108 + i * 13}`,
      i % 2 ? '#7a5e34' : '#c9aa70',
      i % 2 ? 1 : 2.4,
      0.9,
    ),
  );
  const bundle = (x: number, y: number, s: number) =>
    box(c, x, y - s * 0.4, s * 1.5, s * 0.4, '#8a7a3a', 0.6) +
    dot(x + s * 1.5, y - s * 0.2, s * 0.2, '#b8a45a', 0.5) +
    ln(
      c,
      d`M${x + s * 0.4} ${y - s * 0.4} V${y} M${x + s * 1.05} ${y - s * 0.4} V${y}`,
      '#4e3a1e',
      1.4,
    );
  out += times(
    5,
    (i) =>
      ln(c, d`M${200 + i * 44} ${100 - i * 2} V${66 - i * 2}`, WOOD_DARK, 1.6) +
      poly(
        c,
        i % 2 ? '#a8352b' : '#f2ece0',
        [200 + i * 44, 66 - i * 2, 216 + i * 44, 70 - i * 2, 200 + i * 44, 75 - i * 2],
        0.4,
      ),
  );
  // Lines of carriers climb the slope.
  for (let r = 0; r < 3; r++)
    out += times(9 - r, (i) =>
      person(c, 168 + r * 16 + i * 27, 116 + r * 19 - i * 2.4, 22 + r * 4, i + r, {
        pose: i % 2 ? 'carry' : 'tool',
        head: 'conical',
        cloth: ['#6a6a5a', '#8a7a52', '#5a6a7a', '#9a8a6a'][(i + r) % 4]!,
      }),
    );
  out += poleLoad(c, 26, 186, 54, 1, '#8a6a3a') + poleLoad(c, 128, 188, 56, 3, '#8a6a3a');
  out += bundle(222, 188, 26) + bundle(230, 178, 26) + bundle(266, 188, 26);
  return (
    out +
    near(c, 336, 190, 68, 0, { pose: 'raise', flip: true }) +
    near(c, 378, 190, 64, 2, { pose: 'book', flip: true })
  );
}

/** A stone sluice on a canal, its boards lowered; barges wait and an official inspects. */
export function sluice(c: Ctx): string {
  let out = view(c, 84, { amp: 12, ground: '#9aa866' });
  out += copse(c, [24, 60, 366, 400], 96, 44) + house(c, 330, 98, 34, 0);
  // Canal in perspective, higher behind the gate than before it.
  out +=
    poly(c, c.s.water, [176, 86, 244, 86, 296, 126, 124, 126], 0.6) +
    ln(c, 'M170 96 h20 M206 102 h24 M160 112 h26 M224 116 h30', lighten(c.s.water, 0.5), 1);
  out += ship(c, 'junk', 196, 112, 42) + ship(c, 'junk', 232, 98, 28);
  // The stone gate.
  const st = '#c9bfae';
  out +=
    poly(c, st, [40, 122, 126, 118, 126, 176, 40, 184], 0.9) +
    poly(c, st, [380, 122, 294, 118, 294, 176, 380, 184], 0.9) +
    times(4, (i) =>
      ln(
        c,
        d`M40 ${134 + i * 13} L126 ${130 + i * 12} M380 ${134 + i * 13} L294 ${130 + i * 12}`,
        darken(st, 0.3),
        0.7,
      ),
    );
  out +=
    box(c, 126, 122, 168, 52, '#7a5232', 0.8) +
    times(5, (i) => ln(c, d`M126 ${131 + i * 9} H294`, '#4a2e18', 1.2));
  out += times(5, (i) => ln(c, d`M${144 + i * 33} 170 q-4 8 -9 14`, '#dfeaf0', 2.4));
  for (const x of [120, 300])
    out += box(c, x - 6, 70, 12, 60, '#8e8474', 0.8) + box(c, x - 9, 64, 18, 8, st, 0.6);
  out +=
    ln(c, 'M112 78 H308', WOOD, 5) +
    ln(c, 'M168 80 V122 M252 80 V122', '#c9b48a', 1.6) +
    dot(168, 78, 6, '#a07a4a', 0.7) +
    dot(252, 78, 6, '#a07a4a', 0.7);
  out +=
    poly(c, c.s.water, [108, 178, 312, 178, 350, 192, 70, 192], 0.6) +
    ln(c, 'M130 184 q8 -4 16 0 M200 186 q8 -4 16 0 M268 184 q8 -4 16 0', '#eef4f4', 1.4);
  out +=
    person(c, 104, 121, 34, 3, { pose: 'tool' }) +
    person(c, 318, 120, 34, 4, { pose: 'tool', flip: true });
  out +=
    near(c, 58, 190, 70, 0, { pose: 'raise' }) +
    near(c, 28, 190, 58, 2, { pose: 'book' }) +
    parasol(c, 82, 190, 92, cloth(c, 0));
  return out + near(c, 372, 190, 62, 1, { pose: 'offer', flip: true }) + sheet(c, 340, 146, 22, 16);
}

// ---------------------------------------------------------------------------
// Water works

/** A great wooden wheel lifts the river to an aqueduct above the orchards. */
export function waterwheel(c: Ctx): string {
  let out = sky(c) + hills(c, 92, c.s.far, { bumps: 3, amp: 16, strata: false }) + ground(c, 100);
  out +=
    copse(c, [262, 290, 318, 346, 374, 400], 122, 44) +
    copse(c, [276, 304, 334, 364, 392], 142, 48);
  // The aqueduct marches off to the right.
  out += box(c, 196, 34, 216, 14, STONE, 0.8) + ln(c, 'M198 38 H411', c.s.water, 3);
  out += times(5, (i) => {
    const x = 206 + i * 44;
    return S(
      c,
      d`M${x} 48 H${x + 44} V${112 - i * 3} H${x + 36} V74 Q${x + 36} 56 ${x + 22} 56 Q${x + 8} 56 ${x + 8} 74 V${112 - i * 3} H${x} Z`,
      i % 2 ? STONE : lighten(STONE, 0.08),
      0.7,
    );
  });
  out +=
    S(c, 'M9 150 Q210 134 411 158 V191 H9 Z', c.s.water, 0.7) + ripples(c, c.s.water, 156, 186, 26);
  out += box(c, 100, 96, 16, 84, '#b8aa8c', 0.8) + box(c, 200, 96, 12, 76, '#b8aa8c', 0.8);
  // The wheel, its paddles and jars.
  out += wheel(c, 150, 100, 74, 16) + wheel(c, 150, 100, 40, 16);
  out += times(24, (i) => {
    const a = (i / 24) * Math.PI * 2;
    const x = 150 + Math.cos(a) * 78;
    const y = 100 + Math.sin(a) * 78;
    return box(c, x - 4, y - 5, 8, 10, i % 2 ? '#b0603a' : '#c87a4a', 0.5);
  });
  out +=
    ln(c, 'M170 26 Q194 24 200 38 M176 30 Q190 30 197 40', '#dcecf4', 2) +
    c.p.shape('M60 166 Q150 156 240 168 V191 H60 Z', c.s.water, { line: false, op: 0.9 }) +
    ln(c, 'M92 168 q12 -8 22 0 q12 -8 22 0 q12 -8 22 0 q12 -8 22 0', '#eef6f8', 2);
  out +=
    S(c, 'M9 170 Q50 164 84 176 L92 191 H9 Z', c.s.earth, 0.7) +
    S(c, 'M250 191 Q300 166 411 168 V191 Z', c.s.earth, 0.7);
  out += near(c, 34, 188, 62, 0, { pose: 'raise' }) + near(c, 66, 190, 58, 2, { pose: 'book' });
  return (
    out +
    near(c, 330, 190, 60, 3, { pose: 'tool', flip: true }) +
    near(c, 372, 190, 58, 1, { pose: 'offer', flip: true })
  );
}

/** Fields from above, cut by a net of channels; farmers argue at the small gates. */
export function channels(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, '#8fae4a', false);
  out +=
    S(c, 'M9 9 H411 V34 Q300 52 200 40 Q100 30 9 46 Z', c.s.water, 0.7) +
    ripples(c, c.s.water, 14, 34, 24) +
    ship(c, c.pic.ship ?? c.s.ship, 330, 34, 44);
  // Slanted plots with their own crops.
  const cols = ['#8fae4a', '#c9b850', '#7a9c44', '#b8c060', '#a89a4a', '#6f9440'];
  for (let r = 0; r < 4; r++)
    for (let k = -1; k < 7; k++) {
      const y0 = 48 + r * 37;
      const y1 = y0 + 37;
      const x = 6 + k * 72 + r * 26;
      const col = cols[(k + 7 + r * 2) % 6]!;
      out += poly(c, col, [x, y0, x + 68, y0 + 3, x + 94, y1, x + 26, y1 - 3], 0.5);
      out += times(4, (i) =>
        ln(c, d`M${x + 14 + i * 15} ${y0 + 5} l18 28`, darken(col, 0.22), 0.9, 0.7),
      );
    }
  const ditch = (path: string, w: number) =>
    ln(c, path, '#6a5a34', w + 2.4) + ln(c, path, c.s.water, w);
  for (let r = 0; r < 4; r++) out += ditch(d`M9 ${50 + r * 37} L411 ${56 + r * 37}`, 4);
  out += ditch('M70 40 L176 194', 7) + ditch('M214 42 L320 194', 7) + ditch('M344 44 L411 140', 6);
  // Little gates of boards.
  for (const [x, y] of [
    [77, 50],
    [103, 88],
    [222, 54],
    [274, 130],
    [154, 162],
  ] as const)
    out +=
      box(c, x - 9, y - 7, 18, 9, WOOD, 0.7) +
      ln(
        c,
        d`M${x - 9} ${y + 3} V${y - 13} M${x + 9} ${y + 3} V${y - 13} M${x - 11} ${y - 13} H${x + 11}`,
        WOOD_DARK,
        1.8,
      );
  out += copse(c, [30, 396, 188, 372], 90, 40) + tree(c, 34, 178, 52);
  out +=
    digger(c, 122, 78, 26, 1) +
    digger(c, 300, 102, 28, 3, true) +
    digger(c, 210, 116, 30, 2) +
    digger(c, 346, 154, 34, 5, true) +
    person(c, 60, 112, 28, 4, { pose: 'carry' });
  return (
    out +
    near(c, 128, 190, 62, 0, { pose: 'raise' }) +
    near(c, 206, 190, 62, 3, { pose: 'raise', flip: true }) +
    near(c, 238, 190, 58, 2, { pose: 'staff', flip: true }) +
    near(c, 96, 188, 54, 5, { pose: 'tool' })
  );
}

/** Workers deepen an empty reservoir step by step, the temple towers behind them. */
export function diggingBasin(c: Ctx): string {
  let out = view(c, 82, { amp: 10 });
  out +=
    copse(c, [22, 50, 78, 342, 370, 398], 90, 48) +
    worship(c, worshipKind(c.setting, c.s.faith), 210, 86, 64);
  const cols = ['#c9a878', '#b89360', '#a8824e', '#967040'];
  cols.forEach((col, i) => {
    out += poly(
      c,
      col,
      [
        60 + i * 22,
        90 + i * 9,
        360 - i * 22,
        90 + i * 9,
        418 - i * 26,
        192 - i * 9,
        2 + i * 26,
        192 - i * 9,
      ],
      0.7,
    );
  });
  out +=
    poly(c, '#7a6a4a', [150, 128, 270, 128, 306, 158, 114, 158], 0.6) +
    poly(c, c.s.water, [176, 134, 244, 134, 262, 150, 158, 150], 0.5);
  out +=
    digger(c, 142, 146, 28, 1) +
    digger(c, 280, 148, 28, 2, true) +
    digger(c, 170, 160, 32, 3) +
    digger(c, 250, 162, 32, 4, true);
  // Chains of baskets up both flights.
  out +=
    times(5, (i) =>
      person(c, 108 - i * 14, 146 - i * 11, 27 - i * 2, i, { pose: 'carry', flip: true }),
    ) +
    times(5, (i) => person(c, 312 + i * 14, 146 - i * 11, 27 - i * 2, i + 2, { pose: 'carry' }));
  out +=
    near(c, 60, 188, 58, 2, { pose: 'carry' }) +
    near(c, 98, 190, 60, 3, { pose: 'carry' }) +
    basket(c, 210, 188, 24, '#8a6a3a') +
    basket(c, 238, 190, 22, '#8a6a3a') +
    basket(c, 184, 190, 20);
  return (
    out +
    parasol(c, 352, 192, 104, cloth(c, 0)) +
    near(c, 326, 190, 66, 0, { pose: 'raise', flip: true }) +
    near(c, 378, 190, 60, 1, { pose: 'book', flip: true })
  );
}
