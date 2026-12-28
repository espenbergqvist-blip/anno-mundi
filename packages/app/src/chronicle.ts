/**
 * Phase 13b: what the Chronicle records. After each resolved turn the worker compares the state
 * before and after with the turn's events and writes compact entries (ids and numbers, never text)
 * for every human realm, plus a few entries of world history shown in every realm's Chronicle.
 * Display only: the entries live in the save envelope beside the ledger and never feed back into
 * the game. Pure and deterministic (no clock, no random numbers), so it can be tested headless.
 *
 * Kinds and their fields (realm = whose Chronicle; absent = world history):
 * - reign       character, name; a = how ('start', 'primogeniture', 'seniority', 'designation',
 *               'elective', 'disputed')
 * - rulerDied   character, name, n = age; a = cause ('natural', 'battle', 'assassinated')
 * - heir        character, name (a new heir was named while the ruler reigned on)
 * - born        character, name; a = 'son' | 'daughter'; b = the parent's id
 * - married     character, name; a = 'ruler' | 'heir'; b = the spouse's id
 * - war         a = who declared, b = on whom
 * - peace       a, b = the two realms
 * - ally        a = the ally, b = whom it joined, c = against whom
 * - holyWar     a = who called it, b = its faith, settlement = the target
 * - holyWarEnd  a = the victor or who called it, b = 'won' | 'failed' | 'agreed', settlement
 * - movement    a = the movement, settlement (it reached a town), or n = 1 (it became a church)
 * - rival       a = the office, name = the claimant, settlement = his seat
 * - healed      a = who called the council that mended the schism
 * - converted   a = the realm, b = its new faith
 * - captured    a = taker, b = former owner, settlement; n = 1 if sacked, 2 if massacred
 * - siege       a = besieger, b = owner, settlement (a capital)
 * - battle      a = attacker, b = defender, c = winner, n = men on the field, settlement?
 * - revolt      a = former owner, b = new owner, settlement
 * - plague      n = towns struck this turn, settlement = the first
 * - era         a = the era reached
 * - tech        a = the technology invented
 * - building    a = chain, n = level, settlement
 * - wonder      a = whose, b = the monument, c = 'begun' | 'finished' | 'repaired' | 'damaged' | 'taken',
 *               settlement
 * - city        settlement, n = tier (a town grew great)
 * - goal        a = 'settlements' | 'greatCities' | 'heartland' | 'rivals'; n = count;
 *               b = '25' | '50' | '75' for settlements
 * - story       a = realm event id, b = the choice taken
 * - fell        a = the realm that came to an end
 * - world       a = world event id, b = realm concerned?, settlement?
 * - winter      (a harsh winter)
 * - outcome     a = 'victory' | 'defeat' | 'ended', b = the realm, c = the reason
 * - ambition    a = the ambition fulfilled (Phase 15a)
 * - leader      a = the religious office, name = its new holder; b = the realm that backed them (18b)
 * - censured    a = the religious office; n = 2 excommunicated, 3 interdict
 * - holySite    a = taker, b = former owner, c = the holy site; n = 1 if sacked
 * - pilgrimage  a = 'home' | 'ill', c = the holy site
 */
import {
  dateOfTurn,
  eraOf,
  goalProgress,
  GREAT_CITIES,
  isSnowy,
  settlementsOf,
  sortedIds,
  type ChronicleEntry,
  type GameEvent,
  type GameState,
  type World,
  warKeyOf,
  religionOf,
} from '@anno/sim';
import { religionById } from './staticData.ts';
import type { ChroniclePerson, ChronicleView } from '@anno/ui';

/** A battle with at least this many men on the field counts as a great battle (display only). */
export const GREAT_BATTLE_MEN = 3000;
/** Towns of this size or more are "great cities" when they grow (display only). */
export const GREAT_CITY_TIER = 5;

/** The kinds the Chronicle knows, with their sub-variants (for the text tables and tests). */
export const CHRONICLE_KINDS = [
  'reign',
  'rulerDied',
  'heir',
  'born',
  'married',
  'war',
  'peace',
  'ally',
  'holyWar',
  'captured',
  'siege',
  'battle',
  'revolt',
  'plague',
  'era',
  'tech',
  'building',
  'wonder',
  'city',
  'goal',
  'story',
  'fell',
  'world',
  'winter',
  'outcome',
  'ambition',
  'storm',
  'leader',
  'censured',
  'holySite',
  'pilgrimage',
  'holyWarEnd',
  'movement',
  'rival',
  'healed',
  'converted',
] as const;
export type ChronicleKind = (typeof CHRONICLE_KINDS)[number];

/** Human realms of a state, in player order. */
export function humanRealms(s: GameState): string[] {
  const out: string[] = [];
  for (const p of s.players) if (p.factionId && !out.includes(p.factionId)) out.push(p.factionId);
  return out;
}

/** The first chapter: a 'reign' entry for each human realm whose Chronicle has none yet. */
export function chronicleStart(
  s: GameState,
  existing: readonly ChronicleEntry[],
): ChronicleEntry[] {
  const out: ChronicleEntry[] = [];
  for (const f of humanRealms(s)) {
    if (!s.factions[f]) continue;
    if (existing.some((e) => e.realm === f && e.kind === 'reign')) continue;
    const ruler = s.courts[f]?.ruler;
    if (!ruler) continue;
    out.push({
      turn: s.meta.turn,
      kind: 'reign',
      realm: f,
      character: ruler,
      name: s.characters[ruler]?.name ?? ruler,
      a: 'start',
    });
  }
  return out;
}

const yearOf = (s: GameState): number =>
  dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;

function isNotableBuilding(world: World, chain: string, level: number): boolean {
  const b = world.buildings[chain];
  if (!b) return false;
  if (b.category === 'unique') return true;
  return b.category === 'religion' && level >= 3 && level >= b.levels.length;
}

/**
 * The entries one resolved turn adds to the Chronicle. `before` is the state the turn started
 * from, `after` the state it ended in; entries are dated by `after.meta.turn` (like the ledger).
 */
export function recordChronicle(
  world: World,
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
): ChronicleEntry[] {
  const turn = after.meta.turn;
  const humans = humanRealms(before);
  const isHuman = (f: string | null | undefined) => !!f && humans.includes(f);
  const out: ChronicleEntry[] = [];
  const add = (e: Omit<ChronicleEntry, 'turn'>) => out.push({ turn, ...e });
  /** One entry per human realm among `fs`. */
  const forEach = (fs: readonly (string | null | undefined)[], e: Omit<ChronicleEntry, 'turn'>) => {
    const done = new Set<string>();
    for (const f of fs) {
      if (!f || !isHuman(f) || done.has(f)) continue;
      done.add(f);
      add({ ...e, realm: f });
    }
  };
  const wonderEntry = (
    e: { monument: string; settlementId: string },
    owner: string,
    how: string,
  ): Omit<ChronicleEntry, 'turn'> => ({
    kind: 'wonder',
    a: owner,
    b: e.monument,
    c: how,
    settlement: e.settlementId,
  });
  const nameOf = (id: string) => after.characters[id]?.name ?? before.characters[id]?.name ?? id;
  const capitalOf = (s: GameState, f: string) =>
    s.factions[f]?.capital ?? world.factions[f]?.capital ?? null;

  // Causes of death worked out from the same turn's battles and agents.
  const fellInBattle = new Set<string>();
  const assassinated = new Set<string>();
  for (const e of events) {
    if (e.type === 'Battle') {
      for (const id of [e.attackerArmy, e.defenderArmy, ...(e.joined ?? []).map((j) => j.armyId)]) {
        const g = id ? before.armies[id]?.general : null;
        if (g) fellInBattle.add(g);
      }
    } else if (e.type === 'AgentResult' && e.action === 'assassinate' && e.success) {
      assassinated.add(e.targetId);
    }
  }

  const worldDone = new Set<string>();
  const plague = new Map<string, { n: number; first: string }>();
  for (const e of events) {
    switch (e.type) {
      case 'TurnStarted':
        // Review B14: a hard winter is written only for a realm with land that can see snow.
        if (e.winterSeverity >= 3 && humans.some((h) => feelsWinter(world, after, h)))
          add({ kind: 'winter' });
        break;
      case 'Succession':
        if (isHuman(e.faction))
          add({
            kind: 'reign',
            realm: e.faction,
            character: e.to,
            name: nameOf(e.to),
            a: e.disputed ? 'disputed' : e.law,
          });
        break;
      case 'CharacterDied': {
        const f = e.faction;
        if (isHuman(f) && before.courts[f]?.ruler === e.characterId)
          add({
            kind: 'rulerDied',
            realm: f,
            character: e.characterId,
            name: nameOf(e.characterId),
            n: e.age,
            a: assassinated.has(e.characterId)
              ? 'assassinated'
              : fellInBattle.has(e.characterId)
                ? 'battle'
                : 'natural',
          });
        break;
      }
      case 'ChildBorn': {
        const f = e.faction;
        if (!isHuman(f)) break;
        const court = after.courts[f] ?? before.courts[f];
        const parent = [e.father, e.mother].find(
          (p) => p === court?.ruler || p === court?.heir || p === before.courts[f]?.ruler,
        );
        if (!parent) break;
        add({
          kind: 'born',
          realm: f,
          character: e.characterId,
          name: nameOf(e.characterId),
          a: after.characters[e.characterId]?.female ? 'daughter' : 'son',
          b: parent,
        });
        break;
      }
      case 'Married': {
        const f = e.faction;
        if (!isHuman(f)) break;
        const court = after.courts[f];
        const role =
          court?.ruler === e.characterId ? 'ruler' : court?.heir === e.characterId ? 'heir' : null;
        if (role)
          add({
            kind: 'married',
            realm: f,
            character: e.characterId,
            name: nameOf(e.characterId),
            a: role,
            b: e.spouseId,
          });
        break;
      }
      case 'WarDeclared':
        forEach([e.by, e.target], { kind: 'war', a: e.by, b: e.target });
        break;
      case 'PeaceMade':
        forEach([e.a, e.b], { kind: 'peace', a: e.a, b: e.b });
        break;
      case 'AllyJoined':
        forEach([e.with, e.ally, e.against], {
          kind: 'ally',
          a: e.ally,
          b: e.with,
          c: e.against,
        });
        break;
      case 'SanctionedWarDeclared':
        forEach([e.by, e.targetOwner], {
          kind: 'holyWar',
          a: e.by,
          b: e.religion,
          settlement: e.target,
        });
        break;
      case 'SanctionedWarEnded': {
        const entry = {
          kind: 'holyWarEnd',
          a: e.winner ?? e.by,
          b: e.success ? 'won' : e.agreed ? 'agreed' : 'failed',
          settlement: e.target,
        };
        for (const h of humans)
          if (
            religionOf(world, after, h) === e.religion ||
            h === e.targetOwner ||
            h === e.winner ||
            e.shares[h]
          )
            add({ ...entry, realm: h });
        break;
      }
      case 'MovementBegan':
      case 'MovementSpread':
        if (isHuman(e.owner))
          add({
            kind: 'movement',
            realm: e.owner,
            a: e.movement,
            settlement: e.settlementId,
            n: 0,
          });
        break;
      case 'MovementBroke':
        add({ kind: 'movement', a: e.movement, b: e.to, n: 1 });
        break;
      case 'RivalAppeared':
        for (const h of humans)
          if (religionOf(world, after, h) === e.religion)
            add({ kind: 'rival', realm: h, a: e.office, name: e.name, settlement: e.seat });
        break;
      case 'SchismHealed':
        add({ kind: 'healed', a: e.by });
        break;
      case 'RealmConverted':
        forEach([e.faction], { kind: 'converted', a: e.faction, b: e.to });
        break;
      case 'SettlementCaptured': {
        const entry = {
          kind: 'captured',
          a: e.to,
          b: e.from,
          settlement: e.settlementId,
          n: e.massacred ? 2 : e.sacked ? 1 : 0,
        };
        if (isHuman(e.to) || isHuman(e.from)) forEach([e.to, e.from], entry);
        else if (
          (GREAT_CITIES as readonly string[]).includes(e.settlementId) ||
          (e.from !== 'independent' && capitalOf(before, e.from) === e.settlementId)
        )
          add(entry);
        break;
      }
      case 'FleetStorm':
        // Phase 17b (N6): only the storms that cost a realm ships, in its own Chronicle.
        if (e.sunk > 0) forEach([e.owner], { kind: 'storm', a: e.owner, n: e.sunk });
        break;
      case 'SiegeBegun':
        if (capitalOf(before, e.owner) === e.settlementId)
          forEach([e.owner, e.by], {
            kind: 'siege',
            a: e.by,
            b: e.owner,
            settlement: e.settlementId,
          });
        break;
      case 'Battle': {
        const men =
          e.attackerUnits.reduce((n, u) => n + u.men, 0) +
          e.defenderUnits.reduce((n, u) => n + u.men, 0);
        if (men < GREAT_BATTLE_MEN) break;
        const sides = [e.attacker, e.defender, ...(e.joined ?? []).map((j) => j.owner)];
        forEach(sides, {
          kind: 'battle',
          a: e.attacker,
          b: e.defender,
          c: e.winner === 'attacker' ? e.attacker : e.defender,
          n: men,
          ...(e.settlement ? { settlement: e.settlement } : {}),
        });
        break;
      }
      case 'Revolt':
        forEach([e.from, e.to], {
          kind: 'revolt',
          a: e.from,
          b: e.to,
          settlement: e.settlementId,
        });
        break;
      case 'PlagueSpread':
        if (isHuman(e.owner)) {
          const p = plague.get(e.owner);
          plague.set(e.owner, { n: (p?.n ?? 0) + 1, first: p?.first ?? e.settlementId });
        }
        break;
      case 'TechAcquired':
        if (e.how === 'invented' && isHuman(e.faction))
          add({ kind: 'tech', realm: e.faction, a: e.tech });
        break;
      case 'BuildingCompleted':
        if (isHuman(e.owner) && isNotableBuilding(world, e.chain, e.level))
          add({
            kind: 'building',
            realm: e.owner,
            a: e.chain,
            n: e.level,
            settlement: e.settlementId,
          });
        break;
      case 'MonumentBegun': {
        // The first work on it only: the later stages of the same building are in the turn report.
        const m = world.monumentAt[e.settlementId];
        if (isHuman(e.owner) && e.stage === (m?.standing ? 2 : 1))
          forEach([e.owner], wonderEntry(e, e.owner, 'begun'));
        break;
      }
      case 'MonumentStage':
        if (e.stage === 3) forEach([e.owner], wonderEntry(e, e.owner, 'finished'));
        break;
      case 'MonumentRepaired':
        forEach([e.owner], wonderEntry(e, e.owner, 'repaired'));
        break;
      case 'MonumentTaken':
        forEach([e.from, e.to], wonderEntry(e, e.to, e.damaged ? 'damaged' : 'taken'));
        break;
      case 'TierUp':
        if (isHuman(e.owner) && e.tier >= GREAT_CITY_TIER)
          add({ kind: 'city', realm: e.owner, settlement: e.settlementId, n: e.tier });
        break;
      case 'LeaderChosen': {
        // Phase 18b: told in the Chronicles of the realms of that faith.
        const faith = world.authorities.find((x) => x.id === e.office)?.religion;
        for (const h of humans)
          if (religionOf(world, after, h) === faith && e.from)
            add({
              kind: 'leader',
              realm: h,
              a: e.office,
              name: e.name,
              ...(e.favours ? { b: e.favours } : {}),
            });
        break;
      }
      case 'Censured':
        if (isHuman(e.faction) && e.level >= 2)
          add({ kind: 'censured', realm: e.faction, a: e.office, n: e.level });
        break;
      case 'HolySiteTaken':
        if ((world.holySites.find((x) => x.id === e.site)?.rank ?? 1) >= 2)
          forEach([e.from, e.to], {
            kind: 'holySite',
            a: e.to,
            b: e.from,
            c: e.site,
            settlement: e.settlementId,
            n: e.sacked ? 1 : 0,
          });
        break;
      case 'RulerReturned':
      case 'RulerLostOnRoad':
        if (isHuman(e.faction))
          add({
            kind: 'pilgrimage',
            realm: e.faction,
            a: e.type === 'RulerReturned' ? 'home' : 'ill',
            c: e.site,
          });
        break;
      case 'AmbitionDone':
        if (isHuman(e.faction)) add({ kind: 'ambition', realm: e.faction, a: e.ambition });
        break;
      case 'StoryResolved':
        if (isHuman(e.faction)) add({ kind: 'story', realm: e.faction, a: e.event, b: e.choice });
        break;
      case 'FactionDestroyed': {
        // The end of a human realm, or of a realm a human realm was at war with.
        const foes = humans.filter(
          (h) => h !== e.faction && before.wars.includes(warKeyOf(h, e.faction)),
        );
        forEach([e.faction, ...foes], { kind: 'fell', a: e.faction });
        break;
      }
      case 'WorldEvent':
        if (worldDone.has(e.event)) break;
        worldDone.add(e.event);
        add({
          kind: 'world',
          a: e.event,
          ...(e.faction ? { b: e.faction } : {}),
          ...(e.settlement ? { settlement: e.settlement } : {}),
        });
        break;
      case 'CampaignOutcome':
        add({
          kind: 'outcome',
          a: e.outcome.kind,
          ...(e.outcome.faction ? { b: e.outcome.faction } : {}),
          c: e.outcome.reason,
        });
        break;
      default:
        break;
    }
  }
  for (const f of sortedIds(Object.fromEntries(plague))) {
    const p = plague.get(f)!;
    add({ kind: 'plague', realm: f, n: p.n, settlement: p.first });
  }

  // Changes seen only by comparing the states: a new heir, a new era, goals passed.
  const yearBefore = yearOf(before);
  const yearAfter = yearOf(after);
  for (const f of humans) {
    if (!after.factions[f] || !before.factions[f]) continue;
    const cb = before.courts[f];
    const ca = after.courts[f];
    if (ca?.heir && ca.heir !== cb?.heir && ca.ruler === cb?.ruler)
      add({ kind: 'heir', realm: f, character: ca.heir, name: nameOf(ca.heir) });
    const e0 = eraOf(world, before, f, yearBefore);
    const e1 = eraOf(world, after, f, yearAfter);
    if (e1 !== e0) add({ kind: 'era', realm: f, a: e1 });
    const g0 = goalProgress(world, before, f);
    const g1 = goalProgress(world, after, f);
    for (const pct of [25, 50, 75]) {
      const need = Math.ceil((g1.settlementsNeeded * pct) / 100);
      if (g0.settlements < need && g1.settlements >= need)
        add({ kind: 'goal', realm: f, a: 'settlements', n: g1.settlements, b: String(pct) });
    }
    if (g1.greatCities > g0.greatCities)
      add({ kind: 'goal', realm: f, a: 'greatCities', n: g1.greatCities });
    if (
      g1.heartlandNeeded > 0 &&
      g1.heartlandHeld >= g1.heartlandNeeded &&
      g0.heartlandHeld < g0.heartlandNeeded
    )
      add({ kind: 'goal', realm: f, a: 'heartland', n: g1.heartlandHeld });
    if (g1.rivalsEliminated > g0.rivalsEliminated)
      add({ kind: 'goal', realm: f, a: 'rivals', n: g1.rivalsEliminated });
  }
  return out;
}

/** Everything the Chronicle window needs to write one realm's history (names resolved here). */
export function chronicleView(
  world: World,
  s: GameState,
  entries: readonly ChronicleEntry[],
  realm: string,
): ChronicleView {
  const m = s.meta;
  const mine = entries.filter((e) => e.realm === realm || e.realm === undefined);
  const people: Record<string, ChroniclePerson> = {};
  const realms: Record<string, string> = {};
  const settlements: Record<string, string> = {};
  const labels: Record<string, string> = {};
  const person = (id: string | undefined, stored?: string) => {
    if (!id || people[id]) return;
    const c = s.characters[id];
    if (!c) {
      if (stored)
        people[id] = {
          id,
          name: stored,
          female: false,
          birthYear: null,
          deathYear: null,
          faction: realm,
          traits: [],
        };
      return;
    }
    people[id] = {
      id,
      name: c.name,
      female: c.female,
      birthYear: c.birthYear,
      deathYear: c.deathYear,
      faction: c.faction,
      traits: sortedIds(c.traits).map((t) => {
        const def = world.traits[t];
        const level = c.traits[t]!;
        return {
          id: t,
          label: def?.levels.find((l) => l.level === level)?.label ?? t,
        };
      }),
    };
  };
  const realmName = (f: string | undefined) => {
    if (f && !realms[f] && world.factions[f]) realms[f] = world.factions[f]!.name;
  };
  realmName(realm);
  for (const e of mine) {
    person(e.character, e.name);
    if (e.kind === 'born' || e.kind === 'married') person(e.b);
    if (e.kind !== 'story' && e.kind !== 'world' && e.kind !== 'outcome') {
      realmName(e.a);
      realmName(e.b);
      realmName(e.c);
    } else realmName(e.b);
    if (e.settlement && world.settlements[e.settlement])
      settlements[e.settlement] = world.settlements[e.settlement]!.name;
    if (e.kind === 'wonder' && e.b)
      labels[`wonder:${e.b}`] = world.monuments.find((m) => m.id === e.b)?.name ?? e.b;
    else if (e.kind === 'building' && e.a) {
      const b = world.buildings[e.a];
      const lvl = b?.levels[(e.n ?? 1) - 1];
      labels[`building:${e.a}:${e.n ?? 1}`] = lvl?.name ?? b?.name ?? e.a;
    } else if (e.kind === 'tech' && e.a)
      labels[`tech:${e.a}`] = world.technologies[e.a]?.name ?? e.a;
    else if (e.kind === 'ambition' && e.a)
      labels[`ambition:${e.a}`] = world.ambitions[e.a]?.title ?? e.a;
    else if ((e.kind === 'leader' || e.kind === 'censured') && e.a)
      labels[`office:${e.a}`] = world.authorities.find((x) => x.id === e.a)?.name ?? e.a;
    else if (e.kind === 'rival' && e.a)
      labels[`office:${e.a}`] = world.authorities.find((x) => x.id === e.a)?.name ?? e.a;
    else if (e.kind === 'movement' && e.a)
      labels[`movement:${e.a}`] = world.movementDefs.find((x) => x.id === e.a)?.name ?? e.a;
    else if (e.kind === 'holyWarEnd' && e.a) {
      const office = world.authorities.find((x) => x.id === e.a);
      if (office) realms[e.a] = office.name;
    } else if (e.kind === 'converted' && e.b)
      labels[`faith:${e.b}`] = religionById.get(e.b)?.name ?? e.b;
    else if ((e.kind === 'holySite' || e.kind === 'pilgrimage') && e.c)
      labels[`site:${e.c}`] = world.holySites.find((x) => x.id === e.c)?.name ?? e.c;
    else if (e.kind === 'world' && e.a)
      labels[`world:${e.a}`] = world.worldEvents[e.a]?.title ?? e.a;
    else if (e.kind === 'story' && e.a) {
      const st = world.stories[e.a];
      labels[`story:${e.a}`] = st?.title ?? e.a;
      labels[`choice:${e.a}:${e.b ?? ''}`] =
        st?.choices.find((c) => c.id === e.b)?.label ?? e.b ?? '';
    }
  }
  // The ruler now, for the open chapter.
  person(s.courts[realm]?.ruler ?? undefined);
  return {
    realm,
    year: dateOfTurn(m.turn, m.pacing, m.startYear).year,
    entries: mine.map((e) => ({ ...e, ...dateOfTurn(e.turn, m.pacing, m.startYear) })),
    people,
    realms,
    settlements,
    labels,
  };
}

/** Does any town of this realm lie where snow can ever fall? */
function feelsWinter(world: World, s: GameState, faction: string): boolean {
  if (!world.map) return true;
  return settlementsOf(s.settlements, faction).some((id) => {
    const tile = world.settlementTile[id];
    return tile !== undefined && isSnowy(world.map!.snowTier[tile] ?? 255, 255);
  });
}
