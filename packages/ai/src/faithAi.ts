/**
 * Phase 18b: how a computer ruler deals with religion. Guided by the ruler's Piety, the realm's
 * temperament and its purse: answers religious figures, keeps standing up, does penance, repairs
 * and opens holy sites, gives orders a home, backs a candidate and, if devout, goes on pilgrimage.
 * One paid action a turn at most. Deterministic; effort counted in work units.
 */
import {
  capitalOf,
  effectiveAttrs,
  faithCost,
  faithOf,
  leaderOf,
  ordersFor,
  postsOf,
  realmFaith,
  settlementsOf,
  siteOpenTo,
  sitesNow,
  dateOfTurn,
  validateFaithCommand,
  warKeyOf,
  wishOf,
  isLosing,
  type FaithActionCommand,
  type FaithActionKind,
  type FigureAnswer,
  type GameState,
  type World,
  religionOf,
} from '@anno/sim';
import type { Budget } from './budget.ts';

export interface FaithSettings {
  /** Standing below which a ruler of middling Piety starts giving. */
  standingGoal: number;
  /** Largest share of the treasury spent on one action, percent. */
  spendPct: number;
}

/** A small number that differs by realm, so realms do not all act on the same turn. */
function phase(f: string): number {
  let n = 0;
  for (let i = 0; i < f.length; i++) n = (n * 31 + f.charCodeAt(i)) % 9973;
  return n;
}

export function decideFaith(
  world: World,
  s: GameState,
  f: string,
  settings: FaithSettings,
  budget: Budget,
): FaithActionCommand[] {
  const fd = world.factions[f];
  const towns = settlementsOf(s.settlements, f);
  if (!fd || !s.factions[f] || !towns.length) return [];
  const out: FaithActionCommand[] = [];
  const faith = religionOf(world, s, f)!;
  const rf = realmFaith(s, f);
  const rid = s.courts[f]?.ruler;
  const ruler = rid ? s.characters[rid] : undefined;
  const piety = ruler ? effectiveAttrs(world, ruler).piety : 5;
  const devout = piety >= 7 || fd.personality === 'devout';
  const standing = s.factions[f]!.standing ?? 0;
  const treasury = s.factions[f]!.treasury;
  let paid = false;
  const act = (action: FaithActionKind, target?: string, answer?: FigureAnswer): boolean => {
    const cmd: FaithActionCommand = {
      type: 'FaithAction',
      factionId: f,
      action,
      ...(target !== undefined ? { target } : {}),
      ...(answer !== undefined ? { answer } : {}),
    };
    if (!budget.spend()) return false;
    const cost =
      action === 'figure' && answer !== 'support' ? 0 : faithCost(world, s, f, action, target);
    if (cost > 0 && (paid || cost * 100 > treasury * settings.spendPct)) return false;
    if (validateFaithCommand(world, s, cmd) !== null) return false;
    if (cost > 0) paid = true;
    out.push(cmd);
    return true;
  };

  // Religious figures who wait for an answer.
  for (const x of faithOf(s).figures) {
    if (x.stance !== 'new' || s.settlements[x.place]?.owner !== f) continue;
    const ours = x.faith === faith;
    if (!ours) act('figure', x.id, devout && x.kind === 'preacher' ? 'ban' : 'ignore');
    else if (devout && act('figure', x.id, 'support')) continue;
    else act('figure', x.id, x.kind === 'scholar' || x.kind === 'reformer' ? 'host' : 'ignore');
  }
  // The rest is weighed every fourth turn, each realm on its own turn.
  if ((s.meta.turn + phase(f)) % 4 !== 0) return out;

  if (rf.censure >= 2) act('penance');
  // Holy sites in its care: mended when it can pay, open to all unless the ruler is a zealot.
  for (const site of sitesNow(
    world,
    dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year,
  )) {
    if (s.settlements[site.settlement]?.owner !== f) continue;
    if ((faithOf(s).damage[site.id] ?? 0) >= 10) act('repair', site.id);
    if (site.faiths.length > 1 && !out.some((c) => c.action === 'access')) {
      const want = fd.personality === 'mercantile' ? 'taxed' : 'open';
      if (rf.access !== want && rf.access !== 'closed') act('access', want);
    }
  }
  const goal = settings.standingGoal + (piety - 5) * 5;
  const led = leaderOf(world, s, f);
  // A losing war with a realm of the same church: ask its head to make peace.
  if (led)
    for (const w of s.wars) {
      const [a, b] = w.split('|') as [string, string];
      const enemy = a === f ? b : b === f ? a : null;
      if (enemy && s.wars.includes(warKeyOf(f, enemy)) && isLosing(world.war, s, f, enemy))
        if (act('mediate', enemy)) break;
    }
  // What the head of the faith wishes for pleases him most.
  const wish = wishOf(world, s, f);
  if (standing < goal && wish && wish !== 'endow' && wish !== 'grantOrder') act(wish);
  if (standing < goal && !act('donate')) {
    const other = towns.find((id) => (s.settlements[id]!.religion[faith] ?? 0) < 7000);
    act('endow', other ?? towns[0]);
  }
  // A worldly ruler in good standing takes the bishops into his own hand, and gives way in time.
  const grasping = piety <= 3 && standing >= 20;
  if (grasping !== rf.bishops && (grasping || standing < 0)) act('bishops');
  const capital = capitalOf(world, s.factions, f) ?? towns[0]!;
  const uneasy = towns.some((id) => s.settlements[id]!.order < 8000);
  if (uneasy) act('rite');
  if (devout && rf.orders.length < world.faith.maxOrders) {
    const open = ordersFor(world, s, f).filter((o) => !rf.orders.includes(o.id));
    const pick = open[(phase(f) + rf.orders.length) % Math.max(1, open.length)];
    if (pick) act('grantOrder', pick.id);
  }
  if (devout && standing >= 40) {
    act('relic', capital);
    act('recognition');
  }
  if (led?.office.succession === 'elected' && fd.personality !== 'defensive' && standing >= 30)
    act('back');
  // A devout ruler with no war on his hands and an heir at home may travel.
  if (
    piety >= 7 &&
    rid &&
    s.courts[f]?.heir &&
    !s.wars.some((w) => w.split('|').includes(f)) &&
    !postsOf(s.armies, s.settlements).get(rid)
  ) {
    const goalSite = sitesNow(world, dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year)
      .filter((x) => x.rank === 3 && siteOpenTo(world, s, f, x))
      .map((x) => x.id)[0];
    if (goalSite) act('journey', goalSite);
  }
  return out;
}
