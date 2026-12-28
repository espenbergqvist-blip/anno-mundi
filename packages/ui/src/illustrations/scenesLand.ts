/**
 * Phase 19 (W13): event scenes of roads, armies, herds and harvests. War is shown as before with
 * restraint: hosts at a distance, camps, watchers; never wounds, bodies or captives.
 */
import { d, darken, lighten } from '../portraits/color.ts';
import { banner, crenel, house, town, walls, worship, worshipKind } from './buildings.ts';
import {
  GOLD,
  INK,
  X0,
  X1,
  Y0,
  Y1,
  bird,
  camel,
  crowd,
  elephant,
  hills,
  horse,
  llama,
  mountains,
  ox,
  person,
  rr,
  sack,
  sheep,
  ship,
  sky,
  sun,
  tent,
  tree,
  water,
  yurt,
  type Ctx,
} from './kit.ts';
import {
  HORSE_COLS,
  PAPER,
  STONE,
  WOOD,
  WOOD_DARK,
  S,
  back,
  bamboo,
  basket,
  bay,
  block,
  box,
  carpet,
  cart,
  cloth,
  copse,
  dot,
  fire,
  ground,
  hasHorses,
  lamp,
  ln,
  near,
  oval,
  poly,
  reeds,
  rider,
  rock,
  sheaf,
  shelter,
  smoke,
  snowPeaks,
  even,
  table,
  times,
  tufts,
  view,
  wheel,
} from './sceneKit.ts';

const soldier = (c: Ctx, x: number, y: number, h: number, i: number, flip = false): string =>
  person(c, x, y, h, i, {
    pose: 'spear',
    head: c.s.soldierHead,
    shield: i % 2 === 0,
    flag: cloth(c, i + 3),
    flip,
  });

/** Night falls over the upper part of a scene. */
const shade = (c: Ctx, h: number, op: number): string =>
  c.p.shape(d`M${X0} ${Y0} H${X1} V${Y0 + h} H${X0} Z`, '#0e1a3a', { line: false, op });

/** Watchers on a headland light a beacon as sails come up over the sea. */
export function shoreWatch(c: Ctx): string {
  let out = sky(c);
  out += water(c, 84);
  const kind = c.pic.ship ?? c.s.ship;
  for (const [x, y, s] of [
    [48, 100, 34],
    [96, 94, 26],
    [150, 104, 40],
    [204, 95, 28],
    [92, 126, 58],
  ] as const)
    out += ship(c, kind, x, y, s, { crew: s > 50 ? 3 : 0 });
  // The headland, high and near.
  out += S(c, 'M196 191 L214 158 L208 138 L232 116 L236 98 Q300 82 411 86 V191 Z', '#b8ac94', 0.8);
  out += S(c, 'M236 98 Q300 82 411 86 V112 Q330 104 262 114 Q244 116 232 116 Z', c.s.earth, 0.6);
  out += ln(
    c,
    'M232 122 L240 150 L230 176 M262 118 L274 150 L262 188 M310 112 L304 148 L320 186 M362 110 L356 142 L372 184',
    '#7a6e58',
    0.8,
    0.8,
  );
  out += tufts(c, 96, 112, 12);
  out +=
    smoke(c, 346, 74, 64) +
    ln(c, 'M334 96 L342 74 M358 96 L350 74 M338 88 H354', WOOD_DARK, 2) +
    box(c, 336, 70, 20, 6, WOOD_DARK) +
    fire(c, 346, 71, 22);
  out += back(c, 266, 104, 52, 1, { pose: 'spear', head: c.s.soldierHead });
  out += near(c, 304, 102, 50, 2, { pose: 'raise', flip: true });
  out += person(c, 380, 102, 46, 4, { pose: 'banner', flag: cloth(c, 0), flip: true });
  // A reef of surf at the foot of the cliff.
  out += ln(c, 'M176 186 q10 -6 18 0 q8 -6 16 0 M168 172 q10 -6 18 0', '#eef4f4', 1.6);
  return out + bird(c.p, 150, 60, 5) + bird(c.p, 168, 52, 4);
}

/** A steep road winds down from a snowy pass; the head of the column comes near. */
export function mountainPass(c: Ctx): string {
  let out = sky(c);
  out += snowPeaks(c, 118, c.s.far, 5, 100);
  out += S(
    c,
    'M9 191 V92 L60 60 L104 78 L150 44 L186 70 L240 100 L330 128 L411 150 V191 Z',
    '#8f8a78',
    0.8,
  );
  out += S(c, 'M130 62 L150 44 L172 60 L162 58 L152 66 L144 56 Z', '#f4f1ea', 0.4);
  // The switchbacks widen as they come down.
  const legs = [
    [118, 74, 176, 82, 3],
    [176, 82, 92, 100, 4.5],
    [92, 100, 236, 118, 6.5],
    [236, 118, 74, 142, 9],
    [74, 142, 420, 178, 14],
  ] as const;
  for (const [x0, y0, x1, y1, w] of legs)
    out += ln(c, d`M${x0} ${y0} L${x1} ${y1}`, '#5e584a', w + 1.4);
  for (const [x0, y0, x1, y1, w] of legs) out += ln(c, d`M${x0} ${y0} L${x1} ${y1}`, '#dccba2', w);
  out +=
    bay(c, 116, 74, 5, 14, '#5a4030') +
    poly(c, c.s.roof, [106, 62, 116, 52, 126, 62]) +
    box(c, 108, 62, 16, 12, STONE) +
    bay(c, 116, 74, 3, 8, '#3a2418');
  const walk = (i: number, n: number, h: number) => {
    const [x0, y0, x1, y1] = legs[i]!;
    return times(n, (k) => {
      const t = (k + 0.7) / (n + 0.4);
      return soldier(c, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 1, h, k, x1 < x0);
    });
  };
  out += walk(0, 4, 8) + walk(1, 6, 11) + walk(2, 7, 15) + walk(3, 6, 21);
  out += rock(c, 40, 190, 50) + rock(c, 386, 146, 34);
  out += near(c, 116, 158, 34, 3, { pose: 'staff', head: 'hood' });
  out +=
    rider(c, 178, 166, 32, 2, { lance: true }) +
    rider(c, 242, 174, 38, 3) +
    rider(c, 320, 186, 50, 0, { flag: cloth(c, 0), cloth: cloth(c, 0), head: 'crown' });
  return out + tree(c, 398, 190, 60, 'pine') + tree(c, 24, 160, 46, 'pine');
}

/** An army wades a broad river; the baggage waits its turn on the near bank. */
export function ford(c: Ctx): string {
  let out = view(c, 82, { peaks: 40 });
  out += times(9, (i) => soldier(c, 208 + i * 22, 96 - i * 1.6, 18, i));
  out += times(3, (i) => rider(c, 300 + i * 30, 90 - i * 2, 17, i, { lance: true }));
  out += even(c, 'M9 100 Q200 92 411 98 V162 Q210 172 9 160 Z', c.s.water, 0.6);
  const rows: [number, number, number, number][] = [
    [262, 112, 24, 1],
    [220, 118, 26, 2],
    [170, 128, 30, 3],
    [108, 136, 34, 0],
  ];
  for (const [x, y, s, i] of rows) {
    out += rider(c, x, y + s * 0.34, s, i, {
      ...(i === 0 ? { flag: cloth(c, 0) } : {}),
      lance: i % 2 === 1,
    });
    // Water covers the legs.
    out += c.p.shape(
      d`M${x - s * 1.1} ${y - s * 0.02} Q${x} ${y - s * 0.14} ${x + s * 1.1} ${y - s * 0.02} V${y + s * 0.42} H${x - s * 1.1} Z`,
      c.s.water,
      { line: false },
    );
    out += ln(
      c,
      d`M${x - s * 0.9} ${y} q${s * 0.3} ${-s * 0.12} ${s * 0.6} 0 q${s * 0.3} ${s * 0.12} ${s * 0.6} 0 q${s * 0.2} ${-s * 0.1} ${s * 0.4} 0`,
      '#e4f0f4',
      1.2,
    );
  }
  out += times(14, (i) =>
    ln(
      c,
      d`M${24 + ((i * 67) % 370)} ${106 + ((i * 17) % 52)} q6 -3 12 0`,
      lighten(c.s.water, 0.45),
      0.8,
      0.8,
    ),
  );
  out += S(c, 'M9 158 Q120 150 220 166 Q320 178 411 158 V191 H9 Z', c.s.earth, 0.7);
  out +=
    camel(c.p, 330, 188, 58, { load: cloth(c, 0), flip: true }) +
    camel(c.p, 384, 184, 50, { load: cloth(c, 2), flip: true });
  out += near(c, 276, 190, 58, 4, { pose: 'raise', flip: true }) + reeds(c, 190, 190, 34, 7);
  return (
    out +
    near(c, 40, 190, 60, 1, { pose: 'spear', head: c.s.soldierHead }) +
    near(c, 78, 188, 54, 2, { pose: 'carry' })
  );
}

/** Volunteers line up before a clerk; tents, standards and stacked spears behind. */
export function muster(c: Ctx): string {
  let out = view(c, 104, { peaks: 58, snow: true });
  out += times(6, (i) => shelter(c, 150 + i * 46, 118 + (i % 2) * 5, 42, i));
  out += times(4, (i) => banner(c, 24 + i * 20, 150 - i * 3, 104 - i * 9, cloth(c, i)));
  out += tufts(c, 130, 186, 20);
  // Spears leaned together, shields at their feet.
  for (const x of [392, 356])
    out +=
      ln(
        c,
        d`M${x - 14} 148 L${x + 5} 90 M${x + 14} 148 L${x - 5} 90 M${x} 150 V88`,
        WOOD_DARK,
        1.6,
      ) +
      dot(x - 10, 144, 8, cloth(c, 1), 0.5) +
      dot(x + 9, 146, 8, cloth(c, 0), 0.5);
  out += carpet(c, 22, 166, 118, 20, '#a8352b') + table(c, 60, 160, 66, 24);
  out += near(c, 82, 186, 66, 0, { pose: 'sit' }) + box(c, 98, 156, 22, 4, PAPER, 0.4);
  out += near(c, 38, 184, 72, 2, { pose: 'stand' });
  return (
    out +
    times(7, (i) =>
      near(c, 160 + i * 36, 190 - (i % 2) * 5, 66 - i * 1.6, i + 1, {
        pose: (['offer', 'spear', 'stand', 'spear'] as const)[i % 4]!,
        flip: true,
        head: i % 3 === 1 ? c.s.soldierHead : c.s.head,
      }),
    )
  );
}

/** A column threads a green forest, half hidden by stems in front. */
export function junglePath(c: Ctx): string {
  let out = box(c, X0, Y0, X1 - X0, Y1 - Y0, '#a9bf8e');
  out += oval(c, 250, 60, 110, 50, '#d6dcae', false);
  out += times(16, (i) => box(c, 14 + i * 26, 9, 3 + (i % 3) * 1.6, 130, '#86a070', false));
  out += times(9, (i) => oval(c, 30 + i * 46, 132 + (i % 2) * 5, 34, 14, '#6f8f58', false));
  out +=
    S(c, 'M9 148 Q160 136 411 150 V191 H9 Z', '#7f9455', 0.6) +
    S(c, 'M9 172 Q190 154 411 166 V178 Q190 168 9 187 Z', '#cdb888', 0.5);
  out += elephant(c.p, 120, 172, 78, {
    cloth: cloth(c, 0),
    rider: { cloth: cloth(c, 2), skin: c.s.skin[0]!, head: c.s.head },
  });
  out += times(6, (i) =>
    near(c, 206 + i * 34, 170 + (i % 2) * 2, 50 - i, i, {
      pose: 'spear',
      head: c.s.soldierHead,
      shield: i % 2 === 0,
      flag: cloth(c, i),
    }),
  );
  out +=
    bamboo(c, 60, 194, 186, 7) +
    bamboo(c, 76, 194, 186, 5) +
    bamboo(c, 190, 194, 186, 7, '#7f9f52') +
    bamboo(c, 296, 194, 186, 8) +
    bamboo(c, 310, 194, 186, 5, '#7f9f52') +
    bamboo(c, 388, 194, 186, 7);
  // Broad leaves close to the eye.
  const leaf = (x: number, y: number, k: number, s: number) =>
    S(
      c,
      d`M${x} ${y} Q${x + k * 26 * s} ${y - 38 * s} ${x + k * 70 * s} ${y - 30 * s} Q${x + k * 40 * s} ${y - 2 * s} ${x} ${y} Z`,
      '#3f6f3a',
      0.6,
    ) +
    ln(
      c,
      d`M${x} ${y} Q${x + k * 34 * s} ${y - 24 * s} ${x + k * 66 * s} ${y - 29 * s}`,
      '#8ab06a',
      0.8,
    );
  return (
    out +
    leaf(6, 194, 1, 1.1) +
    leaf(2, 170, 1, 0.8) +
    leaf(414, 194, -1, 1.2) +
    leaf(416, 160, -1, 0.7) +
    leaf(236, 200, -1, 0.7) +
    leaf(236, 200, 1, 0.7)
  );
}

/** A summer host rides out through the high gate of a city. */
export function gateDeparture(c: Ctx): string {
  let out = view(c, 132, { amp: 16, ground: '#c4ad68' });
  out += sun(c.p, 366, 40, 13);
  out += copse(c, [270, 330, 392], 138, 54);
  const st = '#dcc498';
  // The wall and the gate fill the left half.
  out += box(c, X0, 46, 210, 124, st, 0.8) + crenel(c, X0, 218, 46, 8, st);
  for (let y = 58; y < 168; y += 12) out += ln(c, d`M10 ${y} H217`, darken(st, 0.18), 0.4, 0.7);
  out +=
    box(c, 60, 26, 114, 146, lighten(st, 0.12), 0.8) + crenel(c, 60, 174, 26, 9, lighten(st, 0.12));
  out +=
    box(c, 72, 36, 90, 102, '#a8352b', 0.5) +
    bay(c, 117, 172, 44, 124, st) +
    bay(c, 117, 172, 36, 112, '#3a2820');
  out += times(9, (i) => ln(c, d`M${76 + i * 10.3} 48 V${i > 1 && i < 7 ? 52 : 66}`, GOLD, 2));
  out += times(5, (i) =>
    person(c, 188 + (i % 2) * 15 - (i > 2 ? 168 : 0) + (i % 3) * 4, 44, 22, i, { pose: 'raise' }),
  );
  out += S(c, 'M80 191 Q104 170 132 168 Q260 160 411 146 V158 Q280 176 230 191 Z', '#e2d0a0', 0.5);
  out +=
    rider(c, 120, 176, 40, 1, { cloth: cloth(c, 2) }) + rider(c, 186, 176, 40, 2, { lance: true });
  out += rider(c, 252, 172, 38, 0, { flag: cloth(c, 2), cloth: cloth(c, 1), head: 'turban' });
  out += times(5, (i) =>
    rider(c, 304 + i * 25, 164 - i * 3, 22 - i * 2, i, { lance: i % 2 === 0 }),
  );
  return (
    out +
    near(c, 34, 190, 64, 3, { pose: 'raise' }) +
    near(c, 70, 190, 58, 4, { head: c.s.headF }) +
    near(c, 380, 190, 50, 5, { pose: 'carry', flip: true })
  );
}

/** A few riders on a ridge look down on a rich valley with a town and a river. */
export function hilltopRiders(c: Ctx): string {
  let out = sky(c);
  out += mountains(c, 82, c.s.far, 5, 38) + ground(c, 80, c.s.hill);
  const cols = ['#b8b05a', '#8aa04a', '#a8a050', '#7a9448'];
  for (let i = 0; i < 12; i++)
    out += poly(
      c,
      cols[i % 4]!,
      [
        150 + (i % 6) * 46,
        88 + Math.floor(i / 6) * 16,
        194 + (i % 6) * 46,
        88 + Math.floor(i / 6) * 16,
        200 + (i % 6) * 50,
        102 + Math.floor(i / 6) * 18,
        150 + (i % 6) * 50,
        102 + Math.floor(i / 6) * 18,
      ],
      0.35,
    );
  out += S(
    c,
    'M411 96 Q330 106 300 124 Q276 142 330 191 H372 Q318 146 334 130 Q360 112 411 108 Z',
    c.s.water,
    0.6,
  );
  out +=
    walls(c, 226, 304, 118, 14) +
    town(c, 228, 304, 106, 18) +
    worship(c, worshipKind(c.setting, c.s.faith), 264, 104, 38);
  out += copse(c, [204, 322, 356, 392], 134, 22);
  // The ridge, dark and near.
  out += S(c, 'M9 191 V128 Q70 118 150 134 Q240 152 290 191 Z', darken(c.s.hill, 0.3), 0.9);
  out += tufts(c, 144, 186, 18, darken(c.s.hill, 0.55));
  out +=
    rider(c, 60, 146, 58, 1) +
    rider(c, 126, 152, 60, 0, { flag: cloth(c, 0), cloth: cloth(c, 1) }) +
    rider(c, 196, 164, 54, 3, { lance: true });
  out += near(c, 262, 188, 46, 2, { pose: 'raise' });
  return out + bird(c.p, 330, 50, 5) + bird(c.p, 346, 44, 4);
}

/** A camp of many tents before the walls of a great town. */
export function campWalls(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 66, '#c8b48a', { bumps: 4, amp: 14, strata: false });
  const old = c.setting === 'latin' ? 'islamic' : c.s.arch;
  out += times(8, (i) => house(c, 30 + i * 51, 84, 30 + (i % 3) * 5, i, old));
  out += walls(c, 12, 408, 106, 32, { arch: old, gateAt: 210 });
  out += ground(c, 104, '#c9b070');
  out += times(9, (i) => soldier(c, 60 + i * 34, 122 + (i % 2) * 3, 17, i));
  // Tents, small to large.
  out += times(8, (i) =>
    tent(
      c.p,
      34 + i * 50,
      142 + (i % 2) * 3,
      38,
      cloth(c, i),
      i % 2 ? GOLD : '#efe6d2',
      cloth(c, i + 1),
    ),
  );
  out +=
    tent(c.p, 78, 192, 112, cloth(c, 1), '#efe6d2', cloth(c, 0)) +
    tent(c.p, 352, 194, 104, cloth(c, 0), GOLD, cloth(c, 1));
  out +=
    fire(c, 208, 186, 18) +
    ln(c, 'M192 188 L208 160 L224 188 M208 160 V166', WOOD_DARK, 1.4) +
    S(c, 'M201 166 H215 Q214 176 208 176 Q202 176 201 166 Z', '#3a3430', 0.5);
  out +=
    near(c, 162, 190, 60, 2, { pose: 'staff', head: 'hood' }) +
    near(c, 250, 190, 60, 3, { pose: 'sit', head: c.s.soldierHead, flip: true });
  return (
    out +
    near(c, 286, 190, 62, 4, { pose: 'banner', flag: '#efe6d2' }) +
    near(c, 134, 186, 54, 5, { pose: 'carry' })
  );
}

/** A conqueror's garden camp: a vast awning, cloth walls, courtiers on carpets. */
export function royalTents(c: Ctx): string {
  let out = view(c, 96, { amp: 18, ground: '#8fa35a' });
  out += times(7, (i) => tree(c, 24 + i * 62, 104, 48, i % 2 ? 'cypress' : 'round'));
  // A wall of cloth panels round the camp.
  out += times(
    20,
    (i) =>
      box(c, 9 + i * 20.1, 84, 20.1, 26, i % 2 ? '#a8352b' : '#2a6a8a', 0.5) +
      S(
        c,
        d`M${14 + i * 20.1} 106 V${96} Q${19 + i * 20.1} 88 ${24 + i * 20.1} 96 V106 Z`,
        GOLD,
        0.3,
      ),
  );
  out += times(4, (i) =>
    tent(c.p, [46, 94, 330, 380][i]!, 130, 52, cloth(c, i + 1), GOLD, cloth(c, i)),
  );
  // The great awning on tall poles with guy ropes.
  out +=
    box(c, 150, 74, 120, 66, '#6a2f5e', 0.6) +
    times(5, (i) => bay(c, 162 + i * 24, 138, 9, 52, '#8a4a7e'));
  out += S(
    c,
    'M108 66 L156 30 Q210 16 264 30 L312 66 Q286 74 260 68 Q210 78 160 68 Q134 74 108 66 Z',
    cloth(c, 0),
    0.8,
  );
  out += ln(
    c,
    'M156 30 Q152 50 160 68 M264 30 Q268 50 260 68 M210 20 V74 M182 24 Q178 50 184 72 M238 24 Q242 50 236 72',
    GOLD,
    1.6,
  );
  out +=
    ln(c, 'M112 66 V142 M160 68 V142 M260 68 V142 M308 66 V142', GOLD, 2.4) +
    ln(c, 'M108 66 L62 150 M312 66 L358 150', '#e6dcc4', 0.8);
  out += carpet(c, 110, 136, 200, 32, '#a8352b');
  out += box(c, 180, 132, 60, 10, GOLD) + near(c, 210, 136, 68, 1, { pose: 'sit', head: 'crown' });
  out +=
    near(c, 146, 156, 50, 2, { pose: 'sit' }) +
    near(c, 274, 156, 50, 3, { pose: 'sit', flip: true });
  out +=
    near(c, 72, 190, 66, 0, { pose: 'spear', head: c.s.soldierHead }) +
    near(c, 350, 190, 66, 4, { pose: 'spear', head: c.s.soldierHead, flip: true });
  out += near(c, 176, 190, 62, 5, { pose: 'offer' }) + near(c, 214, 192, 60, 2, { pose: 'book' });
  return (
    out +
    horse(c.p, 388, 186, 34, HORSE_COLS[2], { flip: true, cloth: cloth(c, 1) }) +
    horse(c.p, 30, 184, 32, HORSE_COLS[1], { cloth: cloth(c, 2) })
  );
}

/** Captains talk late by a camp fire; the pay chest stands open and empty. */
export function campFire(c: Ctx): string {
  let out = sky(c, 'night');
  out +=
    hills(c, 104, '#26304a', { bumps: 3, amp: 14, strata: false }) +
    S(c, 'M9 122 Q210 112 411 122 V191 H9 Z', '#3e3a30', 0.6);
  out += times(5, (i) => shelter(c, 40 + i * 86, 128 + (i % 2) * 6, 66, i));
  out += c.p.shape('M9 9 H411 V191 H9 Z', '#0e1a3a', { line: false, op: 0.45 });
  // Fire light spreads over the ground.
  for (const [rx, ry, op] of [
    [150, 46, 0.18],
    [104, 32, 0.24],
    [60, 20, 0.32],
  ] as const)
    out += `<ellipse cx="210" cy="164" rx="${rx}" ry="${ry}" fill="#f0a040" opacity="${op}"/>`;
  out +=
    near(c, 132, 164, 62, 1, { pose: 'sit', head: c.s.soldierHead }) +
    near(c, 290, 164, 62, 2, { pose: 'sit', head: c.s.soldierHead, flip: true });
  out +=
    fire(c, 210, 172, 34) +
    times(8, (i) => dot(196 + ((i * 11) % 30), 128 - i * 9, 0.9, '#f6c25a', 0));
  out +=
    near(c, 84, 188, 72, 3, { pose: 'raise', head: c.s.soldierHead }) +
    near(c, 334, 190, 74, 0, { pose: 'offer', flip: true });
  out +=
    back(c, 186, 200, 62, 4, { pose: 'sit', head: c.s.soldierHead }) +
    back(c, 246, 200, 62, 5, { pose: 'sit' });
  // The empty chest with its lid up.
  out +=
    box(c, 366, 166, 38, 20, '#7a4a2a') +
    poly(c, '#8a5a34', [366, 166, 404, 166, 408, 148, 370, 148]) +
    box(c, 369, 166, 32, 4, '#1e130c') +
    ln(c, 'M376 170 V186 M394 170 V186', GOLD, 1.2);
  return out;
}

/** Longships run down over rollers to the sea while crews bring shields and stores. */
export function shipsLaunch(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 80, c.s.far, { bumps: 4, amp: 16, strata: false }) + water(c, 86);
  const kind = c.pic.ship ?? c.s.ship;
  out += ship(c, kind, 356, 104, 60, { crew: 2 }) + ship(c, kind, 286, 98, 40);
  out +=
    S(c, 'M9 104 Q120 100 214 128 Q300 150 411 150 V191 H9 Z', '#d8c49a', 0.7) +
    ln(c, 'M214 126 Q300 146 411 146', '#eef4f4', 2.4);
  out += house(c, 40, 118, 44, 0) + house(c, 92, 116, 36, 1);
  out += times(6, (i) =>
    S(c, d`M${132 + i * 32} ${168 + i * 2} a5 5 0 1 1 10 0 a5 5 0 1 1 -10 0 Z`, '#a07a4a', 0.6),
  );
  out += `<g transform="rotate(4 220 160)">${ship(c, kind, 214, 164, 176, { crew: 2 })}</g>`;
  out += near(c, 112, 178, 58, 1, { pose: 'offer' }) + near(c, 84, 186, 60, 2, { pose: 'offer' });
  out +=
    near(c, 40, 190, 62, 3, { pose: 'carry' }) +
    near(c, 330, 186, 60, 4, { pose: 'raise', flip: true });
  out += near(c, 372, 190, 62, 0, {
    pose: 'spear',
    head: c.s.soldierHead,
    shield: true,
    flag: '#d6b157',
    flip: true,
  });
  return (
    out +
    times(
      3,
      (i) =>
        dot(268 + i * 15, 184, 8, i % 2 ? '#a8352b' : GOLD, 0.6) +
        dot(268 + i * 15, 184, 2.2, '#8e949b'),
    ) +
    bird(c.p, 200, 40, 5)
  );
}

/** A long wall climbs from ridge to ridge, a beacon on every height. */
export function wallLine(c: Ctx): string {
  let out = sky(c);
  out += mountains(c, 88, lighten(c.s.far, 0.2), 5, 52);
  const ridge = (
    pts: readonly (readonly [number, number])[],
    col: string,
    w: number,
    base: number,
  ) => {
    let path = `M${pts[0]![0]} ${pts[0]![1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1]!;
      const [x, y] = pts[i]!;
      path += ' ' + d`C${px + (x - px) * 0.5} ${py} ${px + (x - px) * 0.5} ${y} ${x} ${y}`;
    }
    let r = S(c, `${path} V${base} H${pts[0]![0]} Z`, col, 0.7);
    r += ln(c, path, INK, w + 1.4) + ln(c, path, '#b8ac98', w);
    r += `<path d="${path}" fill="none" stroke="${darken('#b8ac98', 0.3)}" stroke-width="${w}" stroke-dasharray="${w * 0.35} ${w * 0.5}" opacity="0.35"/>`;
    for (const [x, y] of pts.slice(1, -1))
      r +=
        box(c, x - w * 0.9, y - w * 2.2, w * 1.8, w * 2.8, '#c9bda8', 0.6) +
        crenel(c, x - w * 0.9, x + w * 0.9, y - w * 2.2, w * 0.36, '#c9bda8');
    return r;
  };
  out += ridge(
    [
      [0, 90],
      [70, 66],
      [150, 88],
      [232, 62],
      [320, 84],
      [420, 60],
    ],
    lighten(c.s.hill, 0.25),
    4,
    192,
  );
  out += smoke(c, 70, 58, 34) + smoke(c, 232, 54, 34);
  out += ridge(
    [
      [0, 104],
      [96, 124],
      [190, 96],
      [296, 128],
      [420, 96],
    ],
    lighten(c.s.hill, 0.08),
    8,
    192,
  );
  out += smoke(c, 190, 78, 44);
  out += ridge(
    [
      [0, 168],
      [110, 144],
      [250, 176],
      [420, 138],
    ],
    c.s.hill,
    14,
    192,
  );
  out += times(4, (i) => soldier(c, 40 + i * 20, 152 - i * 2.4, 22, i));
  out += copse(c, [316, 352, 398], 182, 40);
  out += near(c, 196, 192, 56, 0, { pose: 'raise' }) + near(c, 166, 192, 50, 3, { pose: 'carry' });
  return out + block(c, 226, 190, 26, 14) + block(c, 256, 190, 24, 14);
}

/** Sledges heavy with furs cross a frozen river to a timber town in the snow. */
export function sledges(c: Ctx): string {
  let out = sky(c);
  out += hills(c, 84, '#dfe4e6', { bumps: 3, amp: 12, strata: false }) + ground(c, 96, '#f2f2ee');
  out += walls(c, 176, 404, 108, 26, { arch: 'wood_north', gateAt: 214 }).replaceAll(
    '#cfc3a8',
    '#9a6a3e',
  );
  out +=
    worship(c, worshipKind(c.setting, c.s.faith), 318, 88, 54) +
    times(
      4,
      (i) =>
        house(c, 196 + i * 30 + (i > 2 ? 90 : 0), 92, 26, i, 'wood_north') +
        smoke(c, 200 + i * 30 + (i > 2 ? 90 : 0), 66, 26, '#e8e8e4', 0.8),
    );
  out +=
    S(c, 'M9 128 Q200 108 411 122 V158 Q220 148 9 176 Z', '#b9cdd8', 0.6) +
    times(9, (i) => ln(c, d`M${30 + i * 44} ${134 + ((i * 7) % 18)} l22 -3 l6 4`, '#e6f0f4', 0.9));
  const sled = (x: number, y: number, s: number, i: number) =>
    ln(
      c,
      d`M${x - s * 0.7} ${y} H${x + s * 0.7} Q${x + s * 0.92} ${y} ${x + s * 0.94} ${y - s * 0.26}`,
      WOOD_DARK,
      s * 0.07,
    ) +
    box(c, x - s * 0.62, y - s * 0.24, s * 1.24, s * 0.12, WOOD) +
    times(3, (k) =>
      S(
        c,
        d`M${x - s * 0.58 + k * s * 0.4} ${y - s * 0.22} Q${x - s * 0.6 + k * s * 0.4} ${y - s * 0.64} ${x - s * 0.38 + k * s * 0.4} ${y - s * 0.66} Q${x - s * 0.16 + k * s * 0.4} ${y - s * 0.64} ${x - s * 0.18 + k * s * 0.4} ${y - s * 0.22} Z`,
        ['#7a5232', '#9a6a3e', '#c9a878'][(k + i) % 3]!,
        0.5,
      ),
    ) +
    ln(c, d`M${x + s * 0.9} ${y - s * 0.24} L${x + s * 1.5} ${y - s * 0.5}`, '#4a3a2a', 0.9) +
    horse(c.p, x + s * 1.9, y + 1, s * 0.86, HORSE_COLS[i % 4]!, { cloth: cloth(c, i) }) +
    person(c, x - s * 0.95, y + 1, s * 1.05, i, { pose: 'staff', head: 'fur' });
  out += sled(258, 134, 20, 2) + sled(158, 150, 30, 1) + sled(100, 186, 46, 0);
  out +=
    near(c, 300, 188, 60, 0, { pose: 'book', head: 'fur', flip: true }) +
    near(c, 340, 190, 58, 3, { pose: 'raise', head: 'fur', flip: true });
  return out + tree(c, 386, 190, 84, 'birch') + tree(c, 26, 140, 44, 'birch');
}

/** Trappers' boats unload pelts at a forest bank; a buyer weighs them at a table. */
export function riverLanding(c: Ctx): string {
  let out = sky(c) + hills(c, 70, darken(c.s.far, 0.15), { bumps: 5, amp: 14, strata: false });
  // A tall dark wood stands right down to the water.
  const fir = (x: number, y: number, h: number, col: string) =>
    ln(c, d`M${x} ${y} V${y - h * 0.3}`, WOOD_DARK, h * 0.05) +
    poly(c, col, [x - h * 0.2, y - h * 0.18, x, y - h * 0.56, x + h * 0.2, y - h * 0.18], 0.5) +
    poly(
      c,
      lighten(col, 0.08),
      [x - h * 0.15, y - h * 0.44, x, y - h * 0.8, x + h * 0.15, y - h * 0.44],
      0.5,
    ) +
    poly(
      c,
      lighten(col, 0.14),
      [x - h * 0.1, y - h * 0.68, x, y - h, x + h * 0.1, y - h * 0.68],
      0.5,
    );
  out += times(16, (i) =>
    fir(18 + i * 26, 100 + (i % 2) * 5, 62 + ((i * 13) % 26), i % 2 ? '#2f4f3a' : '#3a5f42'),
  );
  out += water(c, 100, c.s.water, 164);
  const boat = (x: number, y: number, s: number) =>
    times(4, (i) =>
      S(
        c,
        d`M${x - s * 0.3 + i * s * 0.17} ${y - s * 0.08} q${-s * 0.02} ${-s * 0.16} ${s * 0.08} ${-s * 0.16} q${s * 0.1} 0 ${s * 0.08} ${s * 0.16} Z`,
        ['#9a6a3e', '#7a5232', '#b08a5a', '#8a6a4a'][i]!,
        0.5,
      ),
    ) +
    person(c, x - s * 0.36, y - s * 0.05, s * 0.42, 1, { pose: 'staff' }) +
    S(
      c,
      d`M${x - s * 0.55} ${y - s * 0.16} Q${x - s * 0.4} ${y + s * 0.04} ${x} ${y + s * 0.04} Q${x + s * 0.4} ${y + s * 0.04} ${x + s * 0.55} ${y - s * 0.16} Q${x} ${y - s * 0.05} ${x - s * 0.55} ${y - s * 0.16} Z`,
      WOOD,
      0.6,
    );
  out += boat(300, 122, 54) + boat(112, 142, 108);
  out += S(c, 'M130 191 Q180 146 280 146 Q360 144 411 132 V191 Z', c.s.earth, 0.7);
  // Pelts stretched on a frame.
  out += ln(c, 'M330 168 V108 M404 164 V104 M326 112 H408', WOOD, 2.6);
  out += times(3, (i) =>
    S(
      c,
      d`M${336 + i * 23} 113 h16 l3 14 l-4 18 l-7 8 l-7 -8 l-4 -18 Z`,
      ['#8a5a34', '#c9a878', '#6a4a30'][i]!,
      0.5,
    ),
  );
  out +=
    table(c, 226, 164, 66, 22) +
    ln(c, 'M259 164 V138 M244 141 L274 137 M244 141 V152 M274 137 V148', GOLD, 1.6) +
    S(c, 'M237 152 H251 Q244 160 237 152 Z', GOLD, 0.4) +
    S(c, 'M267 148 H281 Q274 156 267 148 Z', GOLD, 0.4);
  out +=
    near(c, 188, 184, 66, 2, { pose: 'carry' }) +
    near(c, 310, 190, 70, 0, { pose: 'book', flip: true });
  return out + near(c, 386, 190, 60, 4, { pose: 'offer', flip: true });
}

/** Two hosts under their banners stand on either side of a stream; their leaders ride out. */
export function twoHosts(c: Ctx): string {
  let out = view(c, 94, { amp: 20 });
  out += S(c, 'M9 191 V112 Q90 94 168 118 Q190 150 160 191 Z', darken(c.s.earth, 0.1), 0.7);
  out += S(c, 'M411 191 V112 Q330 94 252 118 Q230 150 260 191 Z', lighten(c.s.earth, 0.1), 0.7);
  out += S(
    c,
    'M202 98 Q196 120 212 140 Q226 160 196 191 H232 Q250 162 232 140 Q216 118 214 98 Z',
    c.s.water,
    0.6,
  );
  const reds = c.s.cloth[0]!;
  const blues = c.s.cloth[1]!;
  out +=
    crowd(c, 18, 140, 128, 24, 2, { spears: true, head: c.s.soldierHead }) +
    crowd(c, 284, 404, 128, 24, 2, { spears: true, head: c.s.soldierHead });
  out +=
    times(4, (i) => banner(c, 26 + i * 34, 126, 78 - i * 6, reds)) +
    times(4, (i) => banner(c, 394 - i * 34, 126, 78 - i * 6, blues, true));
  out += times(4, (i) =>
    near(c, 26 + i * 30, 186 - (i % 2) * 5, 52, i, {
      pose: 'spear',
      head: c.s.soldierHead,
      shield: true,
      flag: reds,
    }),
  );
  out += times(4, (i) =>
    near(c, 394 - i * 30, 186 - (i % 2) * 5, 52, i + 2, {
      pose: 'spear',
      head: c.s.soldierHead,
      shield: true,
      flag: blues,
      flip: true,
    }),
  );
  return (
    out +
    rider(c, 158, 176, 48, 1, { flag: reds, head: 'crown' }) +
    rider(c, 268, 176, 48, 4, { flag: blues, flip: true })
  );
}

/** The elders of a mountain town bring bread and keys to its new lord. */
export function cityWelcome(c: Ctx): string {
  let out = view(c, 116, { peaks: 74, snow: true });
  // Tall family towers on the slope behind the gate.
  out += S(c, 'M238 140 Q300 84 411 80 V150 H238 Z', c.s.hill, 0.7);
  for (const [x, y, h] of [
    [300, 108, 48],
    [338, 98, 56],
    [374, 96, 50],
    [400, 100, 44],
  ] as const)
    out +=
      box(c, x - 7, y - h, 14, h, '#cdbb98', 0.6) +
      box(c, x - 9, y - h - 4, 18, 9, '#b8a582', 0.5) +
      poly(c, c.s.roof, [x - 9, y - h - 4, x, y - h - 14, x + 9, y - h - 4]) +
      box(c, x - 2, y - h * 0.6, 4, 7, '#3a2418', 0.3);
  out += worship(c, worshipKind(c.setting, c.s.faith), 268, 116, 40);
  out +=
    box(c, 318, 96, 93, 74, STONE, 0.8) +
    crenel(c, 318, 411, 96, 7, STONE) +
    bay(c, 362, 170, 24, 62, '#3a2418');
  out +=
    S(c, 'M9 186 Q180 164 346 168 H380 Q300 182 200 191 H9 Z', '#e0cfa2', 0.5) +
    S(c, 'M170 182 L342 169 L364 171 L200 189 Z', '#a8352b', 0.5);
  out +=
    rider(c, 40, 178, 38, 1, { lance: true }) +
    rider(c, 84, 182, 40, 2, { flag: cloth(c, 2) }) +
    rider(c, 142, 186, 56, 0, { cloth: cloth(c, 1), head: 'crown' });
  out +=
    near(c, 232, 188, 64, 3, { pose: 'offer', flip: true }) +
    near(c, 264, 184, 60, 4, { pose: 'carry', flip: true });
  // A ring of keys held out.
  out +=
    `<circle cx="215" cy="152" r="4.4" fill="none" stroke="${GOLD}" stroke-width="1.6"/>` +
    ln(c, 'M213 156 L210 166 l4 0 M217 156 L219 167 l-4 1', GOLD, 1.5);
  return (
    out +
    near(c, 296, 186, 58, 5, { pose: 'raise', flip: true }) +
    near(c, 332, 190, 60, 1, { head: c.s.headF, flip: true }) +
    near(c, 390, 190, 56, 2, { pose: 'raise', flip: true })
  );
}

/** A teacher and the elders of a clan sit in a ring of felts before a white tent. */
export function feltCircle(c: Ctx): string {
  let out = sky(c) + hills(c, 92, c.s.far, { bumps: 2, amp: 8, strata: false }) + ground(c, 98);
  out +=
    times(12, (i) => sheep(c.p, 22 + ((i * 41) % 150), 108 + ((i * 7) % 14), 8)) +
    yurt(c.p, 188, 110, 28) +
    yurt(c.p, 156, 108, 20);
  out +=
    yurt(c.p, 318, 156, 176, '#efe8d8', '#a8352b') +
    poly(c, '#3a2418', [302, 156, 302, 116, 334, 116, 334, 156]) +
    ln(c, 'M230 104 Q318 92 406 104', '#2e6c70', 3) +
    times(9, (i) => S(c, d`M${240 + i * 19} 112 l5 -5 l5 5 l-5 5 Z`, '#a8352b', 0.3));
  out +=
    oval(c, 176, 172, 150, 18, '#b0483a', 0.6) +
    oval(c, 176, 172, 138, 14, '#e6dcc4', 0.4) +
    oval(c, 176, 172, 126, 11, '#b0483a', 0.4);
  out += times(4, (i) =>
    near(c, 74 + i * 38, 162 - (i === 1 || i === 2 ? 6 : 0), 50, i, { pose: 'sit' }),
  );
  out +=
    near(c, 262, 178, 76, 2, {
      pose: 'sit',
      head: 'turban',
      cloth: '#efe6d2',
      trim: '#3f6b3a',
      flip: true,
    }) +
    ln(c, 'M226 178 L244 160 M246 178 L228 160', WOOD_DARK, 1.8) +
    poly(c, PAPER, [224, 158, 236, 162, 248, 158, 246, 150, 236, 154, 226, 150]);
  out += times(4, (i) => back(c, 60 + i * 46, 198, 56, i + 1, { pose: 'sit' }));
  return (
    out +
    horse(c.p, 388, 184, 38, HORSE_COLS[2], { flip: true, cloth: cloth(c, 0) }) +
    ln(c, 'M30 150 V96 M22 100 H40', WOOD, 1.6) +
    S(c, 'M22 100 h16 l-3 22 h-10 Z', '#8a5a34', 0.5)
  );
}

/** From the battlements: the backs of the watch, and a host spread over the plain below. */
export function battlementView(c: Ctx): string {
  let out = sky(c) + hills(c, 66, c.s.far, { bumps: 4, amp: 14, strata: false }) + ground(c, 72);
  out += S(
    c,
    'M9 96 Q150 84 250 98 Q340 108 411 92 V104 Q330 122 240 110 Q140 98 9 110 Z',
    c.s.water,
    0.5,
  );
  out += smoke(c, 70, 76, 46) + smoke(c, 122, 74, 38) + town(c, 48, 130, 82, 12);
  // Blocks of men and beasts, tiny with distance.
  for (let b = 0; b < 6; b++) {
    const bx = 160 + b * 40;
    out +=
      times(10, (i) =>
        dot(bx + (i % 5) * 6, 80 + Math.floor(i / 5) * 5 + (b % 2) * 3, 1.9, cloth(c, b), 0.3),
      ) +
      ln(c, d`M${bx + 12} ${86 + (b % 2) * 3} V${62 + (b % 2) * 3}`, INK, 0.7) +
      poly(
        c,
        cloth(c, b + 1),
        [bx + 12, 62 + (b % 2) * 3, bx + 24, 65 + (b % 2) * 3, bx + 12, 69 + (b % 2) * 3],
        0.3,
      );
  }
  out +=
    times(4, (i) =>
      elephant(c.p, 150 + i * 62, 130 + (i % 2) * 3, 24, { cloth: cloth(c, i), flip: true }),
    ) +
    times(7, (i) => rider(c, 118 + i * 42, 142 + (i % 3) * 2, 13, i, { flip: true, lance: true }));
  // The parapet.
  const st = c.s.arch === 'indic' ? '#b88a5a' : STONE;
  out += near(c, 128, 192, 82, 1, { pose: 'raise', head: c.s.soldierHead });
  out +=
    back(c, 214, 192, 78, 0, { pose: 'spear', head: c.s.soldierHead }) +
    back(c, 300, 192, 80, 3, { pose: 'spear', head: c.s.soldierHead });
  out += box(c, X0, 176, 402, 16, st, 0.8);
  for (const x of [X0, 156, 240, 326])
    out +=
      S(
        c,
        d`M${x} 178 V${x === X0 ? 132 : 138} Q${x + 24} ${x === X0 ? 116 : 122} ${x + 48} ${x === X0 ? 132 : 138} V178 Z`,
        lighten(st, 0.08),
        0.9,
      ) + box(c, x + 21, 150, 6, 16, '#3a2418', 0.4);
  return (
    out +
    S(c, 'M378 178 V126 Q396 110 414 126 V178 Z', lighten(st, 0.08), 0.9) +
    banner(c, 392, 122, 100, cloth(c, 1), true)
  );
}

/** A great gathering: rings of riders and elders round a white standard on the open steppe. */
export function kurultai(c: Ctx): string {
  let out = sky(c);
  for (const [x, y, w] of [
    [70, 36, 90],
    [220, 26, 120],
    [350, 46, 80],
  ] as const)
    out += c.p.shape(
      d`M${x - w / 2} ${y} q${w * 0.14} -11 ${w * 0.3} -4 q${w * 0.16} -12 ${w * 0.34} -2 q${w * 0.2} -6 ${w * 0.36} 6 Z`,
      '#f6eedc',
      { line: false, op: 0.85 },
    );
  out += hills(c, 86, c.s.far, { bumps: 2, amp: 6, strata: false }) + ground(c, 90);
  out += times(11, (i) => yurt(c.p, 24 + i * 38, 100 - (i % 2) * 3, 24, '#efe8d8', cloth(c, i)));
  out += oval(c, 210, 140, 176, 36, lighten(c.s.earth, 0.14), 0.4);
  // Far side of the ring: riders facing us.
  out += times(9, (i) => {
    const t = i / 8 - 0.5;
    return rider(c, 210 + t * 300, 126 - (0.25 - t * t) * 44, 20, i, {
      flip: t > 0,
      lance: i % 3 === 0,
      head: 'conical',
    });
  });
  // The standard: a tall pole with white tails, smaller ones beside it.
  const tails = (x: number, y: number, h: number) =>
    ln(c, d`M${x} ${y} V${y - h}`, WOOD_DARK, h * 0.026 + 0.5) +
    times(9, (k) => {
      const t = (k - 4) / 4;
      return ln(
        c,
        d`M${x + t * h * 0.05} ${y - h * 0.85} Q${x + t * h * 0.075} ${y - h * 0.76} ${x + t * h * 0.07} ${y - h * (0.55 + ((k * 5) % 4) * 0.025)}`,
        k % 2 ? '#d8d2c4' : '#fbf8f0',
        h * 0.018,
      );
    }) +
    oval(c, x, y - h * 0.85, h * 0.065, h * 0.02, GOLD, 0.6) +
    poly(c, GOLD, [x - h * 0.03, y - h * 0.86, x, y - h, x + h * 0.03, y - h * 0.86], 0.5);
  out += tails(210, 158, 128) + times(4, (i) => tails([150, 180, 240, 270][i]!, 156, 68));
  out += near(c, 210, 176, 58, 0, { pose: 'raise', head: 'conical' });
  out +=
    times(4, (i) =>
      near(c, 96 + i * 24, 164 + (i % 2) * 4, 40, i + 1, { pose: 'sit', head: 'conical' }),
    ) +
    times(4, (i) =>
      near(c, 324 - i * 24, 164 + (i % 2) * 4, 40, i + 2, {
        pose: 'sit',
        head: 'conical',
        flip: true,
      }),
    );
  return (
    out +
    rider(c, 44, 196, 58, 1, { head: 'conical' }) +
    rider(c, 378, 196, 58, 3, { head: 'conical', flip: true }) +
    back(c, 130, 200, 54, 4, { head: 'conical' }) +
    back(c, 292, 200, 54, 2, { head: 'conical' })
  );
}

/** A people on the move: tents on carts, oxen and flocks, seen past a great wheel. */
export function wagonMigration(c: Ctx): string {
  let out = view(c, 100, { amp: 14 });
  out += S(
    c,
    'M411 104 Q300 100 230 112 Q150 122 9 114 V124 Q150 134 236 122 Q310 112 411 116 Z',
    c.s.water,
    0.5,
  );
  out += times(18, (i) =>
    sheep(
      c.p,
      206 + ((i * 53) % 194),
      128 + ((i * 11) % 24),
      11,
      i % 4 === 1 ? '#8a6a4a' : '#f0ebe0',
    ),
  );
  const van = (x: number, y: number, s: number, i: number) => {
    return (
      ox(c.p, x + s * 0.96, y, s * 0.52) +
      ox(c.p, x + s * 1.2, y + 2, s * 0.52) +
      ln(c, d`M${x + s * 0.4} ${y - s * 0.24} H${x + s * 1.2}`, WOOD_DARK, s * 0.035) +
      yurt(c.p, x, y - s * 0.26, s * 0.98, '#efe8d8', cloth(c, i)) +
      box(c, x - s * 0.55, y - s * 0.3, s * 1.1, s * 0.08, WOOD) +
      wheel(c, x - s * 0.3, y - s * 0.13, s * 0.15) +
      wheel(c, x + s * 0.3, y - s * 0.13, s * 0.15)
    );
  };
  out += van(306, 122, 26, 2) + van(212, 136, 40, 1) + van(236, 184, 76, 0);
  out +=
    rider(c, 366, 164, 34, 1, { head: 'conical', lance: true }) +
    rider(c, 392, 184, 40, 3, { head: 'conical' });
  // A cart passes right in front.
  out +=
    box(c, X0, 92, 118, 12, '#8a6238', 0.7) +
    box(c, X0, 104, 124, 7, WOOD, 0.7) +
    times(6, (i) => box(c, 14 + i * 19, 74, 5, 20, WOOD, 0.5));
  out +=
    S(c, 'M9 76 Q40 34 104 60 Q122 68 122 92 H9 Z', '#a8352b', 0.7) +
    ln(c, 'M20 60 Q60 50 116 74 M14 74 Q60 62 120 84', GOLD, 1.3);
  return (
    out + wheel(c, 66, 152, 46, 12) + near(c, 142, 190, 66, 2, { pose: 'staff', head: 'conical' })
  );
}

/** Flocks climb a steep summer pasture; a shepherd in the foreground, elders in dispute. */
export function highPasture(c: Ctx): string {
  let out = sky(c) + snowPeaks(c, 104, c.s.far, 5, 88);
  out +=
    S(c, 'M9 191 V146 Q120 134 220 96 Q320 58 411 66 V191 Z', '#8fae58', 0.8) +
    S(c, 'M170 191 Q290 130 411 112 V191 Z', '#7a9c4a', 0.6);
  out += tufts(c, 120, 186, 34, '#5a7a34');
  out += times(3, (i) => yurt(c.p, 326 + i * 30, 94 - i * 4, 26, '#efe8d8', cloth(c, i)));
  // The flock in one long bend up the slope.
  out += times(26, (i) => {
    const t = i / 25;
    const x = 120 + t * 230 + Math.sin(t * 8) * 26;
    return sheep(
      c.p,
      x,
      182 - t * 76 + ((i * 5) % 7),
      17 - t * 10,
      i % 5 === 2 ? '#6a5040' : '#f0ebe0',
    );
  });
  out += near(c, 60, 192, 112, 1, { pose: 'staff' });
  out += S(
    c,
    'M92 190 q2 -14 12 -14 h10 l4 -8 l6 5 l6 2 l-4 5 l-4 1 v9 h-4 v-6 h-14 l-2 6 h-4 Z',
    '#4a3a2e',
    0.5,
  );
  out +=
    rider(c, 318, 176, 40, 0, { flip: true, head: 'conical' }) +
    near(c, 262, 186, 50, 3, { pose: 'raise' });
  return out + near(c, 368, 188, 52, 4, { pose: 'staff', flip: true }) + bird(c.p, 180, 44, 6);
}

/** Warrior orders on the terraces of a pyramid, seen straight on. */
export function pyramidStairs(c: Ctx): string {
  let out =
    sky(c) +
    hills(c, 118, c.s.far, { bumps: 4, amp: 14, strata: false }) +
    ground(c, 128, '#d8c49a');
  const st = '#dccaa4';
  // Five terraces, a broad stair, a flat-roofed temple on top.
  for (let i = 0; i < 5; i++)
    out +=
      poly(
        c,
        i % 2 ? st : darken(st, 0.08),
        [
          48 + i * 26,
          172 - i * 23,
          56 + i * 26,
          149 - i * 23,
          364 - i * 26,
          149 - i * 23,
          372 - i * 26,
          172 - i * 23,
        ],
        0.8,
      ) + ln(c, d`M${58 + i * 26} ${153 - i * 23} H${362 - i * 26}`, '#a8352b', 1.6);
  out +=
    box(c, 172, 32, 76, 25, '#b04a34', 0.7) +
    box(c, 166, 24, 88, 10, '#efe2c4', 0.7) +
    times(3, (i) => box(c, 182 + i * 21, 38, 12, 19, '#3a2018', 0.5)) +
    times(5, (i) =>
      poly(c, GOLD, [170 + i * 17.5, 24, 176 + i * 17.5, 14, 182 + i * 17.5, 24], 0.4),
    );
  out +=
    poly(c, '#efe2c4', [186, 57, 234, 57, 250, 172, 170, 172], 0.8) +
    times(18, (i) =>
      ln(c, d`M${186 - i * 0.88} ${60 + i * 6.3} H${234 + i * 0.88}`, '#a8946a', 0.7),
    );
  const w = (x: number, y: number, h: number, i: number, flip = false) =>
    person(c, x, y, h, i, {
      pose: 'spear',
      head: c.s.soldierHead,
      shield: true,
      flag: cloth(c, i % 2 ? 1 : 2),
      flip,
    });
  for (let r = 0; r < 4; r++) {
    const y = 149 - r * 23;
    out += times(
      5 - r,
      (i) => w(166 - r * -4 - i * 23, y, 25, i + r) + w(254 - r * 4 + i * 23, y, 25, i + r, true),
    );
  }
  out += near(c, 210, 58, 36, 0, { pose: 'raise', trim: GOLD });
  out +=
    times(6, (i) =>
      near(c, 30 + i * 26, 191 - (i % 2) * 5, 46, i, { pose: 'banner', flag: cloth(c, i) }),
    ) +
    times(6, (i) =>
      near(c, 390 - i * 26, 191 - (i % 2) * 5, 46, i + 1, {
        pose: 'spear',
        head: c.s.soldierHead,
        flip: true,
      }),
    );
  return (
    out +
    S(c, 'M196 188 V168 Q210 162 224 168 V188 Q210 193 196 188 Z', '#8a5a34', 0.6) +
    oval(c, 210, 168, 14, 4, '#e6d8b8')
  );
}

/** A line of people with empty baskets waits at the door of the town granary. */
export function granaryQueue(c: Ctx): string {
  let out = view(c, 108, { amp: 10, ground: '#b8a070' });
  out += times(12, (i) => ln(c, d`M${14 + i * 17} 124 q2 -7 -2 -12`, '#8a7440', 1));
  out += ln(
    c,
    'M70 122 V78 M70 96 L54 76 M70 90 L88 72 M70 104 L90 92 M54 76 L44 72 M54 76 L56 64',
    '#5a4632',
    2,
  );
  // The granary stands on stone feet, one shutter open.
  out +=
    times(5, (i) =>
      poly(c, STONE, [270 + i * 32, 164, 274 + i * 32, 148, 284 + i * 32, 148, 288 + i * 32, 164]),
    ) + box(c, 262, 72, 150, 78, c.s.wall, 0.8);
  for (let y = 84; y < 148; y += 11)
    out += ln(c, d`M263 ${y} H411`, darken(c.s.wall, 0.25), 0.6, 0.8);
  out +=
    poly(c, c.s.roof, [248, 76, 290, 30, 420, 30, 420, 76], 0.8) +
    times(5, (i) =>
      ln(c, d`M${254 + i * 8} ${69 - i * 8.6} H411`, darken(c.s.roof, 0.3), 0.6, 0.8),
    );
  out +=
    box(c, 292, 96, 40, 54, '#2a1c14', 0.6) +
    box(c, 332, 96, 20, 54, WOOD, 0.6) +
    S(c, 'M294 150 Q300 128 316 132 Q330 134 330 150 Z', '#d9b24a', 0.5);
  out +=
    table(c, 238, 162, 52, 22) +
    S(c, 'M250 162 L253 148 H273 L276 162 Z', '#a07a4a', 0.6) +
    oval(c, 263, 148, 10, 2.6, '#d9b24a');
  out +=
    near(c, 312, 190, 74, 0, { pose: 'book', flip: true }) +
    near(c, 382, 190, 72, 3, { pose: 'spear', head: c.s.soldierHead, flip: true });
  for (let i = 7; i >= 0; i--) {
    const x = 212 - i * 27;
    const h = 66 - i * 3.6;
    const y = 190 - i * 4;
    out +=
      near(c, x, y, h, i, {
        pose: i % 3 === 1 ? 'offer' : 'stand',
        head: i % 2 ? c.s.headF : c.s.head,
      }) + basket(c, x + h * 0.26, y - h * 0.2, h * 0.24);
  }
  return out;
}

/** Harvest home: sheaves in front, reapers in the gold field, a loaded cart. */
export function harvest(c: Ctx): string {
  let out = view(c, 84, { amp: 16 });
  out += sun(c.p, 76, 44, 13, '#f0b84a');
  out += town(c, 250, 380, 86, 22) + worship(c, worshipKind(c.setting, c.s.faith), 330, 86, 38);
  const crop =
    c.s.arch === 'chinese' || c.s.arch === 'khmer' || c.s.arch === 'malay'
      ? '#c9b84a'
      : c.s.arch === 'thatch'
        ? '#7f9f4a'
        : '#e0b84a';
  out += S(c, 'M9 96 Q210 86 411 96 V150 Q210 142 9 152 Z', crop, 0.6);
  const roots = c.s.arch === 'thatch';
  let ears = '';
  for (let i = 0; i < 90; i++) {
    const x = rr(c, 12, 408);
    const y = rr(c, 104, 148);
    ears += d`M${x} ${y} V${y - 8} M${x - 1.5} ${y - 6} L${x} ${y - 9} L${x + 1.5} ${y - 6}` + ' ';
  }
  out += ln(c, ears, darken(crop, 0.35), 0.7, 0.8);
  // Cut stubble in front, stooks standing on it.
  out +=
    S(c, 'M9 150 Q210 140 411 148 V191 H9 Z', '#cda95a', 0.6) +
    times(30, (i) => ln(c, d`M${14 + i * 13.4} ${158 + ((i * 11) % 28)} v-4`, '#8a6a2a', 0.9));
  out += times(5, (i) =>
    person(c, 132 + i * 30, 146 + (i % 2) * 3, 34, i, {
      pose: 'tool',
      head: i % 2 ? c.s.headF : c.s.head,
      flip: i % 2 === 0,
    }),
  );
  out += times(5, (i) =>
    roots
      ? basket(c, 170 + i * 26, 168, 13, '#8a5a34')
      : sheaf(c, 170 + i * 26, 166 + (i % 2) * 3, 24, '#d9a83a'),
  );
  if (hasHorses(c))
    out +=
      ox(c.p, 396, 172, 40, true) + ox(c.p, 382, 174, 40, true) + cart(c, 330, 178, 58, '#e0b84a');
  else
    out +=
      basket(c, 330, 180, 34, '#e0b84a') +
      basket(c, 368, 178, 30, '#d9943a') +
      person(c, 392, 184, 50, 2, { pose: 'carry', flip: true });
  // Grain in sheaves; root crops in baskets where no grain was grown.
  out += roots
    ? basket(c, 44, 190, 54, '#8a5a34') + basket(c, 100, 192, 42, '#a06a3e')
    : sheaf(c, 40, 194, 84) + sheaf(c, 92, 196, 72, '#e6bc52');
  return (
    out +
    near(c, 148, 192, 74, 1, { pose: 'carry' }) +
    near(c, 246, 192, 66, 3, { pose: 'offer', flip: true }) +
    basket(c, 214, 190, 20, '#d9a83a')
  );
}

/** A quarter burns by night beyond the roofs; a chain of people passes water. */
export function nightFire(c: Ctx): string {
  let out = sky(c, 'night');
  // The glow behind the houses.
  for (const [r, op] of [
    [150, 0.2],
    [104, 0.28],
    [62, 0.36],
  ] as const)
    out += `<ellipse cx="270" cy="104" rx="${r}" ry="${r * 0.66}" fill="#f07a2a" opacity="${op}"/>`;
  out += smoke(c, 250, 78, 74, '#3a3230', 0.8) + smoke(c, 312, 82, 78, '#4a3e38', 0.75);
  out +=
    times(5, (i) => house(c, 200 + i * 38, 126, 46 + (i % 2) * 8, i)) +
    times(5, (i) => fire(c, 204 + i * 36, 92 + (i % 2) * 6, 24 + (i % 3) * 8));
  out += c.p.shape('M170 128 V104 H400 V128 Z', '#f08a3a', { line: false, op: 0.35 });
  out +=
    worship(c, worshipKind(c.setting, c.s.faith), 70, 128, 76) +
    house(c, 126, 130, 52, 1) +
    house(c, 26, 132, 48, 0);
  out +=
    S(c, 'M9 128 Q210 122 411 128 V191 H9 Z', '#4a3a30', 0.7) +
    c.p.shape('M150 130 Q270 122 400 130 L380 170 Q270 158 190 172 Z', '#e88a3a', {
      line: false,
      op: 0.35,
    });
  out += shade(c, 182, 0.22);
  // A well, and the chain of buckets.
  out +=
    box(c, 28, 160, 44, 24, STONE, 0.7) +
    oval(c, 50, 160, 22, 6, '#2a4a6a', 0.7) +
    ln(c, 'M30 160 V126 M70 160 V126 M26 126 H74', WOOD, 2.6);
  out += times(7, (i) => {
    const x = 102 + i * 36;
    const y = 188 - i * 4;
    const h = 62 - i * 3;
    return (
      near(c, x, y, h, i, { pose: 'offer', head: i % 3 === 1 ? c.s.headF : c.s.head }) +
      S(
        c,
        d`M${x + h * 0.22} ${y - h * 0.56} h${h * 0.18} l${-h * 0.03} ${h * 0.17} h${-h * 0.12} Z`,
        '#8a6a4a',
        0.5,
      )
    );
  });
  return out + near(c, 384, 184, 50, 2, { pose: 'raise', flip: true });
}

/** Travellers reach a hostel at nightfall; the door is lit and the bell-lamp hung out. */
export function hostelNight(c: Ctx): string {
  let out =
    sky(c, 'night') +
    `<circle cx="70" cy="42" r="13" fill="#f6eecb" stroke="${INK}" stroke-width="0.5"/>`;
  out +=
    hills(c, 110, '#2c3a56', { bumps: 4, amp: 18, strata: false }) +
    S(c, 'M9 134 Q210 124 411 134 V191 H9 Z', '#4e5a44', 0.7);
  out += worship(c, worshipKind(c.setting, c.s.faith), 150, 116, 40);
  out += shade(c, 126, 0.3);
  // The inn, large on the right.
  out +=
    box(c, 246, 66, 166, 104, c.s.wall, 0.9) +
    poly(c, c.s.roof, [230, 72, 268, 20, 424, 20, 424, 72], 0.9) +
    times(5, (i) => ln(c, d`M${238 + i * 7} ${62 - i * 9} H411`, darken(c.s.roof, 0.35), 0.7, 0.8));
  out += bay(c, 292, 170, 22, 66, '#f6c65a') + bay(c, 292, 170, 13, 50, '#ffe6a0');
  for (const x of [346, 386])
    out +=
      box(c, x - 9, 96, 18, 22, '#f6c65a', 0.7) +
      ln(c, d`M${x} 96 V118 M${x - 9} 107 H${x + 9}`, WOOD_DARK, 1.4);
  out += c.p.shape('M270 170 H314 L350 191 H190 Z', '#f6c65a', { line: false, op: 0.45 });
  out += ln(c, 'M246 88 H226 V94', WOOD_DARK, 2.4) + lamp(c, 226, 94, 106, 7);
  out += c.p.shape('M9 191 Q120 172 244 172 H330 L350 191 Z', '#c9b48a', { line: false, op: 0.45 });
  out += times(5, (i) =>
    near(c, 50 + i * 38, 190 - i * 3, 64 - i * 3, i, {
      pose: i === 2 ? 'lantern' : 'staff',
      head: i % 2 ? c.s.headF : 'hood',
    }),
  );
  return (
    out +
    near(c, 296, 176, 58, 0, { pose: 'offer', flip: true }) +
    near(c, 360, 190, 60, 3, { pose: 'carry', flip: true })
  );
}

/** Round state granaries in rows; clerks count the sacks going in. */
export function granaryRow(c: Ctx): string {
  let out = view(c, 86, { amp: 12, ground: '#cdb98a' });
  out += walls(c, 14, 406, 92, 18, { gateAt: 330 });
  const bin = (x: number, y: number, s: number) =>
    box(c, x - s * 0.44, y - s * 0.08, s * 0.88, s * 0.1, '#8a8478', 0.6) +
    S(
      c,
      d`M${x - s * 0.38} ${y - s * 0.06} V${y - s * 0.56} H${x + s * 0.38} V${y - s * 0.06} Q${x} ${y} ${x - s * 0.38} ${y - s * 0.06} Z`,
      '#e2d0a4',
      0.7,
    ) +
    ln(
      c,
      d`M${x - s * 0.38} ${y - s * 0.2} Q${x} ${y - s * 0.13} ${x + s * 0.38} ${y - s * 0.2} M${x - s * 0.38} ${y - s * 0.38} Q${x} ${y - s * 0.31} ${x + s * 0.38} ${y - s * 0.38}`,
      '#a07a42',
      1,
    ) +
    S(
      c,
      d`M${x - s * 0.52} ${y - s * 0.52} Q${x - s * 0.2} ${y - s * 0.66} ${x} ${y - s * 1.02} Q${x + s * 0.2} ${y - s * 0.66} ${x + s * 0.52} ${y - s * 0.52} Q${x} ${y - s * 0.42} ${x - s * 0.52} ${y - s * 0.52} Z`,
      '#b08a4a',
      0.7,
    ) +
    dot(x, y - s * 1.03, s * 0.05, '#a8352b') +
    box(c, x - s * 0.09, y - s * 0.36, s * 0.18, s * 0.22, '#4a2e1a', 0.5);
  out += times(7, (i) => bin(36 + i * 58, 116, 40)) + times(5, (i) => bin(56 + i * 80, 150, 64));
  out += bin(364, 190, 96);
  out +=
    table(c, 212, 164, 78, 22) +
    box(c, 222, 160, 26, 4, PAPER, 0.4) +
    times(4, (i) => ln(c, d`M${258 + i * 6} 163 v-8`, '#a8352b', 1.4));
  out +=
    near(c, 236, 190, 66, 0, { pose: 'sit' }) +
    near(c, 280, 190, 70, 3, { pose: 'book', flip: true });
  out += times(4, (i) =>
    near(c, 40 + i * 42, 190 - (i % 2) * 4, 60, i + 1, {
      pose: 'carry',
      head: 'conical',
      cloth: '#7a6a4a',
    }),
  );
  return (
    out +
    times(4, (i) => sack(c.p, 306 + (i % 3) * 13 + (i === 3 ? 7 : 0), i === 3 ? 176 : 190, 20))
  );
}

/** Steps of stone-walled fields climb the whole picture; families work every ledge. */
export function terraces(c: Ctx): string {
  let out = sky(c) + snowPeaks(c, 80, c.s.far, 4, 64);
  const greens = ['#8fae4a', '#a8b858', '#7a9c44', '#b8a850', '#94a84e', '#86a448'];
  for (let i = 0; i < 7; i++) {
    const y = 66 + i * 18.5;
    const x = 150 - i * 26;
    const curve = d`M${X0} ${y + 24} Q${x + 60} ${y + 26} ${x + 110} ${y + 6} Q${x + 190} ${y - 8} ${X1} ${y - 4 + i * 2}`;
    out += S(c, `${curve} V194 H${X0} Z`, greens[i % 6]!, 0.6);
    // The retaining wall below each ledge.
    const wall = d`M${X0} ${y + 36} Q${x + 60} ${y + 38} ${x + 114} ${y + 18} Q${x + 194} ${y + 4} ${X1} ${y + 8 + i * 2}`;
    out +=
      ln(c, wall, INK, 6.4) +
      ln(c, wall, '#a89a84', 5) +
      `<path d="${wall}" fill="none" stroke="#6a5e4c" stroke-width="5" stroke-dasharray="0.8 5"/>`;
  }
  out += town(c, 268, 384, 60, 20);
  const w = (
    x: number,
    y: number,
    h: number,
    i: number,
    pose: 'tool' | 'carry' | 'stand' | 'raise',
    flip = false,
  ) => person(c, x, y, h, i, { pose, flip, head: i % 2 ? c.s.headF : c.s.head });
  out +=
    w(300, 72, 18, 0, 'tool') +
    w(340, 74, 18, 1, 'carry') +
    w(250, 94, 22, 2, 'tool', true) +
    w(376, 92, 22, 3, 'tool') +
    w(200, 118, 26, 4, 'carry') +
    w(310, 108, 26, 5, 'tool', true) +
    w(90, 142, 30, 1, 'tool') +
    w(240, 134, 32, 2, 'raise') +
    w(360, 130, 32, 0, 'carry', true);
  out += block(c, 268, 148, 14, 9, '#b8aa94') + block(c, 286, 146, 14, 9, '#b8aa94');
  return (
    out +
    near(c, 58, 190, 62, 3, { pose: 'tool' }) +
    near(c, 150, 190, 66, 0, { pose: 'carry' }) +
    near(c, 330, 190, 64, 4, { pose: 'offer', flip: true }) +
    burden(c, 220, 190)
  );
}

/** The beast of burden, or a full basket where there is none. */
const burden = (c: Ctx, x: number, y: number): string =>
  c.setting === 'andes'
    ? llama(c.p, x, y, 50, { load: cloth(c, 0) })
    : basket(c, x, y, 26, '#d9b24a');
