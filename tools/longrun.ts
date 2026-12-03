/**
 * npm run longrun -- --seeds 20 [--turns 200] [--seed-start 1] [--out longrun-report] [--scenario world_1000]
 * Plays all-AI games on a scenario (default: the regional slice) and writes a JSON + Markdown report
 * (brief §10.2). Each seed is independent, so CI runs one seed per job.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import { hashState, isSea, makeSave, newGame, sortedIds, type GameState } from '@anno/sim';
import { gzipSync, strToU8 } from 'fflate';
import { loadWorld } from './lib/world.ts';
import { PacingTracker, type PacingResult } from './lib/pacing.ts';

const arg = (name: string, fallback: number | string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : String(fallback);
};
const seeds = Number(arg('seeds', 5));
const turns = Number(arg('turns', 200));
const seedStart = Number(arg('seed-start', 1));
const outDir = arg('out', 'longrun-report');
const scenarioId = arg('scenario', 'regional_slice');
const pacing = Number(arg('pacing', 2)) as 1 | 2;
/** Brief §10 Phase 7: gunpowder counts as reaching the Mediterranean when a realm holding one of these has it. */
const MEDITERRANEAN = [
  'constantinople',
  'alexandria',
  'venice',
  'palermo',
  'tunis',
  'barcelona',
  'rome',
  'thessaloniki',
  'cairo',
  'naples',
];

const { world, data } = loadWorld(scenarioId);
const scenario = data.scenarios.find((s) => s.id === scenarioId)!;
const settings = aiSettingsFrom(data.balance);
const military = militarySettingsFrom(data.balance);
const court = courtSettingsFrom(data.balance);
const diplomacy = diplomacySettingsFrom(data.balance);
const winter = data.balance['climate.winterSeverityBp']!.value as number[];

interface SeedResult {
  seed: number;
  turns: number;
  finalHash: string;
  worstTurnMs: number;
  /** The turn that was slowest, and the average turn time per 100 turns (ms). */
  worstTurnAt: number;
  avgTurnMsPer100: number[];
  revolts: number;
  riots: number;
  bankruptcies: number;
  buildingsCompleted: number;
  tierUps: number;
  battles: number;
  successions: number;
  dynastiesEnded: string[];
  realmsConquered: string[];
  stories: number;
  /** Phase 15a: ambition steps and fulfilled ambitions; crises as `id@turn: stage`. */
  ambitionSteps: number;
  ambitionsDone: number;
  crises: string[];
  /** Phase 15b: quiet turns, collapses and the largest realm's share in 1350. */
  pacing: PacingResult | null;
  seaBattles: number;
  blockades: number;
  fleetsAtEnd: number;
  /** Brief §10 Phase 6b: average AI work per realm per turn, as % of the calibrated budget (the highest realm). */
  maxAvgBudgetPct: number;
  maxAvgBudgetRealm: string;
  /** Process memory (resident set) at the end of the run, MB (brief §10 Phase 6b: under 1.5 GB). */
  memoryMb: number;
  /** Live heap after a full garbage collection (needs node --expose-gc), MB: what the game really retains. */
  liveHeapMb: number | null;
  /** Compressed size of a save of the final state (without the command log), KB. */
  saveKb: number;
  /** Year a Mediterranean realm first held gunpowder (null: not by the end). */
  gunpowderMedYear: number | null;
  /** Largest share of all settlements any realm held at the end, percent. */
  maxSharePct: number;
  maxShareRealm: string;
  /** Share of the starting playable realms alive at turn 100, percent (null if the run is shorter). */
  playableAliveAt100Pct: number | null;
  agentsRecruited: number;
  agentActions: number;
  agentSuccesses: number;
  deals: number;
  sanctionedWars: number;
  alliances: number;
  livingCharacters: number;
  captures: number;
  firstCaptureTurn: number | null;
  wars: number;
  settlementsHeld: Record<string, number>;
  treasuries: Record<string, number>;
  invariantFailures: string[];
}

function invariants(s: GameState): string[] {
  const out: string[] = [];
  for (const id of sortedIds(s.settlements)) {
    const st = s.settlements[id]!;
    if (!(st.population > 0) || !Number.isSafeInteger(st.population))
      out.push(`${id}: population ${st.population}`);
    const sum = sortedIds(st.religion).reduce((a, r) => a + st.religion[r]!, 0);
    if (sum !== 10000) out.push(`${id}: religion sums to ${sum}`);
    if (st.owner !== 'independent' && !s.factions[st.owner])
      out.push(`${id}: owner ${st.owner} has no faction state`);
  }
  for (const f of sortedIds(s.factions))
    if (!Number.isSafeInteger(s.factions[f]!.treasury)) out.push(`${f}: treasury not an integer`);
  // Fleets (Phase 6b): always on the sea, owned by a living realm, with ships aboard.
  const seen = new Set<number>();
  for (const id of sortedIds(s.fleets)) {
    const fl = s.fleets[id]!;
    if (world.map && !isSea(world, fl.tile)) out.push(`${id}: fleet on land`);
    if (!s.factions[fl.owner]) out.push(`${id}: owner ${fl.owner} has no faction state`);
    if (!fl.ships.length) out.push(`${id}: fleet with no ships`);
    if (seen.has(fl.tile)) out.push(`${id}: two fleets on one tile`);
    seen.add(fl.tile);
  }
  return out;
}

const results: SeedResult[] = [];
for (let seed = seedStart; seed < seedStart + seeds; seed++) {
  let s = newGame(world, {
    scenarioId: scenario.id,
    seed,
    pacing,
    startYear: 1000,
    winterSeverityBp: winter,
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: scenario.startingTreasury,
  });
  const r: SeedResult = {
    seed,
    turns,
    finalHash: '',
    worstTurnMs: 0,
    worstTurnAt: 0,
    avgTurnMsPer100: [],
    revolts: 0,
    riots: 0,
    bankruptcies: 0,
    buildingsCompleted: 0,
    tierUps: 0,
    battles: 0,
    successions: 0,
    dynastiesEnded: [],
    realmsConquered: [],
    stories: 0,
    ambitionSteps: 0,
    ambitionsDone: 0,
    crises: [],
    pacing: null,
    seaBattles: 0,
    blockades: 0,
    fleetsAtEnd: 0,
    maxAvgBudgetPct: 0,
    maxAvgBudgetRealm: '',
    memoryMb: 0,
    liveHeapMb: null,
    saveKb: 0,
    gunpowderMedYear: null,
    maxSharePct: 0,
    maxShareRealm: '',
    playableAliveAt100Pct: null,
    agentsRecruited: 0,
    agentActions: 0,
    agentSuccesses: 0,
    deals: 0,
    sanctionedWars: 0,
    alliances: 0,
    livingCharacters: 0,
    captures: 0,
    firstCaptureTurn: null,
    wars: 0,
    settlementsHeld: {},
    treasuries: {},
    invariantFailures: [],
  };
  const workSum: Record<string, number> = {};
  const workTurns: Record<string, number> = {};
  const calibrated = settings.targetsCap + military.targetsCap + military.aiResolves * 8;
  const pacingTracker = new PacingTracker(scenario.playableFactions, 1350);
  for (let t = 0; t < turns; t++) {
    const t0 = performance.now();
    const res = playTurn(
      world,
      s,
      [{ type: 'EndTurn', playerId: 'p1' }],
      settings,
      undefined,
      military,
      court,
      diplomacy,
    );
    const ms = performance.now() - t0;
    if (ms > r.worstTurnMs) {
      r.worstTurnMs = ms;
      r.worstTurnAt = t + 1;
    }
    const block = Math.floor(t / 100);
    r.avgTurnMsPer100[block] = (r.avgTurnMsPer100[block] ?? 0) + ms / 100;
    if (r.gunpowderMedYear === null) {
      const st = res.state;
      const hit = MEDITERRANEAN.some((sid) => {
        const o = st.settlements[sid]?.owner;
        return !!o && (st.factions[o]?.techs ?? []).includes('gunpowder_bombs');
      });
      if (hit) r.gunpowderMedYear = st.meta.startYear + Math.floor(st.meta.turn / st.meta.pacing);
    }
    if (t + 1 === 100) {
      const playable = scenario.playableFactions;
      const alive = playable.filter((f) => !!res.state.factions[f]).length;
      r.playableAliveAt100Pct = Math.round((alive * 100) / playable.length);
    }
    for (const f of sortedIds(res.aiWork)) {
      workSum[f] = (workSum[f] ?? 0) + res.aiWork[f]!;
      workTurns[f] = (workTurns[f] ?? 0) + 1;
    }
    pacingTracker.observe(
      t + 1,
      res.state.meta.startYear + Math.floor(res.state.meta.turn / res.state.meta.pacing),
      res.state,
      res.events,
    );
    for (const e of res.events) {
      if (e.type === 'Revolt') r.revolts++;
      else if (e.type === 'Riot') r.riots++;
      else if (e.type === 'Bankruptcy') r.bankruptcies++;
      else if (e.type === 'BuildingCompleted') r.buildingsCompleted++;
      else if (e.type === 'TierUp') r.tierUps++;
      else if (e.type === 'Battle') r.battles++;
      else if (e.type === 'Succession') r.successions++;
      else if (e.type === 'StoryResolved') r.stories++;
      else if (e.type === 'AmbitionStep') r.ambitionSteps++;
      else if (e.type === 'AmbitionDone') r.ambitionsDone++;
      else if (e.type === 'CrisisWarning')
        r.crises.push(
          `${e.crisis}@${t + 1}: warned (${e.threatened.length} threatened, ${e.called.length} called)`,
        );
      else if (e.type === 'CrisisOutbreak')
        r.crises.push(`${e.crisis}@${t + 1}: outbreak (${e.power ?? '—'})`);
      else if (e.type === 'CrisisEnded') r.crises.push(`${e.crisis}@${t + 1}: ended`);
      else if (e.type === 'SeaBattle') r.seaBattles++;
      else if (e.type === 'PortBlockaded') r.blockades++;
      else if (e.type === 'FactionDestroyed')
        (e.reason === 'landless' ? r.realmsConquered : r.dynastiesEnded).push(e.faction);
      else if (e.type === 'AgentRecruited') r.agentsRecruited++;
      else if (e.type === 'DealAccepted') r.deals++;
      else if (e.type === 'SanctionedWarDeclared') r.sanctionedWars++;
      else if (e.type === 'AgentResult') {
        r.agentActions++;
        if (e.success) r.agentSuccesses++;
      } else if (e.type === 'WarDeclared') r.wars++;
      else if (e.type === 'SettlementCaptured') {
        r.captures++;
        if (r.firstCaptureTurn === null) r.firstCaptureTurn = t + 1;
      }
    }
    s = res.state;
    if (t % 25 === 24) r.invariantFailures.push(...invariants(s).map((m) => `turn ${t + 1}: ${m}`));
  }
  r.finalHash = hashState(s);
  r.pacing = pacingTracker.result();
  for (const id of sortedIds(s.settlements))
    r.settlementsHeld[s.settlements[id]!.owner] =
      (r.settlementsHeld[s.settlements[id]!.owner] ?? 0) + 1;
  for (const f of sortedIds(s.factions)) r.treasuries[f] = s.factions[f]!.treasury;
  r.alliances = Object.values(s.relations).filter((x) => x.stance === 'alliance').length;
  r.fleetsAtEnd = Object.keys(s.fleets).length;
  r.memoryMb = Math.round(process.memoryUsage().rss / 1048576);
  r.saveKb = Math.round(
    gzipSync(strToU8(JSON.stringify(makeSave(s, [], 'longrun'))), { level: 6 }).length / 1024,
  );
  const gc = (globalThis as { gc?: () => void }).gc;
  if (gc) {
    gc();
    r.liveHeapMb = Math.round(process.memoryUsage().heapUsed / 1048576);
  }
  {
    const total = sortedIds(s.settlements).filter((id) => !s.settlements[id]!.dormant).length;
    const count: Record<string, number> = {};
    for (const id of sortedIds(s.settlements)) {
      const o = s.settlements[id]!.owner;
      if (o !== 'independent') count[o] = (count[o] ?? 0) + 1;
    }
    for (const f of sortedIds(count)) {
      const pct = Math.round((count[f]! * 100) / Math.max(1, total));
      if (pct > r.maxSharePct) {
        r.maxSharePct = pct;
        r.maxShareRealm = f;
      }
    }
  }
  for (const f of sortedIds(workSum)) {
    const pct = Math.round((workSum[f]! * 100) / (workTurns[f]! * calibrated));
    if (pct > r.maxAvgBudgetPct) {
      r.maxAvgBudgetPct = pct;
      r.maxAvgBudgetRealm = f;
    }
  }
  r.livingCharacters = Object.values(s.characters).filter((c) => c.deathYear === null).length;
  r.worstTurnMs = Math.round(r.worstTurnMs);
  r.avgTurnMsPer100 = r.avgTurnMsPer100.map((x) => Math.round(x));
  results.push(r);
  console.log(
    `seed ${seed}: ${turns} turns, worst turn ${r.worstTurnMs} ms (turn ${r.worstTurnAt}), average per 100 turns ${r.avgTurnMsPer100.join('/')} ms, wars ${r.wars}, battles ${r.battles}, captures ${r.captures} (first turn ${r.firstCaptureTurn ?? '—'}), riots ${r.riots}, revolts ${r.revolts}, invariant failures ${r.invariantFailures.length}; successions ${r.successions}, dynasties ended ${r.dynastiesEnded.join(' ') || 'none'}, realms conquered ${r.realmsConquered.join(' ') || 'none'}, living characters ${r.livingCharacters}, agents recruited ${r.agentsRecruited}, agent actions ${r.agentActions} (${r.agentSuccesses} succeeded), deals ${r.deals}, sanctioned wars ${r.sanctionedWars}, realm events ${r.stories}, sea battles ${r.seaBattles}, blockades ${r.blockades}, fleets at end ${r.fleetsAtEnd}, AI budget (highest realm average) ${r.maxAvgBudgetPct}% (${r.maxAvgBudgetRealm}), memory ${r.memoryMb} MB (live heap ${r.liveHeapMb ?? '—'} MB), save ${r.saveKb} KB, gunpowder in the Mediterranean ${r.gunpowderMedYear ?? 'not yet'}, largest realm ${r.maxSharePct}% (${r.maxShareRealm}), playable alive at turn 100 ${r.playableAliveAt100Pct ?? '—'}%, alliances at end ${r.alliances}; ambition steps ${r.ambitionSteps}, ambitions fulfilled ${r.ambitionsDone}; crises ${r.crises.join('; ') || 'none'}; quiet turns per 100 ${r.pacing?.quietPctPer100.join('/')}%, longest quiet stretch (median) ${r.pacing?.medianLongestQuiet}, collapses ${r.pacing?.collapses.length} (${r.pacing?.collapses.join(' ') || 'none'}), largest realm in ${r.pacing?.shareAtYear?.year ?? 1350} ${r.pacing?.shareAtYear ? `${r.pacing.shareAtYear.pct}% (${r.pacing.shareAtYear.realm})` : '—'}`,
  );
}

mkdirSync(outDir, { recursive: true });
const tag = `seeds-${seedStart}-${seedStart + seeds - 1}`;
writeFileSync(join(outDir, `${tag}.json`), JSON.stringify(results, null, 2) + '\n');
const md = [
  `# Long-run report (${tag}, ${turns} turns each, ${scenario.name}, all AI)`,
  '',
  '| Seed | Worst turn (ms) | Buildings | Tier-ups | Riots | Revolts | Wars | Battles | Captures | First capture (turn) | Invariant failures | Final hash |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|',
  ...results.map(
    (r) =>
      `| ${r.seed} | ${r.worstTurnMs} | ${r.buildingsCompleted} | ${r.tierUps} | ${r.riots} | ${r.revolts} | ${r.wars} | ${r.battles} | ${r.captures} | ${r.firstCaptureTurn ?? '—'} | ${r.invariantFailures.length} | \`${r.finalHash}\` |`,
  ),
  '',
].join('\n');
writeFileSync(join(outDir, `${tag}.md`), md);
const failed = results.some((r) => r.invariantFailures.length > 0);
if (failed) {
  console.error('Invariant failures found; see the report.');
  process.exit(1);
}
