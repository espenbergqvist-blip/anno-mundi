/**
 * Phase 18b views for the worker: the Religion window, the faith map, and cards about religious
 * life that wait for the player's answer. Reads the state; never changes it.
 */
import {
  ACCESS,
  dateOfTurn,
  electionOdds,
  faithCost,
  faithOf,
  faithReadyTurn,
  FIGURE_ANSWERS,
  figureEffect,
  formOf,
  inCulture,
  leaderOf,
  majorityReligion,
  ordersFor,
  pilgrimRoutes,
  realmFaith,
  realmFaithOrder,
  settlementsOf,
  siteOpenTo,
  sitesNow,
  sortedIds,
  stableIds,
  standingParts,
  validateFaithCommand,
  wishOf,
  type FaithActionCommand,
  type FaithActionKind,
  type FaithFigure,
  type GameState,
  type HolySite,
  type World,
  religionOf,
} from '@anno/sim';
import type { ReligionView, StoryView } from '@anno/ui';
import { rulingCards, rulingSections } from './workerRulings.ts';
import { factionById, religionById, settlementById } from './staticData.ts';

const town = (id: string) => settlementById.get(id)?.name ?? id;
const realm = (id: string) => factionById.get(id)?.name ?? id;
const faithName = (id: string) => religionById.get(id)?.name ?? id;
const yearOf = (s: GameState, turn = s.meta.turn) =>
  dateOfTurn(turn, s.meta.pacing, s.meta.startYear).year;

/** Actions shown as buttons in the window, in this order (the rest belong to a row of a list). */
const PLAIN: readonly FaithActionKind[] = [
  'donate',
  'invite',
  'rite',
  'recognition',
  'dispensation',
  'penance',
  'escort',
  'back',
  'bishops',
];
/** Actions that need one of the realm's own towns. */
const TOWN: readonly FaithActionKind[] = ['endow', 'relic'];

/** Never offered: no such thing in this faith (as against "not now", which is shown greyed). */
const FOREIGN = new Set([
  'your faith needs no dispensation',
  'your faith has no such quarrel',
  'there is no election to influence',
  'relics are not part of your faith',
  'there is no censure to lift',
  'you hold no holy site',
]);

const figureTitle = (world: World, x: FaithFigure) =>
  formOf(world, x.faith)?.figures[x.kind] ?? x.kind;

export function religionView(world: World, s: GameState, me: string | null): ReligionView | null {
  const fd = me ? world.factions[me] : undefined;
  if (!me || !fd || !s.factions[me]) return null;
  const year = yearOf(s);
  const rf = realmFaith(s, me);
  const myFaith = religionOf(world, s, me)!;
  const form = formOf(world, myFaith);
  const led = leaderOf(world, s, me);
  const mine = settlementsOf(s.settlements, me);

  const option = (
    action: FaithActionKind,
    target?: string,
    answer?: FaithActionCommand['answer'],
  ) => {
    const cmd: FaithActionCommand = {
      type: 'FaithAction',
      factionId: me,
      action,
      ...(target !== undefined ? { target } : {}),
      ...(answer !== undefined ? { answer } : {}),
    };
    const reason = validateFaithCommand(world, s, cmd);
    return {
      action,
      target: target ?? null,
      cost:
        action === 'figure' && answer !== 'support' ? 0 : faithCost(world, s, me, action, target),
      reason,
      readyYear:
        faithReadyTurn(world, s, me, action) > s.meta.turn
          ? yearOf(s, faithReadyTurn(world, s, me, action))
          : null,
    };
  };

  const actions = PLAIN.map((a) => option(a)).filter((o) => !o.reason || !FOREIGN.has(o.reason));
  const townActions = TOWN.map((a) => {
    const towns = mine
      .map((id) => ({
        id,
        name: town(id),
        share: s.settlements[id]!.religion[myFaith] ?? 0,
      }))
      .sort((a, b) => a.share - b.share || (a.name < b.name ? -1 : 1));
    return { ...option(a, mine[0]), towns };
  }).filter((o) => !o.reason || !FOREIGN.has(o.reason));
  const enemies = s.wars.flatMap((w) => {
    const [a, b] = w.split('|') as [string, string];
    const e = a === me ? b : b === me ? a : null;
    if (!e) return [];
    const o = option('mediate', e);
    // Only realms that look to the same leader can be reconciled by that leader.
    return o.reason?.startsWith('you do not share') ? [] : [{ ...o, name: realm(e) }];
  });

  const routes = new Map<
    string,
    { coin: number; war: number; closed: number; from: Map<string, number> }
  >();
  for (const r of pilgrimRoutes(world, s)) {
    let e = routes.get(r.site);
    if (!e) routes.set(r.site, (e = { coin: 0, war: 0, closed: 0, from: new Map() }));
    e.coin += r.coin;
    if (r.shut === 'war') e.war++;
    if (r.shut === 'closed') e.closed++;
    if (r.coin) e.from.set(r.realm, (e.from.get(r.realm) ?? 0) + r.coin);
  }
  const site = (x: HolySite) => {
    const holder = s.settlements[x.settlement]?.owner ?? 'independent';
    const r = routes.get(x.id);
    const damage = faithOf(s).damage[x.id] ?? 0;
    return {
      id: x.id,
      name: x.name,
      settlement: x.settlement,
      town: town(x.settlement),
      holder: holder === 'independent' ? null : realm(holder),
      mine: holder === me,
      ours: x.faiths.includes(religionOf(world, s, me)!),
      faiths: x.faiths.map(faithName),
      rank: x.rank,
      damage,
      coin: Math.min(world.faith.pilgrimCap[x.rank - 1] ?? 0, r?.coin ?? 0),
      shutByWar: r?.war ?? 0,
      shutByPolicy: r?.closed ?? 0,
      from: [...(r?.from ?? [])]
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
        .slice(0, 3)
        .map(([f]) => realm(f)),
      open: siteOpenTo(world, s, me, x),
      repair: holder === me && damage > 0 ? option('repair', x.id) : null,
      journey: x.faiths.includes(religionOf(world, s, me)!) ? option('journey', x.id) : null,
    };
  };
  const sites = sitesNow(world, year)
    .map(site)
    .filter((x) => x.mine || x.ours)
    .sort(
      (a, b) => Number(b.mine) - Number(a.mine) || b.rank - a.rank || (a.name < b.name ? -1 : 1),
    );

  const leader = led
    ? {
        office: led.office.name,
        title: led.office.title ?? led.office.name,
        name: led.leader.name,
        age: year - led.leader.birthYear,
        since: led.leader.sinceYear,
        temper: led.leader.temper,
        piety: led.leader.piety,
        seat: town(led.leader.seat),
        status: led.leader.status,
        elected: led.office.succession === 'elected',
        censures: !!led.office.censures,
        self: led.office.holder === me,
        favours: led.leader.favours ? realm(led.leader.favours) : null,
        wish: wishOf(world, s, me),
        odds: electionOdds(world, s, led.office.id).map((o) => ({
          who: o.faction ? realm(o.faction) : null,
          pct: o.pct,
        })),
      }
    : null;

  const others = world.authorities.flatMap((o) => {
    const l = faithOf(s).leaders[o.id];
    if (!l || o.id === led?.office.id) return [];
    return [
      {
        id: o.id,
        faith: faithName(o.religion),
        office: o.name,
        title: o.title ?? o.name,
        name: l.name,
        age: year - l.birthYear,
        temper: l.temper,
        seat: town(l.seat),
        status: l.status,
      },
    ];
  });

  return {
    faith: {
      id: myFaith,
      name: faithName(myFaith),
      form: form?.form ?? 'council',
      institution: form?.institution ?? '',
      riteName: form?.riteName ?? '',
      riteText: form?.riteText ?? '',
    },
    leader,
    standing: s.factions[me]!.standing ?? 0,
    yearly: standingParts(world, s, me),
    causes: rf.causes
      .map((c) => ({ kind: c.kind, amount: c.amount, year: yearOf(s, c.turn) }))
      .reverse(),
    needs: {
      warn: world.faith.warnAt,
      interdict: world.faith.interdictAt,
      lift: world.faith.liftAt,
    },
    censure: rf.censure,
    order: realmFaithOrder(world, s, me),
    bishops: rf.bishops,
    blessedUntil: rf.blessedUntil > s.meta.turn ? yearOf(s, rf.blessedUntil) : null,
    dispensationUntil: rf.dispensationUntil > s.meta.turn ? yearOf(s, rf.dispensationUntil) : null,
    escortUntil: rf.escortUntil > s.meta.turn ? yearOf(s, rf.escortUntil) : null,
    relicAt: rf.relicAt ? town(rf.relicAt) : null,
    journey: rf.journey
      ? {
          site: world.holySites.find((x) => x.id === rf.journey!.site)?.name ?? '',
          year: yearOf(s, rf.journey.returnsTurn),
        }
      : null,
    actions,
    townActions,
    enemies,
    access: { now: rf.access, options: [...ACCESS], relevant: sites.some((x) => x.mine) },
    sites,
    orders: ordersFor(world, s, me).map((o) => {
      const here = rf.orders.includes(o.id);
      return {
        id: o.id,
        name: o.name,
        kind: o.kind,
        asks: o.asks,
        effects: [...o.effects],
        here,
        option: option(here ? 'expelOrder' : 'grantOrder', o.id),
      };
    }),
    maxOrders: world.faith.maxOrders,
    figures: faithOf(s)
      .figures.filter((x) => s.settlements[x.place]?.owner === me)
      .map((x) => ({
        id: x.id,
        name: x.name,
        title: figureTitle(world, x),
        faith: faithName(x.faith),
        ours: x.faith === religionOf(world, s, me),
        place: town(x.place),
        settlement: x.place,
        stance: x.stance,
        effect: figureEffect(world, x),
        until: yearOf(s, x.untilTurn),
        answers: FIGURE_ANSWERS.map((a) => ({ answer: a, ...option('figure', x.id, a) })),
      })),
    others,
    rulings: rulingSections(world, s, me),
  };
}

/** What a religious figure's answers do, in words, for the card. */
function answerEffects(world: World, x: FaithFigure, answer: string, ours: boolean) {
  const q = world.faith;
  const out: { key: string; params: Record<string, string | number> }[] = [];
  const stand = q.figureStanding[(FIGURE_ANSWERS as readonly string[]).indexOf(answer)] ?? 0;
  if (answer === 'support')
    out.push({ key: 'faithCard.fx.support', params: { n: q.figureSupportCost } });
  if (answer === 'host') out.push({ key: 'faithCard.fx.host', params: {} });
  if (answer === 'ignore') out.push({ key: 'faithCard.fx.ignore', params: {} });
  if (answer === 'ban') out.push({ key: 'faithCard.fx.ban', params: {} });
  if (ours && stand)
    out.push({
      key: 'faithCard.fx.standing',
      params: { n: stand > 0 ? `+${stand}` : `−${-stand}` },
    });
  return out;
}

/**
 * Cards of religious life. Decisions in the player's own realm always wait here; `news` cards
 * (a new leader, a censure) only tell. The pop-up setting decides which are shown (App.tsx).
 */
export function faithStoriesView(
  world: World,
  s: GameState,
  me: string | null,
): (StoryView & { weight: 'mine' | 'important' | 'all' })[] {
  const fd = me ? world.factions[me] : undefined;
  if (!me || !fd || !settlementsOf(s.settlements, me).length) return [];
  const out: (StoryView & { weight: 'mine' | 'important' | 'all' })[] = [];
  const year = yearOf(s);
  const rf = realmFaith(s, me);
  const led = leaderOf(world, s, me);
  if (rf.censure > 0 && led)
    out.push({
      key: `faith:censure:${rf.censure}:${led.leader.nth}`,
      weight: 'mine',
      picture: null,
      title: '@faithCard.censure.title.' + rf.censure,
      text: '@faithCard.censure.text.' + rf.censure,
      params: {
        leader: `${led.office.title} ${led.leader.name}`,
        n: s.factions[me]!.standing ?? 0,
      },
      turnsLeft: 0,
      choices: [],
    });
  for (const x of faithOf(s).figures) {
    if (x.stance !== 'new' || s.settlements[x.place]?.owner !== me) continue;
    const ours = x.faith === religionOf(world, s, me);
    out.push({
      key: `faith:figure:${x.id}`,
      weight: 'mine',
      picture: null,
      title: '@faithCard.figure.title',
      text: `@faithCard.figure.${x.kind}`,
      params: {
        name: x.name,
        title: figureTitle(world, x),
        place: town(x.place),
        faith: faithName(x.faith),
      },
      turnsLeft: Math.max(0, x.untilTurn - s.meta.turn),
      choices: FIGURE_ANSWERS.map((a) => ({
        id: a,
        label: `@faithCard.answer.${a}`,
        disabled:
          validateFaithCommand(world, s, {
            type: 'FaithAction',
            factionId: me,
            action: 'figure',
            target: x.id,
            answer: a,
          }) !== null,
        effects: answerEffects(world, x, a, ours),
      })),
    });
  }
  out.push(...rulingCards(world, s, me));
  const news = (id: string, weight: 'important' | 'all') => {
    const o = world.authorities.find((a) => a.id === id)!;
    const l = faithOf(s).leaders[id]!;
    // An office held by a realm's ruler has its own message about the succession.
    if (l.nth === 0 || l.sinceYear !== year || o.holder === me) return;
    out.push({
      key: `faith:leader:${id}:${l.nth}`,
      weight,
      picture: null,
      title: '@faithCard.leader.title',
      text: `@faithCard.leader.${l.temper}`,
      params: {
        title: o.title ?? o.name,
        name: l.name,
        faith: faithName(o.religion),
        seat: town(l.seat),
        friend: l.favours ? realm(l.favours) : '',
      },
      note: l.favours
        ? { key: 'faithCard.leader.favours', params: { realm: realm(l.favours) } }
        : null,
      turnsLeft: 0,
      choices: [],
    });
  };
  for (const o of world.authorities)
    if (faithOf(s).leaders[o.id]) news(o.id, o.id === led?.office.id ? 'important' : 'all');
  return out;
}

/** The faith most people follow in every town with people (the faith map). */
export function faithMap(world: World, s: GameState): { town: string; faith: string }[] {
  void world;
  return stableIds(s.settlements)
    .filter((id) => !s.settlements[id]!.dormant)
    .map((id) => ({ town: id, faith: majorityReligion(s.settlements[id]!.religion) }));
}

/** Realms whose culture an office covers (used by the encyclopedia and tests). */
export function officeRealms(world: World, officeId: string): string[] {
  const o = world.authorities.find((a) => a.id === officeId);
  if (!o) return [];
  return sortedIds(world.factions).filter((f) => {
    const fd = world.factions[f]!;
    return (
      fd.religion === o.religion &&
      (!o.cultures || o.cultures.some((c) => inCulture(world, fd.culture, c)))
    );
  });
}
