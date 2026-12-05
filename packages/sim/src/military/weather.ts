/**
 * Phase 17b-2: the weather hurts armies.
 * - N7: in cold and harsh winters, troops from warm, tropical and desert lands lose men in the snow,
 *   less inside a town of their own realm. After a few winters in the snow they are used to it.
 * - N8: rare sandstorms in the desert; troops from desert and steppe lands know how to weather them.
 *
 * Both use a random stream derived from the game seed and the turn, so the turn's own stream is
 * untouched (like storms at sea, N6).
 */
import { type Pacing } from '../calendar.ts';
import type { HomeClimate } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import type { GameEvent } from '../events.ts';
import { deriveRng, rollBp, seedRng, type RngState } from '../rng.ts';
import { sortedIds } from '../util/sortedIds.ts';
import type { ArmyState, ArmyUnit } from './state.ts';

export interface WeatherRules {
  /** Cold losses (bp a turn): [tropical or desert in a cold winter, … harsh, warm cold, warm harsh]. */
  coldBp: readonly number[];
  /** Inside a town of their own realm, cold losses are this percent of the full rate. */
  coldTownPct: number;
  /** Winters in the snow after which troops no longer suffer from the cold. */
  acclimatiseWinters: number;
  /** Chance of a sandstorm for an army in the desert, bp a turn: [half-year turn, one-year turn]. */
  sandstormChanceBp: readonly number[];
  /** Men lost in a sandstorm, bp: [desert or steppe troops, everyone else]. */
  sandstormLossBp: readonly number[];
  /** Phase 17c-2 (J4): troops aboard ships at or beyond this latitude (north or south) feel the winter. */
  coldSeaLat?: number;
}

export const DEFAULT_WEATHER_RULES: WeatherRules = {
  coldBp: [600, 1000, 300, 500],
  coldTownPct: 25,
  acclimatiseWinters: 3,
  sandstormChanceBp: [300, 600],
  sandstormLossBp: [200, 800],
};

/** The climate a unit's people are used to: its culture's, else its realm's, else temperate. */
export function homeClimateOf(world: World, unitId: string, owner: string): HomeClimate {
  const unitCulture = world.units[unitId]?.culture;
  const fromUnit = unitCulture ? world.cultures[unitCulture]?.homeClimate : undefined;
  if (fromUnit) return fromUnit;
  const realmCulture = world.factions[owner]?.culture;
  return (realmCulture ? world.cultures[realmCulture]?.homeClimate : undefined) ?? 'temperate';
}

/** Cold losses in bp for one unit (0 when it doesn't suffer). Severity: 0 mild … 3 harsh. */
export function coldLossBp(
  rules: WeatherRules,
  climate: HomeClimate,
  winters: number,
  severity: number,
  inOwnTown: boolean,
): number {
  if (severity < 2 || winters >= rules.acclimatiseWinters) return 0;
  const harsh = severity >= 3 ? 1 : 0;
  let bp = 0;
  if (climate === 'tropical' || climate === 'desert') bp = rules.coldBp[harsh] ?? 0;
  else if (climate === 'warm') bp = rules.coldBp[2 + harsh] ?? 0;
  return inOwnTown ? Math.trunc((bp * rules.coldTownPct) / 100) : bp;
}

/** Do troops from this climate suffer in the snow? */
export function feelsCold(climate: HomeClimate): boolean {
  return climate === 'tropical' || climate === 'desert' || climate === 'warm';
}

/** Does this climate weather sandstorms well? */
export function sandHardy(climate: HomeClimate): boolean {
  return climate === 'desert' || climate === 'steppe';
}

/** Take `bp` of a unit's men (at least one when bp > 0). */
function lose(u: ArmyUnit, bp: number): ArmyUnit {
  if (bp <= 0) return u;
  return { ...u, men: u.men - Math.min(u.men, Math.max(1, Math.trunc((u.men * bp) / 10000))) };
}

export interface ArmyWeather {
  /** Is the army's tile under snow this turn? */
  onSnow: boolean;
  /** Is it a winter turn (or a one-year turn)? Winters are counted then. */
  winterTurn: boolean;
  /** Is the army's tile desert? */
  desert: boolean;
  /** Is the army inside a town of its own realm? */
  inOwnTown: boolean;
}

/**
 * Apply cold and sandstorms to `armies` (mutated in place, sorted by ID). `where` says what each
 * army's tile is like this turn.
 */
export function weatherLosses(
  world: World,
  rules: WeatherRules,
  meta: { seed: number; turn: number; pacing: Pacing; winterSeverity: number },
  armies: Record<string, ArmyState>,
  where: (army: ArmyState) => ArmyWeather,
): GameEvent[] {
  const events: GameEvent[] = [];
  let rng: RngState = deriveRng(seedRng(meta.seed), (meta.turn * 2246822519 + 0x5a4d) >>> 0);
  // [a season's chance, a year's]; a year and a half: one and a half years' chance (Phase 17d).
  const sandChance =
    meta.pacing === '18m'
      ? Math.trunc(((rules.sandstormChanceBp[1] ?? 0) * 3) / 2)
      : (rules.sandstormChanceBp[meta.pacing === 1 ? 1 : 0] ?? 0);
  for (const aid of sortedIds(armies)) {
    const a = armies[aid]!;
    const w = where(a);
    let units = a.units;
    // N7: the cold. Armies with no troops from warm lands are left alone.
    const chilled = w.onSnow && units.some((u) => feelsCold(homeClimateOf(world, u.unit, a.owner)));
    if (chilled) {
      let lost = 0;
      units = units.map((u) => {
        const climate = homeClimateOf(world, u.unit, a.owner);
        const winters = u.winters ?? 0;
        const bp = coldLossBp(rules, climate, winters, meta.winterSeverity, w.inOwnTown);
        const after = lose(u, bp);
        lost += u.men - after.men;
        // Only troops still getting used to the cold count their winters.
        const counts = w.winterTurn && feelsCold(climate) && winters < rules.acclimatiseWinters;
        return counts ? { ...after, winters: winters + 1 } : after;
      });
      if (lost > 0)
        events.push({
          type: 'WeatherLoss',
          kind: 'cold',
          armyId: aid,
          owner: a.owner,
          tile: a.tile,
          men: lost,
          lostAll: false,
        });
    }
    // N8: sandstorms.
    if (w.desert && sandChance > 0) {
      const [hit, next] = rollBp(rng, sandChance);
      rng = next;
      if (hit) {
        let lost = 0;
        units = units.map((u) => {
          const hardy = sandHardy(homeClimateOf(world, u.unit, a.owner));
          const after = lose(u, rules.sandstormLossBp[hardy ? 0 : 1] ?? 0);
          lost += u.men - after.men;
          return after;
        });
        if (lost > 0)
          events.push({
            type: 'WeatherLoss',
            kind: 'sand',
            armyId: aid,
            owner: a.owner,
            tile: a.tile,
            men: lost,
            lostAll: false,
          });
      }
    }
    if (units === a.units) continue;
    const left = units.filter((u) => u.men > 0);
    if (left.length) armies[aid] = { ...a, units: left };
    else {
      delete armies[aid];
      const last = events[events.length - 1];
      if (last?.type === 'WeatherLoss' && last.armyId === aid) last.lostAll = true;
    }
  }
  return events;
}
