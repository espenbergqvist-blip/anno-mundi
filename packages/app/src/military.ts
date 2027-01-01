/** Turns battle and war events into the words and tables the screen shows. */
import { FLAG, MAP_COLS, type BattleRecord, type GameEvent } from '@anno/sim';
import {
  t,
  type AttackAlertView,
  type BattleReportView,
  type NoticeView,
  type SummaryLineView,
  type WarAlertView,
} from '@anno/ui';
import { factionById, mapMeta, religionById, settlementById, unitById } from './staticData.ts';
import { factionColor } from './colors.ts';
import { battleName, battleProse, battleSeed, eventCaption } from './battlePage.ts';

const nameOf = (id: string) => settlementById.get(id)?.name ?? id;
const factionName = (id: string) =>
  id === 'independent' ? t('settlement.independent') : (factionById.get(id)?.name ?? id);
const colorOf = (id: string) => factionColor(id);

/** The nearest settlement to a tile, to name a battlefield. */
export function placeName(tile: number): string {
  const col = tile % MAP_COLS;
  const row = Math.floor(tile / MAP_COLS);
  let best = '';
  let bestD = Infinity;
  for (const [id, p] of Object.entries(mapMeta.settlements)) {
    const dcRaw = Math.abs(p.col - col);
    const d = Math.max(Math.min(dcRaw, MAP_COLS - dcRaw), Math.abs(p.row - row));
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  return best ? nameOf(best) : '?';
}

/**
 * Phase 13b: the ground of each battle comes from the map the app loaded (display only; the
 * simulation's record does not carry it). Set once by main.tsx; tests leave it unset.
 */
interface FieldMap {
  cols: number;
  terrain: Uint8Array;
  flags: Uint8Array;
  terrainKeys: readonly string[];
}
let fieldMap: FieldMap | null = null;
export function setBattleMap(m: FieldMap | null): void {
  fieldMap = m;
}

/** The terrain of a battle's tile and whether a river runs along any of its edges. */
export function groundAt(tile: number): { terrain: string | null; river: boolean } {
  const m = fieldMap;
  if (!m || tile < 0 || tile >= m.terrain.length) return { terrain: null, river: false };
  const cols = m.cols;
  const col = tile % cols;
  const west = tile - col + ((col - 1 + cols) % cols);
  const north = tile - cols;
  const f = (k: number) => (k >= 0 && k < m.flags.length ? m.flags[k]! : 0);
  const river =
    (f(tile) & (FLAG.riverEast | FLAG.riverSouth)) !== 0 ||
    (f(west) & FLAG.riverEast) !== 0 ||
    (f(north) & FLAG.riverSouth) !== 0;
  return { terrain: m.terrainKeys[m.terrain[tile]!] ?? null, river };
}

/** The side a realm fought on: its own battle, or one that an army of its joined. */
function sideIn(e: BattleRecord, me: string | null): 'attacker' | 'defender' | null {
  if (me === null) return null;
  if (e.attacker === me) return 'attacker';
  if (e.defender === me) return 'defender';
  return (e.joined ?? []).find((j) => j.owner === me)?.side ?? null;
}

/**
 * The battle page (Phase 13b) from a battle record: its name, the turning points in prose, the
 * tables and what the diagram replays. `turn` seeds the choice of words with the tile.
 */
export function battleReport(e: BattleRecord, me: string | null, turn = 0): BattleReportView {
  const place = e.settlement ? nameOf(e.settlement) : placeName(e.tile);
  const attacker = factionName(e.attacker);
  const defender = factionName(e.defender);
  // Phase 17a (M12): a sea fight is told on open water.
  const ground = e.kind === 'sea' ? { terrain: 'sea', river: false } : groundAt(e.tile);
  const words = {
    place,
    attacker,
    defender,
    nameOf: factionName,
    terrain: ground.terrain,
    river: ground.river && (e.kind === 'field' || e.kind === 'relief'),
    seed: battleSeed(turn, e.tile),
  };
  const story = battleProse(e, words);
  const units = (list: BattleRecord['attackerUnits']) =>
    list.map((u) => ({
      unit: u.unit,
      name: unitById.get(u.unit)?.name ?? u.unit,
      men: u.men,
      lost: u.lost,
      tags: [...(unitById.get(u.unit)?.tags ?? [])],
    }));
  const mineSide = sideIn(e, me);
  return {
    title: battleName(e, words),
    story,
    winnerSide: e.winner,
    mineWon: mineSide ? mineSide === e.winner : null,
    // Owner decision (Phase 13b): only the player's own battles, including those where one of the
    // player's armies joined, get the full page with the plan of the battle and the commanders.
    full: mineSide !== null,
    attacker: {
      owner: e.attacker,
      name: attacker,
      color: colorOf(e.attacker),
      units: units(e.attackerUnits),
    },
    defender: {
      owner: e.defender,
      name: defender,
      color: colorOf(e.defender),
      units: units(e.defenderUnits),
    },
    strength: e.strength,
    kind: e.kind,
    terrain: ground.terrain,
    river: words.river || e.events.some((x) => x.kind === 'riverHeld'),
    rounds: e.rounds,
    decisive: e.decisive,
    outcome: e.outcome,
    events: e.events.map((x) => ({ ...x, caption: eventCaption(x, attacker, defender) })),
    attackerArmy: e.attackerArmy,
    defenderArmy: e.defenderArmy,
    settlement: e.settlement,
    seed: words.seed,
  };
}

/**
 * Summary lines for military events. Battle lines carry the index of their
 * report in `reports`, which this function fills.
 */
export function militaryLines(
  events: readonly GameEvent[],
  me: string | null,
  reports: BattleReportView[],
  turn = 0,
): SummaryLineView[] {
  const lines: SummaryLineView[] = [];
  const involves = (...fs: string[]) => me !== null && fs.includes(me);
  /** Phase 9 follow-up: lines name the realms they concern, for the summary's filter. */
  const about = (...fs: string[]) => ({ mine: involves(...fs), realms: fs });
  for (const e of events) {
    switch (e.type) {
      case 'Battle': {
        reports.push(battleReport(e, me, turn));
        lines.push({
          kind: 'battle',
          ...about(...new Set([e.attacker, e.defender, ...(e.joined ?? []).map((j) => j.owner)])),
          reportIndex: reports.length - 1,
          text: t('summary.battle', {
            place: e.settlement ? nameOf(e.settlement) : placeName(e.tile),
            attacker: factionName(e.attacker),
            defender: factionName(e.defender),
            winner: factionName(e.winner === 'attacker' ? e.attacker : e.defender),
          }),
        });
        break;
      }
      // (Sea battles: since Phase 17a their battle record gives the line and the report.)
      case 'FleetDestroyed':
        if (involves(e.owner))
          lines.push({
            kind: 'battle',
            mine: true,
            text: t(e.armyLost ? 'summary.fleetLostArmy' : 'summary.fleetLost', {
              owner: factionName(e.owner),
            }),
          });
        break;
      case 'FleetStorm':
        // Phase 17b (N6): the owner hears of its own fleets' storms.
        if (involves(e.owner))
          lines.push({
            kind: 'battle',
            mine: true,
            text: t(
              e.beyond ? 'summary.lostBeyond' : e.lostAll ? 'summary.stormAll' : 'summary.storm',
              {
                sunk: e.sunk,
                ships: e.ships,
                crew: e.crewLost,
                troops: e.troopsLost,
              },
            ),
          });
        break;
      case 'WeatherLoss':
        // Phase 17b-2 (N7, N8): the owner hears what the cold or a sandstorm cost its army.
        if (involves(e.owner))
          lines.push({
            kind: 'battle',
            mine: true,
            text: t(
              `summary.${e.kind === 'cold' ? 'cold' : 'sandstorm'}${e.lostAll ? 'All' : ''}`,
              {
                men: e.men,
              },
            ),
          });
        break;
      case 'PortBlockaded':
        if (involves(e.owner))
          lines.push({
            kind: 'battle',
            at: e.settlementId,
            mine: true,
            text: t('summary.blockade', { name: nameOf(e.settlementId) }),
          });
        break;
      case 'SettlementCaptured':
        lines.push({
          kind: 'capture',
          at: e.settlementId,
          ...about(e.from, e.to),
          text: t(
            e.massacred ? 'summary.massacre' : e.sacked ? 'summary.sack' : 'summary.capture',
            {
              to: factionName(e.to),
              from: factionName(e.from),
              settlement: nameOf(e.settlementId),
              coin: e.coin,
            },
          ),
        });
        break;
      case 'WarDeclared':
        lines.push({
          kind: 'war',
          ...about(e.by, e.target),
          text: t('summary.war', { from: factionName(e.by), to: factionName(e.target) }),
        });
        break;
      case 'PeaceMade':
        lines.push({
          kind: 'peace',
          ...about(e.a, e.b),
          text: t('summary.peace', { a: factionName(e.a), b: factionName(e.b) }),
        });
        break;
      case 'PeaceRefused':
        if (involves(e.by, e.target))
          lines.push({
            kind: 'peace',
            mine: true,
            text: t('summary.peaceRefused', {
              to: factionName(e.by),
              from: factionName(e.target),
            }),
          });
        break;
      case 'SiegeBegun':
        lines.push({
          kind: 'siege',
          at: e.settlementId,
          ...about(e.by, e.owner),
          text: t('summary.siegeBegun', {
            by: factionName(e.by),
            settlement: nameOf(e.settlementId),
          }),
        });
        break;
      case 'SiegeJoined':
        lines.push({
          kind: 'siege',
          at: e.settlementId,
          ...about(e.by),
          text: t('summary.siegeJoined', {
            by: factionName(e.by),
            settlement: nameOf(e.settlementId),
          }),
        });
        break;
      case 'SiegeLifted':
        lines.push({
          kind: 'siege',
          at: e.settlementId,
          ...about(e.by),
          text: t('summary.siegeLifted', { settlement: nameOf(e.settlementId) }),
        });
        break;
      case 'Starvation':
        lines.push({
          kind: 'starvation',
          at: e.settlementId,
          ...about(e.owner),
          text: t('summary.starvation', { settlement: nameOf(e.settlementId), lost: e.lost }),
        });
        break;
      case 'Surrendered':
        lines.push({
          kind: 'capture',
          at: e.settlementId,
          ...about(e.to, e.from),
          text: t('summary.surrendered', {
            settlement: nameOf(e.settlementId),
            by: factionName(e.to),
          }),
        });
        break;
      case 'IndependentBand':
        lines.push({
          kind: 'band',
          at: e.settlementId,
          mine: false,
          text: t('summary.band', { settlement: nameOf(e.settlementId) }),
        });
        break;
      default:
        break;
    }
  }
  return lines;
}

/**
 * Owner request (December 2026): attacks on the player during the turn are shown plainly, with
 * how the battle ended and what each side lost. Battles the player fought as the defender, or in
 * which an army of the player's stood with the defender, in the order they happened.
 */
export function attacksOn(
  events: readonly GameEvent[],
  me: string | null,
  turn = 0,
): AttackAlertView[] {
  if (!me) return [];
  const out: AttackAlertView[] = [];
  for (const e of events) {
    if (e.type !== 'Battle' || sideIn(e, me) !== 'defender') continue;
    const helped = e.defender !== me;
    const place = e.settlement ? nameOf(e.settlement) : placeName(e.tile);
    const won = e.winner === 'defender';
    const outcome = helped
      ? t(
          won
            ? 'attack.beside.won'
            : e.outcome === 'captured-settlement'
              ? 'attack.beside.captured'
              : 'attack.beside.lost',
          { realm: factionName(e.defender), place },
        )
      : won
        ? e.outcome === 'destroyed'
          ? t('attack.won.destroyed')
          : e.outcome === 'held'
            ? t(e.kind === 'sally' ? 'attack.won.siege' : 'attack.won.held', { place })
            : t('attack.won.retreat')
        : e.outcome === 'captured-settlement'
          ? t('attack.lost.captured', { place })
          : e.outcome === 'siege-begun'
            ? t('attack.lost.siege', { place })
            : e.outcome === 'destroyed'
              ? t('attack.lost.destroyed')
              : t('attack.lost.retreat');
    const sum = (u: BattleRecord['attackerUnits']) => ({
      men: u.reduce((n, x) => n + x.men, 0),
      lost: u.reduce((n, x) => n + x.lost, 0),
    });
    const mine = sum(e.defenderUnits);
    const theirs = sum(e.attackerUnits);
    out.push({
      title: helped
        ? t('attack.beside.title', {
            attacker: factionName(e.attacker),
            realm: factionName(e.defender),
            place,
          })
        : t('attack.title', { attacker: factionName(e.attacker), place }),
      attacker: e.attacker,
      won,
      outcome,
      losses: t('attack.losses', {
        lost: mine.lost.toLocaleString('en'),
        men: mine.men.toLocaleString('en'),
        theirLost: theirs.lost.toLocaleString('en'),
        theirMen: theirs.men.toLocaleString('en'),
      }),
      col: e.tile % MAP_COLS,
      row: Math.floor(e.tile / MAP_COLS),
      settlement: e.settlement,
      report: battleReport(e, me, turn),
    });
  }
  return out;
}

/**
 * Owner request (December 2026): declarations of war on the player during the turn, shown as a
 * card of their own: who declared, who joins them, which of the player's allies are called, and
 * holy wars called against one of the player's towns.
 */
export function warsOn(events: readonly GameEvent[], me: string | null): WarAlertView[] {
  if (!me) return [];
  const out: WarAlertView[] = [];
  const capitalTile = (f: string) => {
    const cap = factionById.get(f)?.capital;
    const p = cap ? mapMeta.settlements[cap] : undefined;
    return p ? { col: p.col, row: p.row } : null;
  };
  const namesOf = (type: 'AllyJoined' | 'AllyCalled', side: string, against: string) =>
    events
      .filter((x) => x.type === type && x.with === side && x.against === against)
      .map((x) => (x.type === type ? factionName(x.ally) : ''));
  for (const e of events) {
    if (e.type === 'WarDeclared' && e.by === me && e.target !== me) {
      // Phase 17a (M2): the player's own declaration gets the same large card: both sides, and
      // the friends drawn in on each side.
      const lines: string[] = [];
      const ours = namesOf('AllyJoined', me, e.target);
      const asked = namesOf('AllyCalled', me, e.target);
      const theirs = namesOf('AllyJoined', e.target, me);
      if (ours.length) lines.push(t('war.alert.joined', { names: ours.join(', ') }));
      if (asked.length) lines.push(t('war.alert.called', { names: asked.join(', ') }));
      if (theirs.length) lines.push(t('war.alert.theirs', { names: theirs.join(', ') }));
      if (!lines.length) lines.push(t('war.alert.alone'));
      out.push({
        by: e.target,
        title: t('war.alert.youTitle', { realm: factionName(e.target) }),
        lines,
        at: capitalTile(e.target),
      });
    } else if (e.type === 'WarDeclared' && e.target === me && e.by !== me) {
      // The player's friends drawn in: computer allies, overlord and vassals join at once;
      // human allies are asked.
      const joined = events
        .filter((x) => x.type === 'AllyJoined' && x.with === me && x.against === e.by)
        .map((x) => (x.type === 'AllyJoined' ? factionName(x.ally) : ''));
      const called = events
        .filter((x) => x.type === 'AllyCalled' && x.with === me && x.against === e.by)
        .map((x) => (x.type === 'AllyCalled' ? factionName(x.ally) : ''));
      const lines: string[] = [];
      if (joined.length) lines.push(t('war.alert.joined', { names: joined.join(', ') }));
      if (called.length) lines.push(t('war.alert.called', { names: called.join(', ') }));
      out.push({
        by: e.by,
        title: t('war.alert.title', { realm: factionName(e.by) }),
        lines,
        at: capitalTile(e.by),
      });
    } else if (e.type === 'AllyJoined' && e.ally !== me && e.with !== me) {
      // A realm I attacked has friends who now fight me too.
      // (When the player declared in these same events, the card above already names them.)
      const mine = events.some(
        (x) => x.type === 'WarDeclared' && x.by === me && x.target === e.with,
      );
      const declaredNow = events.some((x) => x.type === 'WarDeclared' && x.by === me);
      if (mine && e.against === me && !declaredNow)
        out.push({
          by: e.ally,
          title: t('war.alert.allyTitle', {
            realm: factionName(e.ally),
            friend: factionName(e.with),
          }),
          lines: [],
          at: capitalTile(e.ally),
        });
    } else if (e.type === 'SanctionedWarDeclared' && e.targetOwner === me) {
      const p = mapMeta.settlements[e.target];
      out.push({
        by: e.by,
        title: t('war.alert.holyTitle', {
          faith: religionById.get(e.religion)?.name ?? e.religion,
          place: nameOf(e.target),
        }),
        lines: [t('war.alert.holyLine')],
        at: p ? { col: p.col, row: p.row } : null,
      });
    }
  }
  return out;
}

/** Phase 17a (M8): a realm that fell this turn, for the large card (or a small notice). */
export interface FallenView {
  faction: string;
  name: string;
  /** Who took its last town, when known; null if its line died out or it is not known. */
  by: string | null;
  text: string;
  at: { col: number; row: number } | null;
  /** The player had met the realm: a large card. Otherwise a small notice. */
  met: boolean;
}

/** The last town each realm lost, and to whom: kept by the app from every batch of events. */
export type LastLosses = Record<string, { by: string; settlement: string }>;

export function noteLosses(losses: LastLosses, events: readonly GameEvent[]): void {
  for (const e of events)
    if (e.type === 'SettlementCaptured' && e.from !== e.to)
      losses[e.from] = { by: e.to, settlement: e.settlementId };
}

export function fallenRealms(
  events: readonly GameEvent[],
  me: string | null,
  losses: Readonly<LastLosses>,
  met: readonly string[],
  /** Review B9: towns the player has not heard of (historical starting maps). */
  unknown: ReadonlySet<string> = new Set(),
): FallenView[] {
  const out: FallenView[] = [];
  for (const e of events) {
    if (e.type !== 'FactionDestroyed' || e.faction === me) continue;
    const loss = e.reason === 'landless' ? losses[e.faction] : undefined;
    const by = loss && loss.by !== 'independent' ? loss.by : null;
    // Review B9 (14 December 2026): no news of a realm the player has neither met nor heard of.
    const capital = factionById.get(e.faction)?.capital ?? '';
    const heardOf =
      met.includes(e.faction) ||
      by === me ||
      (loss ? !unknown.has(loss.settlement) : false) ||
      (capital !== '' && !unknown.has(capital));
    if (!heardOf) continue;
    const place =
      (loss && mapMeta.settlements[loss.settlement]) ||
      mapMeta.settlements[factionById.get(e.faction)?.capital ?? ''];
    const name = factionName(e.faction);
    out.push({
      faction: e.faction,
      name,
      by,
      text:
        e.reason !== 'landless'
          ? t('fallen.lineEnded', { realm: name })
          : by === me
            ? t('fallen.byYou', { realm: name })
            : by
              ? t('fallen.by', { realm: name, by: factionName(by) })
              : t('fallen.lost', { realm: name }),
      at: place ? { col: place.col, row: place.row } : null,
      met: met.includes(e.faction) || by === me,
    });
  }
  return out;
}

/**
 * Phase 17b (N13): notices for the player's armies that were walked out of a realm they had no
 * right to be in (peace made, access ended, a town changed hands, or a retreat with no other way).
 */
export function evictedNotices(events: readonly GameEvent[], me: string | null): NoticeView[] {
  const out: NoticeView[] = [];
  for (const e of events)
    if (e.type === 'ArmyEvicted' && e.owner === me)
      out.push({
        kind: 'evicted',
        text: t('notice.evicted', { realm: e.realm ? factionName(e.realm) : '' }),
        at: { col: e.to % MAP_COLS, row: Math.floor(e.to / MAP_COLS) },
      });
  return out;
}

/** Phase 18e: which of the player's armies and fleets the weather struck, and how (3D map). */
export function struckBy(
  events: readonly GameEvent[],
  me: string | null,
): Record<string, 'storm' | 'sand' | 'cold'> {
  const out: Record<string, 'storm' | 'sand' | 'cold'> = {};
  for (const e of events) {
    if (e.type === 'FleetStorm' && e.owner === me && !e.beyond) out[e.fleetId] = 'storm';
    if (e.type === 'WeatherLoss' && e.owner === me) out[e.armyId] = e.kind;
  }
  return out;
}
