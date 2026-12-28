/**
 * The landscape of the wide building cards: sky and light, hills or sea, the town round about,
 * trees and people of the region. The building itself comes from its design. Display only.
 */
import { person, tree, type Ctx } from '../illustrations/kit.ts';
import { cottage, tower } from './halls.ts';
import type { K } from './kit.ts';
import { darken, lighten, mix, n, q, range, type Land } from './kit.ts';

const SKY: Record<K['light'], readonly [string, string, string]> = {
  day: ['#6f9fcc', '#b5d0de', '#f0e6cc'],
  dawn: ['#7f93bd', '#e0b9ac', '#f8dfae'],
  dusk: ['#5a5f94', '#cf8f86', '#f4c079'],
  night: ['#1b2647', '#3a4a74', '#7f7f98'],
};

/** Paints the whole wide picture round a drawing on the 100-unit square. */
export function landscape(k: K, building: string): string {
  const { s, r } = k;
  const rnd = (lo: number, hi: number) => lo + r() * (hi - lo);
  const c: Ctx = {
    p: k.pen,
    s,
    setting: k.set,
    r,
    pic: { event: k.b.id, scene: 'council', setting: k.set },
  };
  const def = (
    kind: string,
    stops: readonly (readonly [number, string, number?])[],
    attrs = 'x1="0" y1="0" x2="0" y2="1"',
  ) => {
    const id = k.pen.id('l');
    k.pen.defs.push(
      `<${kind} id="${id}" ${attrs}>${stops.map(([o, col, op]) => `<stop offset="${o}" stop-color="${col}"${op === undefined ? '' : ` stop-opacity="${op}"`}/>`).join('')}</${kind}>`,
    );
    return `url(#${id})`;
  };
  const [top, mid, low] = SKY[k.light];
  const night = k.light === 'night';
  // The picture is painted behind the drawing, whose square stands in the middle.
  let out = `<rect width="240" height="96" fill="${def('linearGradient', [
    [0, top],
    [0.55, mid],
    [1, low],
  ])}"/>`;
  const sx = Math.round(rnd(24, 70));
  const sy = k.light === 'day' ? 20 : Math.round(rnd(36, 56));
  const sun = night ? '#f2efdc' : '#fff0b8';
  out += `<circle cx="${sx}" cy="${sy}" r="34" fill="${def(
    'radialGradient',
    [
      [0, sun, 0.8],
      [1, sun, 0],
    ],
    '',
  )}"/><circle cx="${sx}" cy="${sy}" r="6" fill="${lighten(sun, 0.3)}"/>`;
  if (night)
    for (const i of range(22))
      out += `<circle cx="${n(rnd(2, 238))}" cy="${n(rnd(2, 62))}" r="${n(0.4 + (i % 3) * 0.2)}" fill="#f8f2d8"/>`;
  else {
    const m = 2 + Math.floor(r() * 2);
    for (const i of range(m)) {
      const x = ((i + rnd(0.2, 0.8)) / m) * 240;
      const y = rnd(10, 34);
      const w = rnd(14, 26);
      out += `<path d="${q`M${x - w} ${y}q${w * 0.3} -4 ${w * 0.6} -3q${w * 0.3} -6 ${w * 0.7} -2q${w * 0.5} 0 ${w * 0.7} 5z`}" fill="${lighten(mid, 0.55)}" opacity="0.75"/>`;
    }
  }
  const far = mix(s.far, mid, 0.45);
  const hills = (y: number, amp: number, col: string, m: number, sharp = false) => {
    let d = q`M-4 120V${y}`;
    const step = 248 / m;
    for (const i of range(m)) {
      const x = -4 + i * step;
      const t = y - amp * rnd(0.5, 1);
      d += sharp
        ? q`L${x + step * 0.45} ${t}L${x + step} ${y - amp * 0.1}`
        : q`Q${x + step * 0.5} ${t} ${x + step} ${y - rnd(0, amp * 0.2)}`;
    }
    return `<path d="${d}V120z" fill="${col}"/>`;
  };
  const land: Land = k.land;
  // The land rises behind halls that stand high in the picture.
  const up = land === 'coast' ? 0 : Math.max(0, 74 - k.foot);
  if (land === 'hills')
    out += hills(78 - up, 48, far, 4, true) + hills(84 - up, 22, mix(s.hill, mid, 0.25), 4);
  else if (land === 'coast') out += hills(80, 12, far, 3);
  else
    out +=
      hills(80 - up, land === 'dry' ? 12 : 20, far, 5, land === 'dry') +
      hills(86 - up, 14, mix(s.hill, mid, 0.2), 4);
  const g = def('linearGradient', [
    [0, lighten(s.earth, 0.16)],
    [1, darken(s.earth, 0.28)],
  ]);
  out += `<path d="M0 ${n(88 - up)}Q120 ${n(82 - up)} 240 ${n(88 - up)}V120H0z" fill="${g}"/>`;
  let marks = '';
  for (let i = 0; i < 26; i++) {
    const [x, y] = [rnd(2, 236), rnd(92, 118)];
    marks +=
      land === 'dry' || land === 'court'
        ? q`M${x} ${y}h${rnd(3, 7)}`
        : q`M${x} ${y}l1 -2.4m1 2.4l1.4 -2`;
  }
  out += k.pen.line(marks, darken(s.earth, 0.42), 0.4, 0.6);
  // The sides: the rest of the town, trees, or the works of a camp.
  const side = () => {
    const before = k.out;
    k.out = '';
    const m = Math.min(4, 1 + Math.ceil(k.level / 1.6));
    if (land === 'town' || land === 'court' || land === 'coast' || land === 'river') {
      // Drawn once on the left and used again on the right.
      const pair = (name: string, x: number, two: boolean, draw: () => void) => {
        const was = k.out;
        k.out = '';
        draw();
        const id = `${k.uid}${name}`;
        k.out = `${was}<g id="${id}">${k.out}</g>${two ? `<use href="#${id}" x="${240 - 2 * x}"/>` : ''}`;
      };
      pair('n', 16, m > 1, () => cottage(k, 16, 90, 24));
      if (m > 2) pair('m', 40, m > 3, () => cottage(k, 40, 86, 18));
      if (land === 'court') pair('t', 52, true, () => tower(k, 52, 89, 8, 22));
    }
    const body = k.inked();
    k.out = before;
    return body;
  };
  if (!k.bare) out += side();
  if (land !== 'coast' && !k.bare) {
    const woods = land === 'woods';
    const spots = woods
      ? [6, 20, 34, 48, 62, 178, 192, 206, 220, 234]
      : land === 'country' || land === 'hills'
        ? [10, 26, 44, 198, 216, 232]
        : land === 'dry'
          ? [14, 226]
          : [32, 58, 184, 210];
    for (const x of spots)
      out += tree(c, x + rnd(-3, 3), rnd(89, 95), rnd(woods ? 30 : 20, woods ? 46 : 30));
  }
  // The building with its shadow on the ground.
  out += `<path d="M84 97H168L192 101H98z" fill="#1c1206" opacity="${k.bare ? 0 : 0.2}"/>`;
  out += `<g transform="translate(70 12)">${building}</g>`;
  // People in front, on either side of the middle.
  const at = [58, 186, 44, 200, 70, 174, 30, 212].slice(0, Math.max(0, Math.min(6, k.folk)));
  for (const [i, x] of at.entries())
    out += person(c, x + rnd(-3, 3), 108 + (i % 3) * 3, 15 + (i % 3), i + Math.floor(r() * 5), {
      flip: x > 120,
    });
  const light = def(
    'radialGradient',
    [
      [0, '#fff4d0', 0.18],
      [0.5, '#fff4d0', 0],
      [1, '#1c0f06', 0.42],
    ],
    'cx="0.34" cy="0.2" r="0.95"',
  );
  return `${out}<rect width="240" height="120" fill="${light}"/>`;
}
