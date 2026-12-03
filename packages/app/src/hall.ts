/**
 * The Hall of Chronicles (Phase 16b; Build Prompt v3, Pillar F item 7; owner decision: every game
 * that ends enters by itself, and "Place in the Hall" adds an unfinished one at any time). An
 * entry keeps the realm's story: the exported Chronicle, a small picture of the world with the
 * realm's towns, and the main numbers. Kept in this browser; display only.
 */
import type { HallEntry } from './saves.ts';

/** What the worker reports about a realm for its Hall entry. */
export interface HallFacts {
  realm: string;
  realmName: string;
  scenario: string;
  seed: number;
  difficulty: string;
  startYear: number;
  year: number;
  turn: number;
  towns: number;
  treasury: number;
  ambitionsDone: number;
}

export interface HallOutcome {
  kind: 'victory' | 'defeat' | 'ended';
  faction: string | null;
  ranking: { faction: string; score: number }[];
}

/** One entry per game and realm, so placing a game again updates its entry. */
export const hallId = (f: Pick<HallFacts, 'scenario' | 'seed' | 'realm'>) =>
  `${f.scenario}-${f.seed}-${f.realm}`;

/** The realm's outcome: its own victory or defeat, or the campaign's end, or still going. */
export function hallOutcome(realm: string, o: HallOutcome | null): HallEntry['outcome'] {
  if (!o) return 'unfinished';
  if (o.kind === 'victory') return o.faction === realm ? 'victory' : 'ended';
  if (o.kind === 'defeat') return o.faction === realm ? 'defeat' : 'ended';
  return 'ended';
}

export function hallEntry(
  f: HallFacts,
  outcome: HallOutcome | null,
  picture: string,
  chronicleHtml: string,
  now: string,
): HallEntry {
  const place = outcome ? outcome.ranking.findIndex((r) => r.faction === f.realm) : -1;
  return {
    id: hallId(f),
    realm: f.realm,
    realmName: f.realmName,
    outcome: hallOutcome(f.realm, outcome),
    difficulty: f.difficulty,
    scenario: f.scenario,
    seed: f.seed,
    startYear: f.startYear,
    endYear: f.year,
    turns: f.turn,
    towns: f.towns,
    treasury: f.treasury,
    ambitionsDone: f.ambitionsDone,
    rank: place >= 0 ? place + 1 : null,
    score: place >= 0 ? outcome!.ranking[place]!.score : null,
    picture,
    chronicleHtml,
    placedAt: now,
  };
}

/** True when this turn brought the campaign's outcome (it was not there before). */
export const outcomeArrived = (before: unknown, after: unknown) => !before && !!after;

/** Size of the Hall picture (px): the world is twice as wide as it is tall. */
export const HALL_PICTURE = { width: 360, height: 180 } as const;

/**
 * The part of the world the Hall picture shows (in tiles): the realm's towns with a margin, at
 * least a quarter of the world wide, twice as wide as tall, inside the map.
 */
export function hallView(
  towns: readonly (readonly [number, number])[],
  cols: number,
  rows: number,
): { col: number; row: number; w: number; h: number } {
  if (!towns.length) return { col: 0, row: 0, w: cols, h: rows };
  let c0 = Infinity;
  let c1 = -Infinity;
  let r0 = Infinity;
  let r1 = -Infinity;
  for (const [c, r] of towns) {
    c0 = Math.min(c0, c);
    c1 = Math.max(c1, c);
    r0 = Math.min(r0, r);
    r1 = Math.max(r1, r);
  }
  const aspect = HALL_PICTURE.width / HALL_PICTURE.height;
  let w = Math.max((c1 - c0 + 1) * 1.4, (r1 - r0 + 1) * 1.4 * aspect, cols / 4);
  w = Math.min(w, cols);
  const h = Math.min(w / aspect, rows);
  w = h * aspect;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const col = clamp((c0 + c1 + 1) / 2 - w / 2, 0, cols - w);
  const row = clamp((r0 + r1 + 1) / 2 - h / 2, 0, rows - h);
  return { col, row, w, h };
}

/**
 * Draws the Hall picture: the minimap's world with the realm's towns marked in its colour.
 * `towns` are tile positions; `cols` × `rows` is the map size. Returns a JPEG data URL, or '' if
 * the browser cannot draw it.
 */
export function drawHallPicture(
  minimap: HTMLCanvasElement | null,
  towns: readonly (readonly [number, number])[],
  cols: number,
  rows: number,
  colour: string,
): string {
  try {
    const c = document.createElement('canvas');
    c.width = HALL_PICTURE.width;
    c.height = HALL_PICTURE.height;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#20324a';
    ctx.fillRect(0, 0, c.width, c.height);
    const v = hallView(towns, cols, rows);
    if (minimap && minimap.width > 0) {
      const sx = minimap.width / cols;
      const sy = minimap.height / rows;
      ctx.drawImage(minimap, v.col * sx, v.row * sy, v.w * sx, v.h * sy, 0, 0, c.width, c.height);
    }
    // Darken the world a little so the realm stands out.
    ctx.fillStyle = 'rgba(10, 8, 6, 0.3)';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = colour;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 1;
    const r = Math.max(2.5, Math.min(5, (c.width / v.w) * 0.9));
    for (const [col, row] of towns) {
      const x = ((col + 0.5 - v.col) / v.w) * c.width;
      const y = ((row + 0.5 - v.row) / v.h) * c.height;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    }
    return c.toDataURL('image/jpeg', 0.82);
  } catch {
    return '';
  }
}
