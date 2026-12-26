import { describe, expect, it } from 'vitest';
import type { Achievement, AchievementCondition, GameEvent } from '@anno/sim';
import { newGame, settlementsOf } from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import {
  achievementFacts,
  humanRealms,
  metAchievements,
  recordEarned,
  type AchievementFacts,
} from './achievements.ts';
import { achievementDefs } from './staticData.ts';

const ME = 'byzantium';
const base: AchievementFacts = {
  turn: 0,
  year: 1000,
  alive: true,
  towns: 1,
  startTowns: 1,
  held: new Set(['x']),
  townSizes: [{ now: 1000, start: 1000 }],
  treasury: 0,
  income: 0,
  techs: 0,
  ambitionsDone: 0,
  difficulty: 'normal',
};
const ev = (e: Record<string, unknown>) => e as unknown as GameEvent;
const battle = (o: Record<string, unknown> = {}) =>
  ev({
    type: 'Battle',
    attacker: ME,
    defender: 'enemy',
    winner: 'attacker',
    decisive: false,
    strength: [{ attacker: 1000, defender: 1000 }],
    ...o,
  });

/** A situation that meets the condition, and one just short of it. */
function cases(c: AchievementCondition): {
  yes: [Partial<AchievementFacts>, GameEvent[]];
  no: [Partial<AchievementFacts>, GameEvent[]];
} {
  switch (c.kind) {
    case 'turns':
      return { yes: [{ turn: c.count }, []], no: [{ turn: c.count - 1 }, []] };
    case 'year':
      return { yes: [{ year: c.year }, []], no: [{ year: c.year, alive: false }, []] };
    case 'towns':
      // Short of the count, or no more than the realm began with.
      return {
        yes: [{ towns: c.count }, []],
        no: [c.count % 2 ? { towns: c.count - 1 } : { towns: c.count, startTowns: c.count }, []],
      };
    case 'population':
      // Grown past the mark; not one that was already that big at the start.
      return {
        yes: [{ townSizes: [{ now: c.count, start: 5000 }] }, []],
        no: [
          {
            townSizes: [
              { now: c.count + 1, start: c.count },
              { now: c.count - 1, start: 5000 },
            ],
          },
          [],
        ],
      };
    case 'treasury': {
      // Enough coin, but not enough turns of a large income (and the other way round).
      const income = Math.floor(c.amount / c.turnsOfIncome);
      return {
        yes: [{ treasury: c.amount, income }, []],
        no: [{ treasury: c.amount, income: income + 1000 }, []],
      };
    }
    case 'techs':
      return { yes: [{ techs: c.count }, []], no: [{ techs: c.count - 1 }, []] };
    case 'ambitions':
      return { yes: [{ ambitionsDone: c.count }, []], no: [{ ambitionsDone: c.count - 1 }, []] };
    case 'holdsSome':
      return {
        yes: [{ held: new Set(c.settlements.slice(0, c.count)) }, []],
        no: [{ held: new Set(c.settlements.slice(0, c.count - 1)) }, []],
      };
    case 'battle': {
      const s = c.outnumberedPct ?? 100;
      const won = battle({
        decisive: !!c.decisive,
        strength: [{ attacker: 1000, defender: 10 * s }],
      });
      // Lost, or (for "outnumbered") won against a smaller enemy, or not decisive.
      const short = c.outnumberedPct
        ? battle({ strength: [{ attacker: 1000, defender: 10 * s - 1 }], decisive: !!c.decisive })
        : c.decisive
          ? battle({ decisive: false })
          : battle({ winner: 'defender' });
      return { yes: [{}, [won]], no: [{}, [short]] };
    }
    case 'seaBattle':
      return {
        yes: [{}, [ev({ type: 'SeaBattle', attacker: ME, defender: 'e', winner: ME })]],
        no: [{}, [ev({ type: 'SeaBattle', attacker: ME, defender: 'e', winner: 'e' })]],
      };
    case 'capture': {
      const place = c.settlement ?? 'anywhere';
      return {
        yes: [{}, [ev({ type: 'SettlementCaptured', settlementId: place, from: 'e', to: ME })]],
        no: [
          {},
          [
            ev({
              type: 'SettlementCaptured',
              settlementId: c.settlement ? 'elsewhere' : place,
              from: c.settlement ? 'e' : ME,
              to: c.settlement ? ME : 'e',
            }),
          ],
        ],
      };
    }
    case 'tierUp':
      return {
        yes: [{}, [ev({ type: 'TierUp', settlementId: 'x', owner: ME, tier: c.tier })]],
        no: [{}, [ev({ type: 'TierUp', settlementId: 'x', owner: ME, tier: c.tier - 1 })]],
      };
    case 'building':
      return {
        yes: [{}, [ev({ type: 'BuildingCompleted', owner: ME, chain: 'c', level: c.level })]],
        no: [{}, [ev({ type: 'BuildingCompleted', owner: ME, chain: 'c', level: c.level - 1 })]],
      };
    case 'peace':
      return {
        yes: [{}, [ev({ type: 'PeaceMade', a: 'e', b: ME })]],
        no: [{}, [ev({ type: 'PeaceMade', a: 'e', b: 'f' })]],
      };
    case 'allyJoined':
      return {
        yes: [{}, [ev({ type: 'AllyJoined', ally: 'a', with: ME, against: 'e' })]],
        no: [{}, [ev({ type: 'AllyJoined', ally: ME, with: 'a', against: 'e' })]],
      };
    case 'tribute':
      return {
        yes: [{}, [ev({ type: 'PaymentMade', from: 'e', to: ME, amount: 5, tribute: true })]],
        no: [{}, [ev({ type: 'PaymentMade', from: 'e', to: ME, amount: 5, tribute: false })]],
      };
    case 'marriage':
      return {
        yes: [{}, [ev({ type: 'Married', characterId: 'c', spouseId: 'd', faction: ME })]],
        no: [{}, [ev({ type: 'Married', characterId: 'c', spouseId: 'd', faction: 'e' })]],
      };
    case 'succession':
      return {
        yes: [{}, [ev({ type: 'Succession', faction: ME, from: 'old', to: 'new' })]],
        no: [{}, [ev({ type: 'Succession', faction: ME, from: null, to: 'first' })]],
      };
    case 'crisisEnded':
      return {
        yes: [{}, [ev({ type: 'CrisisEnded', crisis: 'c' })]],
        no: [{ alive: false }, [ev({ type: 'CrisisEnded', crisis: 'c' })]],
      };
    case 'holyWarWon': {
      const end = (winner: string) => ev({ type: 'SanctionedWarEnded', success: true, winner });
      return { yes: [{}, [end(ME)]], no: [{}, [end('enemy')]] };
    }
    case 'pilgrimage':
      return {
        yes: [{}, [ev({ type: 'RulerReturned', faction: ME })]],
        no: [{}, [ev({ type: 'RulerLostOnRoad', faction: ME })]],
      };
    case 'spoils': {
      const settle = (choice: string) => ev({ type: 'SpoilsSettled', faction: ME, choice });
      return { yes: [{}, [settle(c.choices[0]!)]], no: [{}, [settle('keep')]] };
    }
    case 'holyPeace': {
      const end = (agreed: boolean) =>
        ev({ type: 'SanctionedWarEnded', success: false, agreed, targetOwner: ME });
      return { yes: [{}, [end(true)]], no: [{}, [end(false)]] };
    }
    case 'ruling': {
      const done = (good: boolean) =>
        ev({ type: 'RulingDone', faction: ME, ruling: c.ruling, choice: c.choice ?? null, good });
      return { yes: [{}, [done(true)]], no: [{}, [done(false)]] };
    }
    case 'victory': {
      const win = ev({ type: 'CampaignOutcome', outcome: { kind: 'victory', faction: ME } });
      return c.difficulty
        ? { yes: [{ difficulty: c.difficulty[0]! }, [win]], no: [{ difficulty: 'easy' }, [win]] }
        : {
            yes: [{}, [win]],
            no: [{}, [ev({ type: 'CampaignOutcome', outcome: { kind: 'defeat', faction: ME } })]],
          };
    }
  }
}

describe('achievements', () => {
  it('there are about thirty, with unique ids', () => {
    expect(achievementDefs.length).toBeGreaterThanOrEqual(28);
    expect(new Set(achievementDefs.map((a) => a.id)).size).toBe(achievementDefs.length);
  });

  it.each(achievementDefs.map((a) => [a.id, a] as [string, Achievement]))(
    '%s is earned when its condition is met, and not just short of it',
    (id, a) => {
      const c = cases(a.condition);
      expect(metAchievements([a], { ...base, ...c.yes[0] }, c.yes[1], ME)).toEqual([id]);
      expect(metAchievements([a], { ...base, ...c.no[0] }, c.no[1], ME)).toEqual([]);
    },
  );

  it("another realm's deeds do not count", () => {
    const won = battle({ attacker: 'other', defender: 'enemy' });
    const first = achievementDefs.find((a) => a.id === 'first_battle')!;
    expect(metAchievements([first], base, [won], ME)).toEqual([]);
  });

  it('a defender who holds wins too', () => {
    const held = battle({ attacker: 'enemy', defender: ME, winner: 'defender' });
    const first = achievementDefs.find((a) => a.id === 'first_battle')!;
    expect(metAchievements([first], base, [held], ME)).toEqual(['first_battle']);
  });

  it('each achievement is recorded once, with the realm of the first time', () => {
    const at = { year: 1100, turn: 200, difficulty: 'hard', now: '2026-12-03T10:00:00Z' };
    const a = recordEarned(
      { venice: ['first_battle'], byzantium: ['first_battle', 'peace'] },
      at,
      {},
    );
    expect(a.earned).toEqual([
      { id: 'first_battle', realm: 'byzantium' },
      { id: 'peace', realm: 'byzantium' },
    ]);
    const b = recordEarned({ venice: ['first_battle', 'ally'] }, { ...at, year: 1200 }, a.store);
    expect(b.earned).toEqual([{ id: 'ally', realm: 'venice' }]);
    expect(b.store['first_battle']).toMatchObject({ realm: 'byzantium', year: 1100 });
  });
});

describe('the facts of a real game', () => {
  const { world, data } = loadWorld('regional_slice');
  const sc = data.scenarios.find((x) => x.id === 'regional_slice')!;
  const s = newGame(world, {
    scenarioId: sc.id,
    seed: 3,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 2000, 500],
    players: [{ id: 'p1', factionId: 'byzantium' }],
    startingTreasury: sc.startingTreasury,
  });

  it('describe the realm at the start, and nothing is earned before the first turn ends', () => {
    const f = achievementFacts(world, s, 'byzantium');
    const towns = settlementsOf(s.settlements, 'byzantium');
    expect(f).toMatchObject({ turn: 0, year: 1000, alive: true, towns: towns.length });
    expect(f.held.has(towns[0]!)).toBe(true);
    expect(f.townSizes.every((t) => t.now > 0 && t.start > 0)).toBe(true);
    expect(f.ambitionsDone).toBe(0);
    expect(metAchievements(achievementDefs, f, [], 'byzantium')).not.toContain('first_turn');
    expect(metAchievements(achievementDefs, { ...f, turn: 1 }, [], 'byzantium')).toContain(
      'first_turn',
    );
  });

  it('a human realm that fell this turn is still checked', () => {
    expect(humanRealms(s)).toEqual(['byzantium']);
    expect(humanRealms({ ...s, players: [{ id: 'p1', factionId: null }] }, s.players)).toEqual([
      'byzantium',
    ]);
  });
});
