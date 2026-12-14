/**
 * The deterministic battle resolver (brief §6). One function settles field
 * battles, assaults and sallies for players, the AI and previews. Integer
 * arithmetic only; randomness comes from the RNG passed in, so a preview can
 * use derived streams without touching the game RNG.
 */
import type { Balance, Unit } from '../data/schemas.ts';
import { nextInt, type RngState } from '../rng.ts';

export type Stance = 'aggressive' | 'balanced' | 'defensive' | 'hold';
export const STANCES: readonly Stance[] = ['aggressive', 'balanced', 'defensive', 'hold'];

export interface BattleUnitInput {
  unit: Unit;
  men: number;
  exp: number;
}

export interface BattleSideInput {
  owner: string;
  units: readonly BattleUnitInput[];
  command: number;
  stance: Stance;
  /** Fighting on its own territory (+1 morale, brief §6). */
  homeSoil: boolean;
  /** Morale points from the general's traits and retinue (Phase 4). */
  moraleBonus?: number;
  /** The leader's quality: extra damage dealt, in percent (owner request, Phase 4). */
  leaderPct?: number;
}

export interface Battlefield {
  /** Terrain key of the battle tile. */
  terrain: string;
  /** The attacker crosses a river to reach the defender. */
  riverCrossing: boolean;
  /** Defender wall multiplier in hundredths (100 = no walls). */
  wallPct: number;
  /** Phase 17b (N3): the walls' level (0–5), for archers on the walls; 0 or absent in the field. */
  wallLevel?: number;
}

export interface BattleRules {
  maxRounds: number;
  meleeDivisor: number;
  missileDivisor: number;
  chargeDivisor: number;
  randomPct: readonly number[];
  matchupPct: readonly number[];
  flankCapPct: number;
  forestCoverPct: number;
  riverAttackPct: number;
  stancePct: readonly number[];
  routBasePct: number;
  pursuitPct: number;
  mountedDamagePct: number;
  /** Extra damage per point of the leader's Command, in percent (owner request, Phase 4). */
  leaderPctPerCommand: number;
  mountedToughnessPct: number;
  /** Phase 17b (N9): beaten armies break. */
  defeatsToBreak: number;
  hugeArmyMen: number;
  wearinessTurns: number;
  wearinessMorale: number;
  scatterPctPerDefeat: number;
  scatterMaxPct: number;
  /** Phase 17b (N3): extra damage for defending missile troops on walls, percent, by wall level. */
  wallMissilePct: readonly number[];
  /** Phase 17b (N2): morale opposing horses lose to [elephants, camels]. */
  fearMorale: readonly number[];
  /** Phase 17b (N2): foot with at most this armour counts as unarmoured against missiles. */
  unarmouredMaxArmour: number;
  /** Phase 17b-2: share (percent) of the blows beyond a destroyed company that reach the next. */
  carryOverPct: number;
  /** Phase 17b-2: 1 = each company faces the enemy company opposite it; 0 = all strike the first. */
  faceOpposite: number;
  /** Design review (14 December 2026): attackers' blows are divided by this (percent) when the defender holds hills or mountains. */
  highGroundPct?: number;
  /** Design review (14 December 2026): extra damage per experience point of a company, percent. */
  expDamagePct?: number;
}

export function battleRulesFrom(balance: Balance): BattleRules {
  const v = (k: string) => {
    const e = balance[k];
    if (!e) throw new Error(`balance.json is missing "${k}"`);
    return e.value;
  };
  return {
    maxRounds: v('battle.maxRounds') as number,
    meleeDivisor: v('battle.meleeDivisor') as number,
    missileDivisor: v('battle.missileDivisor') as number,
    chargeDivisor: v('battle.chargeDivisor') as number,
    randomPct: v('battle.randomPct') as number[],
    matchupPct: v('battle.matchupPct') as number[],
    flankCapPct: v('battle.flankCapPct') as number,
    forestCoverPct: v('battle.forestCoverPct') as number,
    riverAttackPct: v('battle.riverAttackPct') as number,
    stancePct: v('battle.stancePct') as number[],
    routBasePct: v('battle.routBasePct') as number,
    pursuitPct: v('battle.pursuitPct') as number,
    mountedDamagePct: v('battle.mountedDamagePct') as number,
    leaderPctPerCommand: v('battle.leaderPctPerCommand') as number,
    mountedToughnessPct: v('battle.mountedToughnessPct') as number,
    defeatsToBreak: v('battle.defeatsToBreak') as number,
    hugeArmyMen: v('battle.hugeArmyMen') as number,
    wearinessTurns: v('battle.wearinessTurns') as number,
    wearinessMorale: v('battle.wearinessMorale') as number,
    scatterPctPerDefeat: v('battle.scatterPctPerDefeat') as number,
    scatterMaxPct: v('battle.scatterMaxPct') as number,
    wallMissilePct: v('siege.wallMissilePct') as number[],
    fearMorale: v('battle.fearMorale') as number[],
    unarmouredMaxArmour: v('battle.unarmouredMaxArmour') as number,
    carryOverPct: v('battle.carryOverPct') as number,
    faceOpposite: v('battle.faceOpposite') as number,
    highGroundPct: v('battle.highGroundPct') as number,
    expDamagePct: v('battle.expDamagePct') as number,
  };
}

/** Events a narrative can be written from (original templates in the locale file). */
export type BattleEventKind =
  | 'wallArchers'
  | 'volleys'
  | 'charge'
  | 'spearsHeld'
  | 'elephantsScaredHorse'
  | 'camelsScaredHorse'
  | 'rodeDown'
  | 'flanked'
  | 'wallsHeld'
  | 'riverHeld'
  | 'rout'
  | 'pursuit'
  | 'stalemate';

export interface BattleEvent {
  kind: BattleEventKind;
  side: 'attacker' | 'defender';
  round: number;
}

export interface BattleResult {
  winner: 'attacker' | 'defender';
  rounds: number;
  /** Men lost per unit, same order as the inputs. */
  attackerLosses: number[];
  defenderLosses: number[];
  /** Units that ended routed (survivors retreat). */
  attackerRouted: boolean[];
  defenderRouted: boolean[];
  /** Total remaining strength per round (for the report chart), round 0 = start. */
  strength: { attacker: number; defender: number }[];
  events: BattleEvent[];
  decisive: boolean;
  rng: RngState;
}

export interface BattleResolver {
  resolve(
    attacker: BattleSideInput,
    defender: BattleSideInput,
    field: Battlefield,
    rng: RngState,
  ): BattleResult;
}

interface Fighter {
  u: Unit;
  start: number;
  men: number;
  routed: boolean;
  mounted: boolean;
  missile: boolean;
  spear: boolean;
  heavy: boolean;
  light: boolean;
  elephant: boolean;
  camel: boolean;
  morale: number;
  exp: number;
}

const ROUGH = new Set(['jungle', 'marsh', 'mountains', 'high_mountains']);
const COVER = new Set(['forest', 'jungle']);
const OPEN = new Set(['plains', 'grassland', 'steppe', 'desert', 'tundra']);
const HIGH = new Set(['hills', 'mountains', 'high_mountains']);

function fighters(side: BattleSideInput): Fighter[] {
  return side.units.map((b) => {
    const t = b.unit.tags;
    return {
      u: b.unit,
      start: b.men,
      men: b.men,
      routed: b.men <= 0,
      mounted: t.includes('cavalry') || t.includes('camel') || t.includes('elephant'),
      missile: b.unit.missile > 0 && t.includes('missile'),
      spear: t.includes('spear'),
      heavy: t.includes('heavy'),
      light: t.includes('light') || t.includes('levy'),
      elephant: t.includes('elephant'),
      camel: t.includes('camel'),
      exp: b.exp,
      morale:
        b.unit.morale +
        side.command +
        (side.homeSoil ? 1 : 0) +
        Math.trunc(b.exp / 3) +
        (side.moraleBonus ?? 0),
    };
  });
}

function stanceIndex(s: Stance): number {
  return STANCES.indexOf(s);
}

function strengthOf(fs: readonly Fighter[]): number {
  let total = 0;
  for (const f of fs)
    if (!f.routed) total += f.men * (f.u.attack + f.u.defence + f.u.armour + f.u.missile + 1);
  return total;
}

function rand(rng: RngState, lo: number, hi: number): [number, RngState] {
  const [v, next] = nextInt(rng, hi - lo + 1);
  return [lo + v, next];
}

/** Picks the target: the first standing enemy in line order (melee front, then flanks, then missile, then the rest). */
/** The enemy company opposite the given place in our line (wrapping round), or null. */
function facing(front: readonly Fighter[], slot: number): Fighter | null {
  for (let k = 0; k < front.length; k++) {
    const e = front[(slot + k) % front.length]!;
    if (!e.routed && e.men > 0) return e;
  }
  return null;
}

/** The standing companies in the order blows reach them: foot, then horse, then missile troops. */
function lineOrder(fs: readonly Fighter[]): Fighter[] {
  const rank = (e: Fighter) => (!e.mounted && !e.missile ? 0 : e.mounted ? 1 : 2);
  const standing = fs.filter((f) => !f.routed && f.men > 0);
  // A stable sort keeps the order the companies were listed in within each rank.
  return standing
    .map((f, i) => ({ f, i, r: rank(f) }))
    .sort((x, y) => x.r - y.r || x.i - y.i)
    .map((x) => x.f);
}

function target(enemies: readonly Fighter[], forMissile: boolean): Fighter | null {
  let best: Fighter | null = null;
  let bestRank = 99;
  for (const e of enemies) {
    if (e.routed) continue;
    const rank = forMissile
      ? e.mounted
        ? 1
        : e.missile
          ? 2
          : 0
      : !e.mounted && !e.missile
        ? 0
        : e.mounted
          ? 1
          : 2;
    if (rank < bestRank) {
      best = e;
      bestRank = rank;
    }
  }
  return best;
}

/** Resolves one battle. Pure: the same inputs and RNG always give the same result. */
export function resolveBattle(
  rules: BattleRules,
  attacker: BattleSideInput,
  defender: BattleSideInput,
  field: Battlefield,
  rngIn: RngState,
): BattleResult {
  let rng = rngIn;
  const A = fighters(attacker);
  const D = fighters(defender);
  const events: BattleEvent[] = [];
  const strength = [{ attacker: strengthOf(A), defender: strengthOf(D) }];
  const [lo = 80, hi = 120] = rules.randomPct;
  const [
    spearVsCav = 150,
    cavVsMissile = 150,
    heavyVsLight = 120,
    roughMounted = 70,
    chargeVsLight = 100,
    missileVsUnarmoured = 100,
    camelVsHorse = 120,
  ] = rules.matchupPct;
  const [elephantFear = 2, camelFear = 0] = rules.fearMorale;
  const rough = ROUGH.has(field.terrain);
  const open = OPEN.has(field.terrain);
  const cover = COVER.has(field.terrain) ? rules.forestCoverPct : 0;
  const sp = (s: Stance, taken: boolean) =>
    rules.stancePct[stanceIndex(s) * 2 + (taken ? 1 : 0)] ?? 100;

  // Flanking (abstracted): more mobile units in open terrain gives a capped bonus; Hold Position halves the opponent's.
  const mobile = (fs: Fighter[]) => fs.filter((f) => f.mounted && !f.elephant).length;
  const total = (fs: Fighter[]) => Math.max(1, fs.length);
  let flankA = 0;
  let flankD = 0;
  if (open) {
    const diff =
      Math.trunc((mobile(A) * 100) / total(A)) - Math.trunc((mobile(D) * 100) / total(D));
    if (diff > 0) flankA = Math.min(rules.flankCapPct, Math.trunc(diff / 2));
    if (diff < 0) flankD = Math.min(rules.flankCapPct, Math.trunc(-diff / 2));
    if (defender.stance === 'hold') flankA = Math.trunc(flankA / 2);
    if (attacker.stance === 'hold') flankD = Math.trunc(flankD / 2);
    if (flankA > 0) events.push({ kind: 'flanked', side: 'attacker', round: 1 });
    if (flankD > 0) events.push({ kind: 'flanked', side: 'defender', round: 1 });
  }
  // Elephants lower opposing cavalry morale; camels unsettle horses (Phase 17b, N2).
  if (A.some((f) => f.elephant))
    for (const f of D) if (f.mounted && !f.elephant) f.morale -= elephantFear;
  if (D.some((f) => f.elephant))
    for (const f of A) if (f.mounted && !f.elephant) f.morale -= elephantFear;
  if (A.some((f) => f.elephant) && D.some((f) => f.mounted && !f.elephant))
    events.push({ kind: 'elephantsScaredHorse', side: 'attacker', round: 1 });
  if (D.some((f) => f.elephant) && A.some((f) => f.mounted && !f.elephant))
    events.push({ kind: 'elephantsScaredHorse', side: 'defender', round: 1 });
  const horse = (f: Fighter) => f.mounted && !f.elephant && !f.camel;
  if (camelFear > 0) {
    if (A.some((f) => f.camel) && D.some(horse)) {
      for (const f of D) if (horse(f)) f.morale -= camelFear;
      events.push({ kind: 'camelsScaredHorse', side: 'attacker', round: 1 });
    }
    if (D.some((f) => f.camel) && A.some(horse)) {
      for (const f of A) if (horse(f)) f.morale -= camelFear;
      events.push({ kind: 'camelsScaredHorse', side: 'defender', round: 1 });
    }
  }

  const kills = new Map<Fighter, number>();
  const hit = (f: Fighter, n: number) => kills.set(f, (kills.get(f) ?? 0) + n);
  let rounds = 0;
  let missileKillsA = 0;
  let missileKillsD = 0;

  // Phase 17b (owner request N3): archers, crossbowmen and slingers shoot better from walls.
  const wallLevel = field.wallPct > 100 ? (field.wallLevel ?? 0) : 0;
  const wallMissile =
    rules.wallMissilePct[Math.max(0, Math.min(rules.wallMissilePct.length - 1, wallLevel))] ?? 0;
  if (wallMissile > 0 && D.some((f) => f.missile))
    events.push({ kind: 'wallArchers', side: 'defender', round: 1 });

  /** Damage multiplier (percent) for one side's attacks this round. */
  const sideMult = (side: 'A' | 'D') => {
    const me = side === 'A' ? attacker : defender;
    const them = side === 'A' ? defender : attacker;
    let pct = Math.trunc((sp(me.stance, false) * sp(them.stance, true)) / 100);
    pct = Math.trunc((pct * (100 + (me.leaderPct ?? 0))) / 100);
    pct = Math.trunc((pct * (100 + (side === 'A' ? flankA : flankD))) / 100);
    if (side === 'A' && field.riverCrossing) pct = Math.trunc((pct * rules.riverAttackPct) / 100);
    if (side === 'A' && field.wallPct > 100) pct = Math.trunc((pct * 100) / field.wallPct);
    // Design review: the defender holding high ground is harder to reach.
    if (side === 'A' && HIGH.has(field.terrain) && (rules.highGroundPct ?? 100) > 100)
      pct = Math.trunc((pct * 100) / rules.highGroundPct!);
    return pct;
  };

  for (let round = 1; round <= rules.maxRounds; round++) {
    rounds = round;
    kills.clear();
    for (const side of ['A', 'D'] as const) {
      const mine = side === 'A' ? A : D;
      const theirs = side === 'A' ? D : A;
      const mult = sideMult(side);
      // Phase 17b-2: with `battle.faceOpposite` on, companies face the enemy company opposite them
      // in the line instead of all striking the first one, so each matchup is fought out.
      const front = rules.faceOpposite ? lineOrder(theirs) : [];
      let slot = 0;
      for (const f of mine) {
        if (f.routed || f.men <= 0) continue;
        const mySlot = slot++;
        // Design review: veterans strike harder, not only stand longer.
        const fm = Math.trunc((mult * (100 + f.exp * (rules.expDamagePct ?? 0))) / 100);
        // Missile phase.
        if (f.missile) {
          const t = facing(front, mySlot) ?? target(theirs, true);
          if (t) {
            let r: number;
            [r, rng] = rand(rng, lo, hi);
            let k = Math.trunc(
              (f.men * f.u.missile * r * fm * (100 - cover)) /
                (rules.missileDivisor * (2 * t.u.armour + 2) * 100 * 100 * 100),
            );
            // Horse archers in the open skirmish for 3 rounds instead of closing.
            if (f.mounted && open && round <= 3) k = Math.trunc((k * 3) / 2);
            if (side === 'D' && wallMissile > 0) k = Math.trunc((k * (100 + wallMissile)) / 100);
            // Phase 17b (N2): arrows tell most on foot with little armour.
            if (!t.mounted && t.u.armour <= rules.unarmouredMaxArmour)
              k = Math.trunc((k * missileVsUnarmoured) / 100);
            hit(t, k);
            if (side === 'A') missileKillsA += k;
            else missileKillsD += k;
          }
          // Horse archers in the open avoid melee for 3 rounds; foot archers also fight in melee at half attack.
          if (f.mounted && open && round <= 3) continue;
        }
        // Melee (and charge on the first round).
        const t = facing(front, mySlot) ?? target(theirs, false);
        if (!t) continue;
        let r: number;
        [r, rng] = rand(rng, lo, hi);
        let pct = fm;
        if (f.spear && t.mounted) pct = Math.trunc((pct * spearVsCav) / 100);
        if (f.mounted && t.missile && !t.mounted) pct = Math.trunc((pct * cavVsMissile) / 100);
        if (f.heavy && !f.mounted && t.light && !t.mounted)
          pct = Math.trunc((pct * heavyVsLight) / 100);
        if (f.mounted && rough) pct = Math.trunc((pct * roughMounted) / 100);
        if (f.camel && t.mounted && !t.elephant) pct = Math.trunc((pct * camelVsHorse) / 100);
        if (f.mounted) pct = Math.trunc((pct * rules.mountedDamagePct) / 100);
        const guard = t.u.defence + t.u.armour + 2;
        const attack =
          f.missile && !f.mounted ? Math.max(1, Math.trunc(f.u.attack / 2)) : f.u.attack;
        let k = Math.trunc((f.men * attack * r * pct) / (rules.meleeDivisor * guard * 100 * 100));
        if (round === 1 && f.mounted && f.u.charge > 0) {
          let charge = Math.trunc(
            (f.men * f.u.charge * r * pct) / (rules.chargeDivisor * guard * 100 * 100),
          );
          const by = side === 'A' ? 'attacker' : 'defender';
          if (t.spear) {
            charge = Math.trunc(charge / 2);
            events.push({
              kind: 'spearsHeld',
              side: side === 'A' ? 'defender' : 'attacker',
              round,
            });
          } else if (t.light && !t.mounted && chargeVsLight !== 100) {
            // Phase 17b (N2): a charge rides down light foot.
            charge = Math.trunc((charge * chargeVsLight) / 100);
            events.push({ kind: 'rodeDown', side: by, round });
          } else events.push({ kind: 'charge', side: by, round });
          k += charge;
        }
        hit(t, k);
      }
    }
    // Apply casualties simultaneously, then morale.
    // Phase 17b-2 (owner decision): blows that destroy a company carry on into the next one in
    // the line (front, then flanks, then the rest), less `battle.carryOverPct`, instead of being lost.
    for (const fs of [A, D]) {
      let carry = 0;
      for (const f of lineOrder(fs)) {
        const k = (kills.get(f) ?? 0) + carry;
        carry = 0;
        if (k <= 0) continue;
        const taken = f.mounted ? Math.trunc((k * 100) / rules.mountedToughnessPct) : k;
        if (taken > f.men) {
          const spare = taken - f.men;
          const asKills = f.mounted ? Math.trunc((spare * rules.mountedToughnessPct) / 100) : spare;
          carry = Math.trunc((asKills * rules.carryOverPct) / 100);
          f.men = 0;
        } else f.men -= taken;
      }
    }
    for (const fs of [A, D]) {
      const sideLost =
        100 -
        Math.trunc(
          (strengthOf(fs) * 100) /
            Math.max(1, fs === A ? strength[0]!.attacker : strength[0]!.defender),
        );
      for (const f of fs) {
        if (f.routed) continue;
        if (f.men <= 0) {
          f.routed = true;
          continue;
        }
        const lostPct = 100 - Math.trunc((f.men * 100) / f.start);
        const threshold = rules.routBasePct + 3 * f.morale - (sideLost >= 50 ? 10 : 0);
        if (lostPct >= threshold) f.routed = true;
      }
    }
    strength.push({ attacker: strengthOf(A), defender: strengthOf(D) });
    const aUp = A.some((f) => !f.routed);
    const dUp = D.some((f) => !f.routed);
    if (!aUp || !dUp) break;
  }

  const aUp = A.some((f) => !f.routed);
  const dUp = D.some((f) => !f.routed);
  let winner: 'attacker' | 'defender';
  let decisive = true;
  if (aUp && !dUp) winner = 'attacker';
  else if (dUp && !aUp) winner = 'defender';
  else {
    decisive = false;
    // After the last round, or if both sides break together, the side keeping the larger share of its men
    // wins narrowly; an exact tie is settled by a fair draw.
    const kept = (fs: Fighter[]) => {
      let start = 0;
      let now = 0;
      for (const f of fs) {
        start += f.start;
        now += f.men;
      }
      return Math.trunc((now * 100000) / Math.max(1, start));
    };
    const relA = kept(A);
    const relD = kept(D);
    if (relA !== relD) winner = relA > relD ? 'attacker' : 'defender';
    else {
      let coin: number;
      [coin, rng] = nextInt(rng, 2);
      winner = coin === 0 ? 'attacker' : 'defender';
    }
    events.push({ kind: 'stalemate', side: winner, round: rounds });
  }
  if (missileKillsA > 0 && missileKillsA * 3 > strength[0]!.defender / 40)
    events.push({ kind: 'volleys', side: 'attacker', round: 1 });
  if (missileKillsD > 0 && missileKillsD * 3 > strength[0]!.attacker / 40)
    events.push({ kind: 'volleys', side: 'defender', round: 1 });
  if (winner === 'defender' && field.wallPct > 100)
    events.push({ kind: 'wallsHeld', side: 'defender', round: rounds });
  if (winner === 'defender' && field.riverCrossing)
    events.push({ kind: 'riverHeld', side: 'defender', round: rounds });
  const losers = winner === 'attacker' ? D : A;
  const winners = winner === 'attacker' ? A : D;
  if (decisive)
    events.push({
      kind: 'rout',
      side: winner === 'attacker' ? 'defender' : 'attacker',
      round: rounds,
    });
  // Pursuit: the winner's mounted survivors cut down routing enemies.
  let pursuitKills = 0;
  for (const f of winners)
    if (!f.routed && f.mounted) pursuitKills += Math.trunc((f.men * rules.pursuitPct) / 100);
  if (pursuitKills > 0 && decisive) {
    events.push({ kind: 'pursuit', side: winner, round: rounds });
    for (const f of losers) {
      if (pursuitKills <= 0) break;
      const k = Math.min(f.men, pursuitKills);
      f.men -= k;
      pursuitKills -= k;
    }
  }
  return {
    winner,
    rounds,
    attackerLosses: A.map((f) => f.start - f.men),
    defenderLosses: D.map((f) => f.start - f.men),
    attackerRouted: A.map((f) => f.routed),
    defenderRouted: D.map((f) => f.routed),
    strength,
    events: dedupe(events),
    decisive,
    rng,
  };
}

function dedupe(events: BattleEvent[]): BattleEvent[] {
  const seen = new Set<string>();
  return events.filter((e) => {
    const k = `${e.kind}:${e.side}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function makeResolver(rules: BattleRules): BattleResolver {
  return { resolve: (a, d, f, rng) => resolveBattle(rules, a, d, f, rng) };
}

/** Phase 17b (owner request N2): a troop matchup that favours one side, in the preview's words. */
export type MatchupKind =
  | 'spearsVsHorse'
  | 'horseVsArchers'
  | 'heavyVsLight'
  | 'chargeVsLight'
  | 'missilesVsUnarmoured'
  | 'elephantsVsHorse'
  | 'camelsVsHorse'
  | 'archersOnWalls';

export interface Matchup {
  kind: MatchupKind;
  /** The side the matchup favours. */
  side: 'attacker' | 'defender';
}

/**
 * The main troop matchups between two sides, from what each side brings (no dice): the effects
 * the resolver applies, for the battle preview and the battle page. Each kind at most once per
 * side, in a fixed order.
 */
export function matchups(
  rules: BattleRules,
  attacker: BattleSideInput,
  defender: BattleSideInput,
  field: Battlefield,
): Matchup[] {
  const A = fighters(attacker).filter((f) => !f.routed);
  const D = fighters(defender).filter((f) => !f.routed);
  const [, , , , chargeVsLight = 100, missileVsUnarmoured = 100] = rules.matchupPct;
  const [elephantFear = 0, camelFear = 0] = rules.fearMorale;
  const horse = (f: Fighter) => f.mounted && !f.elephant && !f.camel;
  const lightFoot = (f: Fighter) => f.light && !f.mounted;
  const tests: [MatchupKind, (me: Fighter[], them: Fighter[], side: 'A' | 'D') => boolean][] = [
    ['spearsVsHorse', (me, them) => me.some((f) => f.spear) && them.some((f) => f.mounted)],
    [
      'horseVsArchers',
      (me, them) => me.some((f) => f.mounted) && them.some((f) => f.missile && !f.mounted),
    ],
    ['heavyVsLight', (me, them) => me.some((f) => f.heavy && !f.mounted) && them.some(lightFoot)],
    [
      'chargeVsLight',
      (me, them) =>
        chargeVsLight > 100 &&
        me.some((f) => f.mounted && f.u.charge > 0) &&
        them.some((f) => lightFoot(f) && !f.spear),
    ],
    [
      'missilesVsUnarmoured',
      (me, them) =>
        missileVsUnarmoured > 100 &&
        me.some((f) => f.missile) &&
        them.some((f) => !f.mounted && f.u.armour <= rules.unarmouredMaxArmour),
    ],
    [
      'elephantsVsHorse',
      (me, them) => elephantFear > 0 && me.some((f) => f.elephant) && them.some(horse),
    ],
    ['camelsVsHorse', (me, them) => camelFear > 0 && me.some((f) => f.camel) && them.some(horse)],
    [
      'archersOnWalls',
      (me, _them, side) =>
        side === 'D' &&
        field.wallPct > 100 &&
        (rules.wallMissilePct[field.wallLevel ?? 0] ?? 0) > 0 &&
        me.some((f) => f.missile),
    ],
  ];
  const out: Matchup[] = [];
  for (const [kind, test] of tests) {
    if (test(A, D, 'A')) out.push({ kind, side: 'attacker' });
    if (test(D, A, 'D')) out.push({ kind, side: 'defender' });
  }
  return out;
}
