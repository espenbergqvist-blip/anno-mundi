/** Phase 5 views for the worker: relations, deals, offers, religion and Sanctioned Wars. */
import {
  alliesOf,
  attitude,
  authorityOf,
  dateOfTurn,
  effectiveAttrs,
  faithPressure,
  isSanctionedTarget,
  itemProblem,
  overlordOf,
  relationOf,
  reputationLabel,
  sortedIds,
  stanceOf,
  validateCommand,
  valueDeal,
  yearsAtWar,
  type DealItem,
  type GameState,
  type World,
  inContact,
} from '@anno/sim';
import { factionById, religionById, settlementById } from './staticData.ts';

const factionName = (f: string) =>
  f === 'independent' ? 'Independent' : (factionById.get(f)?.name ?? f);
const colorOf = (f: string) => factionById.get(f)?.color ?? '#9a9a9a';
const townName = (id: string) => settlementById.get(id)?.name ?? id;
const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;

export function relationsView(world: World, s: GameState, me: string | null) {
  if (!me) return null;
  const myFaith = world.factions[me]?.religion ?? '';
  const auth = authorityOf(world, myFaith);
  const rows = sortedIds(s.factions)
    .filter((f) => f !== me && f !== 'independent')
    .filter((f) => sortedIds(s.settlements).some((id) => s.settlements[id]!.owner === f))
    // Owner request (Phase 6b): only realms within diplomatic reach are listed.
    .filter((f) => inContact(world, s, me, f))
    .map((f) => {
      const r = relationOf(s, me, f);
      const theirs = attitude(world, s, f, me);
      const stance = stanceOf(s, me, f);
      return {
        id: f,
        name: factionName(f),
        color: colorOf(f),
        religion: religionById.get(world.factions[f]?.religion ?? '')?.name ?? '',
        stance,
        overlord: r.stance === 'overlordship' ? r.overlord : null,
        attitude: theirs.total,
        attitudeParts: theirs.parts,
        reputation: s.reputation[f] ?? 0,
        reputationLabel: reputationLabel(s.reputation[f] ?? 0),
        tradeRights: r.tradeRights,
        theyGrantAccess: r.access.includes(f),
        weGrantAccess: r.access.includes(me),
        mapInfo: r.mapInfo,
        marriages: r.marriages,
        payments: r.payments.map((p) => ({
          from: factionName(p.from),
          to: factionName(p.to),
          amount: p.amount,
          untilYear: p.untilYear,
        })),
        yearsAtWar: stance === 'war' ? yearsAtWar(s, me, f) : 0,
        ceasefireUntilYear:
          r.ceasefireUntil !== null
            ? dateOfTurn(r.ceasefireUntil, s.meta.pacing, s.meta.startYear).year
            : null,
        settlements: sortedIds(s.settlements).filter((id) => s.settlements[id]!.owner === f).length,
        allies: alliesOf(s, f).map(factionName),
      };
    })
    .sort((a, b) => order(a.stance) - order(b.stance) || a.name.localeCompare(b.name));
  return {
    me,
    reputation: s.reputation[me] ?? 0,
    reputationLabel: reputationLabel(s.reputation[me] ?? 0),
    authority: auth ? { name: auth.name, standing: s.factions[me]?.standing ?? 0 } : null,
    overlord: overlordOf(s, me) ? factionName(overlordOf(s, me)!) : null,
    rows,
  };
}
const order = (st: string) =>
  ['war', 'alliance', 'overlordship', 'ceasefire', 'peace', 'neutral'].indexOf(st);

/** What the deal builder can offer with a realm. */
export function dealOptions(world: World, s: GameState, me: string | null, target: string) {
  if (!me) return null;
  const coa = (f: string) => world.cultures[world.factions[f]?.culture ?? '']?.comingOfAge ?? 16;
  const singles = (f: string) =>
    sortedIds(s.characters)
      .map((id) => s.characters[id]!)
      .filter(
        (c) =>
          c.faction === f &&
          c.family &&
          !c.spouse &&
          c.deathYear === null &&
          yearOf(s) - c.birthYear >= coa(f),
      )
      .map((c) => ({ id: c.id, name: c.name, female: c.female, age: yearOf(s) - c.birthYear }));
  const towns = (f: string) =>
    sortedIds(s.settlements)
      .filter((id) => s.settlements[id]!.owner === f)
      .map((id) => ({ id, name: townName(id) }));
  const thirdParties = sortedIds(s.factions)
    .filter((f) => f !== me && f !== target && f !== 'independent')
    .filter((f) => stanceOf(s, me, f) === 'war' || stanceOf(s, target, f) === 'war')
    .map((f) => ({
      id: f,
      name: factionName(f),
      atWarWithMe: stanceOf(s, me, f) === 'war',
      atWarWithThem: stanceOf(s, target, f) === 'war',
    }));
  return {
    target,
    targetName: factionName(target),
    myTreasury: s.factions[me]?.treasury ?? 0,
    mySingles: singles(me),
    theirSingles: singles(target),
    myTowns: towns(me),
    theirTowns: towns(target),
    thirdParties,
    theirAllies: alliesOf(s, target).map((f) => ({ id: f, name: factionName(f) })),
    myAllies: alliesOf(s, me).map((f) => ({ id: f, name: factionName(f) })),
  };
}

/** The receiver's verdict on a deal, before sending it. */
export function dealPreview(
  world: World,
  s: GameState,
  me: string | null,
  target: string,
  items: DealItem[],
) {
  if (!me || items.length === 0) return null;
  const problems = items.map((i) => itemProblem(world, s, me, target, i));
  const v = valueDeal(world, s, me, target, items);
  const human = s.players.some((p) => p.factionId === target);
  return {
    problems,
    likelihood: human ? null : v.likelihood,
    attitude: v.attitude,
    reason: validateCommand(world, s, { type: 'ProposeDeal', factionId: me, target, items }),
  };
}

export function offersView(s: GameState, me: string | null) {
  if (!me) return [];
  return s.offers
    .filter((o) => o.to === me)
    .map((o) => ({
      id: o.id,
      from: o.from,
      fromName: factionName(o.from),
      color: colorOf(o.from),
      items: o.items.map((i) => describeItem(s, i)),
      expiresYear: dateOfTurn(o.expiresTurn, s.meta.pacing, s.meta.startYear).year,
    }));
}

/** A deal item in plain words (for offers and summaries). */
export function describeItem(
  s: GameState,
  i: DealItem,
): { key: string; params: Record<string, string | number> } {
  const who = (f: string) => factionName(f);
  switch (i.kind) {
    case 'access':
      return { key: 'deal.item.access', params: { grantor: who(i.grantor) } };
    case 'payment':
      return {
        key: i.years === 0 ? 'deal.item.paymentOnce' : 'deal.item.paymentYearly',
        params: { from: who(i.from), amount: i.amount, years: i.years },
      };
    case 'overlordship':
      return { key: 'deal.item.overlordship', params: { overlord: who(i.overlord) } };
    case 'marriage':
      return {
        key: 'deal.item.marriage',
        params: { a: s.characters[i.a]?.name ?? i.a, b: s.characters[i.b]?.name ?? i.b },
      };
    case 'settlement':
      return {
        key: 'deal.item.settlement',
        params: { from: who(i.from), name: townName(i.settlementId) },
      };
    case 'joinWar':
      return { key: 'deal.item.joinWar', params: { who: who(i.who), against: who(i.against) } };
    case 'breakAlliance':
      return { key: 'deal.item.breakAlliance', params: { who: who(i.who), with: who(i.with) } };
    default:
      return { key: `deal.item.${i.kind}`, params: {} };
  }
}

/** Faiths of a settlement: shares, this year's pressure and its sources. */
export function faithView(world: World, s: GameState, id: string) {
  const st = s.settlements[id];
  if (!st) return null;
  return {
    pressure: faithPressure(world, s, id).map((p) => ({
      faith: religionById.get(p.faith)?.name ?? p.faith,
      bp: p.bp,
      source: p.source,
    })),
    ownerStanding: s.factions[st.owner]?.standing ?? null,
  };
}

export function sanctionedView(world: World, s: GameState, me: string | null) {
  const myFaith = me ? world.factions[me]?.religion : undefined;
  const wars = s.sanctionedWars.map((w) => {
    const auth = world.authorities.find((a) => a.id === w.by);
    return {
      id: w.id,
      byName: auth?.name ?? factionName(w.by),
      callTerm: auth?.callTerm ?? null,
      religion: religionById.get(w.religion)?.name ?? w.religion,
      target: townName(w.target),
      targetOwner: factionName(w.targetOwner),
      endsYear: dateOfTurn(w.endsTurn, s.meta.pacing, s.meta.startYear).year,
      joiners: w.joiners.map(factionName),
      canJoin:
        !!me &&
        validateCommand(world, s, { type: 'JoinSanctionedWar', factionId: me, warId: w.id }) ===
          null,
      canLeave: !!me && w.joiners.includes(me),
      isTarget: w.targetOwner === me,
    };
  });
  // A ruler of a faith without an authority, with Piety ≥ 7, may call one.
  let declare: { targets: { id: string; name: string }[] } | null = null;
  if (me && myFaith && !authorityOf(world, myFaith)) {
    const ruler = s.courts[me]?.ruler ? s.characters[s.courts[me]!.ruler!] : undefined;
    if (ruler && effectiveAttrs(world, ruler).piety >= world.religion.rulerPietyToCall)
      declare = {
        targets: sortedIds(s.settlements)
          .filter(
            (id) => s.settlements[id]!.owner !== me && isSanctionedTarget(world, s, myFaith, id),
          )
          .map((id) => ({ id, name: townName(id) })),
      };
  }
  return { wars, declare, myFaith: myFaith ? (religionById.get(myFaith)?.name ?? myFaith) : null };
}
