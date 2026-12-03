/** Turns battle and war events into the words and tables the screen shows. */
import { MAP_COLS, type BattleRecord, type GameEvent } from '@anno/sim';
import {
  t,
  type AttackAlertView,
  type BattleReportView,
  type SummaryLineView,
  type WarAlertView,
} from '@anno/ui';
import { factionById, mapMeta, religionById, settlementById, unitById } from './staticData.ts';
import { factionColor } from './colors.ts';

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

export function battleReport(e: BattleRecord, me: string | null): BattleReportView {
  const place = e.settlement ? nameOf(e.settlement) : placeName(e.tile);
  const attacker = factionName(e.attacker);
  const defender = factionName(e.defender);
  const winnerName = e.winner === 'attacker' ? attacker : defender;
  const sideName = (s: 'attacker' | 'defender') =>
    `${s === 'attacker' ? attacker : defender} ${t(`report.side.${s}`)}`;
  const story: string[] = [t(`report.intro.${e.kind}`, { attacker, defender, place })];
  // Armies that joined from next to the battle (owner request, December 2026).
  for (const side of ['attacker', 'defender'] as const) {
    const list = (e.joined ?? []).filter((j) => j.side === side);
    if (!list.length) continue;
    const counts = new Map<string, number>();
    for (const j of list) counts.set(j.owner, (counts.get(j.owner) ?? 0) + 1);
    const who = [...counts]
      .map(([owner, n]) => (n > 1 ? `${factionName(owner)} (${n})` : factionName(owner)))
      .join(', ');
    story.push(
      t(list.length > 1 ? 'report.joinedMany' : 'report.joinedOne', {
        side: sideName(side),
        who,
        count: list.length,
      }),
    );
  }
  // At most one sentence per kind of event, in the order they happened.
  const seen = new Set<string>();
  for (const ev of e.events) {
    const key = `${ev.kind}|${ev.side}`;
    if (seen.has(key) || seen.size >= 6) continue;
    seen.add(key);
    story.push(t(`report.ev.${ev.kind}`, { side: sideName(ev.side), round: ev.round }));
  }
  story.push(
    t(e.decisive ? 'report.end.decisive' : 'report.end.close', {
      rounds: e.rounds,
      winner: winnerName,
    }),
  );
  story.push(t(`report.out.${e.outcome}`, { place }));
  const units = (list: BattleRecord['attackerUnits']) =>
    list.map((u) => ({
      name: unitById.get(u.unit)?.name ?? u.unit,
      men: u.men,
      lost: u.lost,
      tags: [...(unitById.get(u.unit)?.tags ?? [])],
    }));
  const mineSide = e.attacker === me ? 'attacker' : e.defender === me ? 'defender' : null;
  return {
    title: t(
      e.kind === 'assault'
        ? 'report.titleSiege'
        : e.kind === 'sally'
          ? 'report.titleSally'
          : 'report.title',
      { place },
    ),
    story,
    winnerSide: e.winner,
    mineWon: mineSide ? mineSide === e.winner : null,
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
): SummaryLineView[] {
  const lines: SummaryLineView[] = [];
  const involves = (...fs: string[]) => me !== null && fs.includes(me);
  /** Phase 9 follow-up: lines name the realms they concern, for the summary's filter. */
  const about = (...fs: string[]) => ({ mine: involves(...fs), realms: fs });
  for (const e of events) {
    switch (e.type) {
      case 'Battle': {
        reports.push(battleReport(e, me));
        lines.push({
          kind: 'battle',
          ...about(e.attacker, e.defender),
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
      case 'SeaBattle':
        if (involves(e.attacker, e.defender))
          lines.push({
            kind: 'battle',
            mine: true,
            text: t('summary.seaBattle', {
              attacker: factionName(e.attacker),
              defender: factionName(e.defender),
              winner: factionName(e.winner),
            }),
          });
        break;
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
      case 'PortBlockaded':
        if (involves(e.owner))
          lines.push({
            kind: 'battle',
            mine: true,
            text: t('summary.blockade', { name: nameOf(e.settlementId) }),
          });
        break;
      case 'SettlementCaptured':
        lines.push({
          kind: 'capture',
          ...about(e.from, e.to),
          text: t(e.sacked ? 'summary.sack' : 'summary.capture', {
            to: factionName(e.to),
            from: factionName(e.from),
            settlement: nameOf(e.settlementId),
            coin: e.coin,
          }),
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
          ...about(e.by),
          text: t('summary.siegeLifted', { settlement: nameOf(e.settlementId) }),
        });
        break;
      case 'Starvation':
        lines.push({
          kind: 'starvation',
          ...about(e.owner),
          text: t('summary.starvation', { settlement: nameOf(e.settlementId), lost: e.lost }),
        });
        break;
      case 'IndependentBand':
        lines.push({
          kind: 'band',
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
 * how the battle ended and what each side lost. Battles the player fought as the defender, in the
 * order they happened.
 */
export function attacksOn(events: readonly GameEvent[], me: string | null): AttackAlertView[] {
  if (!me) return [];
  const out: AttackAlertView[] = [];
  for (const e of events) {
    if (e.type !== 'Battle' || e.defender !== me || e.attacker === me) continue;
    const place = e.settlement ? nameOf(e.settlement) : placeName(e.tile);
    const won = e.winner === 'defender';
    const outcome = won
      ? e.outcome === 'destroyed'
        ? t('attack.won.destroyed')
        : e.outcome === 'held'
          ? t('attack.won.held', { place })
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
      title: t('attack.title', { attacker: factionName(e.attacker), place }),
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
      report: battleReport(e, me),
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
  for (const e of events) {
    if (e.type === 'WarDeclared' && e.target === me && e.by !== me) {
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
      const mine = events.some(
        (x) => x.type === 'WarDeclared' && x.by === me && x.target === e.with,
      );
      if (mine && e.against === me)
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
