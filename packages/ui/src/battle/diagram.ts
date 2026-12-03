/**
 * Phase 13b (brief v3 Pillar D.2): the tactical diagram of a battle page, laid out frame by frame
 * from the battle record only (never re-simulated). Frame 0 is the two lines before the battle;
 * frame r is the state after round r. Each side is drawn as blocks, one per kind of troops, whose
 * width follows the men still standing. The men shown follow the record's `strength` series: a
 * side's losses so far are its final losses times the share of its strength lost by that round,
 * spread over the kinds of troops in proportion to what each finally lost, so the last frame shows
 * exactly the survivors in the record.
 */
import { unitKind } from '../UnitIcon.tsx';
import type { BattleReportView } from '../views.ts';

export type BlockKind = 'horse' | 'foot' | 'missile' | 'beasts' | 'engines';
export type Side = 'attacker' | 'defender';

export interface DiagramGroup {
  kind: BlockKind;
  men: number;
  lost: number;
}

export interface DiagramBlock {
  /** Stable key per side and kind (horse is split into two flanks). */
  key: string;
  kind: BlockKind;
  /** Men standing in this block at this frame, and at the start. */
  men: number;
  start: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DiagramEvent {
  kind: string;
  side: Side;
  round: number;
  caption: string;
}

export interface DiagramFrame {
  /** 0 before the battle, then the round just fought. */
  round: number;
  attacker: DiagramBlock[];
  defender: DiagramBlock[];
  /** Men standing per side at this frame. */
  men: { attacker: number; defender: number };
  /** Events of this round (shown as markers on this frame). */
  events: DiagramEvent[];
  /** On the last frame: the side that broke or withdrew, drawn falling back. */
  fleeing: Side | null;
}

export const DIAGRAM_W = 600;
export const DIAGRAM_H = 320;
const LINE_W = 440;
const GAP = 6;

/** Where each line stands, by the kind of battle: before contact and in contact (y of block tops). */
export function lineYs(kind: BattleReportView['kind']): {
  attacker: [number, number];
  defender: [number, number];
  walls: number | null;
} {
  switch (kind) {
    case 'assault':
      // The defenders hold the walls; the attackers come up to them.
      return { attacker: [236, 122], defender: [72, 72], walls: 100 };
    case 'sally':
      // The garrison comes out of the gate below; the besiegers' lines are above.
      return { attacker: [278, 176], defender: [86, 132], walls: 262 };
    case 'relief':
      return { attacker: [236, 176], defender: [96, 132], walls: null };
    default:
      return { attacker: [236, 176], defender: [72, 132], walls: null };
  }
}

const ORDER: BlockKind[] = ['horse', 'foot', 'beasts', 'missile', 'engines'];

function kindOf(tags: readonly string[] | undefined): BlockKind {
  switch (unitKind(tags ?? [])) {
    case 'heavyCavalry':
    case 'lightCavalry':
    case 'horseArcher':
    case 'camel':
    case 'guard':
      return 'horse';
    case 'elephant':
      return 'beasts';
    case 'archer':
    case 'skirmisher':
      return 'missile';
    case 'siege':
    case 'naval':
      return 'engines';
    default:
      return 'foot';
  }
}

/** A side's units gathered into kinds of troops, in a fixed order. */
export function sideGroups(units: BattleReportView['attacker']['units']): DiagramGroup[] {
  const by = new Map<BlockKind, DiagramGroup>();
  for (const u of units) {
    const k = kindOf(u.tags);
    const g = by.get(k) ?? { kind: k, men: 0, lost: 0 };
    g.men += u.men;
    g.lost += u.lost;
    by.set(k, g);
  }
  return ORDER.filter((k) => by.has(k)).map((k) => by.get(k)!);
}

/**
 * Men standing per group at each frame, following a side's strength series. `series` holds the
 * side's strength from round 0; when it is missing the battle shows only the start and the end.
 */
export function menByFrame(groups: readonly DiagramGroup[], series: readonly number[]): number[][] {
  const pts = series.length >= 2 ? series : [1, 0];
  const s0 = pts[0]!;
  const sEnd = pts[pts.length - 1]!;
  const lostTotal = groups.reduce((n, g) => n + g.lost, 0);
  return pts.map((s, r) => {
    // The share of the final losses suffered by this frame.
    let frac: number;
    if (r === 0) frac = 0;
    else if (r === pts.length - 1) frac = 1;
    else if (s0 > sEnd) frac = Math.min(1, Math.max(0, (s0 - s) / (s0 - sEnd)));
    else frac = r / (pts.length - 1);
    return groups.map((g) => {
      const lost = lostTotal > 0 ? Math.round(g.lost * frac) : 0;
      return Math.max(0, g.men - lost);
    });
  });
}

/** Blocks of one side at one frame: horse on both flanks, foot and beasts in the centre, archers in front, engines behind. */
function layoutSide(
  groups: readonly DiagramGroup[],
  men: readonly number[],
  pxPerMan: number,
  y: number,
  facing: 1 | -1,
  side: Side,
): DiagramBlock[] {
  const width = (n: number, start: number) => (start <= 0 ? 0 : Math.max(5, n * pxPerMan));
  const get = (k: BlockKind) => {
    const i = groups.findIndex((g) => g.kind === k);
    return i < 0 ? null : { g: groups[i]!, men: men[i]! };
  };
  const main: { key: string; kind: BlockKind; men: number; start: number; h: number }[] = [];
  const horse = get('horse');
  const foot = get('foot');
  const beasts = get('beasts');
  if (horse) {
    const left = Math.ceil(horse.men / 2);
    main.push({
      key: 'horseL',
      kind: 'horse',
      men: left,
      start: Math.ceil(horse.g.men / 2),
      h: 13,
    });
  }
  if (foot) main.push({ key: 'foot', kind: 'foot', men: foot.men, start: foot.g.men, h: 18 });
  if (beasts)
    main.push({ key: 'beasts', kind: 'beasts', men: beasts.men, start: beasts.g.men, h: 20 });
  if (horse)
    main.push({
      key: 'horseR',
      kind: 'horse',
      men: horse.men - Math.ceil(horse.men / 2),
      start: horse.g.men - Math.ceil(horse.g.men / 2),
      h: 13,
    });
  const out: DiagramBlock[] = [];
  const row = (items: typeof main, yy: number) => {
    const ws = items.map((b) => width(b.men, b.start));
    const total = ws.reduce((a, b) => a + b, 0) + GAP * Math.max(0, items.length - 1);
    let x = DIAGRAM_W / 2 - total / 2;
    items.forEach((b, i) => {
      out.push({
        key: `${side}-${b.key}`,
        kind: b.kind,
        men: b.men,
        start: b.start,
        x,
        y: yy + (18 - b.h) / 2,
        w: ws[i]!,
        h: b.h,
      });
      x += ws[i]! + GAP;
    });
  };
  row(main, y);
  // Archers stand a little ahead of the line, engines behind it.
  const missile = get('missile');
  if (missile)
    row(
      [{ key: 'missile', kind: 'missile', men: missile.men, start: missile.g.men, h: 9 }],
      y + facing * -13,
    );
  const engines = get('engines');
  if (engines)
    row(
      [{ key: 'engines', kind: 'engines', men: engines.men, start: engines.g.men, h: 10 }],
      y + facing * 24,
    );
  return out;
}

/** Every frame of the diagram, from the report alone. */
export function battleFrames(r: BattleReportView): DiagramFrame[] {
  const groups = { attacker: sideGroups(r.attacker.units), defender: sideGroups(r.defender.units) };
  const men = {
    attacker: menByFrame(
      groups.attacker,
      r.strength.map((s) => s.attacker),
    ),
    defender: menByFrame(
      groups.defender,
      r.strength.map((s) => s.defender),
    ),
  };
  const frames = men.attacker.length;
  const rounds = r.rounds ?? Math.max(1, frames - 1);
  const startTotal = (g: DiagramGroup[]) =>
    g.filter((x) => x.kind !== 'missile' && x.kind !== 'engines').reduce((n, x) => n + x.men, 0) ||
    g.reduce((n, x) => n + x.men, 0);
  const biggest = Math.max(1, startTotal(groups.attacker), startTotal(groups.defender));
  const pxPerMan = LINE_W / biggest;
  const ys = lineYs(r.kind);
  const winner = r.winnerSide;
  const loser: Side = winner === 'attacker' ? 'defender' : 'attacker';
  const fled =
    r.decisive !== false ||
    r.outcome === 'retreat' ||
    r.outcome === 'destroyed' ||
    r.outcome === 'captured-settlement';
  const out: DiagramFrame[] = [];
  for (let f = 0; f < frames; f++) {
    // The round this frame shows: the strength series has one entry per round fought.
    const last = f === frames - 1;
    const round = f === 0 ? 0 : last ? rounds : f;
    const prevRound = f === 0 ? 0 : f - 1;
    const fleeing = last && fled ? loser : null;
    const at = (side: Side) => {
      const [far, near] = ys[side];
      let y = f === 0 ? far : near;
      const away = side === 'attacker' ? 1 : -1;
      if (fleeing === side && !(r.kind === 'assault' && side === 'defender')) y += away * 30;
      if (last && fled && side === winner && !(r.kind === 'assault' && side === 'defender'))
        y -= away * 10;
      return y;
    };
    out.push({
      round,
      attacker: layoutSide(
        groups.attacker,
        men.attacker[f]!,
        pxPerMan,
        at('attacker'),
        1,
        'attacker',
      ),
      defender: layoutSide(
        groups.defender,
        men.defender[f]!,
        pxPerMan,
        at('defender'),
        -1,
        'defender',
      ),
      men: {
        attacker: men.attacker[f]!.reduce((a, b) => a + b, 0),
        defender: men.defender[f]!.reduce((a, b) => a + b, 0),
      },
      events: (r.events ?? []).filter(
        (e) => f > 0 && e.round > prevRound && (last ? true : e.round <= round),
      ),
      fleeing,
    });
  }
  return out;
}

/** A small integer hash for scenery positions (display only). */
export function sceneRand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
