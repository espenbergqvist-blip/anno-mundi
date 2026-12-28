/**
 * Pictures of every unit (Phase 19, W13; owner's wish that fewer cards share a design). Two sizes,
 * both drawn from the same look (look.ts): `unitTileSvg`, a miniature on the colour of the arm for
 * a tile, and `unitCardSvg`, a painted card with the unit in the country it comes from.
 * Display only; the same unit always gives the same picture.
 */
import { darken, esc, f, hashString, lighten, seeded } from '../portraits/color.ts';
import { Pen } from '../illustrations/pen.ts';
import { SETTING_STYLE } from '../illustrations/settings.ts';
import type { Art } from '../monuments/kit.ts';
import { ENGINES, HOWDAH, LONG_HULLS, vessel, wash } from './craft.ts';
import { figure, headOnly } from './figure.ts';
import { at, INK, Ink, PIGMENT } from './ink.ts';
import { lookOf, type Look, type UnitLike } from './look.ts';
import { elephantFront, elephantSide, mountHead, mountSide, SADDLE, type Gear } from './mounts.ts';
import { scene } from './scene.ts';
import { WEAPONS } from './weapons.ts';

export type { UnitLike } from './look.ts';

/** The ground of a tile: the same colours per arm as the round badges in UnitIcon.tsx. */
export const ARM_COLOUR = {
  guard: '#8e1f2c',
  heavyInfantry: '#3d5a80',
  infantry: '#4f6d8f',
  spear: '#2f6f73',
  levy: '#6b7b6e',
  archer: '#3f7d3a',
  skirmisher: '#5f8f3a',
  heavyCavalry: '#9a6a12',
  lightCavalry: '#b98a28',
  horseArcher: '#a7731c',
  camel: '#a86d38',
  elephant: '#6a4c8c',
  siege: '#6e4a2e',
  naval: '#1f6f99',
} as const;
export type Arm = keyof typeof ARM_COLOUR;

/** Same order of tests as `unitKind` in UnitIcon.tsx (kept apart so this folder needs no React). */
export function armOf(tags: readonly string[]): Arm {
  const has = (x: string) => tags.includes(x);
  if (has('bodyguard')) return 'guard';
  if (has('elephant')) return 'elephant';
  if (has('camel')) return 'camel';
  if (has('cavalry') && has('missile')) return 'horseArcher';
  if (has('cavalry')) return has('light') ? 'lightCavalry' : 'heavyCavalry';
  if (has('siege')) return 'siege';
  if (has('naval')) return 'naval';
  if (has('missile')) return has('light') ? 'skirmisher' : 'archer';
  if (has('spear')) return has('levy') ? 'levy' : 'spear';
  if (has('levy')) return 'levy';
  if (has('heavy') || has('elite')) return 'heavyInfantry';
  return 'infantry';
}

const rand = (u: UnitLike) => seeded(hashString(`${u.id}|unit`));
/** How far a tall headgear pushes the figure down in a tile. */
function drop(l: Look): number {
  const tall = l.headAdds.some((x) =>
    ['plume', 'crest', 'crestfan', 'wings', 'horns', 'feather'].includes(x.name),
  );
  const own = [
    'feathertall',
    'tropicplume',
    'khmercrown',
    'conehat',
    'mahiole',
    'kalpak',
    'roach',
    'cnhelm',
    'phoenixhelm',
    'steppehelm',
    'shishak',
    'turbanhelm',
    'krhelm',
    'kabuto',
    'lunate',
    'plumehelm',
    'kulah',
    'kulahhelm',
    'temilotl',
    'eagle',
    'jaguar',
    'coyote',
    'crescentcap',
    'copperplate',
    'bigturban',
    'pointhood',
    'feathercrown',
    'andhelm',
  ];
  return tall ? 3 : own.includes(l.head.name) ? 2 : 0;
}

/** Heads of a ship's crew between the sail and the hull. */
function crewHeads(
  k: Ink,
  l: Look,
  r: () => number,
  xs: readonly number[],
  y: number,
  s: number,
  wide: number,
): string {
  const cloth = [PIGMENT.red!, PIGMENT.ochre!, PIGMENT.linen!];
  return xs
    .map((x, i) =>
      at(
        x,
        y,
        `<g transform="scale(${f(1 / wide)} 1)">` +
          k.s('M-9 16Q-9 9 0 8T9 16V26H-9Z', cloth[i % 3]!) +
          headOnly(k, l, { r, vary: i }) +
          '</g>',
        s,
      ),
    )
    .join('');
}
/** The same drawing at several places. */
function copies(
  k: Ink,
  body: string,
  places: readonly (readonly [number, number])[],
  s: number,
): string {
  const id = k.id();
  return places
    .map(([x, y], i) => at(x, y, i ? `<use href="#${id}"/>` : `<g id="${id}">${body}</g>`, s))
    .join('');
}

function tileBody(k: Ink, l: Look, r: () => number): string {
  if (l.hull && l.sail) {
    const y = l.sail.name === 'none' ? 3 : 7;
    const xs = l.sail.name === 'none' ? [-8, 0, 8] : [-7, 6];
    const man = k.s('M-9 16Q-9 9 0 8T9 16V26H-9Z', PIGMENT.red!) + headOnly(k, l, { r });
    const tileCrew = copies(
      k,
      man,
      xs.map((x) => [x, y] as const),
      0.4,
    );
    const v = {
      hull: l.hull.name,
      hullA: l.hull.a!,
      hullB: l.hull.b!,
      sail: l.sail.name,
      sailA: l.sail.a!,
      sailB: l.sail.b!,
      sailEm: l.sail.em,
      fit: l.fit,
      fitA: l.fitA,
      fitB: l.fitB,
    };
    return at(0, 1, vessel(k, v, tileCrew), 0.92) + wash(k, '#2f7fa8');
  }
  if (l.engine) {
    const e = ENGINES[l.engine.name]!(k, l.engine.a ?? PIGMENT.red!, l.engine.b ?? PIGMENT.gold!);
    if (l.engine.name === 'wagon')
      return at(-6, -4, figure(k, l, { top: -17, r }), 0.62) + at(0, 3, e, 0.98);
    return at(4, 1, e, 0.92) + at(-14, 8, figure(k, l, { top: -14, r }), 0.62);
  }
  if (l.elephant) {
    const e = l.elephant;
    const top = HOWDAH[e.top]!(k, e.a, e.b);
    const men = e.top === 'tower' || e.top === 'canopy' ? [-5, 5] : [0];
    const crew = copies(
      k,
      figure(k, l, { top: -20, r }),
      men.map((x) => [x, e.top === 'canopy' ? -7 : -9.6] as const),
      0.42,
    );
    const roof = e.top === 'canopy' || e.top === 'parasol' || e.top === 'ballista';
    return (
      (roof ? '' : crew) +
      at(0, -3, top, roof ? 0.8 : 0.9) +
      (roof ? crew : '') +
      at(0, 5, elephantFront(k, e.kit, e.a, e.b), 0.9)
    );
  }
  if (l.mount) {
    const m = l.mount;
    return (
      at(-7, 0.6 + drop(l) * 0.5, figure(k, l, { top: -21, mounted: true, r }), 0.8) +
      at(1, 4, mountHead(k, m.kind, m.coat, m.gear as Gear, m.a, m.b, m.em), 0.94)
    );
  }
  // Without a shield the man steps aside, so that a long blade has room.
  const x = l.shield || WEAPONS[l.weapon?.name ?? '']?.side !== 'L' ? 0.6 : 4.6;
  return at(x, 0.6 + drop(l), figure(k, l, { top: -18.6 - drop(l), r }), 0.96);
}

/** A square miniature, readable at 28 pixels, on the colour of the unit's arm. */
export function unitTileSvg(u: UnitLike, size: number): string {
  const uid = `u${hashString(u.id).toString(36)}`;
  const k = new Ink(uid, 1, true);
  const col = ARM_COLOUR[armOf(u.tags)];
  const body = tileBody(k, lookOf(u), rand(u));
  const bg = k.id();
  const clip = k.id();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -20 48 48" width="${f(size)}" height="${f(size)}" role="img" aria-label="${esc(u.name)}"><defs><radialGradient id="${bg}" cy=".35" r=".8"><stop stop-color="${lighten(col, 0.32)}"/><stop offset=".55" stop-color="${col}"/><stop offset="1" stop-color="${darken(col, 0.35)}"/></radialGradient><clipPath id="${clip}"><rect x="-24" y="-20" width="48" height="48" rx="7"/></clipPath>${k.defs.join('')}</defs><g clip-path="url(#${clip})"><path d="M-24-20h48v48h-48z" fill="url(#${bg})"/><g stroke="${INK}" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round">${body}</g></g><rect x="-23.4" y="-19.4" width="46.8" height="46.8" rx="6.4" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="1.2"/></svg>`;
}

const shade = (x: number, y: number, w: number) =>
  `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w)}" ry="${f(w * 0.16)}" fill="#1c1206" opacity=".28" stroke="none"/>`;

function cardBody(k: Ink, l: Look, r: () => number, water: string, flip: boolean): string {
  if (l.hull && l.sail) {
    const v = {
      hull: l.hull.name,
      hullA: l.hull.a!,
      hullB: l.hull.b!,
      sail: l.sail.name,
      sailA: l.sail.a!,
      sailB: l.sail.b!,
      sailEm: l.sail.em,
      fit: l.fit,
      fitA: l.fitA,
      fitB: l.fitB,
    };
    const none = l.sail.name === 'none';
    const wide = LONG_HULLS.includes(l.hull.name) ? 1.26 : 1;
    return at(
      214,
      140,
      `<g transform="scale(${wide} 1)">` +
        vessel(
          k,
          v,
          crewHeads(
            k,
            l,
            r,
            none ? [-14, -7, 0, 7, 14] : [-13, -6, 5, 12],
            none ? 4 : 7,
            0.34,
            wide,
          ),
        ) +
        k.q('M-27 22Q-22 19-17 22T-7 22T3 22T13 22T23 22L27 24Q0 30-27 24Z', water, 0.85) +
        k.l('M-22 25h9M-4 26h10M12 25h8', lighten(water, 0.6), 0.6) +
        '</g>',
      3.4,
    );
  }
  // Every man of the group: x, the height of his feet, size.
  const man = (x: number, y: number, s: number, vary: number, lk = l) =>
    shade(x + 6, y - 1, 24 * s) +
    at(
      x,
      f1(y - 75 * s),
      figure(k, lk, { top: Math.max(-46, -(y - 75 * s - 50) / s), full: true, vary, r }),
      s,
    );
  if (l.engine) {
    const lk: Look = { ...l, engine: undefined };
    const wagon = l.engine.name === 'wagon';
    const art = at(
      262,
      164,
      ENGINES[l.engine.name]!(k, l.engine.a ?? PIGMENT.red!, l.engine.b ?? PIGMENT.gold!),
      2.7,
    );
    if (wagon)
      return (
        at(236, 116, figure(k, lk, { top: -30, r, vary: 1 }), 1.1) +
        at(292, 118, figure(k, lk, { top: -30, r, vary: 2 }), 1.1) +
        shade(262, 232, 74) +
        art +
        man(120, 234, 1.5, 0, lk)
      );
    return shade(280, 230, 60) + man(196, 218, 1.05, 1, lk) + art + man(112, 234, 1.5, 0, lk);
  }
  if (l.elephant) {
    const e = l.elephant;
    const s = 1.62;
    const roof = e.top === 'canopy' || e.top === 'parasol' || e.top === 'ballista';
    const xs = e.top === 'tower' || e.top === 'canopy' ? [-19, 1] : [-10];
    const men = xs.map((x, i) => at(x, -86, figure(k, l, { top: -26, r, vary: i }), 0.52)).join('');
    const how = at(-9, -70, HOWDAH[e.top]!(k, e.a, e.b), 1.5);
    const driver = at(
      27,
      -84,
      figure(
        k,
        {
          ...l,
          weapon: undefined,
          other: undefined,
          shield: undefined,
          worn: [],
          elephant: undefined,
        },
        { top: -20, r, vary: 3 },
      ),
      0.42,
    );
    return (
      shade(186, 230, 96) +
      at(186, 232, (roof ? how + men : men + how) + driver + elephantSide(k, e.kit, e.a, e.b), s)
    );
  }
  if (l.mount) {
    const m = l.mount;
    const beast = k.id();
    const animal = mountSide(k, m.kind, m.coat, m.gear as Gear, m.a, m.b, m.em);
    const rider = (x: number, y: number, s: number, vary: number) => {
      const saddle = SADDLE[m.kind] ?? -51;
      const camel = m.kind === 'camel' || m.kind === 'bactrian';
      const rs = camel ? 0.52 : 0.62;
      const ry = saddle - 38 * rs;
      const top = Math.max(-74, (50 - y - ry * s) / (s * rs));
      const leg =
        k.limb(
          camel
            ? `M-1 ${saddle - 1}L7 ${saddle + 13}L3 ${saddle + 26}`
            : `M-3 ${saddle + 1}L5 ${saddle + 13}L2 ${saddle + 27}`,
          darken(l.body.a ?? '#6a4a34', 0.25),
          4.6,
        ) + k.s(`M${camel ? 0 : -1} ${saddle + 25}h5l5 5h-10z`, PIGMENT.dark!);
      return (
        shade(x + 4, y - 1, 44 * s) +
        at(
          x,
          y,
          (vary ? `<g id="${beast}">${animal}</g>` : `<use href="#${beast}"/>`) +
            at(-4, f1(ry), figure(k, l, { top: f1(top), full: true, mounted: true, vary, r }), rs) +
            leg,
          s,
        )
      );
    };
    const [x, y, z] = [
      [306, 214, 1],
      [322, 206, 0.84],
      [288, 210, 1.08],
    ][Math.floor(r() * 3)] as [number, number, number];
    return rider(x, y, z, 1) + rider(150, 234, 1.52, 0);
  }
  // The men of the group: the leader near, two or three behind, on the left or the right half.
  const X = (x: number) => (flip ? 420 - x : x);
  const second = `${figure(k, l, { top: -40, full: true, vary: 1, r })}`;
  const behind = (x: number, y: number, s: number, body: string) =>
    shade(X(x) + 6, y - 1, 24 * s) + at(X(x), f1(y - 75 * s), body, s);
  const id = k.id();
  const heavy = second.length > 3200;
  const third = heavy ? `<use href="#${id}"/>` : figure(k, l, { top: -40, full: true, vary: 2, r });
  const near = `<g id="${id}">${second}</g>`;
  const group = [
    () => behind(226, 218, 1.2, near) + behind(300, 208, 1.0, third),
    () => behind(212, 212, 1.06, near) + behind(262, 220, 1.2, third),
    () => behind(286, 214, 1.14, near) + behind(230, 206, 0.94, third),
    () => behind(236, 216, 1.2, near),
  ][Math.floor(r() * 4)]!();
  return group + man(X(118), 235, 1.62, 0);
}
const f1 = (n: number) => Math.round(n * 10) / 10;

/** A wide painted picture (2 : 1) of the unit in the country it comes from. */
export function unitCardSvg(u: UnitLike, width: number): string {
  const l = lookOf(u);
  const uid = `c${hashString(u.id).toString(36)}`;
  const p = new Pen(`${uid}s`);
  const style = SETTING_STYLE[l.setting];
  const r = rand(u);
  const a: Art = {
    p,
    c: {
      p,
      s: style,
      setting: l.setting,
      pic: { event: u.id, scene: 'army_march', setting: l.setting },
      r,
    },
    r: seeded(hashString(`${u.id}|land`)),
  };
  const land = scene(a, l.ground, Boolean(l.hull), Boolean(l.engine));
  const k = new Ink(uid, l.hull ? 0.42 : l.engine ? 0.6 : 0.72);
  // Half of the cards look the other way. Men on foot only change places (weapon hand stays).
  const flip = r() < 0.5;
  const turn = (x: string) => (flip ? `<g transform="translate(420 0) scale(-1 1)">${x}</g>` : x);
  const drawn = cardBody(k, l, r, land.water, flip);
  const body = l.hull || l.mount || l.elephant || l.engine ? turn(drawn) : drawn;
  const light = k.id();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="11 40 398 199" width="${f(width)}" height="${f(width / 2)}" role="img" aria-label="${esc(u.name)}"><defs>${p.defs.join('')}${k.defs.join('')}<radialGradient id="${light}" cx=".36" cy=".18" r=".95"><stop offset="0" stop-color="#fff4d0" stop-opacity=".22"/><stop offset=".45" stop-color="#fff4d0" stop-opacity="0"/><stop offset="1" stop-color="#1c0f06" stop-opacity=".4"/></radialGradient></defs>${turn(land.svg)}<g stroke="${INK}" stroke-width="${f(0.9 * k.ink)}" stroke-linejoin="round" stroke-linecap="round">${body}</g><path d="M11 40h398v199H11z" fill="url(#${light})"/></svg>`;
}

/**
 * The shape of a picture without its colours and ids: two units whose shapes are equal share a
 * design. Used by the test and the contact sheet.
 */
export function designOf(svg: string): string {
  return svg
    .replace(/aria-label="[^"]*"/, '')
    .replace(/<defs>.*?<\/defs>/, '')
    .replace(/#[0-9a-fA-F]{3,6}\b/g, '')
    .replace(/url\([^)]*\)/g, '')
    .replace(/ id="[^"]*"/g, '');
}
