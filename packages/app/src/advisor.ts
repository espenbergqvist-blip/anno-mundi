/**
 * The advisor (Phase 15b; Build Prompt v3, Pillar F item 5; owner decision: a member of your
 * court). The most capable courtier gives short hints about the realm's situation, most urgent
 * first; the player can dismiss each one or switch the advisor off in Settings. Display only: it
 * reads the game state and never changes it. The tutorial game keeps its own checklist instead.
 */
import {
  buildOptions,
  charactersOf,
  chebyshev,
  dateOfTurn,
  effectiveAttrs,
  faithOf,
  leaderOf,
  majorityReligion,
  movementDef,
  movementOrder,
  policyTo,
  religionOf,
  isAlive,
  isHostile,
  policiesOf,
  settlementsOf,
  sortedIds,
  type GameState,
  type World,
} from '@anno/sim';
import { visibleArmyIds } from './workerCourt.ts';
import { ambitionsView, crisisStoriesView } from './workerAmbitions.ts';
import { factionById, religionById, settlementById } from './staticData.ts';

/** What the hints are made from (gathered from the game state by `advisorFacts`). */
export interface AdvisorFacts {
  treasury: number;
  income: number;
  expenses: number;
  /** Towns whose order is at or near the riot line, lowest first. */
  restless: { id: string; name: string; rioting: boolean }[];
  /** Hostile armies near the realm's towns. */
  threats: { town: string; townId: string; owner: string }[];
  /** Towns with nothing being built though the treasury could pay for something. */
  idle: { id: string; name: string }[];
  /** Crises on their way, waiting for a choice. */
  crises: string[];
  /** Ambitions whose current step is three-quarters done or more. */
  nearAmbitions: string[];
  hasHeir: boolean;
  towns: number;
  usesPolicies: boolean;
  /** Phase 18d: matters of faith that need the ruler's eye, by what they are about. */
  faith: {
    id: string;
    kind: 'holyWar' | 'censure' | 'movement' | 'minority';
    params: Record<string, string>;
    town?: string;
  }[];
}

export interface AdvisorHint {
  /** Stable while the situation lasts, so a dismissed hint stays dismissed. */
  id: string;
  urgency: number;
  key: string;
  params: Record<string, string | number>;
  /** A town the "Show me" button selects. */
  settlement?: string;
}

/** Hostile armies count as near within this many tiles of a town. */
export const THREAT_TILES = 3;
/** Order this far above the riot line already counts as restless (bp). */
export const RESTLESS_MARGIN_BP = 500;
/** "Running out of money" when the treasury lasts fewer turns than this at the current loss. */
export const BROKE_TURNS = 6;
/** Standing orders are suggested to realms with at least this many towns. */
export const POLICY_TOWNS = 8;

const list = (names: string[], max = 3) =>
  names.length <= max
    ? names.join(', ')
    : `${names.slice(0, max).join(', ')} +${names.length - max}`;

/** The hints for these facts, most urgent first (ties by id, so the order is stable). */
export function advisorHints(f: AdvisorFacts): AdvisorHint[] {
  const out: AdvisorHint[] = [];
  const loss = f.expenses - f.income;
  if (f.treasury < 0)
    out.push({ id: 'debt', urgency: 95, key: 'advisor.debt', params: { coin: -f.treasury } });
  else if (loss > 0 && f.treasury < loss * BROKE_TURNS)
    out.push({
      id: 'broke',
      urgency: 90,
      key: 'advisor.broke',
      params: { turns: Math.max(1, Math.trunc(f.treasury / loss)) },
    });
  if (f.threats.length) {
    const t = f.threats[0]!;
    out.push({
      id: `threat:${t.townId}:${t.owner}`,
      urgency: 85,
      key: f.threats.length > 1 ? 'advisor.threats' : 'advisor.threat',
      params: { town: t.town, owner: t.owner, n: f.threats.length },
      settlement: t.townId,
    });
  }
  const rioting = f.restless.filter((x) => x.rioting);
  if (rioting.length)
    out.push({
      id: `riot:${rioting.map((x) => x.id).join(',')}`,
      urgency: 80,
      key: 'advisor.riot',
      params: { towns: list(rioting.map((x) => x.name)) },
      settlement: rioting[0]!.id,
    });
  const uneasy = f.restless.filter((x) => !x.rioting);
  if (uneasy.length)
    out.push({
      id: `restless:${uneasy.map((x) => x.id).join(',')}`,
      urgency: 70,
      key: 'advisor.restless',
      params: { towns: list(uneasy.map((x) => x.name)) },
      settlement: uneasy[0]!.id,
    });
  for (const c of f.crises)
    out.push({ id: `crisis:${c}`, urgency: 75, key: 'advisor.crisis', params: { title: c } });
  for (const x of f.faith)
    out.push({
      id: `faith:${x.id}`,
      urgency: { holyWar: 82, censure: 72, movement: 45, minority: 42 }[x.kind],
      key: `advisor.faith.${x.kind}`,
      params: x.params,
      ...(x.town ? { settlement: x.town } : {}),
    });
  if (!f.hasHeir) out.push({ id: 'heir', urgency: 60, key: 'advisor.heir', params: {} });
  if (f.idle.length)
    out.push({
      id: `idle:${f.idle.map((x) => x.id).join(',')}`,
      urgency: 40,
      key: 'advisor.idle',
      params: { towns: list(f.idle.map((x) => x.name)), n: f.idle.length },
      settlement: f.idle[0]!.id,
    });
  for (const a of f.nearAmbitions)
    out.push({ id: `ambition:${a}`, urgency: 35, key: 'advisor.ambition', params: { title: a } });
  if (f.towns >= POLICY_TOWNS && !f.usesPolicies)
    out.push({ id: 'policies', urgency: 20, key: 'advisor.policies', params: { n: f.towns } });
  return out.sort((a, b) => b.urgency - a.urgency || (a.id < b.id ? -1 : 1));
}

/** The counsellor: the most capable adult of the court other than the ruler (administration plus influence). */
export function pickCounsellor(world: World, s: GameState, me: string): string | null {
  const ruler = s.courts[me]?.ruler ?? null;
  const comingOfAge = world.cultures[world.factions[me]?.culture ?? '']?.comingOfAge ?? 16;
  // (Speed pass 4: only the realm's own people, and their ages alone, not a full card of each.)
  const year = dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;
  let best: { id: string; score: number } | null = null;
  for (const id of charactersOf(s.characters, me)) {
    const c = s.characters[id]!;
    if (id === ruler || !isAlive(c)) continue;
    if (year - c.birthYear < comingOfAge) continue;
    const a = effectiveAttrs(world, c);
    const score = a.administration + a.influence;
    if (!best || score > best.score) best = { id, score };
  }
  return best?.id ?? null;
}

const townName = (id: string) => settlementById.get(id)?.name ?? id;
const ownerName = (id: string) =>
  id === 'independent' ? 'independent' : (factionById.get(id)?.name ?? id);

/** Phase 18d: holy wars aimed here, a warning from the faith, unanswered movements, uneasy minorities. */
function faithMatters(
  world: World,
  s: GameState,
  me: string,
  towns: readonly string[],
): AdvisorFacts['faith'] {
  const out: AdvisorFacts['faith'] = [];
  for (const w of s.sanctionedWars)
    if (w.targetOwner === me && !w.spoils && !w.defences.length)
      out.push({
        id: `war:${w.id}`,
        kind: 'holyWar',
        params: { town: townName(w.target) },
        town: w.target,
      });
  const standing = s.factions[me]!.standing ?? 0;
  const led = leaderOf(world, s, me);
  if (
    led?.office.censures &&
    led.office.holder !== me &&
    standing < 0 &&
    standing <= world.faith.warnAt + 10
  )
    out.push({ id: 'censure', kind: 'censure', params: { leader: led.leader.name } });
  for (const m of faithOf(s).movements) {
    if (m.broken || m.answers[me]) continue;
    const at = sortedIds(m.towns).find(
      (t) => s.settlements[t]?.owner === me && movementOrder(world, s, m, t) < 0,
    );
    if (at)
      out.push({
        id: `movement:${m.id}`,
        kind: 'movement',
        params: { name: movementDef(world, m.id)?.name ?? m.id, town: townName(at) },
        town: at,
      });
  }
  const crown = religionOf(world, s, me);
  const line = (world.rules.orderThresholdsBp[1] ?? 6000) + RESTLESS_MARGIN_BP;
  for (const t of towns) {
    const st = s.settlements[t]!;
    const faith = majorityReligion(st.religion);
    if (st.order >= line || faith === crown || policyTo(s, me, faith) === 'protected') continue;
    out.push({
      id: `minority:${faith}`,
      kind: 'minority',
      params: { town: townName(t), faith: religionById.get(faith)?.name ?? faith },
      town: t,
    });
    break;
  }
  return out;
}

/** Gathers the facts for the player's realm. */
export function advisorFacts(world: World, s: GameState, me: string): AdvisorFacts | null {
  const f = s.factions[me];
  if (!f) return null;
  const towns = settlementsOf(s.settlements, me);
  const riotLine = world.rules.orderThresholdsBp[1] ?? 6000;
  const restless = towns
    .filter((id) => {
      const st = s.settlements[id]!;
      return st.rioting || st.order < riotLine + RESTLESS_MARGIN_BP;
    })
    .sort((a, b) => s.settlements[a]!.order - s.settlements[b]!.order || (a < b ? -1 : 1))
    .map((id) => ({ id, name: townName(id), rioting: !!s.settlements[id]!.rioting }));

  const seen = visibleArmyIds(world, s, me);
  const threats: AdvisorFacts['threats'] = [];
  for (const aid of sortedIds(s.armies)) {
    const a = s.armies[aid]!;
    if (a.owner === me || !seen.has(aid) || !isHostile(s, me, a.owner)) continue;
    for (const tid of towns) {
      const tile = world.settlementTile[tid];
      if (tile === undefined || chebyshev(world, a.tile, tile) > THREAT_TILES) continue;
      // Review B5: one line per threatened town, however many armies stand near it.
      if (!threats.some((x) => x.townId === tid))
        threats.push({ town: townName(tid), townId: tid, owner: ownerName(a.owner) });
      break;
    }
  }

  const techs = f.techs ?? [];
  const idle = towns
    .filter((id) => {
      const st = s.settlements[id]!;
      if (st.buildQueue.length) return false;
      return buildOptions(world, st, id, s.meta.pacing, s.settlements, techs, f.religion).some(
        (o) => o.ok && o.cost <= f.treasury,
      );
    })
    .map((id) => ({ id, name: townName(id) }));

  const crises = crisisStoriesView(world, s, me).map((c) => c.title);
  const near: string[] = [];
  for (const row of ambitionsView(world, s, me)?.rows ?? []) {
    const step = row.steps.find((x) => x.state === 'current');
    if (!step || !step.needs.length) continue;
    const pct = Math.min(
      ...step.needs.map((n) => (n.want > 0 ? Math.trunc((n.have * 100) / n.want) : 100)),
    );
    if (pct >= 75 && pct < 100) near.push(row.title);
  }
  const p = policiesOf(s, me);
  return {
    treasury: f.treasury,
    income: f.lastIncome,
    expenses: f.lastExpenses,
    restless,
    threats,
    idle,
    crises,
    nearAmbitions: near,
    hasHeir: !!s.courts[me]?.heir,
    towns: towns.length,
    faith: faithMatters(world, s, me, towns),
    usesPolicies: p.default !== null || Object.keys(p.towns).length > 0,
  };
}
