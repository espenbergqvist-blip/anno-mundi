/**
 * The landscape behind a unit on its card: the sky, the far country, the near ground and a sign of
 * home (a town, a wall, tents, a temple, trees), chosen by the unit's line and its home region.
 * Drawn with the landscape kit of the wonder cards on the same 420-wide ground.
 */
import { darken, lighten, mix, pickOf } from '../portraits/color.ts';
import { house, town, walls, worship } from '../illustrations/buildings.ts';
import { bird, tent, tree, yurt } from '../illustrations/kit.ts';
import type { TreeKind } from '../illustrations/settings.ts';
import {
  clouds,
  glow,
  grove,
  ground,
  moon,
  peaks,
  ridge,
  rnd,
  sky,
  stars,
  sunDisc,
  thicket,
  waters,
  type Art,
} from '../monuments/kit.ts';

/** Skies from the top down; the last colour lies on the horizon. */
const SKIES: readonly (readonly string[])[] = [
  ['#5b93cf', '#a9cbe4', '#e6ead2'],
  ['#4a7ab8', '#9cc0dc', '#f0e2bc'],
  ['#3f5f9a', '#c79a94', '#f3cf92'],
  ['#54508a', '#cf8a80', '#f6c887'],
  ['#7ba6c8', '#c4d6d8', '#ece6d0'],
  ['#8a98a4', '#b8c0c0', '#dcd8c6'],
];
const DRY: readonly (readonly string[])[] = [
  ['#5a9acb', '#b8d2d8', '#f2dfae'],
  ['#5a6aa8', '#e0a884', '#f7d28c'],
  ['#7aa4c0', '#dccfa8', '#f0dca4'],
];

const HOT = [
  'sahel',
  'nubia',
  'egypt',
  'south_asia',
  'khmer',
  'malay',
  'vietnam',
  'polynesia',
  'mesoamerica',
];

/** Default ground when a line gives none. */
const HOME_GROUND: Partial<Record<string, readonly string[]>> = {
  latin: ['field', 'town', 'castle'],
  iberia: ['hills', 'castle'],
  norse: ['fjord', 'forest'],
  slavic: ['forest', 'village', 'field'],
  byzantine: ['hills', 'town'],
  caucasus: ['mountains'],
  islamic_west: ['town', 'hills'],
  egypt: ['desert', 'town'],
  persia: ['mountains', 'walls', 'town'],
  steppe: ['steppe', 'camp'],
  sahel: ['savanna', 'village'],
  nubia: ['river', 'desert'],
  south_asia: ['village', 'temple'],
  east_asia: ['hills', 'walls'],
  korea: ['mountains'],
  japan: ['hills'],
  vietnam: ['ricefield'],
  khmer: ['temple', 'forest'],
  malay: ['ricefield'],
  mesoamerica: ['pyramid', 'milpa'],
  andes: ['andes'],
  polynesia: ['beach'],
};

export interface Scene {
  svg: string;
  /** Colour of the water, for ships. */
  water: string;
}

const HZ = 166;

export function scene(a: Art, tokens: readonly string[], ship: boolean, engine: boolean): Scene {
  const c = a.c;
  const s = c.s;
  const set = c.setting;
  const g = tokens.length
    ? tokens
    : [pickOf(a.r, engine ? ['walls'] : (HOME_GROUND[set] ?? ['field']))];
  const has = (...xs: string[]) => xs.some((x) => g.includes(x));
  const snow = has('snow');
  const dry = has('desert', 'savanna', 'steppe') || set === 'egypt';
  const skies = dry ? DRY : SKIES;
  const cols = snow ? ['#7f92a8', '#b9c4cc', '#e8e6de'] : skies[Math.floor(a.r() * skies.length)]!;
  const sun = rnd(a, 250, 380);
  const wet = s.water;
  let o = sky(a, cols, HZ + 6);
  const light = a.r();
  if (light < 0.75 && !snow)
    o += sunDisc(
      a,
      sun,
      rnd(a, 84, 126),
      9,
      cols[2] === '#f3cf92' || cols[2] === '#f6c887' ? '#ffd28a' : '#ffe9a8',
    );
  else if (!snow && cols[0] === '#54508a') o += moon(a, sun, 80, 9);
  o += clouds(a, rnd(a, 66, 96), 2 + Math.floor(a.r() * 2), '#fff8ea', 0.62, 30);
  const far = mix(s.far, cols[2]!, 0.35);

  if (ship) {
    // A coast far off, then open water; what stands on the coast tells the region.
    if (a.r() < 0.45)
      o += peaks(a, HZ + 2, mix(far, '#5a6a80', 0.25), [
        [70, rnd(a, 24, 44), 70],
        [150, rnd(a, 16, 34), 60],
        [370, rnd(a, 20, 40), 80],
      ]);
    else o += ridge(a, HZ - 6, far, rnd(a, 10, 22), 4);
    const x = a.r() < 0.5 ? 66 : 350;
    if (HOT.includes(set))
      o += grove(a, [
        [x - 20, HZ + 2, 26, 'palm'],
        [x + 14, HZ + 3, 22, 'palm'],
        [x + 28, HZ + 2, 18, 'palm'],
      ]);
    else o += thicket(a, x - 40, x + 40, HZ + 3, 9, mix(s.hill, cols[2]!, 0.25));
    o += waters(a, HZ, 239, wet, a.r() < 0.6 ? sun : undefined);
    o += bird(c.p, rnd(a, 60, 160), 78, 5) + bird(c.p, rnd(a, 180, 250), 66, 4);
    return { svg: o, water: wet };
  }

  const earth = snow
    ? '#e4e6e6'
    : has('desert')
      ? '#d2b478'
      : has('beach')
        ? '#dcc898'
        : has('steppe', 'camp')
          ? '#a8a45a'
          : has('savanna')
            ? '#bca254'
            : s.earth;
  const hill = snow ? '#aebac0' : has('desert') ? '#bf9c66' : s.hill;
  const near = has('ricefield', 'milpa', 'field') ? '#86a24a' : earth;

  // Far country
  if (has('mountains', 'fjord', 'snowpeaks', 'andes', 'andescity', 'terraces', 'pukara')) {
    const high = has('snowpeaks', 'andes', 'andescity', 'pukara', 'terraces') ? 1.35 : 1;
    o += peaks(
      a,
      HZ + 4,
      mix(far, '#5e6c80', 0.4),
      [
        [60, 46 * high, 74],
        [170, 34 * high, 70],
        [262, 54 * high, 84],
        [366, 44 * high, 76],
      ],
      high > 1 || has('fjord'),
    );
    o += ridge(a, HZ + 2, mix(hill, far, 0.35), 10, 5);
  } else if (has('sea', 'coast', 'beach')) {
    o +=
      ridge(a, HZ - 8, far, 12, 4) + waters(a, HZ - 8, HZ + 26, wet, a.r() < 0.5 ? sun : undefined);
  } else {
    o +=
      ridge(a, HZ - 6, far, rnd(a, 14, 28), 4) +
      ridge(a, HZ + 2, mix(hill, far, 0.3), rnd(a, 8, 16), 5);
  }
  const base = has('sea', 'coast', 'beach') ? HZ + 24 : HZ + 4;
  o += ground(a, base, near, snow ? 'none' : dry || has('beach') ? 'sand' : 'grass');
  const right = (x: number) => 262 + x;

  // A sign of home, to the right and behind the men
  if (has('town')) o += town(c, 214, 404, HZ + 8, 27);
  if (has('village', 'palisade'))
    o +=
      house(c, right(4), HZ + 12, 30, 0) +
      house(c, right(52), HZ + 8, 26, 1) +
      house(c, right(100), HZ + 13, 31, 2);
  if (has('palisade')) o += walls(c, 200, 408, HZ + 14, 26, { palisade: true });
  if (has('walls')) o += walls(c, 176, 420, HZ + 10, 34, { gateAt: 330 });
  if (has('castle'))
    o += thicket(a, 250, 404, HZ + 6, 12, hill) + walls(c, 286, 392, HZ + 2, 30, { gateAt: 338 });
  if (has('palace'))
    o +=
      walls(c, 230, 420, HZ + 9, 22, { gateAt: 330 }) +
      house(c, 286, HZ - 6, 34, 2) +
      house(c, 372, HZ - 6, 34, 1);
  if (has('hall')) o += house(c, 312, HZ + 12, 46, 0) + house(c, 372, HZ + 8, 30, 1);
  if (has('camp')) {
    if (set === 'steppe')
      o +=
        yurt(c.p, 262, HZ + 14, 44) +
        yurt(c.p, 330, HZ + 10, 36, '#d8c8a4', '#2e6c70') +
        yurt(c.p, 384, HZ + 15, 46);
    else
      o +=
        tent(c.p, 268, HZ + 14, 46, s.cloth[0]!) +
        tent(c.p, 336, HZ + 10, 38, s.cloth[1]!) +
        tent(c.p, 388, HZ + 15, 46, s.cloth[2]!);
  }
  if (has('cart')) o += tree(c, 382, HZ + 12, 40, 'cypress');
  if (has('temple')) {
    const k =
      set === 'south_asia'
        ? 'vimana'
        : set === 'khmer'
          ? 'prasat'
          : set === 'malay'
            ? 'stupa'
            : 'pagoda';
    o += worship(c, k, 318, HZ + 10, 82);
  }
  if (has('pyramid', 'mayacity'))
    o +=
      worship(c, 'pyramid', 316, HZ + 10, has('mayacity') ? 84 : 66) +
      (has('mayacity') ? '' : house(c, 384, HZ + 12, 24, 0));
  if (has('andescity')) o += worship(c, 'platform', 320, HZ + 10, 60);
  if (has('pukara')) {
    const p = c.p;
    for (let i = 0; i < 3; i++)
      o += p.shape(
        `M${232 + i * 22} ${HZ + 14 - i * 15}Q${320} ${HZ - 2 - i * 15} ${408 - i * 20} ${HZ + 14 - i * 15}V${HZ + 28 - i * 15}H${232 + i * 22}Z`,
        '#a89474',
        { line: 0.7 },
      );
    o += house(c, 322, HZ - 20, 22, 0);
  }
  if (has('terraces')) {
    for (let i = 0; i < 4; i++)
      o += c.p.shape(
        `M${210 + i * 24} ${HZ + 18 - i * 13}Q330 ${HZ + 4 - i * 14} 420 ${HZ + 14 - i * 13}V${HZ + 34 - i * 13}H${210 + i * 24}Z`,
        i % 2 ? '#8a9a4e' : '#a3a85a',
        { line: 0.6 },
      );
  }
  if (has('stonecity')) {
    const p = c.p;
    const col = '#a89a84';
    o += p.shape(
      `M238 ${HZ + 12}V${HZ - 20}Q318 ${HZ - 28} 398 ${HZ - 20}V${HZ + 12}Q318 ${HZ + 18} 238 ${HZ + 12}Z`,
      col,
      { line: 0.7 },
    );
    let d = '';
    for (let y = HZ - 14; y < HZ + 10; y += 5) d += `M239 ${y}Q318 ${y - 7} 397 ${y}`;
    o +=
      p.line(d, darken(col, 0.3), 0.6, 0.7) +
      p.line(`M244 ${HZ - 22}l4 -4l4 4l4 -4l4 4l4 -4l4 4l4 -4l4 4`, darken(col, 0.4), 1);
    o += p.shape(
      `M352 ${HZ + 8}L346 ${HZ - 44}Q354 ${HZ - 50} 362 ${HZ - 44}L368 ${HZ + 8}Z`,
      lighten(col, 0.08),
      { line: 0.7 },
    );
  }
  if (has('mounds')) {
    o +=
      c.p.shape(`M232 ${HZ + 14}L262 ${HZ - 16}H352L388 ${HZ + 14}Z`, '#7f9450', { line: 0.7 }) +
      c.p.shape(`M300 ${HZ + 14}L302 ${HZ - 16}H314L318 ${HZ + 14}Z`, '#b89a68', { line: 0.5 }) +
      house(c, 308, HZ - 15, 26, 0);
  }
  if (has('marae')) {
    o +=
      c.p.shape(`M236 ${HZ + 16}V${HZ + 6}H396V${HZ + 16}Z`, '#8a8478', { line: 0.7 }) +
      c.p.shape(
        `M262 ${HZ + 6}V${HZ - 14}L268 ${HZ - 20}L274 ${HZ - 14}V${HZ + 6}ZM310 ${HZ + 6}V${HZ - 20}L317 ${HZ - 28}L324 ${HZ - 20}V${HZ + 6}ZM360 ${HZ + 6}V${HZ - 14}L366 ${HZ - 20}L372 ${HZ - 14}V${HZ + 6}Z`,
        '#9a948a',
        { line: 0.7 },
      );
  }
  if (has('ricefield', 'milpa', 'field')) {
    const p = c.p;
    const y0 = base + 8;
    if (has('ricefield'))
      o +=
        p.shape(`M216 ${y0}H420V${y0 + 16}H200ZM196 ${y0 + 20}H420V${y0 + 42}H176Z`, '#8fb4b0', {
          line: 0.6,
        }) +
        p.line(
          `M230 ${y0 + 5}v4M250 ${y0 + 10}v4M280 ${y0 + 4}v4M310 ${y0 + 9}v4M340 ${y0 + 5}v4M370 ${y0 + 9}v4M220 ${y0 + 28}v6M250 ${y0 + 34}v6M290 ${y0 + 27}v6M330 ${y0 + 34}v6M370 ${y0 + 28}v6`,
          '#4f7a3a',
          2,
        );
    else {
      let d = '';
      for (let i = 0; i < 9; i++) d += `M${250 + i * 18} ${y0}L${214 + i * 30} ${y0 + 44}`;
      o +=
        p.shape(`M240 ${y0 - 2}H414V${y0 + 44}H200Z`, has('milpa') ? '#8a9a42' : '#cdb158', {
          line: false,
        }) + p.line(d, darken(has('milpa') ? '#6a8a3a' : '#b8944a', 0.1), has('milpa') ? 4 : 2.6);
    }
  }
  if (has('river'))
    o +=
      c.p.shape(`M420 ${HZ + 12}Q300 ${HZ + 12} 270 ${HZ + 24}T420 ${HZ + 62}Z`, wet, {
        line: false,
      }) + c.p.line(`M330 ${HZ + 24}h20M360 ${HZ + 38}h24M320 ${HZ + 34}h14`, lighten(wet, 0.5), 1);

  // Trees
  const kind: TreeKind =
    has('mountains') && set !== 'andes'
      ? 'pine'
      : has('savanna')
        ? 'baobab'
        : has('desert')
          ? set === 'mesoamerica' || set === 'andes'
            ? 'cactus'
            : 'palm'
          : has('jungle', 'temperate')
            ? 'round'
            : s.tree;
  if (has('forest', 'jungle')) {
    o += thicket(a, 190, 410, HZ + 8, 26, darken(hill, 0.1));
    o += grove(a, [
      [232, HZ + 14, 60, kind],
      [286, HZ + 10, 52, set === 'khmer' || set === 'south_asia' ? 'round' : kind],
      [342, HZ + 15, 66, kind],
      [392, HZ + 12, 56, set === 'khmer' || has('jungle') ? 'palm' : kind],
    ]);
  } else if (has('snow')) {
    o += grove(a, [
      [226, HZ + 10, 46, 'pine', '#5f7a74'],
      [262, HZ + 14, 58, 'pine', '#4f6a66'],
      [344, HZ + 8, 44, 'birch'],
      [386, HZ + 15, 62, 'pine', '#4f6a66'],
    ]);
  } else if (!has('ricefield', 'terraces', 'steppe', 'camp', 'andes', 'pukara', 'andescity')) {
    const spots = [
      [rnd(a, 200, 226), 44],
      [rnd(a, 392, 404), 50],
      [rnd(a, 20, 44), 46],
    ] as const;
    o += grove(
      a,
      spots.map(([x, h]) => [x, base + 8, h * rnd(a, 0.8, 1.15), kind] as const),
    );
  }
  if (has('steppe'))
    o +=
      c.p.line(
        `M210 ${HZ + 20}q8 -8 16 0M300 ${HZ + 14}q8 -8 16 0M360 ${HZ + 26}q9 -9 18 0`,
        darken(earth, 0.3),
        1.2,
      ) +
      yurt(c.p, 350, HZ + 8, 20) +
      yurt(c.p, 376, HZ + 10, 22);
  if (has('desert'))
    o += c.p.line(
      `M200 ${HZ + 22}q50 -14 110 0M280 ${HZ + 36}q50 -14 110 0`,
      darken(earth, 0.18),
      1.6,
    );
  if (has('andes'))
    o +=
      c.p.line(
        `M214 ${HZ + 18}l3 -9l3 9M262 ${HZ + 26}l4 -11l4 11M352 ${HZ + 16}l3 -9l3 9M386 ${HZ + 28}l4 -11l4 11`,
        '#b09a4a',
        1.6,
      ) + house(c, 316, HZ + 12, 26, 0);
  if (snow) o += stars(a, 26, 210);
  if (has('hall') || has('camp')) o += glow(a, 316, HZ + 14, 26, '#ffb45a', 0.4);
  return { svg: o, water: wet };
}
