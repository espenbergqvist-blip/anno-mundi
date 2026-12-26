/**
 * Phase 18d (R12): how a computer ruler answers calls, movements, claimants and other faiths.
 * What it does follows from the ruler's Piety, the realm's temperament, its purse and its wars,
 * never from which faith it is. Weighed once in a while, each realm on its own turn; effort is
 * counted in work units.
 */
import {
  answerOf,
  counterTarget,
  dateOfTurn,
  deriveRng,
  effectiveAttrs,
  faithOf,
  follows,
  isSanctionedTarget,
  movementDef,
  newRealmFor,
  policyTo,
  realmFaith,
  realmShares,
  religionOf,
  rollBp,
  rulingCost,
  salt,
  settlementsOf,
  sitesNow,
  sortedIds,
  truceRivals,
  turnsForYears,
  validateFaithRuling,
  LATIN,
  ORTHODOX,
  type FaithPolicy,
  type FaithRuling,
  type GameState,
  type MovementAnswer,
  type RulingKind,
  type World,
} from '@anno/sim';
import type { Budget } from './budget.ts';

export interface RulingSettings {
  /** Largest share of the treasury spent on one ruling, percent. */
  spendPct: number;
  /** Yearly chance (bp) that a ruler takes the faith of most of the people. */
  convertBp: number;
}

export function decideRulings(
  world: World,
  s: GameState,
  f: string,
  settings: RulingSettings,
  budget: Budget,
): FaithRuling[] {
  const fd = world.factions[f];
  const towns = settlementsOf(s.settlements, f);
  if (!fd || !s.factions[f] || !towns.length) return [];
  const own = salt(f);
  const wars = s.sanctionedWars;
  // The rest is weighed once in four turns, as other religious choices are; holy wars that
  // concern the realm itself are weighed at once.
  const due = (s.meta.turn + own) % 4 === 1;
  const faith = religionOf(world, s, f)!;
  const mine = wars.some(
    (w) => w.spoils?.winner === f || (!w.spoils && (w.targetOwner === f || w.religion === faith)),
  );
  if (!due && !mine) return [];
  const out: FaithRuling[] = [];
  const rid = s.courts[f]?.ruler;
  const ruler = rid ? s.characters[rid] : undefined;
  const piety = ruler ? effectiveAttrs(world, ruler).piety : 5;
  const devout = piety >= 7 || fd.personality === 'devout';
  const mild = piety <= 4 || fd.personality === 'mercantile' || fd.personality === 'defensive';
  const standing = s.factions[f]!.standing ?? 0;
  const treasury = s.factions[f]!.treasury;
  const fighting = s.wars.filter((w) => w.split('|').includes(f)).length;
  let rng = deriveRng(s.rng, salt(`${f}|rulings|${s.meta.turn}`));
  const roll = (bp: number): boolean => {
    const [hit, next] = rollBp(rng, bp);
    rng = next;
    return hit;
  };
  let spent = 0;
  const act = (ruling: RulingKind, target: string, choice?: string, other?: string): boolean => {
    if (!budget.spend()) return false;
    const cmd: FaithRuling = {
      type: 'FaithRuling',
      factionId: f,
      ruling,
      target,
      ...(choice !== undefined ? { choice } : {}),
      ...(other !== undefined ? { other } : {}),
    };
    const cost = rulingCost(world, s, f, ruling, choice);
    if (cost && (spent || cost * 100 > treasury * settings.spendPct)) return false;
    if (validateFaithRuling(world, s, cmd) !== null) return false;
    spent += cost;
    out.push(cmd);
    return true;
  };

  for (const w of wars) {
    if (w.spoils) {
      if (w.spoils.winner !== f) continue;
      // A town far from home goes to a new realm or a companion; one next door is kept.
      const near = (world.neighbours[w.target] ?? []).some((n) => s.settlements[n]?.owner === f);
      const friend = sortedIds(w.score)
        .filter((x) => x !== f && s.factions[x])
        .find((x) => (world.neighbours[w.target] ?? []).some((n) => s.settlements[n]?.owner === x));
      if (!near && newRealmFor(world, s, w) && act('spoils', w.id, 'newRealm')) continue;
      if (!near && friend && act('spoils', w.id, 'give', friend)) continue;
      act('spoils', w.id, 'keep');
      continue;
    }
    if (w.targetOwner === f) {
      if (!w.defences.includes('fortify')) act('defend', w.id, 'fortify');
      const rival = truceRivals(world, s, f, w)[0];
      if (rival) act('defend', w.id, 'truce', rival);
      const holy = sitesNow(world, dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year);
      if (holy.some((x) => x.settlement === w.target) && (mild || fighting >= 3))
        act('defend', w.id, 'negotiate');
      if (devout && fighting < 3 && counterTarget(world, s, f, w)) act('defend', w.id, 'counter');
      continue;
    }
    if (w.religion !== faith || w.answers[f] || w.joiners.includes(f)) continue;
    // Those near the goal decide in diplomacy whether to march; the rest give, promise or decline.
    if (s.meta.turn < w.declaredTurn + 1) continue;
    const close = towns.some((id) => (world.neighbours[id] ?? []).includes(w.target));
    if ((devout || standing < 0) && fighting < 3 && act('answerCall', w.id, 'pay')) continue;
    if (close && devout) act('answerCall', w.id, 'promise');
    else if (mild || fighting >= 2) act('answerCall', w.id, 'refuse');
  }
  if (!due) return out;

  // Movements in its towns.
  for (const m of faithOf(s).movements) {
    const here = sortedIds(m.towns).filter((t) => s.settlements[t]?.owner === f);
    const d = here.length ? movementDef(world, m.id) : undefined;
    if (!d || m.broken) continue;
    const support = Math.trunc(here.reduce((n, t) => n + m.towns[t]!, 0) / here.length);
    const sharp = d.kind === 'dissent' || d.kind === 'doctrine';
    let want: MovementAnswer = 'tolerate';
    if (sharp && support >= 25) {
      if (devout && fd.personality === 'expansionist') want = 'suppress';
      else if (devout) want = 'debate';
      else want = standing < -20 || mild ? 'reform' : 'debate';
    } else if (!sharp && devout && support >= 25) want = 'adopt';
    if (m.answers[f] === undefined || (answerOf(m, f) !== want && support >= 40))
      if (!act('movement', m.id, want) && m.answers[f] === undefined)
        act('movement', m.id, 'tolerate');
  }

  // Once a year or so: the larger questions. Chances are for a turn that comes once in four.
  const years = Math.max(1, Math.trunc((4 * 12) / Math.max(1, turnsForYears(12, s.meta.pacing))));
  if (devout && fighting === 0 && standing >= 30 && roll(400 * years)) {
    const near = new Set<string>();
    for (const id of towns) for (const n of world.neighbours[id] ?? []) near.add(n);
    const people = (id: string) => s.settlements[id]!.population;
    const goal = [...near]
      .filter((id) => s.settlements[id]?.owner !== f && isSanctionedTarget(world, s, faith, id))
      .sort((a, b) => people(b) - people(a) || (a < b ? -1 : 1))[0];
    if (goal) act('petition', goal);
  }
  const rf = realmFaith(s, f);
  for (const office of world.authorities) {
    const rivals = faithOf(s).rivals[office.id] ?? [];
    if (!rivals.length || !follows(world, s, office, f)) continue;
    if (standing >= 40 && roll(1000 * years)) act('council', office.id);
    // One who quarrels with the leader he recognises looks to the other.
    else if (standing <= -30 && roll(1500 * years))
      act('recognise', office.id, rf.recognises ? 'seat' : rivals[0]!.id);
  }
  if (faith === LATIN || faith === ORTHODOX) {
    const { broken, tension } = faithOf(s).schism;
    if (broken) {
      if (standing >= 40 && !devout && roll(300 * years)) act('schism', 'churches', 'union');
    } else if (tension >= 50 && (mild || devout) && roll(15 * years))
      act('schism', 'churches', mild ? 'soften' : 'worsen');
  }
  // The people of other faiths.
  const shares = realmShares(s, f);
  const crownShare = shares.find((x) => x.faith === faith)?.share ?? 0;
  for (const x of shares) {
    if (x.faith === faith || x.share < 800) continue;
    const uneasy = towns.some(
      (t) => s.settlements[t]!.order < 7500 && (s.settlements[t]!.religion[x.faith] ?? 0) >= 4000,
    );
    let want: FaithPolicy = 'tolerated';
    if (uneasy) want = 'protected';
    else if (mild) want = piety <= 3 && x.share < 3000 ? 'taxed' : 'protected';
    else if (devout && fd.personality === 'expansionist' && x.share < 2000) want = 'restricted';
    else if (treasury < 2000) want = 'taxed';
    if (policyTo(s, f, x.faith) !== want) act('policy', x.faith, want);
  }
  const most = shares[0];
  if (
    most &&
    most.faith !== faith &&
    most.share >= 6000 &&
    crownShare < 2500 &&
    piety <= 8 &&
    roll(settings.convertBp * years)
  )
    act('convert', most.faith);
  return out;
}
