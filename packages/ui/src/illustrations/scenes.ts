/**
 * The first 25 scene templates for event pictures (the 80 later ones are in scenesCourt.ts,
 * scenesLand.ts and scenesWater.ts). Each draws the whole painted area (ground, land,
 * buildings, people) for one event in its setting; frame and outline are added by
 * illustration.ts. Plague, famine and war are shown with restraint: quiet towns, empty fields,
 * armies on the march seen at a distance; never wounds, bodies or suffering faces.
 */
import { darken, f, lighten } from '../portraits/color.ts';
import { arch, banner, crenel, house, town, walls, worship, worshipKind } from './buildings.ts';
import {
  GOLD,
  INK,
  X0,
  X1,
  Y0,
  Y1,
  bird,
  bolt,
  camel,
  chest,
  crowd,
  elephant,
  hills,
  horse,
  jar,
  llama,
  mountains,
  ox,
  person,
  pick,
  river,
  rr,
  sack,
  sheep,
  ship,
  sky,
  star,
  sun,
  tent,
  tree,
  water,
  yurt,
  type Ctx,
} from './kit.ts';
import { snowPeaks } from './sceneKit.ts';
import * as court from './scenesCourt.ts';
import * as landScenes from './scenesLand.ts';
import * as waterScenes from './scenesWater.ts';
import { SETTING_STYLE, type EventScene, type HeadKind } from './settings.ts';

const HORSE_COLS = ['#8a5a34', '#5a3a26', '#c9b8a0', '#3a2a22', '#a07a4a'];

function trees(c: Ctx, xs: readonly number[], y: number, h: number): string {
  return xs
    .map((x) => tree(c, x + rr(c, -4, 4), y + rr(c, -2, 2), h * (0.8 + c.r() * 0.4)))
    .join('');
}

/** Ground with distant hills and a near field: the default landscape. */
function land(c: Ctx, horizon = 112, o: { mountains?: boolean; snow?: boolean } = {}): string {
  let out = sky(c);
  if (o.mountains) {
    out += o.snow
      ? snowPeaks(c, horizon + 8, c.s.far, 5, 70)
      : mountains(c, horizon + 8, c.s.far, 5, 70);
  } else out += hills(c, horizon - 6, c.s.far, { bumps: 3, amp: 18, strata: false });
  out += hills(c, horizon + 10, c.s.hill, { bumps: 4, amp: 12 });
  out += hills(c, horizon + 40, o.snow ? '#eceae2' : c.s.earth, {
    bumps: 2,
    amp: 6,
    strata: false,
  });
  return out;
}

function sitting(c: Ctx, x: number, y: number, h: number, i: number, head?: HeadKind): string {
  return person(c, x, y, h, i, { pose: 'sit', ...(head ? { head } : {}) });
}

// ---------------------------------------------------------------------------

/** A ruler and counsellors under an arcade (or inside a great tent on the steppe). */
function council(c: Ctx): string {
  const p = c.p;
  let out = sky(c);
  const a = c.s.arch;
  const floor = 150;
  const variant = Math.floor(c.r() * 3);
  const flat =
    a === 'chinese' ||
    a === 'meso' ||
    a === 'andes' ||
    a === 'indic' ||
    a === 'khmer' ||
    a === 'malay';
  if (a === 'steppe') {
    // Inside a felt tent: lattice wall, roof ribs, a hanging at the back.
    out += p.shape(`M${X0} ${Y0} H${X1} V${floor} H${X0} Z`, '#e6dcc4', { line: 0.6 });
    for (let x = X0 - 40; x < X1; x += 16)
      out += p.line(
        `M${x} ${floor} L${x + 40} 70 M${x + 40} ${floor} L${x} 70`,
        '#a07a4a',
        0.8,
        0.7,
      );
    out += p.shape(`M${X0} ${Y0} H${X1} V70 H${X0} Z`, '#c9a86a', { line: 0.6 });
    for (let x = X0; x < X1; x += 22)
      out += p.line(`M210 ${Y0 - 30} L${x} 70`, '#a8352b', 1.2, 0.8);
    out += p.shape(`M150 70 H270 V${floor} H150 Z`, '#a8352b', { line: 0.6 });
    for (let k = 0; k < 4; k++) out += p.line(`M154 ${82 + k * 18} H266`, GOLD, 1, 0.8);
  } else {
    const wall = a === 'chinese' ? '#a8352b' : c.s.wall;
    const openings = [80, 210, 340];
    let wallD = `M${X0} ${Y0 + 14} H${X1} V${floor} H${X0} Z`;
    for (const ox of openings) {
      const w = 50;
      const top = 42;
      if (flat) wallD += ` M${ox - w} ${floor} V${top} H${ox + w} V${floor} Z`;
      else if (a === 'islamic')
        wallD += ` M${ox - w * 0.85} ${floor} V${top + w * 1.1} C${ox - w * 1.3} ${top + w * 0.3} ${ox - w * 0.5} ${top} ${ox} ${top} C${ox + w * 0.5} ${top} ${ox + w * 1.3} ${top + w * 0.3} ${ox + w * 0.85} ${top + w * 1.1} V${floor} Z`;
      else
        wallD += ` M${ox - w} ${floor} V${top + w} Q${ox - w} ${top} ${ox} ${top} Q${ox + w} ${top} ${ox + w} ${top + w} V${floor} Z`;
    }
    out += `<path d="${wallD}" fill="${wall}" fill-rule="evenodd" stroke="${INK}" stroke-width="0.6"/>`;
    for (const cx of [X0 + 14, 145, 275, X1 - 14]) {
      const col = a === 'chinese' ? '#7a1f14' : a === 'islamic' ? '#2a7a9a' : darken(wall, 0.15);
      out += p.shape(`M${cx - 5} ${floor} V${Y0 + 22} H${cx + 5} V${floor} Z`, col, { line: 0.5 });
      out += p.shape(`M${cx - 8} ${Y0 + 22} H${cx + 8} V${Y0 + 28} H${cx - 8} Z`, GOLD, {
        line: 0.4,
      });
    }
    if (a === 'chinese')
      out += p.shape(
        `M${X0} ${Y0 + 16} Q${X0 + 40} ${Y0 + 14} ${X0 + 50} ${Y0} H${X1 - 50} Q${X1 - 40} ${Y0 + 14} ${X1} ${Y0 + 16} Z`,
        c.s.roof,
        { line: 0.6 },
      );
    else out += p.shape(`M${X0} ${Y0 + 16} H${X1} V${Y0} H${X0} Z`, c.s.roof, { line: 0.6 });
    // Variation by event: swags of cloth, hanging lamps, or a plain cornice.
    if (variant === 0)
      for (const ox of openings)
        out += p.shape(
          `M${ox - 50} ${Y0 + 30} Q${ox} ${Y0 + 62} ${ox + 50} ${Y0 + 30} L${ox + 50} ${Y0 + 24} Q${ox} ${Y0 + 52} ${ox - 50} ${Y0 + 24} Z`,
          c.s.cloth[0]!,
          { line: 0.5 },
        );
    else if (variant === 1)
      for (const lx of [145, 275]) {
        out += p.line(`M${lx} ${Y0 + 28} V${Y0 + 50}`, INK, 0.6);
        out += p.shape(
          `M${lx - 6} ${Y0 + 50} H${lx + 6} L${lx + 3} ${Y0 + 58} H${lx - 3} Z`,
          GOLD,
          { line: 0.5 },
        );
      }
  }
  // Floor.
  const fl = a === 'chinese' ? '#5a5048' : a === 'steppe' ? '#a8352b' : '#b89a6a';
  out += p.shape(`M${X0} ${floor} H${X1} V${Y1} H${X0} Z`, fl, { line: 0.6 });
  if (a === 'steppe')
    for (let x = X0 + 10; x < X1; x += 26)
      out += p.shape(`M${x} ${floor + 12} l8 8 l-8 8 l-8 -8 Z`, GOLD, { line: 0.4 });
  else {
    for (let x = X0; x < X1; x += 18)
      out += p.line(`M${x} ${floor} L${x - 12} ${Y1}`, darken(fl, 0.3), 0.5, 0.6);
    out += p.line(`M${X0} ${floor + 16} H${X1}`, darken(fl, 0.3), 0.5, 0.6);
  }
  // Dais and throne.
  out += p.shape(`M168 ${floor + 14} V${floor + 4} H252 V${floor + 14} Z`, c.s.cloth[0]!, {
    line: 0.5,
  });
  out += p.shape(
    `M186 ${floor + 4} V${floor - 64} Q210 ${floor - 76} 234 ${floor - 64} V${floor + 4} Z`,
    GOLD,
    { line: 0.6 },
  );
  out += p.shape(`M192 ${floor} V${floor - 56} H228 V${floor} Z`, c.s.cloth[1]!, { line: 0.5 });
  const rulerHead = a === 'chinese' || a === 'steppe' || a === 'meso' ? undefined : 'crown';
  out += sitting(c, 210, floor + 4, 66, 0, rulerHead);
  if (variant === 2) {
    // A low table with a document between ruler and counsellors.
    out += p.shape(`M150 ${floor + 30} H270 V${floor + 36} H150 Z`, '#7a5232', { line: 0.5 });
    out += p.shape(`M196 ${floor + 30} h28 v-3 h-28 Z`, '#f2ece0', { line: 0.4 });
  }
  // Counsellors, two on each side, larger in front.
  const poses = ['raise', 'book', 'offer', 'stand'] as const;
  out += person(c, 140, Y1 - 4, 64, 1, { pose: poses[(variant + 0) % 4] });
  out += person(c, 92, Y1 - 10, 58, 2, { pose: poses[(variant + 1) % 4] });
  out += person(c, 44, Y1 - 14, 54, 5, { pose: 'stand', head: c.s.headF });
  out += person(c, 280, Y1 - 4, 64, 3, { pose: poses[(variant + 2) % 4], flip: true });
  out += person(c, 328, Y1 - 10, 58, 4, { pose: poses[(variant + 3) % 4], flip: true });
  out += person(c, 376, Y1 - 14, 54, 6, { pose: 'stand', flip: true });
  return out;
}

/** A crowning, or an empty throne under a parasol (contested succession). */
function coronation(c: Ctx): string {
  const p = c.p;
  let out = sky(c);
  const floor = 165;
  // Canopy.
  out += p.shape(`M130 ${Y0 + 10} H290 L280 40 Q210 52 140 40 Z`, c.s.cloth[0]!, { line: 0.6 });
  for (let x = 140; x < 285; x += 12) out += p.shape(`M${x} 40 l6 8 l6 -8 Z`, GOLD, { line: 0.4 });
  out += p.line(`M140 40 V${floor} M280 40 V${floor}`, GOLD, 3);
  out += p.line(`M140 40 V${floor} M280 40 V${floor}`, INK, 0.4);
  out += p.shape(`M${X0} ${floor} H${X1} V${Y1} H${X0} Z`, '#9a7a5a', { line: 0.6 });
  for (let x = X0 + 8; x < X1; x += 24)
    out += p.shape(`M${x} ${floor + 6} l6 6 l-6 6 l-6 -6 Z`, '#c9a878', { line: 0.4 });
  // Steps and throne.
  out += p.shape(`M170 ${floor + 3} V${floor - 6} H250 V${floor + 3} Z`, '#c9b08a', { line: 0.5 });
  out += p.shape(
    `M188 ${floor - 6} V${floor - 70} Q210 ${floor - 82} 232 ${floor - 70} V${floor - 6} Z`,
    GOLD,
    { line: 0.6 },
  );
  out += p.shape(`M194 ${floor - 10} V${floor - 62} H226 V${floor - 10} Z`, c.s.cloth[1]!, {
    line: 0.5,
  });
  if (c.pic.motif === 'empty') {
    // A parasol over an empty seat; two parties wait on either side.
    out += p.line(`M210 ${floor - 70} V${Y0 + 46}`, INK, 1);
    out += p.shape(`M180 ${Y0 + 60} Q210 ${Y0 + 36} 240 ${Y0 + 60} Z`, '#efe6d2', { line: 0.6 });
    for (let i = 0; i < 3; i++) {
      out += person(c, 118 - i * 36, floor + 18, 56 - i * 3, i, {
        pose: i === 0 ? 'raise' : 'stand',
        flag: c.s.cloth[0]!,
      });
      out += person(c, 302 + i * 36, floor + 18, 56 - i * 3, i + 2, {
        pose: i === 0 ? 'raise' : 'stand',
        flip: true,
      });
    }
    out +=
      banner(c, 40, floor + 10, 80, c.s.cloth[0]!) +
      banner(c, 380, floor + 10, 80, c.s.cloth[2]!, true);
    return out;
  }
  // The ruler kneels to be crowned by a churchman and a noble; a crowd watches.
  out += person(c, 210, floor - 6, 62, 0, { pose: 'sit', head: 'hair' });
  out += person(c, 166, floor + 14, 64, 1, { pose: 'raise' });
  out += person(c, 254, floor + 14, 64, 4, { pose: 'raise', flip: true });
  out += p.shape(
    `M201 ${floor - 62} L201 ${floor - 72} L206 ${floor - 66} L210 ${floor - 75} L214 ${floor - 66} L219 ${floor - 72} L219 ${floor - 62} Z`,
    GOLD,
    { line: 0.6 },
  );
  out += crowd(c, X0 + 6, 126, floor + 24, 44, 1);
  out += crowd(c, 296, X1 - 4, floor + 24, 44, 1);
  return out;
}

/** A place of worship under construction: scaffolding, ladders and builders. */
function worshipBuilding(c: Ctx): string {
  const p = c.p;
  const kind = worshipKind(c.setting, c.pic.faith ?? c.s.faith);
  let out = land(c, 118);
  const x = 210;
  const y = 168;
  const s = 118;
  // The building drawn whole, then its upper part masked by unfinished scaffolding: the top
  // third is shown as an outline only.
  const id = p.id('cut');
  p.defs.push(
    `<clipPath id="${id}"><rect x="0" y="${y - s * 0.62}" width="420" height="200"/></clipPath>`,
  );
  out += `<g opacity="0.35">${worship(c, kind, x, y, s)}</g>`;
  out += `<g clip-path="url(#${id})">${worship(c, kind, x, y, s)}</g>`;
  // Scaffolding poles and boards.
  for (const sx of [x - s * 0.5, x - s * 0.2, x + s * 0.15, x + s * 0.45])
    out += p.line(`M${f(sx)} ${y} V${f(y - s * 0.85)}`, '#7a5232', 1.4);
  for (const sy of [y - s * 0.3, y - s * 0.55, y - s * 0.78])
    out += p.shape(
      `M${f(x - s * 0.55)} ${f(sy)} H${f(x + s * 0.5)} V${f(sy + 3)} H${f(x - s * 0.55)} Z`,
      '#a07a4a',
      { line: 0.45 },
    );
  // Ladder.
  out += p.line(
    `M${f(x + s * 0.6)} ${y} L${f(x + s * 0.5)} ${f(y - s * 0.55)} M${f(x + s * 0.67)} ${y} L${f(x + s * 0.57)} ${f(y - s * 0.55)}`,
    '#7a5232',
    1,
  );
  for (let k = 1; k < 8; k++) {
    const t = k / 8;
    out += p.line(
      `M${f(x + s * 0.6 - t * s * 0.1)} ${f(y - t * s * 0.55)} h${f(s * 0.07)}`,
      '#7a5232',
      0.8,
    );
  }
  // A simple lifting pole with rope and stone.
  out += p.line(
    `M${f(x - s * 0.75)} ${y} L${f(x - s * 0.62)} ${f(y - s * 0.9)} L${f(x - s * 0.42)} ${f(y - s * 0.86)}`,
    '#7a5232',
    1.6,
  );
  out += p.line(`M${f(x - s * 0.42)} ${f(y - s * 0.86)} V${f(y - s * 0.45)}`, '#5a4a3a', 0.6);
  out += p.shape(
    `M${f(x - s * 0.46)} ${f(y - s * 0.45)} h${f(s * 0.08)} v${f(s * 0.06)} h-${f(s * 0.08)} Z`,
    '#cfc3a8',
    { line: 0.4 },
  );
  // Workers: two on the boards, three on the ground; the master builder with a plan.
  out += person(c, x - s * 0.32, y - s * 0.3, 20, 1, { pose: 'tool', head: 'cap' });
  out += person(c, x + s * 0.3, y - s * 0.55, 18, 2, { pose: 'tool', head: 'cap', flip: true });
  out += person(c, 70, 182, 34, 3, { pose: 'carry', head: 'cap' });
  out += person(c, 105, 184, 34, 4, { pose: 'carry', head: 'cap' });
  out += person(c, 340, 184, 38, 0, { pose: 'book', flip: true });
  out += person(c, 372, 186, 36, 2, { pose: 'raise', flip: true });
  for (let i = 0; i < 4; i++)
    out += p.shape(`M${130 + i * 9} 186 h8 v-6 h-8 Z`, '#cfc3a8', { line: 0.4 });
  return out;
}

/** A finished sacred place with pilgrims approaching, or offerings at a sacred well. */
function worshipScene(c: Ctx): string {
  const p = c.p;
  const kind = worshipKind(c.setting, c.pic.faith ?? c.s.faith);
  let out = land(c, 116);
  if (c.pic.motif === 'cenote') {
    // A round sacred well in the forest, a small temple at its edge; offerings brought from afar.
    out += trees(c, [30, 60, 360, 392], 128, 34);
    out += p.shape(
      `M120 165 Q120 128 210 128 Q300 128 300 165 Q300 182 210 182 Q120 182 120 165 Z`,
      '#8a7a5a',
      { line: 0.7 },
    );
    out += p.shape(
      `M135 162 Q135 138 210 138 Q285 138 285 162 Q285 174 210 174 Q135 174 135 162 Z`,
      '#2f7a6a',
      { line: 0.6 },
    );
    for (let i = 0; i < 4; i++)
      out += p.line(`M${165 + i * 22} ${152 + (i % 2) * 8} q5 -2 10 0`, '#7ab0a0', 0.7);
    out += worship(c, 'pyramid', 320, 126, 70);
    for (let i = 0; i < 5; i++)
      out += person(c, 30 + i * 18, 186, 26, i, { pose: i % 2 ? 'offer' : 'carry' });
    return out;
  }
  out += worship(c, kind, 268, 156, 112);
  out += trees(c, [24, 380], 150, 34);
  // A road from the lower left to the door.
  out += p.shape(`M${X0} 192 Q120 170 228 160 L250 160 Q150 178 70 ${Y1} Z`, '#d8c49a', {
    line: 0.5,
  });
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const x = 40 + t * 170;
    const y = 190 - t * 26;
    out += person(c, x, y, 46 - t * 16, i, {
      pose: c.pic.motif === 'pilgrims' || i % 2 === 0 ? 'staff' : 'stand',
      head: i % 3 === 2 ? c.s.headF : c.s.head,
    });
  }
  return out;
}

/** A gathering before a sacred or civic building: assembly, procession or warriors. */
function assembly(c: Ctx): string {
  const mourning = c.pic.motif === 'mourning';
  const warriors = c.pic.motif === 'warriors';
  let out = land(c, 110);
  const kind = worshipKind(c.setting, c.pic.faith ?? c.s.faith);
  out += town(c, X0 + 10, 130, 118, 30);
  out += town(c, 300, X1 - 10, 118, 30);
  out += worship(c, kind === 'none' ? 'pyramid' : kind, 210, 132, 96);
  if (mourning) {
    // A procession at a distance, dark banners, heads bowed: shown with restraint.
    out += crowd(c, 30, 390, 166, 34, 2, { dark: true });
    for (const bx of [80, 170, 260, 350])
      out += banner(c, bx, 168, 62, pick(c, ['#1f2a22', '#2a1f1f', '#2a6a3a']));
    return out;
  }
  if (warriors) {
    out += crowd(c, 24, 396, 166, 38, 2, { spears: true, head: c.s.soldierHead });
    for (const bx of [60, 360]) out += banner(c, bx, 172, 70, c.s.cloth[2]!);
    return out;
  }
  out += crowd(c, 24, 396, 168, 36, 2);
  out += person(c, 210, 146, 30, 0, { pose: 'raise' });
  out += banner(c, 150, 150, 60, c.s.cloth[0]!) + banner(c, 270, 150, 60, c.s.cloth[1]!, true);
  return out;
}

/** A fair or market: awnings, goods, buyers and sellers. */
function market(c: Ctx): string {
  const p = c.p;
  let out = land(c, 104);
  out += walls(c, X0 + 4, X1 - 4, 118, 22, { gateAt: 330 });
  out += town(c, 30, 250, 100, 22);
  out += p.shape(`M${X0} 118 H${X1} V${Y1} H${X0} Z`, '#c9b08a', { line: 0.6 });
  const stalls = [70, 175, 280, 370];
  stalls.forEach((sx, i) => {
    const col = c.s.cloth[i % c.s.cloth.length]!;
    const sy = 150 + (i % 2) * 8;
    out += p.line(
      `M${sx - 34} ${sy + 18} V${sy - 26} M${sx + 34} ${sy + 18} V${sy - 26}`,
      '#5a3e22',
      1.3,
    );
    let d = '';
    for (let k = 0; k < 6; k++)
      d += `M${sx - 38 + k * 12.6} ${sy - 30} h6.3 v12 q-3.15 4 -6.3 0 Z `;
    out += p.shape(`M${sx - 38} ${sy - 30} H${sx + 38} V${sy - 18} H${sx - 38} Z`, '#efe6d2', {
      line: 0.5,
    });
    out += p.shape(d, col, { line: 0.4 });
    out += p.shape(`M${sx - 32} ${sy + 4} H${sx + 32} V${sy + 14} H${sx - 32} Z`, '#8a6a4a', {
      line: 0.5,
    });
    if (i === 0)
      out +=
        jar(p, sx - 18, sy + 4, 16) +
        jar(p, sx, sy + 4, 18, '#c9a03a') +
        jar(p, sx + 18, sy + 4, 14);
    else if (i === 1)
      out +=
        bolt(p, sx - 12, sy + 4, 22, c.s.cloth[1]!) +
        bolt(p, sx + 12, sy + 4, 22, c.s.cloth[3 % c.s.cloth.length]!);
    else if (i === 2)
      out +=
        sack(p, sx - 14, sy + 4, 16) +
        sack(p, sx + 4, sy + 4, 14, '#d8c49a') +
        sack(p, sx + 20, sy + 4, 12);
    else
      out +=
        jar(p, sx - 10, sy + 4, 14, '#5a7a8a') +
        bolt(p, sx + 12, sy + 4, 18, c.s.cloth[4 % c.s.cloth.length]!);
    out += person(c, sx, sy + 2, 22, i + 1, { pose: 'offer' });
  });
  for (let i = 0; i < 7; i++)
    out += person(c, 30 + i * 58 + rr(c, -6, 6), 194, 40, i + 2, {
      pose: i % 3 === 0 ? 'carry' : 'stand',
      flip: i % 2 === 1,
      head: i % 3 === 2 ? c.s.headF : c.s.head,
    });
  return out;
}

/** A harbour town with ships at the quay. */
function harbour(c: Ctx): string {
  const p = c.p;
  let out = sky(c);
  out += hills(c, 100, c.s.far, { bumps: 3, amp: 16, strata: false });
  out += water(c, 130);
  out += p.shape(`M${X0} 128 H160 L170 140 V${Y1} H${X0} Z`, c.s.earth, { line: 0.6 });
  out += walls(c, X0 + 4, 150, 130, 26);
  out += town(c, 20, 140, 104, 24);
  out += p.shape(`M150 152 H250 V158 H150 Z`, '#8a6a4a', { line: 0.5 });
  for (let x = 156; x < 250; x += 14) out += p.line(`M${x} 158 V172`, '#5a3e22', 1.2);
  const kind = c.pic.ship ?? c.s.ship;
  out += ship(c, kind, 250, 162, 90, { crew: 2 });
  out += ship(c, kind, 355, 152, 72, { flip: true, crew: 1 });
  out += ship(c, kind, 330, 186, 60, { crew: 0 });
  for (let i = 0; i < 3; i++)
    out += person(c, 172 + i * 22, 152, 20, i, { pose: i === 1 ? 'carry' : 'stand' });
  out += bird(p, 290, 50, 5) + bird(p, 305, 42, 4);
  return out;
}

/** Ships at sea, sometimes along a coast. */
function fleet(c: Ctx): string {
  const p = c.p;
  const kind = c.pic.ship ?? c.s.ship;
  let out = sky(c);
  const coast = c.pic.motif === 'coast';
  if (coast) {
    out += hills(c, 104, c.s.far, { bumps: 3, amp: 14 });
    out += town(c, 280, X1 - 10, 112, 18);
  } else out += hills(c, 112, c.s.far, { bumps: 2, amp: 6, strata: false });
  out += water(c, 116);
  const big = kind === 'junk' ? 120 : 98;
  const pos = [
    [110, 150, big],
    [230, 134, big * 0.72],
    [300, 178, big * 0.9],
    [60, 126, big * 0.55],
    [355, 128, big * 0.5],
  ] as const;
  for (const [x, y, s] of pos) out += ship(c, kind, x, y, s, { crew: s > 80 ? 3 : 1 });
  out += bird(p, 180, 40, 5) + bird(p, 196, 34, 4) + bird(p, 260, 48, 4);
  return out;
}

/** A column on the march across the land, seen at a distance; a leader with a banner. */
function armyMarch(c: Ctx): string {
  const p = c.p;
  const m = c.pic.motif;
  let out = land(c, 108, { mountains: m === 'mountains' || m === 'snow', snow: m === 'snow' });
  if (m === 'snow')
    for (let i = 0; i < 40; i++)
      out += `<circle cx="${f(rr(c, X0, X1))}" cy="${f(rr(c, Y0, 150))}" r="${f(rr(c, 0.8, 1.6))}" fill="#fbfaf6" opacity="0.9"/>`;
  // A winding road.
  out += p.shape(
    `M${X0} 186 Q140 150 260 156 Q340 160 ${X1} 132 V140 Q340 168 260 166 Q140 162 ${X0} ${Y1} Z`,
    m === 'snow' ? '#d8d6ce' : '#d8c49a',
    { line: 0.5 },
  );
  if (m !== 'mountains' && m !== 'snow') out += trees(c, [30, 395], 142, 28);
  // Distant column on the road (small figures).
  for (let i = 0; i < 12; i++) {
    const t = i / 12;
    const x = 250 + t * 150;
    const y = 160 - t * 24;
    out += person(c, x, y, 16 - t * 5, i, {
      pose: 'spear',
      head: c.s.soldierHead,
      shield: i % 3 === 0,
      flag: c.s.cloth[i % 3]!,
    });
  }
  const elephants = m === 'elephants';
  const mounted = m === 'mounted' || c.setting === 'steppe';
  if (elephants)
    out += elephant(p, 170, 172, 64, {
      cloth: c.s.cloth[0]!,
      rider: { cloth: c.s.cloth[1]!, skin: c.s.skin[0]!, head: c.s.head },
    });
  else
    out += horse(p, 175, 176, 40, HORSE_COLS[0]!, {
      cloth: c.s.cloth[0]!,
      flag: c.s.cloth[0]!,
      rider: {
        cloth: c.s.cloth[1]!,
        skin: c.s.skin[0]!,
        head: c.setting === 'steppe' ? 'conical' : c.s.soldierHead,
      },
    });
  // Near column: foot soldiers or riders.
  for (let i = 0; i < 5; i++) {
    const x = 40 + i * 26;
    const y = 190 - i * 2;
    if (mounted && i % 2 === 0)
      out += horse(p, x, y, 30, HORSE_COLS[(i + 1) % HORSE_COLS.length]!, {
        lance: true,
        rider: {
          cloth: c.s.cloth[(i + 2) % c.s.cloth.length]!,
          skin: c.s.skin[i % 3]!,
          head: c.s.soldierHead,
        },
      });
    else
      out += person(c, x, y, 34, i + 1, {
        pose: 'spear',
        head: c.s.soldierHead,
        shield: true,
        flag: c.s.cloth[(i + 3) % c.s.cloth.length]!,
      });
  }
  return out;
}

/** Horsemen crossing open country: migration, a rising power, or a raid seen from afar. */
function cavalry(c: Ctx): string {
  const p = c.p;
  const m = c.pic.motif;
  const camels = m === 'camels';
  let out = sky(c);
  out += hills(c, 108, c.s.far, { bumps: 3, amp: camels ? 16 : 8, strata: false });
  out += hills(c, 126, camels ? '#d8b878' : c.s.earth, {
    bumps: 3,
    amp: camels ? 10 : 4,
    strata: camels,
  });
  if (m === 'herds') {
    out += river(c, 118, 380, 410, 6, 18);
    for (let i = 0; i < 9; i++)
      out += sheep(p, 230 + (i % 5) * 26 + rr(c, -5, 5), 150 + Math.floor(i / 5) * 16, 12);
  }
  if (!camels) {
    out += yurt(p, 330, 124, 34) + yurt(p, 370, 128, 28) + yurt(p, 300, 128, 22);
  } else
    out +=
      tent(p, 350, 128, 36, '#5a4a3a', '#c9a878') + tent(p, 390, 132, 26, '#3a302a', '#c9a878');
  const rows: [number, number, number][] = [
    [60, 186, 38],
    [120, 178, 36],
    [180, 188, 38],
    [100, 156, 28],
    [160, 152, 26],
    [215, 158, 28],
    [260, 146, 22],
  ];
  rows.forEach(([x, y, s], i) => {
    const rider = {
      cloth: c.s.cloth[i % c.s.cloth.length]!,
      skin: c.s.skin[i % c.s.skin.length]!,
      head: c.s.soldierHead,
    };
    if (camels)
      out += camel(p, x, y, s * 1.15, {
        rider: { ...rider, pose: i % 3 === 0 ? 'banner' : 'spear', flag: '#efe6d2' },
      });
    else
      out += horse(p, x, y, s, HORSE_COLS[i % HORSE_COLS.length]!, {
        rider,
        lance: i % 3 === 1,
        ...(m === 'banners' && i % 3 === 0 ? { flag: c.s.cloth[(i + 1) % c.s.cloth.length]! } : {}),
      });
  });
  if (m === 'banners' || m === 'herds') out += banner(c, 30, 176, 74, c.s.cloth[0]!);
  return out;
}

/** Walls and towers, in a mountain pass, on a hill, or an earthen rampart on the steppe edge. */
function fortress(c: Ctx): string {
  const p = c.p;
  const m = c.pic.motif;
  let out = land(c, 112, { mountains: m === 'mountains' });
  if (m === 'palisade') {
    out += walls(c, 40, 380, 150, 26, { palisade: true });
    out += house(c, 150, 128, 24, 0) + house(c, 200, 124, 28, 1) + house(c, 250, 128, 24, 2);
    for (let i = 0; i < 4; i++)
      out += person(c, 110 + i * 60, 138, 16, i, { pose: 'spear', head: c.s.soldierHead });
    for (let i = 0; i < 4; i++)
      out += horse(p, 300 + i * 24, 186, 18, HORSE_COLS[i]!, {
        rider: { cloth: '#6a4a2a', skin: '#c49a6a', head: 'conical' },
        flip: true,
      });
    return out;
  }
  // The fortress on a rise.
  out += p.shape(`M60 ${Y1} Q90 132 210 128 Q330 132 360 ${Y1} Z`, c.s.hill, { line: 0.6 });
  out += walls(c, 100, 320, 150, 30);
  out += house(c, 170, 118, 24, 0) + house(c, 240, 116, 26, 1);
  for (let i = 0; i < 5; i++)
    out += person(c, 118 + i * 44, 116, 12, i, { pose: 'spear', head: c.s.soldierHead });
  out += banner(c, 210, 108, 30, c.s.cloth[0]!);
  if (m === 'riders') {
    for (let i = 0; i < 5; i++)
      out += horse(p, 300 + i * 22, 190 - (i % 2) * 6, 20, HORSE_COLS[i % 5]!, {
        rider: {
          cloth: c.s.cloth[(i + 2) % c.s.cloth.length]!,
          skin: c.s.skin[0]!,
          head: c.s.soldierHead,
        },
        lance: i % 2 === 0,
        flip: true,
      });
  } else out += trees(c, [30, 390], 176, 30);
  return out;
}

/** Scholars with books: a library, a school, an examination hall, a writer at her desk. */
function scholars(c: Ctx): string {
  const p = c.p;
  const m = c.pic.motif;
  let out = sky(c);
  const floor = 150;
  const eastAsia = c.s.arch === 'chinese';
  const southAsia = c.s.arch === 'indic' || c.s.arch === 'malay';
  if (m === 'tablet') {
    // A teacher and pupils with wooden writing boards in the shade of a wall and a tree.
    out += hills(c, 104, c.s.far, { bumps: 3, amp: 10, strata: false });
    out += p.shape(`M${X0} 70 H250 V${floor} H${X0} Z`, '#b9814f', { line: 0.6 });
    out += crenel(c, X0, 250, 70, 6, '#b9814f');
    for (let k = 0; k < 3; k++) out += p.line(`M${40 + k * 70} 90 h6`, '#5a3a22', 1);
    out += p.shape(`M250 ${floor} V104 H${X1} V${floor} Z`, c.s.earth, { line: false });
    out += tree(c, 350, floor, 90, 'baobab');
    out += p.shape(`M${X0} ${floor} H${X1} V${Y1} H${X0} Z`, '#c9a870', { line: 0.6 });
    out += person(c, 90, Y1 - 6, 76, 0, { pose: 'book', head: 'wrap' });
    for (let i = 0; i < 4; i++) {
      const x = 160 + i * 60;
      const y = Y1 - 8 + (i % 2) * 4;
      out += person(c, x, y, 54, i + 1, { pose: 'sit', head: i % 2 ? 'wrap' : 'cap' });
      out += p.shape(
        `M${x + 12} ${y - 40} h14 v24 h-14 Z M${x + 15} ${y - 44} h8 v4 h-8 Z`,
        '#c9a070',
        { line: 0.45 },
      );
      for (let k = 0; k < 4; k++)
        out += p.line(`M${x + 14} ${y - 35 + k * 4.5} h10`, INK, 0.45, 0.8);
    }
    return out;
  }
  // Back wall with shelves.
  out += p.shape(`M${X0} 30 H${X1} V${floor} H${X0} Z`, eastAsia ? '#d8c8a2' : c.s.wall, {
    line: 0.6,
  });
  out += p.shape(`M${X0} ${Y0} H${X1} V30 H${X0} Z`, c.s.roof, { line: 0.6 });
  if (c.s.arch === 'islamic') {
    // A frieze of glazed tiles under the ceiling.
    out += p.shape(`M${X0} 30 H${X1} V38 H${X0} Z`, '#2a7a9a', { line: 0.5 });
    for (let x = X0 + 4; x < X1; x += 10)
      out += p.shape(`M${x} 34 l4 -3 l4 3 l-4 3 Z`, '#f2ece0', { line: false });
  }
  const shelfCols = [
    c.s.cloth[0]!,
    c.s.cloth[1]!,
    '#7a4a2a',
    '#2f4f7a',
    '#3f6b3a',
    '#a8352b',
    '#c08a2a',
  ];
  if (m === 'writing') {
    // A writer at a low desk beside a painted folding screen; sheets drying on a cord.
    out += p.shape(`M${X0} ${floor} H${X1} V${Y1} H${X0} Z`, '#c9b48a', { line: 0.6 });
    const id = p.id('scr');
    p.defs.push(
      `<clipPath id="${id}"><rect x="40" y="50" width="150" height="${floor - 50}"/></clipPath>`,
    );
    out += p.shape(
      `M40 ${floor} V50 H115 V${floor} Z M115 ${floor} V50 H190 V${floor} Z`,
      '#e6d8b4',
      { line: 0.7 },
    );
    out += `<g clip-path="url(#${id})">${p.shape(`M40 ${floor - 20} L70 96 L92 112 L124 80 L160 116 L190 100 V${floor} H40 Z`, '#9ab0a0', { line: 0.5 })}${p.shape(`M40 ${floor - 6} Q110 ${floor - 30} 190 ${floor - 12} V${floor} H40 Z`, '#7a9a7a', { line: 0.5 })}${p.shape('M60 70 q20 -8 40 0 q-20 4 -40 0 Z M130 64 q20 -8 40 0 q-20 4 -40 0 Z', GOLD, { line: 0.4 })}</g>`;
    out += p.shape(`M190 ${Y1 - 6} V${Y1 - 34} H330 V${Y1 - 6} Z`, '#3a2a22', { line: 0.5 });
    out += p.shape(`M184 ${Y1 - 34} H336 V${Y1 - 40} H184 Z`, '#5a3a2a', { line: 0.5 });
    out += p.shape(`M232 ${Y1 - 40} h44 v-3 h-44 Z`, '#f2ece0', { line: 0.4 });
    out += person(c, 262, Y1 - 2, 78, 0, {
      pose: 'sit',
      head: 'hair',
      cloth: '#6a2f5e',
      trim: '#c9a03a',
    });
    out += p.line(`M284 ${Y1 - 50} l10 10`, INK, 1);
    out += p.line(`M330 60 H402`, '#5a3a2a', 0.8);
    for (let i = 0; i < 3; i++)
      out += p.shape(`M${338 + i * 22} 60 h16 v24 h-16 Z`, '#f2ece0', { line: 0.4 });
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 4; k++)
        out += p.line(`M${350 + i * 22} ${64 + k * 4.5} v3`, INK, 0.4, 0.6);
    return out;
  }
  for (const [sx, sw] of [
    [24, 120],
    [276, 120],
  ] as const) {
    out += p.shape(`M${sx} 40 H${sx + sw} V${floor - 6} H${sx} Z`, '#6a4a2a', { line: 0.6 });
    for (let row = 0; row < 3; row++) {
      const ry = 66 + row * 26;
      out += p.line(`M${sx} ${ry} H${sx + sw}`, '#3a2a1a', 1);
      for (let k = 0; k < 10; k++) {
        const bx = sx + 5 + k * 11.4;
        const col = shelfCols[(k + row * 3) % shelfCols.length]!;
        if (eastAsia)
          out += `<circle cx="${bx + 4}" cy="${ry - 5}" r="4.5" fill="#e6dcc4" stroke="${INK}" stroke-width="0.4"/><circle cx="${bx + 4}" cy="${ry - 5}" r="1.4" fill="${col}"/>`;
        else if (southAsia)
          out += p.shape(`M${bx} ${ry} h10 v-4 h-10 Z M${bx} ${ry - 5} h10 v-4 h-10 Z`, '#c9a878', {
            line: 0.35,
          });
        else
          out += p.shape(`M${bx} ${ry} V${ry - 20 + (k % 3) * 2} H${bx + 8} V${ry} Z`, col, {
            line: 0.4,
          });
      }
    }
  }
  out += p.shape(`M${X0} ${floor} H${X1} V${Y1} H${X0} Z`, eastAsia ? '#c9b48a' : '#9a7a5a', {
    line: 0.6,
  });
  if (m === 'exam') {
    // Candidates in rows at low desks, an examiner walking between them.
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 4; i++) {
        const x = 70 + i * 92 + row * 30;
        const y = row ? Y1 - 6 : floor + 18;
        const hh = row ? 58 : 46;
        out += person(c, x, y, hh, i + row * 2, { pose: 'sit' });
        out += p.shape(
          `M${x + hh * 0.2} ${y - hh * 0.06} h${hh * 0.5} v-${hh * 0.16} h-${hh * 0.5} Z`,
          '#5a3a2a',
          { line: 0.45 },
        );
        out += p.shape(
          `M${x + hh * 0.26} ${y - hh * 0.22} h${hh * 0.3} v-2 h-${hh * 0.3} Z`,
          '#f2ece0',
          { line: 0.3 },
        );
      }
    out += person(c, 30, Y1 - 4, 66, 4, { pose: 'book' });
    return out;
  }
  // Two or three scholars seated at reading stands, one bringing books.
  const monk = m === 'monastery';
  for (let i = 0; i < 3; i++) {
    const x = 92 + i * 104;
    const y = Y1 - 6 - (i % 2) * 6;
    const hh = 70;
    out += person(c, x, y, hh, i, {
      pose: 'sit',
      ...(monk ? { cloth: '#b0603a', trim: '#c9803a', head: 'hair' as const } : {}),
    });
    out += p.line(`M${x + hh * 0.42} ${y} V${y - hh * 0.36}`, '#5a3a22', 1.4);
    out += p.shape(
      `M${x + hh * 0.24} ${y - hh * 0.36} L${x + hh * 0.56} ${y - hh * 0.46} L${x + hh * 0.6} ${y - hh * 0.34} L${x + hh * 0.28} ${y - hh * 0.24} Z`,
      '#f2ece0',
      { line: 0.45 },
    );
    out += p.line(
      `M${x + hh * 0.42} ${y - hh * 0.41} L${x + hh * 0.44} ${y - hh * 0.29}`,
      INK,
      0.4,
    );
  }
  out += person(c, 384, Y1 - 2, 70, 4, {
    pose: 'carry',
    flip: true,
    ...(monk ? { cloth: '#b0603a', trim: '#c9803a', head: 'hair' as const } : {}),
  });
  return out;
}

/** Artisans at work: obsidian blades, carved woodblocks, painters in a church. */
function workshop(c: Ctx): string {
  const p = c.p;
  const m = c.pic.motif;
  let out = sky(c);
  const floor = 150;
  if (m === 'painting') {
    // Painters on a scaffold decorate a church wall with coloured panels (no sacred figures).
    out += p.shape(`M${X0} 24 H${X1} V${floor} H${X0} Z`, '#efe8d8', { line: 0.6 });
    for (let i = 0; i < 5; i++) {
      const px = 40 + i * 72;
      const done = i < 3;
      out += arch(c, px + 24, 120, 22, 80, done ? c.s.cloth[i % c.s.cloth.length]! : '#e6dccb');
      if (done)
        out +=
          arch(c, px + 24, 120, 14, 66, lighten(c.s.cloth[(i + 2) % c.s.cloth.length]!, 0.2)) +
          `<circle cx="${px + 24}" cy="64" r="8" fill="${GOLD}" stroke="${INK}" stroke-width="0.5"/>`;
    }
    out += p.shape(`M240 112 H400 V116 H240 Z`, '#a07a4a', { line: 0.5 });
    out += p.line(`M250 116 V${floor} M390 116 V${floor}`, '#7a5232', 1.5);
    out += person(c, 280, 112, 36, 1, { pose: 'tool', flip: true });
    out += person(c, 350, 112, 36, 2, { pose: 'raise', flip: true });
    out += p.shape(`M${X0} ${floor} H${X1} V${Y1} H${X0} Z`, '#b89a6a', { line: 0.6 });
    out += person(c, 110, Y1 - 4, 62, 0, { pose: 'book' });
    for (let i = 0; i < 4; i++)
      out += jar(p, 170 + i * 16, Y1 - 6, 14, c.s.cloth[i % c.s.cloth.length]!);
    return out;
  }
  // An open-fronted workshop under a roof, artisans at a bench in front, goods on the ground.
  out += hills(c, 110, c.s.far, { bumps: 3, amp: 12, strata: false });
  out += hills(c, 128, c.s.hill, { bumps: 3, amp: 6, strata: false });
  const roofCol = m === 'woodblock' ? c.s.roof : '#c4a05a';
  out += p.shape(`M30 ${floor} V70 H300 V${floor} Z`, darken(c.s.wall, 0.08), { line: 0.6 });
  out += p.shape(`M40 ${floor} V82 H290 V${floor} Z`, lighten(c.s.wall, 0.12), { line: 0.5 });
  if (m === 'woodblock')
    out += p.shape(`M10 74 Q60 70 70 48 H260 Q270 70 320 74 Z`, roofCol, { line: 0.6 });
  else out += p.shape(`M18 74 L165 40 L312 74 Z`, roofCol, { line: 0.6 });
  for (const px of [40, 290]) out += p.line(`M${px} ${floor} V74`, '#5a3e22', 2.2);
  out += p.shape(`M${X0} ${floor} H${X1} V${Y1} H${X0} Z`, c.s.earth, { line: 0.6 });
  // Shelf of products at the back.
  out += p.shape(`M60 110 H270 V114 H60 Z`, '#7a5232', { line: 0.4 });
  if (m === 'obsidian') {
    for (let i = 0; i < 12; i++)
      out += p.shape(`M${70 + i * 16} 110 l4 -18 l4 18 Z`, '#1f1f24', { line: 0.4 });
    for (let i = 0; i < 4; i++)
      out += `<ellipse cx="${330 + (i % 2) * 34}" cy="${168 + Math.floor(i / 2) * 16}" rx="15" ry="8" fill="#2a2a30" stroke="${INK}" stroke-width="0.5"/>`;
    out += p.shape(`M80 ${floor + 8} H250 V${floor + 14} H80 Z`, '#7a5232', { line: 0.5 });
    for (let i = 0; i < 6; i++)
      out += p.shape(`M${110 + i * 22} ${floor + 8} l3 -12 l3 12 Z`, '#1f1f24', { line: 0.4 });
    out +=
      person(c, 110, Y1 - 4, 66, 1, { pose: 'tool' }) +
      person(c, 220, Y1 - 4, 66, 2, { pose: 'tool', flip: true });
    out += person(c, 385, Y1 - 6, 58, 3, { pose: 'carry', flip: true });
  } else {
    for (let i = 0; i < 7; i++)
      for (let k = 0; k < 2; k++)
        out += p.shape(`M${66 + i * 29} ${110 - k * 9} h26 v-8 h-26 Z`, '#a07a4a', { line: 0.4 });
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 3; k++)
        out += p.shape(`M${320 + i * 20} ${Y1 - 6 - k * 9} h19 v-8 h-19 Z`, '#a07a4a', {
          line: 0.4,
        });
    out += p.shape(`M80 ${floor + 8} H250 V${floor + 14} H80 Z`, '#7a5232', { line: 0.5 });
    for (let i = 0; i < 3; i++) {
      out += p.shape(`M${100 + i * 46} ${floor + 8} h34 v-8 h-34 Z`, '#c49a62', { line: 0.4 });
      for (let k = 0; k < 6; k++)
        out += p.line(`M${104 + i * 46 + k * 5} ${floor + 2} v4`, '#3a2a1a', 0.6);
    }
    const monk = { cloth: '#7a5a3a', trim: '#5a3e22', head: 'hair' as const };
    out +=
      person(c, 110, Y1 - 4, 66, 0, { pose: 'tool', ...monk }) +
      person(c, 220, Y1 - 4, 66, 2, { pose: 'tool', flip: true, ...monk });
    out += person(c, 300, Y1 - 2, 62, 1, { pose: 'book', flip: true });
  }
  return out;
}

/** Drought and famine: cracked fields, a pale sky, a dry riverbed, people at a distance. */
function famine(c: Ctx): string {
  const p = c.p;
  let out = `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="#e8d6a8"/>`;
  out += sun(p, 320, 48, 18, '#e8b84a');
  out += hills(c, 104, '#c9b08a', { bumps: 3, amp: 14, strata: false });
  out += hills(c, 122, '#b89a6a', { bumps: 4, amp: 6 });
  out += p.shape(`M${X0} 132 H${X1} V${Y1} H${X0} Z`, '#c9a870', { line: 0.6 });
  // Cracks in the dry ground.
  for (let i = 0; i < 18; i++) {
    const x = rr(c, X0 + 10, X1 - 10);
    const y = rr(c, 140, 188);
    out += p.line(
      `M${f(x)} ${f(y)} l${f(rr(c, -10, 10))} ${f(rr(c, -4, 4))} l${f(rr(c, -8, 8))} ${f(rr(c, 2, 6))}`,
      '#8a6a42',
      0.6,
      0.8,
    );
  }
  // Raised fields (dry rows) and withered stalks.
  for (let r = 0; r < 4; r++)
    out += p.line(`M${X0 + 20} ${150 + r * 9} H${200}`, '#a8885a', 1.5, 0.8);
  for (let i = 0; i < 14; i++) out += p.line(`M${30 + i * 12} ${148} q2 -6 -2 -10`, '#8a7a4a', 0.8);
  // A bare tree, an empty storehouse, two figures with empty baskets in the distance.
  out += p.line(
    `M370 160 V120 M370 132 L356 118 M370 126 L384 112 M370 140 L388 132`,
    '#6a4a2a',
    1.6,
  );
  if (c.s.arch === 'andes') out += house(c, 300, 150, 32, 0);
  else out += house(c, 300, 150, 32, 0);
  out += person(c, 240, 160, 22, 1, { pose: 'carry', flip: true });
  out += person(c, 260, 162, 22, 2, { pose: 'staff', flip: true });
  if (c.s.arch === 'andes') out += llama(p, 210, 166, 22, { flip: true });
  return out;
}

/** Plague: a quiet town with closed doors, a grey sky, a procession with lanterns far off. */
function plague(c: Ctx): string {
  const p = c.p;
  let out = `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="#9a9a94"/>`;
  for (let i = 0; i < 4; i++)
    out += p.shape(
      `M${40 + i * 100} ${30 + (i % 2) * 14} q20 -10 40 0 q20 -6 40 2 q-30 8 -80 -2 Z`,
      '#b4b2aa',
      { line: false, op: 0.8 },
    );
  out += hills(c, 110, '#8a9078', { bumps: 3, amp: 10, strata: false });
  out += p.shape(`M${X0} 150 H${X1} V${Y1} H${X0} Z`, '#a49a86', { line: 0.6 });
  // Houses with shuttered doors along an empty street.
  const xs = [40, 90, 140, 290, 340, 390];
  xs.forEach((x, i) => {
    out += house(c, x, 150 + (i % 2) * 2, 44 + (i % 3) * 6, i, c.s.arch, true);
  });
  const kind = worshipKind(c.setting, c.s.faith);
  out += worship(c, kind, 215, 140, 80);
  // A small procession with lanterns, in dark cloaks, walking away.
  for (let i = 0; i < 6; i++) {
    out += person(c, 180 + i * 14, 176 - (i % 2), 22, i, {
      pose: i % 2 ? 'lantern' : 'stand',
      cloth: '#3a3632',
      trim: '#2a2622',
      head: i % 3 === 2 ? c.s.headF : c.s.head,
    });
  }
  out += `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="#6a6a70" opacity="0.12"/>`;
  return out;
}

/** A river: a low Nile, a great reservoir, irrigated fields. */
function riverScene(c: Ctx): string {
  const p = c.p;
  const m = c.pic.motif;
  let out = sky(c);
  if (m === 'reservoir') {
    out += hills(c, 96, c.s.far, { bumps: 3, amp: 10, strata: false });
    out += p.shape(`M${X0} 104 H${X1} V${Y1} H${X0} Z`, c.s.earth, { line: 0.6 });
    // A long rectangular reservoir in perspective, with a temple island.
    out += p.shape(`M60 118 H360 L400 160 H20 Z`, '#8a7a5a', { line: 0.7 });
    out += p.shape(`M70 122 H350 L384 156 H36 Z`, c.s.water, { line: 0.6 });
    for (let i = 0; i < 4; i++)
      out += p.line(
        `M${90 + i * 70} ${134 + (i % 2) * 10} q8 -3 16 0`,
        lighten(c.s.water, 0.45),
        0.8,
      );
    out += p.shape(`M190 140 h40 l6 6 h-52 Z`, '#b8a07a', { line: 0.5 });
    out += worship(c, 'prasat', 210, 140, 40);
    // Rice fields in the foreground with workers.
    for (let r = 0; r < 3; r++)
      out += p.shape(
        `M${X0} ${166 + r * 9} H${X1} V${172 + r * 9} H${X0} Z`,
        r % 2 ? '#7aa04e' : '#8ab05a',
        { line: 0.4 },
      );
    for (let i = 0; i < 5; i++) out += person(c, 60 + i * 72, 186, 22, i, { pose: 'tool' });
    return out;
  }
  out += hills(c, 92, c.s.far, { bumps: 3, amp: 12, strata: false });
  out += p.shape(`M${X0} 100 H${X1} V${Y1} H${X0} Z`, m === 'low' ? '#c9b07a' : c.s.earth, {
    line: 0.6,
  });
  // The river and its banks; a low river shows wide mud banks.
  out += p.shape(
    `M${X0} 128 Q210 112 ${X1} 126 V164 Q210 176 ${X0} 168 Z`,
    m === 'low' ? '#9a8058' : '#6a8a4a',
    { line: 0.6 },
  );
  const rw = m === 'low' ? 0.35 : 1;
  out += p.shape(
    `M${X0} ${148 - 16 * rw} Q210 ${132 - 10 * rw} ${X1} ${146 - 16 * rw} V${146 + 12 * rw} Q210 ${150 + 14 * rw} ${X0} ${148 + 12 * rw} Z`,
    c.s.water,
    { line: 0.6 },
  );
  // A measuring stair at the bank (a water gauge) and a small boat.
  out += p.shape(`M70 112 h26 v40 h-26 Z`, '#d8c8a2', { line: 0.6 });
  for (let k = 0; k < 6; k++) out += p.line(`M72 ${116 + k * 6} h22`, '#8a7a5a', 0.6);
  out += ship(c, c.pic.ship ?? c.s.ship, 300, 146, 48);
  out += trees(c, [150, 186, 360, 395], 118, 30);
  out += town(c, 200, 330, 112, 18);
  // People at the bank looking at the water.
  for (let i = 0; i < 4; i++)
    out += person(c, 120 + i * 30, 192, 30, i, {
      pose: i === 0 ? 'raise' : i === 2 ? 'carry' : 'stand',
      head: i % 2 ? c.s.headF : c.s.head,
    });
  return out;
}

/** Two parties meet: envoys present a letter or gifts before a pavilion. */
function envoys(c: Ctx): string {
  const p = c.p;
  const m = c.pic.motif;
  let out = land(c, 112);
  if (m === 'ships') {
    out += water(c, 120, c.s.water, 138);
    out += ship(c, c.pic.ship ?? 'galley', 330, 134, 60);
  }
  // The host's pavilion or tent.
  if (c.setting === 'steppe') out += yurt(p, 320, 160, 70) + yurt(p, 390, 150, 40);
  else if (c.s.arch === 'chinese') out += house(c, 320, 166, 60, 0);
  else out += tent(p, 320, 166, 84, c.s.cloth[0]!, GOLD, c.s.cloth[1]!);
  out += trees(c, [30, 60], 150, 34);
  // Host and guests face one another; the guests' leader offers a letter.
  out += person(c, 270, 186, 50, 0, { pose: 'stand', flip: true });
  out += person(c, 300, 188, 46, 2, { pose: 'stand', flip: true });
  const guestHead: HeadKind =
    c.setting === 'steppe' ? 'turban' : c.pic.event === 'song_liao_peace' ? 'conical' : c.s.head;
  out += person(c, 200, 186, 50, 1, { pose: 'offer', head: guestHead });
  out += person(c, 165, 188, 46, 3, {
    pose: m === 'silk' || m === 'grain' ? 'carry' : 'book',
    head: guestHead,
  });
  out += person(c, 130, 190, 44, 4, { pose: 'carry', head: guestHead });
  if (m === 'silk') out += bolt(p, 225, 194, 24, '#c9a03a') + bolt(p, 236, 186, 20, '#a8352b');
  if (m === 'grain')
    out += sack(p, 90, 192, 20) + sack(p, 110, 194, 18, '#d8c49a') + sack(p, 72, 194, 16);
  if (c.setting !== 'steppe') out += banner(c, 100, 190, 74, c.s.cloth[1]!);
  return out;
}

/** A caravan of camels, horses or llamas along a road. */
function caravan(c: Ctx): string {
  const p = c.p;
  const m = c.pic.motif;
  const andes = m === 'llamas';
  let out = sky(c);
  if (andes) {
    out += snowPeaks(c, 120, c.s.far, 4, 80);
  } else out += hills(c, 110, c.s.far, { bumps: 4, amp: 18, strata: false });
  out += hills(c, 130, c.s.earth, { bumps: 3, amp: 10 });
  out += p.shape(`M${X0} 176 Q210 150 ${X1} 160 V170 Q210 162 ${X0} ${Y1} Z`, '#d8c49a', {
    line: 0.5,
  });
  const loads = ['#a8352b', '#2f4f7a', '#c9a878', '#3f6b3a', '#c08a2a'];
  for (let i = 0; i < 5; i++) {
    const x = 80 + i * 62;
    const y = 180 - i * 4;
    if (andes) out += llama(p, x, y, 30, { load: loads[i]! });
    else if (m === 'horses')
      out += horse(p, x, y, 32, HORSE_COLS[i % HORSE_COLS.length]!, { cloth: loads[i]! });
    else out += camel(p, x, y, 40, { load: loads[i]! });
  }
  out += person(c, 30, 190, 36, 0, { pose: 'staff' });
  out += person(c, 395, 166, 30, 1, { pose: 'raise', flip: true });
  if (!andes) out += tree(c, 380, 150, 40);
  return out;
}

/** Tribute: chests of silver or gold, bales of furs or silk, an official counting. */
function tribute(c: Ctx): string {
  const p = c.p;
  const m = c.pic.motif;
  let out = sky(c);
  const floor = 140;
  const wall = lighten(c.s.wall, 0.1);
  let wallD = `M${X0} 34 H${X1} V${floor} H${X0} Z`;
  for (let i = 0; i < 4; i++) {
    const ox = 60 + i * 100;
    wallD += ` M${ox - 28} ${floor} V74 Q${ox - 28} 46 ${ox} 46 Q${ox + 28} 46 ${ox + 28} 74 V${floor} Z`;
  }
  out += `<path d="${wallD}" fill="${wall}" fill-rule="evenodd" stroke="${INK}" stroke-width="0.6"/>`;
  out += p.shape(`M${X0} ${Y0} H${X1} V34 H${X0} Z`, c.s.roof, { line: 0.6 });
  out += p.shape(`M${X0} ${floor} H${X1} V${Y1} H${X0} Z`, '#b89a6a', { line: 0.6 });
  for (let x = X0; x < X1; x += 18)
    out += p.line(`M${x} ${floor} L${x - 12} ${Y1}`, '#8a6a4a', 0.5, 0.6);
  // The official at a table with a ledger and counted coins.
  out += person(c, 210, 152, 64, 0, { pose: 'book' });
  out += p.shape(`M150 150 H270 V158 H150 Z`, '#7a5232', { line: 0.5 });
  out += p.line(`M160 158 V182 M260 158 V182`, '#5a3e22', 1.6);
  out += p.shape(`M232 150 h24 v-3 h-24 Z`, '#f2ece0', { line: 0.4 });
  for (let i = 0; i < 6; i++)
    out += `<circle cx="${162 + i * 9}" cy="147" r="3" fill="${m === 'gold' ? '#e8c45a' : '#d8dce0'}" stroke="${INK}" stroke-width="0.3"/>`;
  // Goods brought in.
  if (m === 'furs') {
    // Bundles of pelts tied with cord, stacked on a sledge.
    const furs = ['#9a6a3e', '#b08a5a', '#7a5232', '#c9a878', '#8a6a4a', '#a07a4a'];
    out += p.shape(
      `M24 ${Y1 - 4} H116 Q124 ${Y1 - 4} 126 ${Y1 - 12} H118 Q116 ${Y1 - 8} 110 ${Y1 - 8} H24 Z`,
      '#7a5232',
      { line: 0.5 },
    );
    for (let i = 0; i < 6; i++) {
      const fx = 34 + (i % 3) * 28 + (i > 2 ? 14 : 0);
      const fy = Y1 - 10 - (i > 2 ? 14 : 0);
      out += p.shape(
        `M${fx - 14} ${fy} Q${fx - 16} ${fy - 14} ${fx} ${fy - 15} Q${fx + 16} ${fy - 14} ${fx + 14} ${fy} Z`,
        furs[i]!,
        { line: 0.5 },
      );
      out += p.line(
        `M${fx - 12} ${fy - 6} Q${fx} ${fy - 10} ${fx + 12} ${fy - 6}`,
        lighten(furs[i]!, 0.35),
        0.7,
      );
      out += p.line(`M${fx} ${fy} V${fy - 15}`, '#3a2a1a', 0.7);
    }
    out += chest(p, 340, Y1 - 4, 46, 'silver');
  } else {
    out +=
      chest(p, 64, Y1 - 4, 46, m === 'gold' ? 'gold' : 'silver') +
      chest(p, 350, Y1 - 4, 50, m === 'gold' ? 'gold' : 'silver');
    if (m === 'gold')
      for (let i = 0; i < 3; i++) out += sack(p, 296 + i * 14, Y1 - 4, 16, '#c9a878');
  }
  out +=
    person(c, 132, Y1 - 2, 66, 2, { pose: 'carry' }) +
    person(c, 290, Y1 - 2, 66, 3, { pose: 'offer', flip: true });
  return out;
}

/** Fields and new villages: settlers, ploughing, peasants and great estates. */
function fields(c: Ctx): string {
  const p = c.p;
  let out = land(c, 104);
  // Strips of field in perspective.
  const cols = ['#c9b060', '#8aa04a', '#a8884a', '#b8c06a', '#7a9a4a'];
  for (let i = 0; i < 6; i++) {
    const y0 = 128 + i * 10;
    out += p.shape(
      `M${X0} ${y0} L${X1} ${y0 - 8} V${y0 + 2} L${X0} ${y0 + 10} Z`,
      cols[i % cols.length]!,
      { line: 0.4 },
    );
  }
  // A manor or new village.
  out += house(c, 300, 112, 34, 0) + house(c, 340, 114, 28, 1) + house(c, 375, 112, 30, 2);
  if (c.pic.motif === 'settlers') {
    // A house frame going up.
    out += p.line(
      `M240 128 V100 M270 128 V100 M236 100 L255 84 L274 100 M240 112 H270`,
      '#7a5232',
      1.6,
    );
    out += person(c, 228, 130, 22, 3, { pose: 'tool' });
  } else out += worship(c, worshipKind(c.setting, c.s.faith), 220, 116, 40);
  out += ox(p, 120, 186, 34) + ox(p, 150, 184, 32);
  out += p.line(`M168 176 L192 184`, '#5a3e22', 1.6);
  out += person(c, 200, 190, 36, 1, { pose: 'stand' });
  out += person(c, 60, 192, 34, 2, { pose: 'carry' });
  out += person(c, 34, 194, 30, 4, { pose: 'staff', head: c.s.headF });
  return out;
}

/** A new capital or a rising city on a river, banners on its walls. */
function newCity(c: Ctx): string {
  const p = c.p;
  let out = land(c, 104, { mountains: c.pic.motif === 'mountains' });
  out += river(c, 112, 60, 120, 10, 40);
  out += p.shape(`M150 ${Y1} Q160 140 260 132 Q360 136 ${X1} 150 V${Y1} Z`, c.s.hill, {
    line: 0.6,
  });
  out += walls(c, 170, 400, 150, 28, { gateAt: 230 });
  out += town(c, 180, 390, 122, 28);
  const kind = worshipKind(c.setting, c.s.faith);
  if (kind !== 'none') out += worship(c, kind, 330, 120, 56);
  for (const bx of [175, 285, 395]) out += banner(c, bx, 112, 30, c.s.cloth[0]!);
  // Boats on the river and people arriving.
  out += ship(c, c.pic.ship ?? c.s.ship, 90, 168, 40);
  for (let i = 0; i < 4; i++)
    out += person(c, 175 + i * 26, 194, 28, i, { pose: i % 2 ? 'carry' : 'stand' });
  return out;
}

/** A hard winter: snow on the roofs, a frozen river, bare trees. */
function winter(c: Ctx): string {
  const p = c.p;
  let out = `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="#c9d2d8"/>`;
  out += hills(c, 100, '#e6e8ea', { bumps: 3, amp: 16, strata: false });
  out += hills(c, 122, '#f2f2ee', { bumps: 4, amp: 8 });
  out += p.shape(`M${X0} 150 Q210 140 ${X1} 152 V170 Q210 160 ${X0} 172 Z`, '#b8cad6', {
    line: 0.6,
  });
  for (let i = 0; i < 6; i++)
    out += p.line(`M${40 + i * 62} ${158 + (i % 2) * 3} l18 -2`, '#e8f0f4', 0.8);
  for (const [x, s, i] of [
    [60, 38, 0],
    [110, 32, 1],
    [300, 40, 2],
    [350, 34, 0],
  ] as const) {
    out += house(c, x, 140, s, i);
    out += p.shape(
      `M${x - s * 0.55} ${140 - s * 0.55} L${x} ${140 - s * 0.92} L${x + s * 0.55} ${140 - s * 0.55} L${x} ${140 - s * 0.8} Z`,
      '#fbfaf6',
      { line: 0.4 },
    );
  }
  out += worship(c, worshipKind(c.setting, c.s.faith), 210, 132, 62);
  for (const x of [160, 250, 395])
    out += p.line(
      `M${x} 146 V112 M${x} 124 l-10 -10 M${x} 120 l10 -12 M${x} 132 l12 -6`,
      '#5a4a3a',
      1.2,
    );
  for (let i = 0; i < 3; i++)
    out += person(c, 150 + i * 28, 166, 20, i, {
      pose: i === 1 ? 'carry' : 'staff',
      head: 'hood',
      cloth: ['#5a3a2a', '#3a4a5a', '#6a2a2a'][i]!,
    });
  out += p.shape(`M${X0} 172 H${X1} V${Y1} H${X0} Z`, '#f6f6f2', { line: 0.6 });
  for (let i = 0; i < 50; i++)
    out += `<circle cx="${f(rr(c, X0, X1))}" cy="${f(rr(c, Y0, Y1))}" r="${f(rr(c, 0.7, 1.7))}" fill="#ffffff" opacity="0.9"/>`;
  return out;
}

/** A ship nearing an unknown wooded shore. */
function newLands(c: Ctx): string {
  const p = c.p;
  let out = sky(c);
  out += water(c, 112);
  out += p.shape(`M240 ${Y1} Q250 126 300 110 Q350 92 ${X1} 96 V${Y1} Z`, '#5f8a4a', { line: 0.6 });
  out += p.shape(`M250 ${Y1} Q262 150 300 140 Q320 170 ${X1} 160 V${Y1} Z`, '#d8c49a', {
    line: 0.5,
  });
  out += trees(c, [290, 312, 336, 360, 384, 400], 116, 40);
  out += hills(c, 104, '#6a8a6a', { bumps: 2, amp: 8, strata: false, bottom: 112 });
  out += ship(c, c.pic.ship ?? c.s.ship, 130, 158, 120, { crew: 3 });
  out += bird(p, 220, 60, 6) + bird(p, 238, 52, 5) + bird(p, 256, 64, 5);
  return out;
}

/** A voyaging canoe under the stars, birds pointing to land. */
function voyage(c: Ctx): string {
  const p = c.p;
  let out = sky(c, 'night');
  out += star(p, 80, 34, 5) + star(p, 300, 26, 4) + star(p, 360, 52, 6) + star(p, 150, 60, 3);
  out += `<circle cx="340" cy="40" r="10" fill="#f6eecb" stroke="${INK}" stroke-width="0.5"/><circle cx="344" cy="37" r="9" fill="#1c2a52"/>`;
  // The island ahead.
  if (c.pic.motif === 'rocky') {
    out += p.shape(`M280 120 L300 92 L318 100 L336 80 L360 104 L392 120 Z`, '#6a8a5a', {
      line: 0.6,
    });
    out += p.line(`M300 92 l4 10 M336 80 l2 14`, '#3a5a3a', 0.8);
  } else {
    out += p.shape(`M250 120 L280 88 L300 96 L330 60 L350 80 L372 70 L400 120 Z`, '#4a7a52', {
      line: 0.6,
    });
    out += p.shape(`M322 72 L330 60 L338 72 Z M366 76 L372 70 L378 78 Z`, '#f4f1ea', { line: 0.4 });
  }
  out += water(c, 118, '#1f4f7a');
  out += ship(c, 'voyaging_canoe', 150, 168, 150, { crew: 4 });
  out += bird(p, 250, 80, 6) + bird(p, 268, 74, 5);
  return out;
}

/** A divide: two churches turning apart across water, or four camps under four banners. */
function divided(c: Ctx): string {
  const p = c.p;
  if (c.pic.motif === 'khanates') {
    let out = land(c, 112);
    const cols = ['#a8352b', '#2f4f9a', '#c08a2a', '#3f6b3a'];
    for (let i = 0; i < 4; i++) {
      const x = 60 + i * 100;
      out +=
        yurt(p, x, 160, 44, '#e6dcc4', cols[i]!) + yurt(p, x + 28, 150, 26, '#e6dcc4', cols[i]!);
      out += banner(c, x - 26, 172, 62, cols[i]!);
      out += horse(p, x + 10, 192, 22, HORSE_COLS[i]!, {
        rider: { cloth: cols[i]!, skin: c.s.skin[i % 3]!, head: 'conical' },
        flip: i % 2 === 1,
      });
    }
    for (let i = 1; i < 4; i++) out += p.line(`M${i * 100 + 12} 130 V${Y1}`, '#8a7a4a', 0.8, 0.6);
    return out;
  }
  // Churches: a Latin church on the left, a Byzantine church on the right, sea between.
  let out = sky(c);
  out += water(c, 120);
  out += p.shape(`M${X0} 112 Q100 104 170 120 L150 ${Y1} H${X0} Z`, '#7d9a4a', { line: 0.6 });
  out += p.shape(`M250 120 Q320 104 ${X1} 112 V${Y1} H270 Z`, '#8a9a52', { line: 0.6 });
  const latin: Ctx = { ...c, setting: 'latin', s: SETTING_STYLE.latin };
  const greek: Ctx = { ...c, setting: 'byzantine', s: SETTING_STYLE.byzantine };
  out += worship(latin, 'romanesque', 80, 150, 90);
  out += worship(greek, 'byz_church', 340, 150, 86);
  for (let i = 0; i < 3; i++) {
    out += person(c, 40 + i * 30, 190, 32, i, {
      flip: true,
      head: 'hood',
      cloth: ['#a8352b', '#2f4f9a', '#3f6b3a'][i]!,
    });
    out += person(c, 310 + i * 30, 190, 32, i + 1, {
      head: 'hair',
      cloth: ['#6a2050', '#2f4f9a', '#c08a2a'][i]!,
    });
  }
  // A torn document drifting on the water between them.
  out += p.shape(`M196 150 l12 -2 l-2 8 l4 4 l-14 2 Z`, '#f2ece0', { line: 0.4 });
  out += p.shape(`M212 146 l12 2 l-2 12 l-10 -2 l2 -6 Z`, '#f2ece0', { line: 0.4 });
  return out;
}

export const SCENES: Record<EventScene, (c: Ctx) => string> = {
  council,
  coronation,
  worship_building: worshipBuilding,
  worship: worshipScene,
  assembly,
  market,
  harbour,
  fleet,
  army_march: armyMarch,
  cavalry,
  fortress,
  scholars,
  workshop,
  famine,
  plague,
  river: riverScene,
  envoys,
  caravan,
  tribute,
  fields,
  new_city: newCity,
  winter,
  new_lands: newLands,
  voyage,
  divided,
  moot_tree: court.mootTree,
  thing_rock: court.thingRock,
  relic_oath: court.relicOath,
  investiture: court.investiture,
  seal_document: court.sealDocument,
  twin_halls: court.twinHalls,
  roofless_palace: court.rooflessPalace,
  savanna_court: court.savannaCourt,
  mat_house: court.matHouse,
  charter_reading: court.charterReading,
  boundary_stone: court.boundaryStone,
  great_estate: court.greatEstate,
  tutor_garden: court.tutorGarden,
  church_interior: court.churchInterior,
  building_yard: court.buildingYard,
  temple_ramp: court.templeRamp,
  founding_stone: court.foundingStone,
  monastery_hill: court.monasteryHill,
  temple_tank: court.templeTank,
  mosque_court: court.mosqueCourt,
  monastery_court: court.monasteryCourt,
  monks_arrive: court.monksArrive,
  lecture_hall: court.lectureHall,
  garden_poet: court.gardenPoet,
  instruments_table: court.instrumentsTable,
  covered_market: court.coveredMarket,
  merchant_street: court.merchantStreet,
  gold_scales: court.goldScales,
  horse_fair: court.horseFair,
  caravan_camp: court.caravanCamp,
  caravanserai: court.caravanserai,
  mat_market: court.matMarket,
  boat_exchange: court.boatExchange,
  first_fruits: court.firstFruits,
  shore_watch: landScenes.shoreWatch,
  mountain_pass: landScenes.mountainPass,
  ford: landScenes.ford,
  muster: landScenes.muster,
  jungle_path: landScenes.junglePath,
  gate_departure: landScenes.gateDeparture,
  hilltop_riders: landScenes.hilltopRiders,
  camp_walls: landScenes.campWalls,
  royal_tents: landScenes.royalTents,
  camp_fire: landScenes.campFire,
  ships_launch: landScenes.shipsLaunch,
  wall_line: landScenes.wallLine,
  sledges: landScenes.sledges,
  river_landing: landScenes.riverLanding,
  two_hosts: landScenes.twoHosts,
  city_welcome: landScenes.cityWelcome,
  felt_circle: landScenes.feltCircle,
  battlement_view: landScenes.battlementView,
  kurultai: landScenes.kurultai,
  wagon_migration: landScenes.wagonMigration,
  high_pasture: landScenes.highPasture,
  pyramid_stairs: landScenes.pyramidStairs,
  granary_queue: landScenes.granaryQueue,
  harvest: landScenes.harvest,
  night_fire: landScenes.nightFire,
  hostel_night: landScenes.hostelNight,
  granary_row: landScenes.granaryRow,
  terraces: landScenes.terraces,
  great_ship: waterScenes.greatShip,
  strait_patrol: waterScenes.straitPatrol,
  far_shore: waterScenes.farShore,
  canoe_yard: waterScenes.canoeYard,
  canoe_landing: waterScenes.canoeLanding,
  landfall: waterScenes.landfall,
  storm_shoals: waterScenes.stormShoals,
  flood_village: waterScenes.floodVillage,
  dike_breach: waterScenes.dikeBreach,
  dike_cut: waterScenes.dikeCut,
  dry_channel: waterScenes.dryChannel,
  flood_plain: waterScenes.floodPlain,
  refugees_dike: waterScenes.refugeesDike,
  dike_workers: waterScenes.dikeWorkers,
  sluice: waterScenes.sluice,
  waterwheel: waterScenes.waterwheel,
  channels: waterScenes.channels,
  digging_basin: waterScenes.diggingBasin,
};
