/**
 * Places of worship, one chain for every faith: outside views only, no sacred figures, and the
 * same care and splendour for all. The great faiths follow the building manner of the region.
 */
import type { K } from './kit.ts';
import {
  BLUE,
  BRICK,
  DARK,
  DARKWOOD,
  GOLD,
  GREEN,
  GREY,
  LEAD,
  MUD,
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
  type Dome,
  type Open,
} from './kit.ts';
import type { Draw } from './chains.ts';
import { hall, lookOf, lotus, stair, sweep, tower } from './halls.ts';
import { cross, flame, regionLeaf, rock, tiers, tree, water, type Leaf } from './things.ts';

/** A nave seen from its side with a front tower or gable. */
function nave(
  k: K,
  x: number,
  y: number,
  w: number,
  h: number,
  wall: string,
  roof: string,
  open: Open = 'round',
): void {
  k.b_(x, y, w, h, wall, 'stone');
  k.o(x - w * 0.44, x + w * 0.44, y - h * 0.22, 5, h * 0.5, Math.max(2, Math.round(w / 13)), open);
  k.roof(x, y - h + 1, w + 5, Math.min(18, w * 0.32), roof, 0.9);
}

/** A bell or church tower with a pointed roof and a cross. */
export function steeple(
  k: K,
  x: number,
  y: number,
  w: number,
  h: number,
  wall: string,
  roof: string,
  cap: number,
  open: Open = 'round',
): void {
  k.b_(x, y, w, h, wall, 'stone');
  k.o(x - w * 0.42, x + w * 0.42, y - h + w * 0.86, w * 0.26, w * 0.52, 2, open);
  k.t(x, y - h + 1, w + 4, cap, roof);
  cross(k, x, y - h - cap + 1, 7);
}

const latin: Draw = (k, v) => {
  const { wall, roof } = lookOf(k);
  k.folk = 1 + v * 2;
  if (k.set === 'norse') return stave(k, v);
  if (v === 1) {
    nave(k, 56, Y, 44, 20, wall, roof);
    k.p(q`M22 ${Y}V48L34 34L46 48V${Y}z`, wall);
    k.pole('M19 50L34 33L49 50', roof, 2.4);
    k.o(28, 40, Y, 9, 18).c(34, 52, 3, DARK, 0);
    cross(k, 34, 33, 12);
  } else if (v === 2) {
    nave(k, 60, Y, 60, 28, wall, roof);
    steeple(k, 24, Y, 24, 46, wall, roof, 22);
    k.o(16, 32, Y, 10, 18);
  } else {
    // Two west towers, a great round window and flying arches.
    k.land = 'court';
    k.t(50, 38, 40, 22, roof);
    k.b_(50, Y, 46, 48, wall, 'stone');
    k.c(50, 50, 10, '#4f74b0').c(50, 50, 4, GOLD, 0.6);
    k.l('M50 41V59M41 50H59', WHITE, k.fine ? 0.8 : 1.6);
    k.o(34, 66, Y, 9, 22, 3, 'point');
    steeple(k, 20, Y, 22, 54, wall, LEAD, 24, 'point');
    steeple(k, 80, Y, 22, 54, wall, LEAD, 24, 'point');
    k.pole(q`M4 ${Y}V60L10 52M96 ${Y}V60L90 52`, wall, 3);
  }
};

/** Timber churches of the north, with roofs over roofs. */
function stave(k: K, v: number): void {
  const wood = '#8a5a34';
  const roof = '#43342a';
  const w = [44, 56, 72][v - 1]!;
  k.b_(50, Y, w, 16, wood, 'plank');
  k.o(40, 60, Y, 10, 13);
  let y = Y - 15;
  for (const i of range(v + 1)) {
    const ww = (w + 10) * (1 - i * 0.27);
    k.t(50, y, ww, 20, i % 2 ? lighten(roof, 0.12) : roof);
    y -= 14;
    if (i < v) k.b_(50, y + 3, ww * 0.42, 9, wood, 'plank');
  }
  cross(k, 50, y - 4, 9);
  if (v === 3)
    for (const x of [9, 91]) {
      k.b_(x, Y, 12, 26, wood, 'plank').t(x, Y - 25, 20, 22, roof);
      cross(k, x, Y - 46, 6);
    }
}

const reformed: Draw = (k, v) => {
  // Plain bright houses for the spoken word, with large clear windows. [U] a late form
  const wall = '#f1ebdc';
  const { roof } = lookOf(k);
  k.folk = 2 + v * 2;
  if (v === 1) {
    k.b_(50, Y, 52, 26, wall).roof(50, Y - 25, 60, 22, roof, 0.7);
    k.o(26, 44, Y - 6, 7, 14, 2, 'flat', '#5a7a94').o(56, 74, Y - 6, 7, 14, 2, 'flat', '#5a7a94');
    k.o(44, 56, Y, 9, 18, 1, 'flat');
  } else if (v === 2) {
    // An eight-sided preaching house with a little open turret.
    k.b_(50, Y, 64, 30, wall);
    k.dim(q`M18 ${Y}V${Y - 30}h16V${Y}z`, 0.1);
    k.o(20, 80, Y - 7, 8, 18, 4, 'point', '#5a7a94');
    k.p('M12 55L38 30H62L88 55z', roof);
    k.b_(50, 31, 14, 10, WOOD).o(44, 56, 31, 4, 7, 2, 'round', WHITE).t(50, 22, 20, 14, roof);
    k.c(50, 7, 2.4, GOLD, 0.6);
  } else {
    k.b_(54, Y, 84, 32, wall);
    k.o(16, 94, Y - 8, 8, 19, 5, 'point', '#5a7a94');
    k.roof(54, Y - 31, 92, 22, roof, 0.84);
    k.b_(22, Y, 22, 58, wall)
      .o(14, 30, Y - 40, 6, 11, 2, 'point')
      .c(22, 58, 4, '#5a7a94', 0.6);
    k.b_(22, 27, 14, 9, WOOD).t(22, 19, 20, 16, LEAD).o(15, 29, Y, 9, 18);
  }
};

function drumDome(
  k: K,
  x: number,
  y: number,
  r: number,
  wall: string,
  c: string,
  kind: Dome = 'half',
  h = r * 1.1,
): void {
  k.b_(x, y, r * 1.7, r * 0.8, wall);
  k.o(x - r * 0.8, x + r * 0.8, y - 1, r * 0.22, r * 0.55, 3);
  k.dome(x, y - r * 0.8, r, h, c, kind);
}

const orthodox: Draw = (k, v) => {
  k.folk = 1 + v * 2;
  if (k.set === 'caucasus') return georgianChurch(k, v, '#e6cfa2', '#8f6d4c');
  const slav = k.set === 'slavic';
  const wall = slav ? '#f2ead8' : '#e6c8a4';
  const kind: Dome = slav ? 'onion' : 'half';
  const dome = slav ? '#3f7f5c' : LEAD;
  const tex = slav ? 'none' : 'band';
  const up = slav ? 1.9 : 1.1;
  const big = (x: number, y: number, r: number, c: string) => {
    drumDome(k, x, y, r, wall, c, kind, r * up);
    cross(k, x, y - r * 0.8 - r * up, 8);
  };
  if (v === 1) {
    k.b_(50, Y, 42, 28, wall, tex);
    k.o(43, 57, Y, 10, 18);
    k.roof(50, Y - 27, 48, 6, lookOf(k).roof, 0.8);
    big(50, Y - 32, 13, dome);
  } else if (v === 2) {
    k.b_(50, Y, 66, 30, wall, tex);
    k.o(20, 80, Y, 9, 19, 3);
    k.p('M16 55Q28 40 39 55Q50 38 61 55Q72 40 84 55z', wall);
    big(26, 50, 8, dome);
    big(74, 50, 8, dome);
    big(50, 46, 14, slav ? GOLD : dome);
  } else {
    k.land = 'court';
    k.b_(50, Y, 88, 24, wall, tex);
    k.o(8, 92, Y, 8, 17, 6);
    k.b_(50, Y - 23, 60, 16, wall, tex);
    k.o(24, 76, Y - 25, 5, 9, 5);
    const c = GOLD;
    big(14, Y - 23, 8, slav ? '#3f7f5c' : c);
    big(86, Y - 23, 8, slav ? '#3f7f5c' : c);
    big(28, 46, 8, c);
    big(72, 46, 8, c);
    big(50, 46, 16, c);
  }
};

/** Cross-shaped stone churches with a pointed drum. */
export function georgianChurch(k: K, v: number, wall: string, roof: string): void {
  const spire = (x: number, y: number, r: number, h: number) => {
    k.b_(x, y, r * 2, h, wall, 'stone').o(x - r, x + r, y - h * 0.2, r * 0.34, h * 0.5, 3);
    k.t(x, y - h + 1, r * 2 + 5, r * 1.9, roof);
    cross(k, x, y - h - r * 1.9 + 2, 7);
  };
  const w = [46, 64, 84][v - 1]!;
  const h = [18, 22, 26][v - 1]!;
  if (v === 3) for (const x of [10, 90]) spire(x, Y, 7, 26);
  k.b_(50, Y, w, h, wall, 'stone').roof(50, Y - h + 1, w + 6, 8, roof, 0.8);
  spire(50, Y - h - 5, 8 + v * 1.6, 14 + v * 3);
  k.p(
    q`M${50 - 9 - v} ${Y}V${Y - h - 3}L50 ${Y - h - 14}L${59 + v} ${Y - h - 3}V${Y}z`,
    lighten(wall, 0.12),
  );
  k.pole(q`M${47 - 9 - v} ${Y - h}L50 ${Y - h - 15}L${62 + v} ${Y - h}`, roof, 2);
  k.o(44, 56, Y, 9, 17);
  if (v > 1) k.o(50 - w / 2 + 2, 38 - v, Y - 4, 5, 11, 1).o(62 + v, 48 + w / 2, Y - 4, 5, 11, 1);
}

const miaphysite: Draw = (k, v) => {
  k.folk = 1 + v * 2;
  k.land = 'dry';
  // Egyptian, Syrian, Nubian and Ethiopian churches: white walls, low domes, paired crosses. [U]
  const wall = '#f3ead6';
  if (v === 1) {
    k.b_(50, Y, 54, 28, wall);
    k.dome(36, Y - 27, 12, 12, '#e6d6b4').dome(64, Y - 27, 12, 12, '#e6d6b4');
    k.o(42, 58, Y, 11, 18).l(q`M25 ${Y - 22}h50`, RED, 2.4);
    cross(k, 36, Y - 39, 9);
    cross(k, 64, Y - 39, 9);
  } else if (v === 2) {
    // A round church under a wide conical roof on pillars.
    k.b_(50, Y, 66, 24, '#d9b07a');
    k.o(20, 80, Y, 8, 17, 5, 'flat');
    k.p('M8 62Q50 30 50 30Q50 30 92 62Q50 70 8 62z', THATCH);
    k.b_(50, 38, 30, 9, wall).t(50, 30, 42, 14, darken(THATCH, 0.12));
    cross(k, 50, 17, 13);
  } else {
    k.b_(50, Y, 84, 30, wall).l(q`M9 ${Y - 23}h82`, RED, 2.4);
    k.o(14, 86, Y, 8, 17, 5);
    for (const x of [22, 78]) {
      k.b_(x, Y, 18, 56, wall)
        .o(x - 7, x + 7, Y - 40, 4.5, 9, 2)
        .dome(x, Y - 55, 9, 10, '#e6d6b4');
      cross(k, x, Y - 65, 9);
    }
    k.b_(50, Y - 29, 26, 9, wall).dome(50, Y - 37, 15, 17, BLUE);
    cross(k, 50, Y - 54, 11);
  }
};

const churchOfEast: Draw = (k, v) => {
  k.folk = 1 + v * 2;
  if (['east_asia', 'korea', 'steppe'].includes(k.set) && v === 1) {
    // A felt chapel or tiled hall among the peoples of the road.
    hall(k, 50, Y, 46, k.set === 'steppe' ? 30 : 20, { open: 1 });
    cross(k, 50, k.set === 'steppe' ? 43 : 42, 13);
    return;
  }
  // Mesopotamian brick: a tall vaulted hall with a deep arch, and a cross in relief.
  const c = '#cf9b66';
  const w = [44, 62, 80][v - 1]!;
  const h = [30, 34, 38][v - 1]!;
  k.p(
    q`M${50 - w / 2} ${Y - h + 1}Q50 ${Y - h - 16 - v * 3} ${50 + w / 2} ${Y - h + 1}z`,
    darken(c, 0.12),
  );
  k.b_(50, Y, w, h, c, 'brick');
  k.p(openPath(50, Y, 20 + v * 2, h * 0.86, 'point'), darken(c, 0.35), 0.8).o(
    43,
    57,
    Y,
    9,
    h * 0.45,
    1,
    'flat',
  );
  if (v > 1) {
    k.o(52 - w / 2, 36, Y - 6, 6, h * 0.42, v - 1, 'point').o(
      64,
      48 + w / 2,
      Y - 6,
      6,
      h * 0.42,
      v - 1,
      'point',
    );
    k.l(q`M${52 - w / 2} ${Y - h + 4}h${w - 4}`, TEAL, 2.4);
  }
  if (v === 3)
    for (const x of [12, 88]) {
      k.b_(x, Y, 15, 52, c, 'brick')
        .o(x - 6, x + 6, Y - 38, 6, 10, 1, 'point')
        .t(x, Y - 51, 19, 13, TEAL);
      cross(k, x, Y - 63, 7);
    }
  cross(k, 50, Y - h - 6 - v * 2, 13);
};

/** The mosque in the manner of each region; level 1 has no tower, level 3 a great one. */
function mosque(k: K, v: number, o: { dome: string; band: string }): void {
  k.folk = 1 + v * 2;
  const f = lookOf(k).form;
  const crescent = (x: number, y: number) => k.pole(q`M${x} ${y}v-5`, GOLD, k.fine ? 0.9 : 1.6);
  if (f === 'mud') {
    const w = [40, 62, 88][v - 1]!;
    hall(k, 50, Y, w, 18 + v * 3, { open: v + 1 });
    tower(k, v === 1 ? 50 : 50, Y, 14 + v * 2, 30 + v * 10);
    if (v === 3) for (const x of [16, 84]) tower(k, x, Y, 14, 44);
    k.o(45, 55, Y, 8, 14);
    k.c(50, Y - 37 - v * 11, 2.6, WHITE, 0.7);
    return;
  }
  if (f === 'eaves' || f === 'bark') {
    // A hall mosque in the Chinese manner with a moon-viewing pavilion for a minaret.
    if (v > 1) tower(k, 85, Y, 16, 34 + v * 7);
    hall(k, v > 1 ? 42 : 50, Y, 38 + v * 12, 20 + v * 3, { open: 3, rich: v - 1, roof: '#3f7f6a' });
    k.p(openPath(v > 1 ? 42 : 50, Y - 5, 11, 15, 'point'), GOLD, 0.8);
    return;
  }
  if (f === 'stilts' || f === 'gables') {
    // The tiered mosque of the islands, with a drum house beside it.
    k.b_(50, Y, 60 + v * 10, 6, STONE, 'stone');
    hall(k, 50, Y - 4, 40 + v * 10, 26, { open: 3, rich: v });
    if (v === 3) {
      k.b_(12, Y, 15, 40, BRICK, 'brick').t(12, Y - 39, 21, 12, lookOf(k).roof);
    }
    return;
  }
  const { wall, trim, open } = lookOf(k);
  const west = f === 'maghreb' || f === 'loggia';
  const kind: Open = west ? 'horse' : open === 'flat' || open === 'round' ? 'point' : open;
  if (v === 1) {
    k.b_(50, Y, 50, 26, wall).l(q`M27 ${Y - 21}h46`, o.band, 2.4);
    k.o(27, 73, Y, 9, 16, 3, kind).cren(25, 75, Y - 26, 4, wall, 'pt');
    if (west) k.t(50, Y - 25, 30, 13, o.dome);
    else k.dome(50, Y - 25, 13, 15, o.dome, 'half');
    crescent(50, west ? Y - 38 : Y - 40);
    return;
  }
  const minaret = (x: number, h: number, w = 11) => {
    if (west) {
      k.b_(x, Y, w + 4, h, wall)
        .o(x - 6, x + 6, Y - h * 0.5, 6, 11, 1, 'horse')
        .l(q`M${x - w / 2} ${Y - h + 4}h${w}`, o.band, 2.4);
      k.cren(x - w / 2 - 2, x + w / 2 + 2, Y - h, 3.4, wall, 'pt')
        .b_(x, Y - h, w * 0.6, 8, wall)
        .dome(x, Y - h - 8, w * 0.32, 5, o.dome);
      crescent(x, Y - h - 12);
    } else if (f === 'ablaq') {
      k.b_(x, Y, w, h * 0.6, wall)
        .b_(x, Y - h * 0.6, w + 4, 3, trim)
        .b_(x, Y - h * 0.6 - 3, w * 0.7, h * 0.3, wall)
        .b_(x, Y - h * 0.9 - 3, w, 3, trim);
      k.dome(x, Y - h * 0.9 - 6, w * 0.36, 8, wall, 'tall');
      crescent(x, Y - h * 0.9 - 14);
    } else {
      k.p(
        q`M${x - w * 0.5} ${Y}L${x - w * 0.34} ${Y - h}h${w * 0.68}L${x + w * 0.5} ${Y}z`,
        wall,
      ).l(
        q`M${x - w * 0.4} ${Y - h * 0.4}h${w * 0.8}M${x - w * 0.36} ${Y - h * 0.7}h${w * 0.72}`,
        o.band,
        2.6,
      );
      k.b_(x, Y - h, w, 3, o.band).t(x, Y - h - 2, w * 0.8, 11, o.dome);
      crescent(x, Y - h - 12);
    }
  };
  if (v === 2) {
    minaret(17, 58);
    k.b_(58, Y, 66, 26, wall).l(q`M27 ${Y - 21}h62`, o.band, 2.4);
    k.o(26, 90, Y, 9, 16, 5, kind).cren(25, 91, Y - 26, 4, wall, 'pt');
    k.b_(58, Y - 26, 24, 6, wall).dome(58, Y - 31, 14, 17, o.dome, west ? 'half' : 'tall');
    crescent(58, Y - 48);
    return;
  }
  k.land = 'court';
  minaret(10, 58);
  minaret(90, 58);
  k.dome(50, 42, 19, 24, o.dome, west ? 'half' : 'tall');
  crescent(50, 18);
  k.b_(50, Y, 66, 30, wall).cren(17, 83, Y - 30, 4, wall, 'pt');
  for (const x of [27, 73]) k.dome(x, Y - 30, 8, 9, o.dome);
  k.b_(50, Y, 26, 42, west ? wall : o.band)
    .p(openPath(50, Y, 18, 36, kind), wall, 0.8)
    .o(43, 57, Y, 9, 20, 1, kind);
  k.o(18, 37, Y, 7, 15, 2, kind).o(63, 82, Y, 7, 15, 2, kind);
}

const sunni: Draw = (k, v) =>
  mosque(k, v, { dome: lookOf(k).form === 'iwan' ? TEAL : GREEN, band: lookOf(k).trim });

const shia: Draw = (k, v) => {
  // Tall gates of blue tile, twin slender towers over the gate and a golden dome at last. [U]
  const { wall } = lookOf(k);
  const tile = '#2f6fa0';
  k.folk = 1 + v * 2;
  if (v > 2) k.land = 'court';
  const slim = (x: number, h: number) =>
    k
      .b_(x, Y, 7, h, tile)
      .b_(x, Y - h, 11, 4, WHITE)
      .dome(x, Y - h - 4, 4, 8, v === 3 ? GOLD : TEAL, 'tall');
  if (v === 1) {
    k.b_(50, Y, 56, 22, wall).o(24, 38, Y, 7, 14, 1, 'point').o(62, 76, Y, 7, 14, 1, 'point');
    k.b_(50, Y, 24, 36, tile)
      .p(openPath(50, Y, 17, 31, 'point'), wall, 0.8)
      .o(44, 56, Y, 8, 17, 1, 'point');
  } else if (v === 2) {
    k.b_(50, Y, 84, 22, wall).o(10, 32, Y, 7, 14, 2, 'point').o(68, 90, Y, 7, 14, 2, 'point');
    slim(33, 56);
    slim(67, 56);
    k.b_(50, Y, 28, 42, tile)
      .p(openPath(50, Y, 20, 36, 'point'), wall, 0.8)
      .o(43, 57, Y, 9, 19, 1, 'point');
  } else {
    k.dome(50, 38, 17, 24, GOLD, 'onion').pole('M50 14v-6', GOLD, 1.6);
    k.b_(50, Y, 92, 28, wall).o(6, 32, Y, 6, 10, 3, 'point').o(68, 94, Y, 6, 10, 3, 'point');
    k.o(6, 32, Y - 14, 6, 10, 3, 'point', tile).o(68, 94, Y - 14, 6, 10, 3, 'point', tile);
    slim(32, 62);
    slim(68, 62);
    k.b_(50, Y, 28, 46, tile)
      .p(openPath(50, Y, 20, 40, 'point'), GOLD, 0.8)
      .o(43, 57, Y, 10, 24, 1, 'point');
  }
};

const ibadi: Draw = (k, v) => {
  // Plain whitewashed houses of prayer with a stubby, tapering tower. [U]
  const w = '#f5efe0';
  k.land = 'dry';
  k.folk = 1 + v * 2;
  if (v === 1) {
    k.p(q`M20 ${Y}L23 ${Y - 24}H77L80 ${Y}z`, w).o(28, 72, Y, 8, 14, 3);
    k.p(q`M62 ${Y - 23}L64 ${Y - 40}Q69 ${Y - 48} 74 ${Y - 40}L76 ${Y - 23}z`, w);
  } else if (v === 2) {
    k.p(q`M12 ${Y}L15 ${Y - 24}H88L92 ${Y}z`, w).o(18, 66, Y, 8, 15, 4);
    k.p(q`M66 ${Y}L71 26Q78 20 85 26L90 ${Y}z`, lighten(w, 0.2))
      .o(74, 82, 44, 4, 8)
      .o(74, 82, 66, 4, 8);
    k.p('M69 27l2 -8l3 7zM87 27l-2 -8l-3 7z', w, 0.8);
  } else {
    k.p(q`M2 ${Y}L5 ${Y - 20}H95L98 ${Y}z`, w).o(6, 94, Y, 8, 14, 7);
    k.p(q`M16 ${Y - 19}L18 ${Y - 34}H82L84 ${Y - 19}z`, w).o(20, 80, Y - 21, 6, 9, 5);
    k.p('M38 52L43 12Q50 5 57 12L62 52z', lighten(w, 0.2)).o(45, 55, 30, 4, 8).o(45, 55, 47, 4, 8);
    k.p('M41 14l2 -9l3 8zM59 14l-2 -9l-3 8z', w, 0.8);
    for (const x of [24, 76]) k.dome(x, Y - 33, 7, 7, w);
  }
};

/** The six-pointed or seven-branched signs stay small; the buildings follow the town. */
const jewish: Draw = (k, v) => {
  k.folk = 1 + v * 2;
  const { wall, roof } = lookOf(k);
  const menorah = (x: number, y: number, s: number) =>
    k.pole(
      q`M${x - s * 0.5} ${y - s}q0 ${s * 0.6} ${s * 0.5} ${s * 0.6}q${s * 0.5} 0 ${s * 0.5} ${-s * 0.6}M${x - s * 0.25} ${y - s}q0 ${s * 0.36} ${s * 0.25} ${s * 0.36}q${s * 0.25} 0 ${s * 0.25} ${-s * 0.36}M${x} ${y}V${y - s}M${x - s * 0.25} ${y}h${s * 0.5}`,
      GOLD,
      Math.max(1, s * 0.08),
    );
  if (v === 1) {
    hall(k, 50, 74, 50, 22, { open: 1 });
    menorah(50, 98, 26);
  } else if (v === 2) {
    // A tall double-aisled house with round twin windows.
    k.p(q`M26 ${Y}V44L50 24L74 44V${Y}z`, wall).pole('M22 47L50 23L78 47', roof, 3);
    k.o(30, 70, Y - 12, 9, 26, 2).c(50, 38, 4.6, '#4f74b0', 0.8);
    k.b_(50, Y, 16, 22, lighten(wall, 0.15))
      .o(44, 56, Y, 9, 16)
      .b_(12, Y, 24, 16, wall)
      .b_(88, Y, 24, 16, wall);
    menorah(12, 99, 16);
  } else {
    k.b_(50, Y, 90, 26, wall)
      .o(8, 92, Y - 6, 7, 14, 6)
      .roof(50, Y - 25, 96, 8, roof, 0.9);
    k.p(q`M26 ${Y}V36L50 14L74 36V${Y}z`, lighten(wall, 0.12)).pole('M22 39L50 13L78 39', roof, 3);
    k.o(29, 71, Y - 22, 8, 26, 3).c(50, 29, 5, '#4f74b0', 0.8);
    k.o(42, 58, Y, 12, 18);
    menorah(16, 99, 16);
    menorah(84, 99, 16);
  }
};

const zoroastrian: Draw = (k, v) => {
  k.folk = 1 + v;
  k.land = 'dry';
  k.light = 'dusk';
  const c = '#d9b27c';
  const altar = (x: number, y: number, s: number) => {
    k.p(
      q`M${x - s * 0.44} ${y}h${s * 0.88}v${-s * 0.18}h${-s * 0.2}v${-s * 0.4}h${s * 0.26}v${-s * 0.2}h${-s}v${s * 0.2}h${s * 0.26}v${s * 0.4}h${-s * 0.2}z`,
      STONE,
    );
    flame(k, x, y - s * 0.76, s * 0.7);
  };
  if (v === 1) {
    tiers(k, 50, 90, 70, 12, 2, c, 0.7);
    altar(50, 78, 40);
  } else if (v === 2) {
    // The domed square on four arches (chahar taq).
    k.b_(50, Y, 60, 40, c, 'brick');
    k.p(openPath(50, Y, 38, 34, 'round'), DARK, 0.8);
    altar(50, Y, 20);
    k.dome(50, Y - 39, 22, 22, lighten(c, 0.1));
  } else {
    k.b_(50, 92, 96, 9, STONE, 'stone');
    k.b_(50, Y, 84, 22, c, 'brick').o(10, 34, Y, 8, 15, 2).o(66, 90, Y, 8, 15, 2);
    k.b_(50, Y, 44, 44, lighten(c, 0.1), 'brick').p(openPath(50, Y, 28, 34, 'round'), DARK, 0.8);
    altar(50, Y, 18);
    k.dome(50, Y - 43, 19, 20, GOLD);
    for (const x of [14, 86]) flame(k, x, Y - 22, 13);
  }
};

const norse: Draw = (k, v) => {
  k.land = 'woods';
  k.folk = v * 2;
  const stone = (x: number, y: number, h: number) => {
    k.p(
      q`M${x - h * 0.2} ${y}L${x - h * 0.24} ${y - h * 0.8}Q${x} ${y - h * 1.1} ${x + h * 0.2} ${y - h * 0.84}L${x + h * 0.22} ${y}z`,
      GREY,
    );
    k.l(
      q`M${x - h * 0.08} ${y - h * 0.2}V${y - h * 0.7}q${h * 0.2} ${h * 0.06} 0 ${h * 0.24}`,
      RED,
      h * 0.05,
    );
  };
  if (v === 1) {
    tree(k, 26, 88, 64, 'oak', '#5b8042');
    stone(66, 88, 40);
    k.many((x, y) => rock(k, x, y, 14, 9), 86, 90, [[96, 88]]);
  } else if (v === 2) {
    hall(k, 50, Y, 58, 14, { open: 1 });
    stone(12, 92, 24);
    stone(88, 92, 24);
  } else {
    tree(k, 86, 80, 70, 'oak', '#5b8042');
    k.b_(46, Y, 80, 6, STONE, 'stone');
    hall(k, 46, Y - 5, 70, 20, { open: 1, rich: 1 });
    k.t(46, 34, 22, 20, '#6a5140');
    k.c(46, 12, 3, GOLD, 0.8);
    stone(12, 96, 24);
    stone(80, 96, 24);
  }
};

const slavicBaltic: Draw = (k, v) => {
  k.land = 'woods';
  k.folk = v * 2;
  const post = (x: number, y: number, h: number) => {
    // Carved ancestral posts, shown only as patterned timber.
    k.p(
      q`M${x - h * 0.12} ${y}V${y - h * 0.8}L${x} ${y - h}L${x + h * 0.12} ${y - h * 0.8}V${y}z`,
      WOOD,
    );
    k.l(
      q`M${x - h * 0.1} ${y - h * 0.3}h${h * 0.2}M${x - h * 0.1} ${y - h * 0.5}l${h * 0.1} ${h * 0.08}l${h * 0.1} ${-h * 0.08}M${x - h * 0.1} ${y - h * 0.72}h${h * 0.2}`,
      RED,
      h * 0.04,
    );
  };
  if (v === 1) {
    tree(k, 28, 86, 66, 'oak');
    post(68, 88, 44);
    flame(k, 88, 90, 18);
  } else if (v === 2) {
    // An open ring of posts round a fire.
    for (const [x, y, h] of [
      [50, 62, 42],
      [26, 68, 40],
      [74, 68, 40],
      [10, 80, 42],
      [90, 80, 42],
    ] as const)
      post(x, y, h);
    k.e(50, 84, 30, 9, '#8a6a48').e(50, 83, 20, 5, STONE, 0.8);
    flame(k, 50, 84, 28);
  } else {
    // A timber hall with a purple roof on an island bluff.
    k.p('M-6 100Q4 70 22 70H78Q96 70 106 100z', '#e6dcc4');
    k.b_(50, 74, 56, 28, WOOD, 'plank').o(43, 57, 74, 11, 20, 1, 'flat');
    k.p('M14 48L38 22H62L86 48z', '#8a3a4a');
    k.b_(50, 24, 20, 8, WOOD, 'plank').t(50, 17, 32, 14, '#8a3a4a');
    post(12, 82, 34);
    post(88, 82, 34);
    flame(k, 50, 95, 15);
  }
};

/** A curved northern temple tower (shikhara). */
export function shikhara(
  k: K,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  flagCol?: string,
): void {
  k.dome(x, y, w / 2, h, c, 'tall');
  let d = '';
  for (let i = 1; i < (k.fine ? 9 : 5); i++) {
    const u = i / (k.fine ? 9 : 5);
    const ww = (w / 2) * (1 - u ** 2.4) * 0.98;
    d += q`M${x - ww} ${y - h * u * 0.92}h${ww * 2}`;
  }
  k.l(d, darken(c, 0.35), k.fine ? 0.6 : 1.4);
  k.e(x, y - h + 1, w * 0.17, w * 0.08, lighten(c, 0.15), 0.8);
  k.pole(q`M${x} ${y - h - 1}v-6`, GOLD, 1.6);
  if (flagCol) k.p(q`M${x} ${y - h - 9}l12 3l-12 4z`, flagCol, 0.8);
}

/** A southern temple tower of stepped storeys (vimana). */
export function vimana(k: K, x: number, y: number, w: number, h: number, c: string, m = 4): void {
  for (const i of range(m)) {
    const ww = w * (1 - (i / m) * 0.68);
    const hh = h / m;
    k.b_(x, y - i * hh, ww, hh, i % 2 ? lighten(c, 0.12) : c);
    k.o(
      x - ww / 2,
      x + ww / 2,
      y - i * hh - 1.5,
      3,
      hh * 0.5,
      Math.max(2, 5 - i),
      'round',
      darken(c, 0.5),
    );
  }
  k.dome(x, y - h, w * 0.2, w * 0.2, c).pole(q`M${x} ${y - h - w * 0.2}v-4`, GOLD, 2);
}

/** A many-pillared hall with a sloping roof. */
export function mandapa(
  k: K,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  roof = darken(c, 0.12),
): void {
  k.b_(x, y, w, h, darken(c, 0.5));
  let d = '';
  const m = Math.max(3, Math.round(w / 9));
  for (const i of range(m)) d += q`M${x - w / 2 + ((w - 4) * i) / (m - 1)} ${y}v${-h}h4v${h}z`;
  k.p(d, c, 0.7).p(
    q`M${x - w / 2 - 4} ${y - h + 2}L${x - w * 0.38} ${y - h - 6}h${w * 0.76}L${x + w / 2 + 4} ${y - h + 2}z`,
    roof,
  );
}

const hindu: Draw = (k, v) => {
  k.folk = 1 + v * 2;
  if (v > 2) k.land = 'court';
  if (k.set === 'khmer' || k.set === 'malay' || k.set === 'vietnam') {
    const c = k.set === 'khmer' ? '#c0a578' : k.set === 'malay' ? '#a29c90' : '#bf7550';
    const slim = (x: number, y: number, r: number, h: number) => {
      k.b_(x, y, r * 1.8, h * 0.4, c, 'stone').o(x - r, x + r, y, r * 0.7, h * 0.28, 1, 'flat');
      if (k.set === 'malay') {
        for (const i of range(4))
          k.b_(
            x,
            y - h * 0.4 - i * h * 0.14,
            r * (2.1 - i * 0.46),
            h * 0.14,
            i % 2 ? lighten(c, 0.14) : c,
          );
        k.dome(x, y - h * 0.95, r * 0.24, h * 0.12, c, 'tall');
      } else lotus(k, x, y - h * 0.4 + 1, r, h * 0.62, c);
    };
    if (v === 1) {
      k.b_(50, Y, 46, 8, STONE, 'stone');
      slim(50, Y - 7, 16, 52);
    } else if (v === 2) {
      tiers(k, 50, Y, 88, 16, 2, STONE, 0.8);
      slim(24, Y - 15, 9, 34);
      slim(76, Y - 15, 9, 34);
      slim(50, Y - 15, 15, 58);
    } else {
      tiers(k, 50, Y + 2, 104, 26, 3, STONE, 0.62);
      for (const x of [22, 78]) slim(x, Y - 14, 8, 28);
      for (const x of [35, 65]) slim(x, Y - 23, 8, 36);
      slim(50, Y - 23, 13, 56);
      stair(k, 50, Y + 4, 16, 26, STONE);
    }
    return;
  }
  const c = '#dba268';
  if (v === 1) {
    k.b_(50, Y, 52, 7, darken(c, 0.15), 'stone')
      .b_(50, Y - 6, 30, 22, c)
      .o(42, 58, Y - 6, 11, 16);
    shikhara(k, 50, Y - 27, 34, 40, c, RED);
  } else if (v === 2) {
    k.b_(50, Y, 92, 8, darken(c, 0.15), 'stone');
    mandapa(k, 68, Y - 7, 42, 20, c);
    k.b_(30, Y - 7, 34, 24, c).o(22, 38, Y - 7, 11, 16);
    shikhara(k, 30, Y - 30, 38, 42, c, RED);
  } else {
    // A walled temple with a high gate tower in front of the shrine.
    k.b_(50, Y, 104, 20, '#e6c79a', 'stone').l(
      range(9)
        .map((i) => q`M${2 + i * 12} ${Y}v-19`)
        .join(''),
      RED,
      2.4,
    );
    shikhara(k, 18, Y - 19, 26, 42, c, GOLD);
    vimana(k, 60, Y, 54, 62, '#d98a5a', 5);
    k.b_(60, Y, 16, 17, DARK);
  }
};

const jain: Draw = (k, v) => {
  // White marble on a terrace, many spires and red-and-white pennants.
  const m = '#f4eee2';
  k.folk = 1 + v * 2;
  if (v === 1) {
    k.b_(50, Y, 58, 10, darken(m, 0.14), 'stone');
    k.b_(50, Y - 9, 36, 20, m).o(32, 68, Y - 9, 8, 14, 3, 'ogee');
    k.dome(50, Y - 28, 18, 16, m)
      .pole('M50 40V22', GOLD, 1.6)
      .p('M50 22l14 4l-14 4z', RED, 0.8);
  } else if (v === 2) {
    k.b_(50, Y, 92, 12, darken(m, 0.14), 'stone');
    mandapa(k, 68, Y - 11, 44, 16, m, m);
    k.dome(68, Y - 32, 13, 12, m)
      .b_(28, Y - 11, 30, 18, m)
      .o(20, 36, Y - 11, 10, 13, 1, 'ogee');
    shikhara(k, 28, Y - 28, 32, 42, m, RED);
  } else {
    k.land = 'hills';
    tiers(k, 50, Y + 4, 104, 22, 2, darken(m, 0.1), 0.92);
    for (const x of [10, 90]) k.b_(x, Y - 17, 14, 12, m).dome(x, Y - 28, 8, 9, m);
    for (const x of [27, 73]) shikhara(k, x, Y - 17, 21, 36, m, RED);
    k.b_(50, Y - 17, 34, 20, m).o(34, 66, Y - 17, 7, 14, 3, 'ogee');
    shikhara(k, 50, Y - 36, 30, 38, m, RED);
    stair(k, 50, Y + 6, 18, 22, m);
  }
};

export function stupa(k: K, x: number, y: number, r: number, c = WHITE, eyes = false): void {
  k.b_(x, y, r * 2.3, r * 0.34, darken(c, 0.15), 'stone');
  k.dome(x, y - r * 0.32, r, r * 1.05, c);
  k.l(q`M${x - r * 0.96} ${y - r * 0.55}q${r * 0.96} ${r * 0.24} ${r * 1.92} 0`, GOLD, r * 0.09);
  k.b_(x, y - r * 1.34, r * 0.5, r * 0.3, eyes ? GOLD : c);
  k.t(x, y - r * 1.62, r * 0.44, r * 0.85, GOLD);
}

export function pagoda(
  k: K,
  x: number,
  y: number,
  w: number,
  h: number,
  m: number,
  wall: string,
  roof: string,
  trim?: string,
): void {
  const s = h / m;
  for (const i of range(m)) {
    const ww = w * (1 - (i / m) * 0.45);
    const yy = y - i * s;
    k.b_(x, yy, ww, s, wall);
    if (i === 0 || k.fine) k.o(x - ww / 2, x + ww / 2, yy, ww * 0.18, s * 0.52, 3, 'flat');
    sweep(k, x, yy - s + 3, ww + w * 0.5, s * 0.4 + 2, roof, Math.min(5, w * 0.16), trim);
  }
  k.pole(q`M${x} ${y - h - s * 0.2}v${-Math.max(6, s * 0.7)}`, GOLD, 2);
}

const buddhist: Draw = (k, v) => {
  k.folk = 1 + v * 2;
  const { wall, roof, form } = lookOf(k);
  if (form === 'eaves' || form === 'bark') {
    if (v === 1) {
      hall(k, 50, Y, 40, 20, { open: 3 });
      k.b_(84, 92, 8, 20, GREY).t(84, 73, 15, 7, GREY).c(84, 78, 2.6, '#ffd76a', 0);
    } else if (v === 2) {
      pagoda(k, 80, Y, 24, 58, 3, wall, roof);
      hall(k, 34, Y, 54, 22, { open: 3 });
    } else {
      k.land = 'court';
      pagoda(k, 14, Y, 22, 60, 4, wall, roof, GOLD);
      pagoda(k, 86, Y, 22, 60, 4, wall, roof, GOLD);
      k.b_(50, Y, 62, 7, STONE, 'stone');
      hall(k, 50, Y - 6, 48, 26, { open: 3, rich: 2 });
      stair(k, 50, Y + 2, 16, 9, STONE);
    }
    return;
  }
  const gold = ['khmer', 'malay', 'vietnam'].includes(k.set);
  const c = gold ? '#eec458' : WHITE;
  if (v === 1) {
    stupa(k, 50, 90, 26, c);
  } else if (v === 2) {
    hall(k, 24, Y, 38, 20, { open: 2 });
    stupa(k, 68, 90, 25, c);
  } else {
    k.land = 'court';
    tiers(k, 50, 92, 104, 22, 3, STONE, 0.6);
    for (const x of [14, 86]) stupa(k, x, 78, 9, c);
    stupa(k, 50, 71, 25, c);
    stair(k, 50, 94, 14, 23, STONE);
  }
};

const chinese: Draw = (k, v) => {
  k.folk = 1 + v * 2;
  const incense = (x: number, y: number, s: number) => {
    k.p(
      q`M${x - s * 0.5} ${y - s * 0.6}h${s}l${-s * 0.14} ${s * 0.44}h${-s * 0.72}z`,
      '#a8843a',
    ).pole(
      q`M${x - s * 0.3} ${y - s * 0.16}v${s * 0.16}M${x + s * 0.3} ${y - s * 0.16}v${s * 0.16}`,
      '#a8843a',
      1.8,
    );
    k.l(
      q`M${x} ${y - s * 0.66}q${-s * 0.3} ${-s * 0.3} 0 ${-s * 0.6}q${s * 0.3} ${-s * 0.24} 0 ${-s * 0.5}`,
      '#e8e2d6',
      s * 0.12,
    );
  };
  if (v === 1) {
    k.b_(50, Y, 28, 18, '#b5402f').o(40, 60, Y, 12, 13, 1, 'flat');
    sweep(k, 50, Y - 16, 48, 18, '#5a6a50', 6, GOLD);
    incense(82, 96, 16);
  } else if (v === 2) {
    hall(k, 50, 72, 62, 22, { open: 5, wall: '#b5402f', roof: '#3f7f6a' });
    incense(50, 98, 26);
  } else {
    k.land = 'court';
    // The gate of three passages before the great hall.
    hall(k, 50, 64, 56, 22, { open: 5, rich: 1, wall: '#b5402f', roof: '#d9a03a' });
    k.pole('M16 96V62M38 96V56M62 96V56M84 96V62', '#b5402f', 4);
    sweep(k, 26, 66, 34, 9, '#3f7f6a', 4, GOLD);
    sweep(k, 74, 66, 34, 9, '#3f7f6a', 4, GOLD);
    sweep(k, 50, 59, 40, 11, '#3f7f6a', 5, GOLD);
  }
};

/** A plain shrine gate of two posts and two beams. */
export function torii(k: K, x: number, y: number, w: number, h: number, c = '#c8472e'): void {
  k.pole(
    q`M${x - w * 0.36} ${y}L${x - w * 0.32} ${y - h}M${x + w * 0.36} ${y}L${x + w * 0.32} ${y - h}M${x - w * 0.42} ${y - h * 0.72}h${w * 0.84}`,
    c,
    Math.max(2, w * 0.07),
  );
  k.p(
    q`M${x - w * 0.58} ${y - h * 1.12}Q${x} ${y - h * 0.98} ${x + w * 0.58} ${y - h * 1.12}l${-w * 0.04} ${h * 0.16}Q${x} ${y - h * 0.86} ${x - w * 0.54} ${y - h * 0.96}z`,
    darken(c, 0.2),
  );
}

const shinto: Draw = (k, v) => {
  k.land = 'woods';
  k.folk = v * 2;
  const green = '#5a7f4a';
  if (v === 1) {
    k.many((x, y) => tree(k, x, y, 60, 'fir', green), 88, 80, [[8, 80]]);
    k.b_(46, 70, 24, 16, WOOD, 'plank')
      .t(46, 55, 42, 22, '#7a6248')
      .o(40, 52, 70, 8, 11, 1, 'flat');
    torii(k, 46, 97, 52, 40);
  } else if (v === 2) {
    pagoda(k, 82, 74, 20, 46, 3, '#f0e6cf', '#6d5140');
    hall(k, 34, 74, 48, 22, { open: 2, roof: '#6d5140', wall: '#f0e6cf' });
    torii(k, 36, 99, 34, 26);
  } else {
    water(k, 76);
    pagoda(k, 14, 74, 19, 56, 4, '#c8472e', '#6d5140', GOLD);
    hall(k, 56, 74, 70, 26, { open: 4, rich: 1, roof: '#6d5140', wall: '#f5ecd8' });
    k.b_(56, 78, 84, 4, '#c8472e');
    torii(k, 50, 99, 46, 28);
  }
};

const steppe: Draw = (k, v) => {
  k.land = 'dry';
  k.folk = v * 2;
  // A cairn of offerings with a pole and blue cloths.
  const cairn = (x: number, y: number, s: number) => {
    k.pole(q`M${x} ${y - s * 0.5}V${y - s * 1.5}`, WOOD, s * 0.05);
    k.p(
      q`M${x - s * 0.7} ${y}L${x - s * 0.52} ${y - s * 0.34}L${x - s * 0.26} ${y - s * 0.44}L${x - s * 0.08} ${y - s * 0.74}L${x + s * 0.18} ${y - s * 0.66}L${x + s * 0.3} ${y - s * 0.38}L${x + s * 0.56} ${y - s * 0.3}L${x + s * 0.7} ${y}z`,
      GREY,
    );
    k.l(
      q`M${x - s * 0.5} ${y - s * 0.3}l${s * 0.3} ${s * 0.06}l${s * 0.3} ${-s * 0.08}l${s * 0.36} ${s * 0.04}M${x - s * 0.2} ${y - s * 0.24}v${s * 0.22}M${x + s * 0.16} ${y - s * 0.3}v${s * 0.24}M${x - s * 0.2} ${y - s * 0.46}l${s * 0.4} ${s * 0.02}`,
      darken(GREY, 0.45),
      k.fine ? 0.6 : 1.4,
    );
    k.p(
      q`M${x} ${y - s * 1.46}q${s * 0.36} ${s * 0.06} ${s * 0.56} ${-s * 0.04}q${-s * 0.1} ${s * 0.18} ${-s * 0.56} ${s * 0.22}zM${x} ${y - s * 1.14}q${-s * 0.3} ${s * 0.1} ${-s * 0.5} ${s * 0.02}q${s * 0.06} ${s * 0.18} ${s * 0.5} ${s * 0.18}z`,
      '#3f86c0',
      0.8,
    );
  };
  if (v === 1) cairn(50, 88, 46);
  else if (v === 2) {
    hall(k, 82, 76, 28, 22, { open: 0 });
    cairn(42, 90, 50);
    k.l('M42 20L6 88M42 20L78 88', DARKWOOD, k.fine ? 0.6 : 1.6);
    k.p(
      'M34 36l-2 9l7 1zM24 55l-2 9l7 1zM14 74l-2 9l7 1zM50 36l2 9l-7 1zM60 55l2 9l-7 1zM70 74l2 9l-7 1z',
      RED,
      0.6,
    );
  } else {
    k.p('M-10 96L14 62L34 44L50 34L68 46L88 62L110 96z', '#8f9b62');
    for (const [x, y, s] of [
      [8, 92, 16],
      [27, 90, 18],
      [73, 90, 18],
      [92, 92, 16],
    ] as const)
      cairn(x, y, s);
    cairn(50, 82, 42);
  }
};

function grove(kind: Leaf, c: string, m: (k: K, v: number) => void): Draw {
  return (k, v) => {
    k.land = 'woods';
    k.folk = v;
    for (const [x, y, h] of [
      [12, 76, 50],
      [88, 76, 50],
      [32, 70, 56],
      [68, 70, 56],
    ].slice(0, 2 + v) as [number, number, number][])
      tree(k, x, y, h, kind, c);
    m(k, v);
  };
}

const uralic = grove('fir', '#4a7350', (k, v) => {
  if (v === 1) {
    // Cloth strips tied to a holy tree. [U]
    tree(k, 50, 90, 74, 'fir', '#5d8a5c');
    k.l('M40 60v7M50 62v8M60 60v7', WHITE, 3.4).l('M44 46v9M56 46v9', RED, 3);
  } else if (v === 2) {
    // A raised storehouse for offerings on tall legs.
    k.pole('M36 92L40 60M64 92L60 60', WOOD, 4);
    k.b_(50, 60, 36, 22, WOOD, 'log').o(45, 55, 58, 8, 13, 1, 'flat').t(50, 39, 50, 18, '#6d7f4a');
  } else {
    k.e(50, 90, 48, 9, '#8f9a5c');
    k.pole('M22 92L26 60M42 92L38 60M58 92L62 60M78 92L74 60', WOOD, 3.4);
    k.b_(32, 60, 30, 18, WOOD, 'log')
      .t(32, 43, 40, 16, '#6d7f4a')
      .b_(68, 60, 30, 18, WOOD, 'log')
      .t(68, 43, 40, 16, '#6d7f4a');
    flame(k, 50, 94, 22);
  }
});

const westAfrican: Draw = (k, v) => {
  k.land = v === 1 ? 'woods' : 'town';
  k.folk = v * 2;
  const c = '#c4764a';
  const cone = (x: number, y: number, w: number, h: number) => {
    k.b_(x, y, w, h, c).l(
      q`M${x - w / 2 + 2} ${y - h * 0.5}l4 -4l4 4l4 -4l4 4l4 -4`,
      WHITE,
      k.fine ? 1 : 2,
    );
    k.o(x - 5, x + 5, y, 8, h * 0.6).t(x, y - h + 2, w * 1.5, w * 0.62, THATCH);
  };
  if (v === 1) {
    tree(k, 74, 80, 72, 'oak');
    cone(36, 90, 32, 24);
  } else if (v === 2) {
    cone(50, Y, 48, 30);
    k.p(q`M2 96V74Q50 84 98 74V96Q50 104 2 96z`, darken(c, 0.12)).p('M42 100V84h16v16z', DARK, 0);
  } else {
    // A courtyard house with carved posts and a tall stepped turret over the gate.
    k.b_(50, Y, 92, 22, c).l(
      q`M6 ${Y - 8}l5 -5l5 5l5 -5l5 5l5 -5M66 ${Y - 8}l5 -5l5 5l5 -5l5 5l5 -5`,
      WHITE,
      k.fine ? 1 : 2,
    );
    k.roof(50, Y - 21, 100, 20, THATCH, 0.72);
    k.b_(50, Y, 26, 44, lighten(c, 0.08)).t(50, Y - 43, 38, 24, THATCH);
    k.o(42, 58, Y, 11, 20).pole(q`M35 ${Y}V${Y - 22}M65 ${Y}V${Y - 22}`, WOOD, 4);
    k.p('M44 17q6 -12 12 0q-6 5 -12 0z', '#b98a3a', 0.8);
  }
};

const bantu: Draw = (k, v) => {
  k.land = 'hills';
  k.folk = v * 2;
  const wall = (x0: number, x1: number, y: number, h: number) => {
    // Dry stone laid in courses with a chevron band.
    k.p(
      q`M${x0} ${y}L${x0 + 2} ${y - h}Q${(x0 + x1) / 2} ${y - h - 3} ${x1 - 2} ${y - h}L${x1} ${y}Q${(x0 + x1) / 2} ${y + 6} ${x0} ${y}z`,
      GREY,
    );
    let d = '';
    for (let x = x0 + 5; x < x1 - 7; x += 7) d += q`M${x} ${y - h + 6}l3.5 -4l3.5 4`;
    k.l(d, '#4f4a42', k.fine ? 0.7 : 1.5).d(
      range(Math.floor(h / 4))
        .map((i) => q`M${x0 + 1} ${y - i * 4}H${x1 - 1}`)
        .join(''),
      darken(GREY, 0.3),
      0.35,
    );
  };
  const hut = (x: number, y: number, w: number) =>
    k
      .b_(x, y, w * 0.8, w * 0.4, '#c98f5a')
      .o(x - 4, x + 4, y, w * 0.2, w * 0.3)
      .t(x, y - w * 0.36, w * 1.24, w * 0.6, THATCH);
  if (v === 1) {
    rock(k, 26, 76, 50, 44, '#a89a84');
    hut(66, 88, 40);
  } else if (v === 2) {
    hut(50, 70, 42);
    wall(4, 40, 92, 26);
    wall(60, 96, 92, 26);
  } else {
    rock(k, 80, 70, 56, 52, '#a89a84');
    k.p('M24 84Q22 40 29 26Q36 22 40 26Q47 44 46 84z', lighten(GREY, 0.08));
    k.d('M25 74h20M25 64h20M26 54h19M27 44h17M28 34h13', darken(GREY, 0.35), 0.5);
    hut(68, 72, 30);
    wall(-6, 40, 94, 28);
    wall(56, 106, 94, 28);
  }
};

const mesoamerican: Draw = (k, v) => {
  k.folk = 1 + v * 2;
  if (v > 1) k.land = 'court';
  const c = '#e6d8b6';
  const house = (x: number, y: number, w: number) => {
    k.b_(x, y, w, w * 0.44, c)
      .o(x - w / 2, x + w / 2, y, w * 0.2, w * 0.32, w > 26 ? 3 : 1, 'flat')
      .b_(x, y - w * 0.4, w * 1.1, w * 0.26, '#c4553c');
    k.cren(x - w * 0.5, x + w * 0.5, y - w * 0.64, w * 0.14, c);
  };
  if (v === 1) {
    tiers(k, 50, Y, 60, 12, 2, c, 0.8);
    house(50, Y - 11, 34);
    stair(k, 50, Y + 2, 14, 14, c);
  } else if (v === 2) {
    tiers(k, 50, Y, 88, 34, 3, c, 0.56);
    house(50, Y - 33, 32);
    stair(k, 50, Y + 2, 22, 35, c);
  } else {
    tiers(k, 50, Y + 6, 106, 60, 6, c, 0.4);
    house(50, Y - 53, 30);
    stair(k, 50, Y + 8, 24, 62, c);
    k.l(q`M36 ${Y + 6}L41 ${Y - 53}M64 ${Y + 6}L59 ${Y - 53}`, '#2f8f8a', k.fine ? 1.6 : 3);
    for (const x of [8, 92]) flame(k, x, Y - 2, 13);
  }
};

const andean: Draw = (k, v) => {
  k.land = 'hills';
  k.folk = v * 2;
  const c = '#b3a68f';
  if (v === 1) {
    // A revered rock within a low fitted wall.
    rock(k, 50, 84, 40, 50, '#8d8478');
    k.b_(50, 94, 84, 14, c, 'stone').o(44, 56, 94, 9, 11, 1, 'trap');
    k.l('M32 60q18 8 36 0', RED, 3);
  } else if (v === 2) {
    tiers(k, 50, 92, 98, 14, 2, c, 0.86);
    hall(k, 50, Y - 5, 56, 24, { open: 3, rich: 1, wall: c, roof: THATCH });
  } else {
    // Adobe platforms with a painted band and a ramp. [U]
    tiers(k, 50, Y + 8, 106, 48, 4, '#d3a56e', 0.46);
    k.l(q`M4 ${Y - 1}h92M14 ${Y - 13}h72M24 ${Y - 25}h52`, RED, k.fine ? 1.6 : 3);
    k.p(q`M40 ${Y + 10}L45 ${Y - 40}H55L60 ${Y + 10}z`, '#ecc58e');
    k.b_(50, Y - 39, 42, 16, '#e6bd84')
      .o(34, 66, Y - 39, 7, 11, 3, 'trap')
      .roof(50, Y - 54, 50, 12, THATCH, 0.7);
    k.c(50, Y - 71, 5, GOLD, 0.8);
  }
};

const northAmerican: Draw = (k, v) => {
  k.land = v === 1 ? 'woods' : 'country';
  k.folk = v * 2;
  const mound = (x: number, y: number, w: number, h: number) => {
    k.p(q`M${x - w / 2} ${y}L${x - w * 0.3} ${y - h}h${w * 0.6}L${x + w / 2} ${y}z`, '#86a05a');
    k.p(q`M${x - 6} ${y}L${x - 4} ${y - h}h8L${x + 6} ${y}z`, '#c9a670', 0.7);
  };
  const house = (x: number, y: number, w: number) =>
    k
      .b_(x, y, w, w * 0.34, '#caa06a', 'plank')
      .o(x - 4, x + 4, y, w * 0.18, w * 0.27, 1, 'flat')
      .p(
        q`M${x - w * 0.62} ${y - w * 0.3}L${x} ${y - w * 0.92}L${x + w * 0.62} ${y - w * 0.3}z`,
        THATCH,
      );
  if (v === 1) {
    // Posts in a circle with a small bark house.
    k.many((x, y) => k.pole(q`M${x} ${y}v-34`, WOOD, 3), 14, 88, [[4, 84]]);
    k.pole('M26 76V46M74 76V46M86 88V54', WOOD, 3);
    k.p('M30 90Q30 56 50 54Q70 56 70 90z', '#a87a4a').o(43, 57, 90, 11, 20);
    k.l('M33 76h34M36 66h28', DARKWOOD, 1.4);
  } else if (v === 2) {
    mound(50, 92, 96, 26);
    house(50, 67, 42);
  } else {
    mound(84, 76, 40, 18);
    house(84, 59, 16);
    mound(46, 94, 116, 30);
    mound(46, 65, 66, 14);
    house(46, 52, 34);
    k.pole('M12 97V56M80 98V64', RED, 3);
  }
};

const polynesian: Draw = (k, v) => {
  k.land = 'coast';
  k.folk = v * 2;
  const c = '#6f6d68';
  const post = (x: number, y: number, h: number) =>
    k
      .p(q`M${x - 3} ${y}V${y - h}l3 -5l3 5V${y}z`, '#9a6a3c', 0.8)
      .l(q`M${x} ${y - h * 0.2}V${y - h * 0.9}`, RED, 1.4);
  water(k, 66, k.fine ? 10 : 34);
  k.p('M-80 78Q50 66 180 78V110H-80z', '#8fae62', k.fine ? 0 : 1);
  if (v === 1) {
    k.b_(50, 92, 56, 9, c, 'stone');
    post(36, 83, 26);
    post(64, 83, 26);
    k.p('M43 83V58Q50 50 57 58V83z', GREY);
  } else if (v === 2) {
    k.b_(50, 96, 96, 10, c, 'stone').b_(50, 86, 40, 10, lighten(c, 0.12), 'stone');
    for (const x of [14, 28, 72, 86]) k.p(q`M${x - 5} 87V66Q${x} 58 ${x + 5} 66V87z`, GREY);
    tree(k, 92, 82, 62, 'palm');
    post(50, 76, 28);
  } else {
    tree(k, 6, 80, 64, 'palm');
    k.b_(50, 98, 110, 9, c, 'stone');
    tiers(k, 50, 90, 90, 42, 5, lighten(c, 0.08), 0.36);
    for (const x of [20, 80]) post(x, 90, 34);
    post(44, 48, 22);
    post(56, 48, 22);
  }
};

const aboriginal: Draw = (k, v) => {
  k.land = 'dry';
  k.folk = 0;
  k.light = 'dusk';
  k.bare = true;
  // Only land, stone and light are shown: such places are not for outside eyes. [U]
  const red = '#c4643a';
  k.p('M-80 70Q50 60 180 70V112H-80z', '#d08a52', 0);
  if (v === 1) {
    // A quiet waterhole among boulders and gum trees.
    tree(k, 22, 72, 52, 'oak', '#8fa06a');
    tree(k, 82, 74, 44, 'oak', '#8fa06a');
    k.e(50, 84, 38, 11, '#b56a3a').e(50, 84, 31, 8, '#4f8fb5', 0.7);
    rock(k, 40, 76, 26, 16, red);
    rock(k, 60, 75, 18, 11, lighten(red, 0.12));
  } else if (v === 2) {
    // A ring of earth joined by a path to a smaller one.
    k.e(34, 80, 34, 12, '#b56a3a')
      .e(34, 80, 26, 8, '#e0a870', 0.7)
      .e(84, 64, 13, 5, '#b56a3a')
      .e(84, 64, 8, 2.6, '#e0a870', 0.7);
    k.l('M60 76Q70 74 74 67', '#e0a870', 3);
    tree(k, 12, 64, 40, 'round', '#8a9a62');
  } else {
    // Layered cliffs behind a wide ring of earth.
    k.p('M-80 62L-70 46H-20L-8 36H34L44 44H70L80 32H180V62z', red);
    k.l('M-66 52H-16M-4 44H38M46 52H72M84 42H176M-10 54H40', darken(red, 0.3), k.fine ? 0.8 : 1.8);
    k.e(50, 84, 46, 14, '#b56a3a')
      .e(50, 84, 36, 9, '#e0a870', 0.7)
      .e(50, 84, 18, 4.4, '#b56a3a', 0.7);
    for (const x of [14, 32, 50, 68, 86]) rock(k, x, 97 - Math.abs(x - 50) * 0.12, 9, 7, '#a88a72');
  }
};

const lowland: Draw = (k, v) => {
  k.land = 'woods';
  k.folk = v * 2;
  const maloca = (x: number, y: number, w: number) => {
    k.p(
      q`M${x - w / 2} ${y}Q${x - w * 0.42} ${y - w * 0.5} ${x} ${y - w * 0.72}Q${x + w * 0.42} ${y - w * 0.5} ${x + w / 2} ${y}z`,
      '#c9a058',
    );
    k.l(
      q`M${x - w * 0.44} ${y - w * 0.22}Q${x} ${y - w * 0.32} ${x + w * 0.44} ${y - w * 0.22}M${x - w * 0.3} ${y - w * 0.46}Q${x} ${y - w * 0.54} ${x + w * 0.3} ${y - w * 0.46}`,
      darken('#c9a058', 0.4),
      k.fine ? 0.7 : 1.5,
    );
    k.o(x - w * 0.1, x + w * 0.1, y, w * 0.16, w * 0.3);
  };
  if (v === 1) {
    tree(k, 14, 78, 62, 'palm');
    tree(k, 88, 80, 62, 'palm');
    maloca(50, 90, 44);
  } else if (v === 2) {
    maloca(50, 88, 84);
    k.pole('M50 28v-12', WOOD, 3);
  } else {
    k.e(50, 78, 54, 20, '#d9b478').e(50, 80, 36, 11, '#ecd2a0', 0.6);
    for (const [x, y, w] of [
      [50, 62, 34],
      [18, 68, 26],
      [82, 68, 26],
      [10, 88, 30],
      [90, 88, 30],
    ] as const)
      maloca(x, y, w);
    k.pole('M50 92V66', RED, 3);
  }
};

/** A design that keeps its own region's building manner in every town. */
export const in_ =
  (set: K['set'], draw: Draw): Draw =>
  (k, v) => {
    k.as(set, () => draw(k, v));
  };

export const WORSHIP: Record<string, Draw> = {
  worship_latin: latin,
  worship_reformed: reformed,
  worship_orthodox: orthodox,
  worship_miaphysite: miaphysite,
  worship_church_of_the_east: churchOfEast,
  worship_sunni: sunni,
  worship_shia: shia,
  worship_ibadi: ibadi,
  worship_jewish: jewish,
  worship_zoroastrian: zoroastrian,
  worship_norse: in_('norse', norse),
  worship_slavic_baltic: slavicBaltic,
  worship_hindu: hindu,
  worship_jain: jain,
  worship_buddhist: buddhist,
  worship_chinese: in_('east_asia', chinese),
  worship_shinto_buddhist: in_('japan', shinto),
  worship_steppe: in_('steppe', steppe),
  worship_uralic: uralic,
  worship_west_african: westAfrican,
  worship_bantu: bantu,
  worship_mesoamerican: in_('mesoamerica', mesoamerican),
  worship_andean: in_('andes', andean),
  worship_north_american: northAmerican,
  worship_polynesian: polynesian,
  worship_aboriginal: aboriginal,
  worship_south_american_lowland: lowland,
};

export { MUD, WATER, regionLeaf };
