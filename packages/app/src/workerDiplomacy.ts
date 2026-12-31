/** Phase 5 views for the worker: relations, deals, offers, religion and Sanctioned Wars. */
import {
  settlementsOf,
  alliesOf,
  attitude,
  authorityOf,
  dateOfTurn,
  effectiveAttrs,
  clericWork,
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
  knownRealms,
  type StoryEffect,
  capitalOf,
  memoriesOf,
  temperamentOf,
  groupOf,
  type EventPictureRow,
  religionOf,
} from '@anno/sim';
import { eventPictureById, factionById, religionById, settlementById } from './staticData.ts';
import { factionColor } from './colors.ts';
import { wantsOf } from './workerAmbitions.ts';

/** Phase 15b: the art setting of each culture (or its group), for events that come to every realm. */
const CULTURE_SETTING: Record<string, EventPictureRow['setting']> = {
  iberian: 'iberia',
  andalusi: 'iberia',
  norse: 'norse',
  greek: 'byzantine',
  caucasian: 'caucasus',
  nubian: 'nubia',
  ethiopian: 'nubia',
  korean: 'korea',
  japanese: 'japan',
  vietic: 'vietnam',
  malay_javanese: 'malay',
  polynesian: 'polynesia',
  latin_west: 'latin',
  norse_gaelic: 'norse',
  slavic_carpathian: 'slavic',
  byzantine_caucasus: 'byzantine',
  arab_andalusi: 'islamic_west',
  persianate_turkic: 'persia',
  steppe: 'steppe',
  sahelian: 'sahel',
  nile_horn: 'nubia',
  swahili_southern: 'sahel',
  south_asia: 'south_asia',
  east_asia: 'east_asia',
  southeast_asia: 'khmer',
  mesoamerica: 'mesoamerica',
  andes: 'andes',
  americas_oceania: 'polynesia',
};

/** An event's picture; one marked `ownSetting` is drawn in the style of the realm's culture. */
export function pictureFor(world: World, event: string, culture: string): EventPictureRow | null {
  const pic = eventPictureById.get(event);
  if (!pic?.ownSetting) return pic ?? null;
  const group = groupOf(world, culture);
  const setting = CULTURE_SETTING[culture] ?? CULTURE_SETTING[group] ?? pic.setting;
  return { ...pic, setting };
}

const factionName = (f: string) =>
  f === 'independent' ? 'Independent' : (factionById.get(f)?.name ?? f);
const colorOf = (f: string) => factionColor(f);
const townName = (id: string) => settlementById.get(id)?.name ?? id;
const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;

export function relationsView(world: World, s: GameState, me: string | null) {
  if (!me) return null;
  const myFaith = religionOf(world, s, me) ?? '';
  const auth = authorityOf(world, myFaith);
  const rows = sortedIds(s.factions)
    .filter((f) => f !== me && f !== 'independent')
    .filter((f) => settlementsOf(s.settlements, f).length > 0)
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
        religion: religionById.get(religionOf(world, s, f) ?? '')?.name ?? '',
        stance,
        overlord: r.stance === 'overlordship' ? r.overlord : null,
        attitude: theirs.total,
        attitudeParts: theirs.parts,
        // Phase 15a: what their ruler remembers about us, and how they hold grudges.
        temperament: temperamentOf(world, s, f),
        memories: memoriesOf(s, f, me).map((m) => ({
          kind: m.kind,
          value: m.amount,
          year: dateOfTurn(m.turn, s.meta.pacing, s.meta.startYear).year,
          place: m.place ? townName(m.place) : null,
        })),
        wants: wantsOf(world, s, f),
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
        settlements: settlementsOf(s.settlements, f).length,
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
/**
 * What one realm is to another on the map of relations: a treaty or a war, or without one what they
 * think of us (`friendly`, `hostile`, from the same bounds as the colours in the Diplomacy window).
 * `vassal`: it is our vassal; `overlord`: we are its vassal; `none`: no contact.
 */
export type Tie =
  | 'own'
  | 'alliance'
  | 'vassal'
  | 'overlord'
  | 'peace'
  | 'ceasefire'
  | 'friendly'
  | 'neutral'
  | 'hostile'
  | 'war'
  | 'none';

/**
 * The ties of `from` with every realm that still holds a town, as `me` knows them. For another realm
 * than one's own only wars and treaties are told, not who likes whom; and only of realms one is in
 * contact with, as in the Diplomacy window (null otherwise). `me` null: an observer, who sees all.
 */
export function realmTies(world: World, s: GameState, me: string | null, from: string) {
  if (!s.factions[from] || from === 'independent') return null;
  if (me && from !== me && !inContact(world, s, me, from)) return null;
  const known = me ? knownRealms(world, s, me) : null;
  const ties: Record<string, { tie: Tie; attitude: number | null }> = {};
  for (const f of sortedIds(s.factions)) {
    if (f === 'independent' || !settlementsOf(s.settlements, f).length) continue;
    if (known && !known.has(f)) continue;
    if (f === from) {
      ties[f] = { tie: 'own', attitude: null };
      continue;
    }
    if (me && !inContact(world, s, me, f)) {
      ties[f] = { tie: 'none', attitude: null };
      continue;
    }
    const stance = stanceOf(s, from, f);
    const theirs = from === me ? attitude(world, s, f, me).total : null;
    const tie: Tie =
      stance === 'overlordship'
        ? relationOf(s, from, f).overlord === from
          ? 'vassal'
          : 'overlord'
        : stance !== 'neutral'
          ? stance
          : theirs !== null && theirs >= 30
            ? 'friendly'
            : theirs !== null && theirs <= -30
              ? 'hostile'
              : 'neutral';
    ties[f] = { tie, attitude: theirs };
  }
  return { me, from, ties };
}
export type RealmTies = NonNullable<ReturnType<typeof realmTies>>;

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
    // Review B8: never offer to break their alliance with yourself.
    theirAllies: alliesOf(s, target)
      .filter((f) => f !== me)
      .map((f) => ({ id: f, name: factionName(f) })),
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
  // Review 3b (14 December 2026): why they would say yes or no, and the coin that would tip a
  // refusal (searched with the same rule the computer uses; none if no amount within the
  // treasury would do, or the deal is blocked for another reason).
  let tipCoin: number | null = null;
  const blocked = problems.some((p) => p !== null);
  if (!human && !v.accepts && !blocked) {
    const purse = Math.max(0, s.factions[me]?.treasury ?? 0);
    const paid = (amount: number) =>
      valueDeal(world, s, me, target, [...items, { kind: 'payment', from: me, amount, years: 0 }])
        .accepts;
    if (purse > 0 && paid(purse)) {
      let lo = 0;
      let hi = purse;
      while (hi - lo > 1) {
        const mid = Math.trunc((lo + hi) / 2);
        if (paid(mid)) hi = mid;
        else lo = mid;
      }
      tipCoin = hi;
    }
  }
  return {
    problems,
    likelihood: human ? null : v.likelihood,
    attitude: v.attitude,
    worth: human
      ? null
      : {
          items: v.parts.map((p) => p.value),
          attitude: v.attitude * world.diplomacy.attitudeWeight,
          fear: v.fear,
          total: v.total - world.diplomacy.acceptThreshold,
        },
    tipCoin,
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
    pressure: [
      // Owner request (26 December 2026): the priests here, under their own faith's name for them; first,
      // since the ruler can do something about them.
      ...clericWork(world, s, id).map((w) => ({
        faith: religionById.get(w.faith)?.name ?? w.faith,
        bp: w.bp,
        source: 'cleric',
        people: { n: w.working.length, kind: religionById.get(w.faith)?.clericName ?? null },
      })),
      ...faithPressure(world, s, id).map((p) => ({
        faith: religionById.get(p.faith)?.name ?? p.faith,
        bp: p.bp,
        source: p.source,
      })),
    ],
    ownerStanding: s.factions[st.owner]?.standing ?? null,
  };
}

export function sanctionedView(world: World, s: GameState, me: string | null) {
  const myFaith = me ? religionOf(world, s, me) : undefined;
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

/** Pending realm events for the player, ready for the event window (Phase 6b). */
export function storiesView(world: World, s: GameState, me: string | null) {
  if (!me) return [];
  const capital = capitalOf(world, s.factions, me) ?? '';
  const place = (p: string) => townName(p === 'capital' ? capital : p);
  const describe = (e: StoryEffect): { key: string; params: Record<string, string | number> } => {
    switch (e.kind) {
      case 'treasury':
        return {
          key: e.value >= 0 ? 'story.fx.coinGain' : 'story.fx.coinLoss',
          params: { n: Math.abs(e.value) },
        };
      case 'reputation':
        return { key: 'story.fx.reputation', params: { n: e.value } };
      case 'standing':
        return { key: 'story.fx.standing', params: { n: e.value } };
      case 'trait':
        return {
          key: `${e.gain > 0 ? 'story.fx.traitGain' : 'story.fx.traitLoss'}.${e.who}`,
          params: { trait: world.traits[e.trait]?.levels[0]?.label ?? e.trait },
        };
      case 'population':
        return { key: 'story.fx.population', params: { place: place(e.settlement), n: e.pct } };
      case 'buildingLevel':
        return {
          key: 'story.fx.building',
          params: {
            place: place(e.settlement),
            building: world.buildings[e.chain]?.name ?? e.chain,
          },
        };
      case 'units':
        return {
          key: 'story.fx.units',
          params: {
            count: e.count,
            unit: world.units[e.unit]?.name ?? e.unit,
            place: place(e.settlement),
          },
        };
      case 'faith':
        return {
          key: 'story.fx.faith',
          params: {
            place: place(e.settlement),
            religion: religionById.get(e.religion)?.name ?? e.religion,
            n: Math.trunc(e.bp / 100),
          },
        };
      case 'grievance':
        return { key: 'story.fx.grievance', params: { faction: factionName(e.faction) } };
    }
  };
  return (s.story?.pending ?? [])
    .filter((p) => p.faction === me)
    .flatMap((p) => {
      const ev = world.stories[p.event];
      if (!ev) return [];
      return [
        {
          key: p.key,
          picture: pictureFor(world, p.event, world.factions[me]?.culture ?? ''),
          title: ev.title,
          text: ev.text,
          turnsLeft: Math.max(0, p.expiresTurn - s.meta.turn),
          choices: ev.choices.map((c) => ({
            id: c.id,
            label: c.label,
            effects: c.effects.map(describe),
          })),
        },
      ];
    });
}
