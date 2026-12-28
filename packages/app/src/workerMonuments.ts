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
  projectOf,
  rankIndex,
  type GameState,
  type Monument,
  type World,
} from '@anno/sim';
import type { WonderEffectView, WonderState, WonderView } from '@anno/ui';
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
  s: GameState,
  m: Monument,
  reason: string,
): { key: string; params: Record<string, string | number> } {
  const owner = s.settlements[m.settlement]!.owner;
  const params: Record<string, string | number> = {};
  if (reason === 'year') params['year'] = monumentFromYear(world, m) ?? 0;
  if (reason === 'tech')
    params['tech'] = world.technologies[m.requiresTech ?? '']?.name ?? m.requiresTech ?? '';
  if (reason === 'fit')
    params['faiths'] = m.faiths.map((f) => religionById.get(f)?.name ?? f).join(', ');
  if (reason === 'project') params['town'] = nameOf(projectOf(world, s.settlements, owner) ?? '');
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
  let next: WonderView['next'] = null;
  if (mine && !working && (stage !== 3 || damaged)) {
    const action = damaged ? 'repair' : 'build';
    const c = checkMonument(world, s, m.settlement, action);
    const rich = (s.factions[st.owner]?.treasury ?? 0) >= c.cost;
    next = {
      action,
      stage: c.stage,
      cost: c.cost,
      credit: c.ok ? c.credit : 0,
      turns: c.ok ? c.turns : 0,
      ok: c.ok && rich,
      why: !c.ok
        ? whyNot(world, s, m, c.reason)
        : rich
          ? null
          : { key: 'wonder.why.coin', params: {} },
    };
  }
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

/** What a town's monument costs to keep, coin a year (for the money figures). */
export const wonderUpkeepYear = (world: World, s: GameState, id: string): number => {
  const st = s.settlements[id];
  return st ? monumentUpkeepYear(world, id, st) : 0;
};
