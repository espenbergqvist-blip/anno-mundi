/**
 * Plain pictures of soldiers (owner, 28 December 2026): at most two bold things in each, and no two
 * soldiers alike. Every soldier's look is written in looks/; here the simplest design that
 * nobody else has is picked from it, in a fixed order, so a picture never changes from game to game.
 */
import { a, E, g, m, P, s } from '../icons/glyphs.ts';
import { AFRICA } from './looks/africa.ts';
import { AMERICAS } from './looks/americas.ts';
import { ASIA } from './looks/asia.ts';
import { EUROPE } from './looks/europe.ts';
import { WEST_ASIA } from './looks/westAsia.ts';
import { headName, headOf } from './heads.ts';
import { camelHead, elephant, ENGINES, horse, SHIPS, TACK_OF } from './mounts.ts';
import { DEVICE_OF, DEVICES, shield, SHIELD_OF, WEAPONS } from './soldierParts.ts';

export const LOOKS: Record<string, string> = {
  ...AFRICA,
  ...AMERICAS,
  ...ASIA,
  ...EUROPE,
  ...WEST_ASIA,
};

/** Kinds of weapon that look the same at this size. */
const WEAPON_OF: Record<string, string> = { bolt: 'heavybow' };
const CROSSBOW_OF: Record<string, string> = {
  steelbow: 'steelcross',
  woodbow: 'woodcross',
  bamboobow: 'bamboocross',
  shortbow: 'bamboocross',
};
/** Things too alike at the size of a card to count as different designs. */
const ALIKE: Record<string, string> = {
  shortspear: 'spear',
  longspear: 'spear',
  woodspear: 'spear',
  hooklance: 'spear',
  bamboo: 'spear',
  yari: 'spear',
  gonfanon: 'pennon',
  bare: 'light',
  tack: 'light',
  tassel: 'light',
  bells: 'light',
  felt: 'light',
  plume: 'light',
  chanfron: 'light',
  mail: 'scale',
  kufi: 'hair',
  ironcap: 'hair',
  band: 'hair',
  bactrian: 'camel',
};
const same = (x: string) => ALIKE[x] ?? x;
const at = (x: number, y: number, z: number, d: string, deg = 0) =>
  g(`translate(${x} ${y})${deg ? ` rotate(${deg})` : ''} scale(${z})`, d);
/** The same thing with an edge in the badge's colour, so it stands clear of what is behind it. */
const front = (d: string) =>
  `<g fill="var(--icon-ground,#333)" stroke="var(--icon-ground,#333)" stroke-width="2.2" stroke-linejoin="round">${d
    .replaceAll('var(--icon-accent,currentColor)', 'var(--icon-ground,#333)')
    .replaceAll('stroke="currentColor"', 'stroke="var(--icon-ground,#333)"')
    .replace(
      /stroke-width="([\d.]+)"/g,
      (_, w: string) => `stroke-width="${Number(w) + 2.2}"`,
    )}</g>${d}`;
const BOWS = /bow$|cross$|^yumi$|^bigreflex$|^cranequin$/;

const QUIVER =
  m(P(-3, -2.4, 3, -2.4, 2.2, 10, -2.2, 10)) +
  s('M-1.8 -3V-9M0 -3V-10M1.8 -3V-9', 1) +
  a(
    P(-2.8, -10.4, -0.8, -10.4, -1.8, -6.4),
    P(-1, -11.4, 1, -11.4, 0, -7.4),
    P(0.8, -10.4, 2.8, -10.4, 1.8, -6.4),
  );
const STONES = m(E(-3.4, 2, 2.2), E(1.4, 2, 2.2), E(-1, -1.8, 2.2));

type Design = readonly [name: string, draw: () => string];

/** The designs a soldier could have, simplest first. */
function designs(look: string): Design[] {
  const o = Object.fromEntries(look.split(' ').map((x) => x.split('=') as [string, string]));
  const w0 = (o['w'] ?? 'spear').split('.')[0]!;
  // A bow that shoots bolts is a crossbow.
  const w = WEAPON_OF[w0] ?? (o['o']?.startsWith('bolt') ? (CROSSBOW_OF[w0] ?? w0) : w0);
  if (!WEAPONS[w]) throw new Error(`no weapon ${w}`);
  const W = WEAPONS[w]!;
  const h = same(
    headName(
      (o['h'] ?? 'hair')
        .split('.')
        .map((x, i) => (i === 0 ? x : x.includes('+') ? x.slice(x.indexOf('+')) : ''))
        .join(''),
    ),
  );
  const hw = (o['h'] ?? 'hair')
    .split('.')
    .map((x, i) => (i === 0 ? x : x.includes('+') ? x.slice(x.indexOf('+')) : ''))
    .join('');
  const head = (x: number, y: number, z: number) => at(x, y, z, headOf(hw));
  const sp = o['s']?.split('.');
  const sh = sp ? (SHIELD_OF[sp[0]!] ?? sp[0]!) : undefined;
  const dev = sp?.[3] ? (DEVICE_OF[sp[3]] ?? sp[3]) : 'boss';
  const S = sh ? () => shield(sh, DEVICES[dev] ? dev : 'boss') : undefined;
  const bow = BOWS.test(w);
  const out: Design[] = [];
  if (o['k']) {
    // The ballista stands on the elephant's back; every other elephant shows its rider and weapon.
    if (w0 === 'bolt') out.push([`eleph/${w}`, () => elephant() + at(9, 3.6, 0.7, W)]);
    else
      out.push([
        `eleph/${w}/${h}`,
        () =>
          g('translate(3.4 7) scale(.78)', elephant()) +
          head(12.4, 5.6, 0.62) +
          at(3.6, 10.4, 0.92, W),
      ]);
    return out;
  }
  if (o['m']) {
    const [beast, , tack = '-'] = o['m'].split('.');
    const t = TACK_OF[tack] ?? tack;
    const camel = beast === 'camel' || beast === 'bactrian';
    const B = () => (camel ? camelHead(beast === 'bactrian') : horse(tack));
    const mount = same(camel ? beast : t);
    const big = () => at(0, 0, 1, g('translate(-1.4 3) scale(.88)', B()));
    out.push([
      `m/${mount}/${same(w)}`,
      () => big() + at(bow ? 19.4 : 20.4, 11, bow ? 0.8 : 0.94, W),
    ]);
    if (S) out.push([`m/${mount}/${sh}/${dev}`, () => big() + front(at(17.6, 14.8, 0.9, S()))]);
    out.push([`m/${mount}/head/${h}`, () => big() + front(head(18.4, 9.4, 0.76))]);
    if (S)
      out.push([
        `m/${same(w)}/${sh}/${dev}`,
        () => at(8.6, 13, 1.1, S()) + at(19.4, 11.6, 0.96, W),
      ]);
    out.push([
      `m/${mount}/${same(w)}/${h}`,
      () => big() + front(head(16.6, 9.4, 0.64)) + at(22.6, 11, 0.9, W),
    ]);
    return out;
  }
  if (S) {
    out.push([`f/${same(w)}/${sh}/${dev}`, () => at(8.6, 13, 1.12, S()) + at(19.4, 12, 1, W)]);
    out.push([`f/${h}/${sh}/${dev}`, () => head(8.4, 11.4, 1) + front(at(17.4, 15.6, 0.9, S()))]);
  } else if (bow) {
    out.push([`f/${same(w)}`, () => at(10, 12, 1, W)]);
  } else out.push([`f/${same(w)}`, () => at(12, 12, 1.04, W, 32)]);
  out.push([
    `f/${same(w)}/${h}`,
    () => head(7.8, 12, 1) + at(bow ? 17.6 : 19.4, 12, bow ? 0.86 : 1, W),
  ]);
  if (S)
    out.push([
      `f/${same(w)}/${h}/${sh}`,
      () => head(9, 9.6, 0.86) + front(at(8.6, 17.4, 0.6, S())) + at(19.4, 12, 1, W),
    ]);
  if (bow)
    out.push([`f/${same(w)}/quiver`, () => at(5.6, 13, 0.92, QUIVER) + at(15.6, 12, 0.94, W)]);
  if (bow) out.push([`f/${h}/quiver`, () => head(8, 12, 1) + at(18.6, 13, 0.96, QUIVER)]);
  if (!S && !bow) {
    out.push([`f/${same(w)}/crossed`, () => at(12, 12, 1, W, 38) + front(at(12, 12, 1, W, -38))]);
    out.push([`f/${same(w)}/pair`, () => at(7.6, 12, 1, W) + at(16.4, 12, 1, W)]);
  }
  if (w === 'sling') {
    out.push([`f/${same(w)}/stones`, () => at(10, 9.6, 0.9, W) + at(17.4, 18.6, 1, STONES)]);
    out.push([`f/${h}/stones`, () => head(8, 12, 1) + at(18.6, 17.4, 1.1, STONES)]);
  }
  return out;
}

let made: Map<string, string> | null = null;
/** The name of the design each soldier got, and those left without one of their own (none). */
export const chosen = new Map<string, string>();
export const shared: string[] = [];

/** Draws them all once, the first time a soldier is shown (a few thousandths of a second). */
function drawAll(): Map<string, string> {
  const out = new Map<string, string>();
  for (const [id, d] of [...Object.entries(SHIPS), ...Object.entries(ENGINES)]) {
    out.set(id, d);
    chosen.set(id, id);
  }
  const taken = new Set<string>();
  const todo = Object.keys(LOOKS)
    .sort()
    .map((id) => ({ id, d: designs(LOOKS[id]!) }));
  // Those with the fewest free choices left go first, so nobody is left without one.
  while (todo.length) {
    let best = 0;
    let n = Infinity;
    for (let i = 0; i < todo.length; i++) {
      const free = todo[i]!.d.filter(([name]) => !taken.has(name)).length;
      if (free < n) [best, n] = [i, free];
    }
    const { id, d } = todo.splice(best, 1)[0]!;
    const pick = d.find(([name]) => !taken.has(name));
    if (!pick) shared.push(id);
    const [name, draw] = pick ?? d[0]!;
    taken.add(name);
    chosen.set(id, name);
    out.set(id, draw());
  }
  return out;
}
/** The plain picture of a soldier, or undefined for one nobody has described yet. */
export const soldierPicture = (id: string): string | undefined => (made ??= drawAll()).get(id);
