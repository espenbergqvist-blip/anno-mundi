/**
 * What a unit looks like (Phase 19, W13). Each unit has one line in looks/*.ts, in a short
 * language: `h=` headgear, `b=` dress or armour, `s=` shield, `w=` weapon, `o=` thing in the other
 * hand, `f=` face and hair, `x=` things worn, `m=` mount, `k=` elephant, `v=`/`sail=`/`t=` ship,
 * `e=` engine, `g=` the ground on the card, `p=` a skin tone other than the home region's. After a
 * name come its colours and its device, with dots: `s=kite.red.white.cross`. A unit without a line
 * gets a look from its tags and culture. Every choice is a broad simplification from model
 * knowledge [U].
 */
import { hashString, pickOf, seeded } from '../portraits/color.ts';
import { SETTING_STYLE, type ArtSetting } from '../illustrations/settings.ts';
import { BACK, BODIES, FRONT } from './bodies.ts';
import { ENGINES, FIT_NAMES, HOWDAH, HULL_NAMES, SAIL_NAMES } from './craft.ts';
import { HEADS, HEAD_ADD } from './heads.ts';
import { PIGMENT } from './ink.ts';
import { COATS, SADDLE } from './mounts.ts';
import { EMBLEMS, SHIELDS } from './shields.ts';
import { WEAPONS } from './weapons.ts';
import { AFRICA } from './looks/africa.ts';
import { AMERICAS } from './looks/americas.ts';
import { ASIA } from './looks/asia.ts';
import { EUROPE } from './looks/europe.ts';
import { WEST_ASIA } from './looks/westAsia.ts';

export interface UnitLike {
  id: string;
  name: string;
  tags: readonly string[];
  culture: string;
  armour?: number;
}

export interface Part {
  name: string;
  a?: string | undefined;
  b?: string | undefined;
  em: string;
}
export interface Look {
  head: Part;
  headAdds: Part[];
  body: Part;
  shield?: Part | undefined;
  weapon?: Part | undefined;
  other?: Part | undefined;
  marks: string[];
  worn: Part[];
  mount?:
    { kind: string; coat: string; gear: string; a: string; b: string; em: string } | undefined;
  elephant?: { kit: string; a: string; b: string; top: string } | undefined;
  hull?: Part | undefined;
  sail?: Part | undefined;
  fit: string[];
  fitA: string;
  fitB: string;
  engine?: Part | undefined;
  ground: string[];
  setting: ArtSetting;
  skin: readonly string[];
  hair: readonly string[];
  paint: string;
}

const LINES: Record<string, string> = { ...EUROPE, ...WEST_ASIA, ...AFRICA, ...ASIA, ...AMERICAS };

/** The home region of each culture and culture group: its landscape, faces and buildings. */
const HOME: Record<string, ArtSetting> = {
  latin_west: 'latin',
  english: 'latin',
  frankish: 'latin',
  german: 'latin',
  italian: 'latin',
  brythonic: 'latin',
  gaelic: 'norse',
  iberian: 'iberia',
  norse_gaelic: 'norse',
  norse: 'norse',
  finnic: 'norse',
  baltic: 'slavic',
  slavic_carpathian: 'slavic',
  west_slavic: 'slavic',
  east_slavic: 'slavic',
  south_slavic: 'slavic',
  magyar: 'slavic',
  byzantine_caucasus: 'byzantine',
  greek: 'byzantine',
  caucasian: 'caucasus',
  arab_andalusi: 'islamic_west',
  andalusi: 'islamic_west',
  berber: 'islamic_west',
  arab: 'egypt',
  persianate_turkic: 'persia',
  persian: 'persia',
  turko_persian: 'persia',
  kurdish: 'persia',
  steppe: 'steppe',
  turkic_steppe: 'steppe',
  mongolic: 'steppe',
  tibetan: 'east_asia',
  nile_horn: 'nubia',
  nubian: 'nubia',
  ethiopian: 'nubia',
  sahelian: 'sahel',
  mande: 'sahel',
  songhai: 'sahel',
  central_sudanic: 'sahel',
  yoruba: 'sahel',
  swahili_southern: 'sahel',
  swahili: 'sahel',
  southern_bantu: 'sahel',
  south_asia: 'south_asia',
  north_indian: 'south_asia',
  dravidian: 'south_asia',
  east_asia: 'east_asia',
  chinese: 'east_asia',
  korean: 'korea',
  japanese: 'japan',
  vietic: 'vietnam',
  southeast_asia: 'khmer',
  mainland_sea: 'khmer',
  malay_javanese: 'malay',
  mesoamerica: 'mesoamerica',
  maya: 'mesoamerica',
  central_mexican: 'mesoamerica',
  caribbean_amazonian: 'mesoamerica',
  andes: 'andes',
  americas_oceania: 'polynesia',
  polynesian: 'polynesia',
  north_american: 'polynesia',
};

const DARK_HAIR = ['#2a1e18', '#1e1614', '#33241a'];
const HAIR: Partial<Record<ArtSetting, readonly string[]>> = {
  latin: ['#5a3a22', '#3a2618', '#8a5a2e', '#6e4a2c'],
  norse: ['#8a5a2e', '#6e4a2c', '#a8743a', '#5a3a22'],
  slavic: ['#8a6236', '#5a3a22', '#3a2618', '#a88048'],
  iberia: ['#3a2618', '#2a1e18', '#5a3a22'],
};
const HAIR_MARK: Record<string, string> = {
  blond: '#c89a4e',
  redhair: '#a8552a',
  black: '#1e1614',
  grey: '#9a948a',
};
const SKIN_OF: Record<string, ArtSetting> = {
  fair: 'latin',
  dark: 'sahel',
  indian: 'south_asia',
  andean: 'andes',
};
const FACE_MARKS = [
  'beard,longbeard,goatee,moustache,droop,stubble,clean,long,braids,curls,bald,lock,paint',
  'stripe,brow,ink,blond,redhair,black,grey',
]
  .join(',')
  .split(',');

const part = (s: string): Part => {
  const [name = '', a, b, em = ''] = s.split('.');
  return { name, a: hue(a), b: hue(b), em };
};
const hue = (c: string | undefined): string | undefined =>
  c === undefined || c === '-' ? undefined : (PIGMENT[c] ?? c);

export const homeOf = (culture: string): ArtSetting => HOME[culture] ?? 'latin';

/** A look for a unit that has no line of its own yet: from its tags, home region and id. */
function guess(u: UnitLike): string {
  const s = homeOf(u.culture);
  const r = seeded(hashString(`${u.id}|look`));
  const has = (t: string) => u.tags.includes(t);
  const p = (...xs: string[]) => pickOf(r, xs);
  const heavy = has('heavy') || has('elite') || (u.armour ?? 0) >= 8;
  const west = s === 'latin' || s === 'iberia' || s === 'norse' || s === 'slavic';
  const east = s === 'east_asia' || s === 'korea' || s === 'japan' || s === 'vietnam';
  const africa = s === 'sahel' || s === 'nubia';
  const america = s === 'mesoamerica' || s === 'andes' || s === 'polynesia';
  const hot = s === 'south_asia' || s === 'khmer' || s === 'malay';
  const head = west
    ? heavy
      ? p('nasal+av', 'bascinet', 'spangen', 'kettle')
      : p('hood', 'cap', 'ironcap', 'feltcap')
    : east
      ? heavy
        ? p('cnhelm', 'krhelm', 'lamneck')
        : p('wrapknot', 'redtassel', 'nonla')
      : africa
        ? heavy
          ? p('quilthelm', 'plumehelm')
          : p('kufi', 'turban', 'band')
        : america
          ? heavy
            ? p('feathertall', 'temilotl', 'lunate')
            : p('band', 'feathers2', 'featherside')
          : hot
            ? heavy
              ? p('indhelm', 'khmercrown')
              : p('topknot', 'khmerbun', 'pagri')
            : s === 'steppe'
              ? heavy
                ? 'steppehelm'
                : p('kalpak', 'furcap', 'mongolhat')
              : heavy
                ? p('turbanhelm', 'shishak', 'kulahhelm')
                : p('turban', 'kulah', 'tailturban');
  const c = p('red', 'blue', 'green', 'ochre', 'teal', 'crimson');
  const body = west
    ? heavy
      ? `mail.-.${c}`
      : `tunic.${c}`
    : east
      ? heavy
        ? `cnlam.steel.${c}`
        : `cncoat.${c}`
      : africa
        ? heavy
          ? `quiltsahel.${c}`
          : `boubou.white.${c}`
        : america
          ? heavy
            ? `ichca.white.${c}`
            : `cape.white.${c}`
          : hot
            ? heavy
              ? `scale.gold.${c}`
              : `dhoti.white.${c}`
            : heavy
              ? `lamellar.steel.${c}`
              : `qaba.${c}.gold`;
  const w = has('missile')
    ? p('selfbow', 'hornbow') + ' o=arrow'
    : has('spear')
      ? p('spear', 'leafspear')
      : p('sword', 'axe');
  const sh = has('missile')
    ? ''
    : ` s=${p('round', 'oval', 'dhal')}.${c}.white.${p('star8', 'rings', 'sun')}`;
  let line = `h=${head} b=${body} w=${w}${sh}`;
  if (has('naval'))
    line = `v=${p('longship', 'dhow', 'galley')} sail=${p('square', 'lateen')}.white.${c} t=oars h=${head}`;
  else if (has('siege')) line += ' e=treb';
  else if (has('elephant')) line += ` k=cloth.${c}.gold.tower`;
  else if (has('camel')) line += ` m=camel.-.-.${c}.white`;
  else if (has('cavalry'))
    line += ` m=horse.${p('bay', 'grey', 'black', 'chestnut')}.tack.${c}.gold`;
  return line;
}

const cache = new Map<string, Look>();

export function lookOf(u: UnitLike): Look {
  const line = LINES[u.id] ?? guess(u);
  const key = `${line}|${u.culture}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const v = new Map<string, string>();
  for (const t of line.split(' ')) {
    const i = t.indexOf('=');
    v.set(t.slice(0, i), t.slice(i + 1));
  }
  const one = (n: string) => (v.has(n) ? part(v.get(n)!) : undefined);
  const list = (n: string) => (v.get(n) ?? '').split(',').filter(Boolean);
  const [h0 = 'hair', ...adds] = (v.get('h') ?? 'hair').split('+');
  const setting = homeOf(u.culture);
  const m = v.get('m')?.split('.');
  const e = v.get('k')?.split('.');
  const tc = v.get('tc')?.split('.');
  const faceMarks = list('f');
  const hairMark = faceMarks.find((x) => HAIR_MARK[x]);
  const paint = faceMarks.find((x) => x.startsWith('paint.'));
  const look: Look = {
    head: part(h0),
    headAdds: adds.map(part),
    body: one('b') ?? part('tunic'),
    shield: one('s'),
    weapon: one('w'),
    other: one('o'),
    marks: faceMarks.map((x) => x.split('.')[0]!),
    worn: list('x').map((x) => {
      // Worn things have one colour, then the device: `badge.gold.raven`.
      const [name = '', a, em = ''] = x.split('.');
      return { name, a: hue(a), em };
    }),
    mount: m && {
      kind: m[0]!,
      coat: m[1] === '-' ? 'bay' : (m[1] ?? 'bay'),
      gear: m[2] === '-' ? 'tack' : (m[2] ?? 'tack'),
      a: hue(m[3]) ?? PIGMENT.red!,
      b: hue(m[4]) ?? PIGMENT.gold!,
      em: m[5] ?? '',
    },
    elephant: e && {
      kit: e[0]!,
      a: hue(e[1]) ?? PIGMENT.red!,
      b: hue(e[2]) ?? PIGMENT.gold!,
      top: e[3] ?? 'rail',
    },
    hull: one('v'),
    sail: one('sail'),
    fit: list('t'),
    fitA: hue(tc?.[0]) ?? PIGMENT.red!,
    fitB: hue(tc?.[1]) ?? PIGMENT.ochre!,
    engine: one('e'),
    ground: list('g'),
    setting,
    skin: SETTING_STYLE[SKIN_OF[v.get('p') ?? ''] ?? setting].skin,
    hair: hairMark ? [HAIR_MARK[hairMark]!] : (HAIR[setting] ?? DARK_HAIR),
    paint: hue(paint?.split('.')[1]) ?? PIGMENT.red!,
  };
  cache.set(key, look);
  return look;
}

/** Everything in a unit's line that this file set does not know (for the test). */
export function lookProblems(u: UnitLike): string[] {
  const l = lookOf(u);
  const bad: string[] = [];
  const need = (kind: string, name: string | undefined, known: readonly string[]) => {
    if (name !== undefined && !known.includes(name)) bad.push(`${u.id}: ${kind} ${name}`);
  };
  const colour = (kind: string, ...cs: (string | undefined)[]) => {
    for (const c of cs)
      if (c !== undefined && !/^#[0-9a-f]{6}$/.test(c)) bad.push(`${u.id}: ${kind} colour ${c}`);
  };
  const em = (e: string) => {
    if (e) need('device', e, EMBLEMS);
  };
  if (!LINES[u.id]) bad.push(`${u.id}: no line`);
  need('headgear', l.head.name, Object.keys(HEADS));
  for (const a of l.headAdds) need('headgear part', a.name, Object.keys(HEAD_ADD));
  need('dress', l.body.name, Object.keys(BODIES));
  need('shield', l.shield?.name, Object.keys(SHIELDS));
  need('weapon', l.weapon?.name, Object.keys(WEAPONS));
  need('other hand', l.other?.name, Object.keys(WEAPONS));
  need('mount', l.mount?.kind, Object.keys(SADDLE));
  need('coat', l.mount?.coat, Object.keys(COATS));
  need('hull', l.hull?.name, HULL_NAMES);
  need('sail', l.sail?.name, SAIL_NAMES);
  need('engine', l.engine?.name, Object.keys(ENGINES));
  need('howdah', l.elephant?.top, Object.keys(HOWDAH));
  for (const x of l.fit) need('fitting', x, FIT_NAMES);
  for (const x of l.marks) need('face', x, FACE_MARKS);
  for (const x of l.worn) {
    need('worn', x.name, [...Object.keys(BACK), ...Object.keys(FRONT)]);
    em(x.em);
    colour('worn', x.a);
  }
  for (const p of [
    l.head,
    ...l.headAdds,
    l.body,
    l.shield,
    l.weapon,
    l.other,
    l.hull,
    l.sail,
    l.engine,
  ])
    if (p) {
      em(p.em);
      colour(p.name, p.a, p.b);
    }
  if (l.mount) em(l.mount.em);
  if (l.mount) colour('mount', l.mount.a, l.mount.b);
  colour('fitting', l.fitA, l.fitB, l.paint);
  return bad;
}
