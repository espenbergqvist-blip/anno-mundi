/**
 * Phase 19 (Wonders of the World): what the player sees of the monuments, in the town window and
 * in the Wonders window. Only what they may know: a town out of sight tells no news.
 */
import {
  checkMonument,
  dateOfTurn,
  effectRests,
  knownOwners,
  monumentCost,
  monumentEffects,
  monumentFromYear,
  monumentReach,
  monumentUpkeepYear,
  rankIndex,
  type GameEvent,
  type GameState,
  type Monument,
  type World,
} from '@anno/sim';
import type { WonderEffectView, WonderNews, WonderState, WonderView } from '@anno/ui';
import { factionColor } from './colors.ts';
import { factionById, religionById, settlementById } from './staticData.ts';
import { knowsTown, seenBy } from './workerVis.ts';

const nameOf = (id: string): string => settlementById.get(id)?.name ?? id;

function holderView(id: string): WonderView['holder'] {
  const f = factionById.get(id);
  return f ? { id, name: f.name, color: factionColor(id) } : null;
}

/** Why the holder can't order the work now, in words the window translates. */
function whyNot(
  world: World,
  m: Monument,
  reason: string,
): { key: string; params: Record<string, string | number> } {
  const params: Record<string, string | number> = {};
  if (reason === 'year') params['year'] = monumentFromYear(world, m) ?? 0;
  if (reason === 'tech')
    params['tech'] = world.technologies[m.requiresTech ?? '']?.name ?? m.requiresTech ?? '';
  if (reason === 'fit')
    params['faiths'] = m.faiths.map((f) => religionById.get(f)?.name ?? f).join(', ');
  return { key: `wonder.why.${reason}`, params };
}

function effectsAt(world: World, s: GameState, m: Monument, stage: number): WonderEffectView[] {
  const held = s.settlements[m.settlement]?.owner !== 'independent';
  return monumentEffects(world, m, stage).map((e) => ({
    kind: e.kind,
    home: e.home,
    far: e.far,
    main: e.main,
    rests: held && effectRests(world, s, m, e.kind),
  }));
}

/** What a wonder of `me` needs next; null while work goes on, once it is whole, and for others. */
function nextStep(world: World, s: GameState, m: Monument, me: string): WonderView['next'] {
  const st = s.settlements[m.settlement];
  if (!st || st.owner !== me || st.monument?.works?.by === me) return null;
  const damaged = st.monument?.damaged === true;
  if (st.monument?.stage === 3 && !damaged) return null;
  const action = damaged ? 'repair' : 'build';
  const c = checkMonument(world, s, m.settlement, action);
  const rich = (s.factions[me]?.treasury ?? 0) >= c.cost;
  return {
    action,
    stage: c.stage,
    cost: c.cost,
    credit: c.ok ? c.credit : 0,
    turns: c.ok ? c.turns : 0,
    ok: c.ok && rich,
    why: !c.ok ? whyNot(world, m, c.reason) : rich ? null : { key: 'wonder.why.coin', params: {} },
  };
}

function view(
  world: World,
  s: GameState,
  m: Monument,
  me: string | null,
  owner: string,
  inSight: boolean,
): WonderView {
  const st = s.settlements[m.settlement]!;
  const mine = !!me && st.owner === me;
  const works = inSight ? st.monument?.works : undefined;
  const working = !!works && works.by === st.owner;
  const stage = inSight ? (st.monument?.stage ?? 0) : null;
  const damaged = inSight && st.monument?.damaged === true;
  const next = mine ? nextStep(world, s, m, st.owner) : null;
  let state: WonderState;
  if (!inSight) state = 'unknown';
  else if (damaged && !working) state = 'damaged';
  else if (working) state = 'working';
  else if (stage === 3) state = 'finished';
  else if (!mine) state = 'other';
  else state = next?.ok ? 'ready' : 'waiting';
  return {
    id: m.id,
    name: m.name,
    localName: m.localName && m.localName.name !== m.name ? m.localName.name : null,
    lang: m.localName?.lang ?? null,
    region: m.region,
    rank: m.rank,
    town: m.settlement,
    townName: nameOf(m.settlement),
    builder: m.builder,
    begun: m.begun,
    finished: m.finished,
    approx: m.datesApprox,
    history: m.history,
    why: m.why,
    state,
    stage,
    damaged,
    standing: m.standing,
    holder: holderView(owner),
    mine,
    works:
      works && working
        ? {
            kind: works.kind,
            left: works.turnsLeft,
            total: works.total,
            halted: !!st.siege || st.rioting,
            undo: mine && works.since === s.meta.turn,
          }
        : null,
    next,
    cost: monumentCost(world, m),
    upkeep: world.monumentRules?.upkeep[rankIndex(m.rank)] ?? 0,
    effects: effectsAt(world, s, m, 3),
    now: stage && !damaged ? effectsAt(world, s, m, stage) : [],
    reaches: inSight ? monumentReach(world, s.settlements, m).length : 0,
  };
}

/** The monument of one town, or null where there is none. */
export function townWonder(
  world: World,
  s: GameState,
  settlementId: string,
  me: string | null,
): WonderView | null {
  const m = world.monumentAt[settlementId];
  const st = s.settlements[settlementId];
  if (!m || !st || (me && !knowsTown(world, s, me, settlementId))) return null;
  const vis = me ? seenBy(world, s, me) : null;
  const tile = world.settlementTile[settlementId];
  const inSight = !vis || st.owner === me || (tile !== undefined && vis[tile] === 1);
  const owner = inSight ? st.owner : (knownOwners(world, s, me!, vis!)[settlementId] ?? st.owner);
  return view(world, s, m, me, owner, inSight);
}

export interface WondersView {
  rows: WonderView[];
  /** Monuments in lands the player has never heard of, by region (nothing else is told). */
  hidden: Record<string, number>;
  year: number;
}

/** Every monument the player may know of, in id order. */
export function wondersView(world: World, s: GameState, me: string | null): WondersView {
  const vis = me ? seenBy(world, s, me) : null;
  const believed = me && vis ? knownOwners(world, s, me, vis) : null;
  const rows: WonderView[] = [];
  const hidden: Record<string, number> = {};
  for (const m of world.monuments) {
    const st = s.settlements[m.settlement];
    if (!st) continue;
    if (me && !knowsTown(world, s, me, m.settlement)) {
      hidden[m.region] = (hidden[m.region] ?? 0) + 1;
      continue;
    }
    const tile = world.settlementTile[m.settlement];
    const inSight = !vis || st.owner === me || (tile !== undefined && vis[tile] === 1);
    rows.push(view(world, s, m, me, believed?.[m.settlement] ?? st.owner, inSight));
  }
  return { rows, hidden, year: dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year };
}

/**
 * What the start of a turn has to say of the player's own wonders (owner, 29 December 2026: "make
 * it easier to stay on top of the wonders and build them at a steady rate"), in id order: a step, a
 * repair or a whole wonder finished; a next step that can be ordered now and could not when the
 * last turn began (coin, year, learning, a siege over, a town won); and, among those the player has
 * begun, the ones that wait for an order. `before` is the game as the last turn began.
 */
export function wonderNews(
  world: World,
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
  me: string,
): WonderNews[] {
  const done = new Map<string, WonderNews['what']>();
  for (const e of events)
    if (e.type === 'MonumentRepaired' && e.owner === me) done.set(e.monument, 'repaired');
    else if (e.type === 'MonumentStage' && e.owner === me)
      done.set(e.monument, e.stage === 3 ? 'finished' : 'stage');
  const out: WonderNews[] = [];
  for (const m of world.monuments) {
    const st = after.settlements[m.settlement];
    if (st?.owner !== me) continue;
    const next = nextStep(world, after, m, me);
    let what = done.get(m.id);
    if (!what && next?.ok) {
      const was = nextStep(world, before, m, me);
      if (!was?.ok || was.action !== next.action || was.stage !== next.stage) what = 'ready';
      // Begun by a ruler of this game: more stands than in the year 1000, or it lies damaged.
      else if (st.monument?.damaged || (st.monument?.stage ?? 0) > (m.standing ? 1 : 0))
        what = 'waiting';
    }
    if (!what) continue;
    out.push({
      what,
      id: m.id,
      name: m.name,
      rank: m.rank,
      standing: m.standing,
      town: m.settlement,
      townName: nameOf(m.settlement),
      stage: st.monument?.stage ?? 0,
      next,
    });
  }
  return out;
}

/** What a town's monument costs to keep, coin a year (for the money figures). */
export const wonderUpkeepYear = (world: World, s: GameState, id: string): number => {
  const st = s.settlements[id];
  return st ? monumentUpkeepYear(world, id, st) : 0;
};
