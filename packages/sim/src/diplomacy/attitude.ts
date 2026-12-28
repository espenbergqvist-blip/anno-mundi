/**
 * AI attitude (brief §5.10): −100 … +100, the sum of listed modifiers. Each
 * modifier is reported so the screen can explain the number.
 */
import { turnsForYears } from '../calendar.ts';
import type { World } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { armiesOf, settlementsOf } from '../indexes.ts';
import { pairKey, relationOf } from './relations.ts';
import { memoryParts } from './memory.ts';
import { cultureKinship, inCulture } from '../culture.ts';
import { religionOf } from '../religion/realmReligion.ts';
import { monumentPrestige } from '../monuments/monuments.ts';
import { FAITH_POLICIES } from '../religion/faithState.ts';

export interface AttitudeRules {
  religion: number;
  culture: number;
  borderPer: number;
  borderCap: number;
  stronger: number;
  alliance: number;
  overlordship: number;
  peace: number;
  trade: number;
  marriagePer: number;
  marriageCap: number;
  atWar: number;
  recentWar: number;
  recentWarYears: number;
  /** Divisor turning the other's reputation into attitude points. */
  reputationDiv: number;
  /** Divisor turning the other's religious standing into attitude (shared faith only). */
  standingDiv: number;
  /** After the Schism of 1054: Latin and Orthodox realms think less of each other (Phase 7). */
  schism: number;
  /** Goodwill of Indian Ocean realms toward a treasure-fleet power (Phase 7). */
  treasureFleet: number;
}

export const DEFAULT_ATTITUDE_RULES: AttitudeRules = {
  religion: 20,
  culture: 10,
  borderPer: 4,
  borderCap: 20,
  stronger: 10,
  alliance: 25,
  overlordship: 15,
  peace: 10,
  trade: 5,
  marriagePer: 10,
  marriageCap: 30,
  atWar: 40,
  recentWar: 15,
  recentWarYears: 10,
  reputationDiv: 5,
  standingDiv: 10,
  schism: 15,
  treasureFleet: 15,
};

export const ATTITUDE_KEYS = [
  'religion',
  'culture',
  'borderPer',
  'borderCap',
  'stronger',
  'alliance',
  'overlordship',
  'peace',
  'trade',
  'marriagePer',
  'marriageCap',
  'atWar',
  'recentWar',
  'recentWarYears',
  'reputationDiv',
  'standingDiv',
  'schism',
  'treasureFleet',
] as const;

export function attitudeRulesFrom(values: readonly number[]): AttitudeRules {
  const out = { ...DEFAULT_ATTITUDE_RULES };
  ATTITUDE_KEYS.forEach((k, i) => {
    const v = values[i];
    if (v !== undefined) out[k] = v;
  });
  return out;
}

function strength(world: World, s: GameState, f: string): number {
  let total = 1;
  for (const id of settlementsOf(s.settlements, f))
    for (const g of s.settlements[id]!.garrison) total += g.men;
  for (const id of armiesOf(s.armies, f)) for (const u of s.armies[id]!.units) total += u.men;
  return total;
}

/** How `of` feels about `toward`, with the reasons. */
const TREASURE_CULTURES = [
  'south_asia',
  'southeast_asia',
  'swahili_southern',
  'persianate_turkic',
  'arab_andalusi',
  'nile_horn',
];

export function attitude(
  world: World,
  s: GameState,
  of: string,
  toward: string,
): { total: number; parts: { key: string; value: number }[] } {
  const a = world.attitude;
  const parts: { key: string; value: number }[] = [];
  const add = (key: string, value: number) => {
    if (value !== 0) parts.push({ key, value });
  };
  const fa = world.factions[of];
  const fb = world.factions[toward];
  const ra = religionOf(world, s, of);
  const rb = religionOf(world, s, toward);
  if (fa && fb) {
    add('religion', ra === rb ? a.religion : 0);
    // Phase 9: the same culture counts fully, the same culture group half.
    const kin = cultureKinship(world, fa.culture, fb.culture);
    add('culture', kin === 2 ? a.culture : kin === 1 ? Math.trunc(a.culture / 2) : 0);
  }
  // Border friction: neighbouring settlement pairs.
  let borders = 0;
  for (const id of settlementsOf(s.settlements, of))
    for (const n of world.neighbours[id] ?? []) if (s.settlements[n]?.owner === toward) borders++;
  add('border', -Math.min(a.borderCap, borders * a.borderPer));
  if (strength(world, s, toward) * 100 > strength(world, s, of) * 150) add('stronger', -a.stronger);
  add('reputation', Math.trunc((s.reputation[toward] ?? 0) / a.reputationDiv));
  const key = pairKey(of, toward);
  const r = relationOf(s, of, toward);
  if (s.wars.includes(key)) add('war', -a.atWar);
  else {
    if (r.stance === 'alliance') add('alliance', a.alliance);
    if (r.stance === 'overlordship') add('overlordship', a.overlordship);
    if (r.stance === 'peace' || r.stance === 'ceasefire') add('peace', a.peace);
    if (r.tradeRights) add('trade', a.trade);
    if (
      r.lastWarTurn !== null &&
      s.meta.turn - r.lastWarTurn < turnsForYears(a.recentWarYears, s.meta.pacing)
    )
      add('recentWar', -a.recentWar);
  }
  // Phase 19: great monuments win a realm respect.
  add('monuments', monumentPrestige(world, s.settlements, toward));
  add('marriages', Math.min(a.marriageCap, r.marriages * a.marriagePer));
  // Phase 15a: what `of` remembers about `toward`, one line per kind of memory.
  for (const m of memoryParts(world, s, of, toward)) add(m.key, m.value);
  // World events (Phase 7): the Schism of 1054; the goodwill of treasure-fleet diplomacy.
  const flags = s.history?.flags ?? [];
  if (fa && fb && flags.includes('schism')) {
    const pair = [ra, rb].sort().join('|');
    if (pair === 'eastern_orthodox|latin_christianity') add('schism', -a.schism);
  }
  if (
    flags.includes(`treasureFleets:${toward}`) &&
    fa &&
    TREASURE_CULTURES.some((c) => inCulture(world, fa.culture, c))
  )
    add('treasureFleet', a.treasureFleet);
  if (fa && fb && ra === rb)
    add('standing', Math.trunc((s.factions[toward]?.standing ?? 0) / a.standingDiv));
  // Phase 18b (R3): the faithful keep their distance from an excommunicated ruler.
  if (fa && fb && ra === rb) {
    const censure = s.faith.realms[toward]?.censure ?? 0;
    if (censure >= 2) add('censured', -world.faith.censureAttitude * (censure - 1));
  }
  // Phase 18d: rulers who hold different leaders to be the true one; how the other ruler treats
  // the people of this realm's faith.
  if (fa && fb) {
    if (ra === rb && s.factions[of] && s.factions[toward]) {
      const mine = s.faith.realms[of]?.recognises ?? null;
      const theirs = s.faith.realms[toward]?.recognises ?? null;
      if (mine !== theirs) add('claimant', -world.faith.rivalAttitude);
    }
    const policy = s.faith.realms[toward]?.policies[ra ?? ''];
    if (policy && ra !== rb)
      add('faithPolicy', world.faith.policyAttitude[FAITH_POLICIES.indexOf(policy)] ?? 0);
  }
  const total = Math.max(
    -100,
    Math.min(
      100,
      parts.reduce((t, p) => t + p.value, 0),
    ),
  );
  return { total, parts };
}
