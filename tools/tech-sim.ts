/**
 * Technology-only simulation (balance aid): runs only the yearly technology step from the 1000
 * start, with no wars or conquests, and reports the year gunpowder reaches a Mediterranean realm.
 *   npx tsx tools/tech-sim.ts [seeds=10] [years=360]
 */
import { newGame, seedRng, yearlyTech } from '@anno/sim';
import { loadWorld } from './lib/world.ts';

const seeds = Number(process.argv[2] ?? 10);
const years = Number(process.argv[3] ?? 360);
const MED = [
  'constantinople',
  'alexandria',
  'venice',
  'palermo',
  'tunis',
  'barcelona',
  'rome',
  'cairo',
];
const { world, data } = loadWorld('world_1000');
const sc = data.scenarios.find((x) => x.id === 'world_1000')!;
const results: (number | null)[] = [];
for (let seed = 1; seed <= seeds; seed++) {
  let s = newGame(world, {
    scenarioId: sc.id,
    seed,
    pacing: 1,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 2000, 500],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: sc.startingTreasury,
  });
  let rng = seedRng(seed * 7919);
  let hit: number | null = null;
  for (let y = 1000; y < 1000 + years && hit === null; y++) {
    const r = yearlyTech(world, s, y, rng);
    s = r.state;
    rng = r.rng;
    if (
      MED.some((id) =>
        (s.factions[s.settlements[id]?.owner ?? '']?.techs ?? []).includes('gunpowder_bombs'),
      )
    )
      hit = y;
  }
  results.push(hit);
  console.log(`seed ${seed}: gunpowder in the Mediterranean ${hit ?? 'not by ' + (1000 + years)}`);
}
const by1350 = results.filter((y) => y !== null && y <= 1350).length;
console.log(
  `by 1350 in ${by1350}/${seeds}; earliest ${Math.min(...results.map((y) => y ?? 9999))}`,
);
