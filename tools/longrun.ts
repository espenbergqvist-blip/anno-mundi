/**
 * npm run longrun -- --seeds 20 [--turns 200] [--seed-start 1] [--out longrun-report] [--scenario world_1000] [--pacing 1|2|18m] [--campaign short]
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
import {
  dateOfTurn,
  hashState,
  isSea,
  knowsSettlement,
  makeSave,
  newGame,
  perTurnToYearly,
  sortedIds,
  type GameState,
  type Pacing,
} from '@anno/sim';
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
/** `--pacing 1`, `2` or `18m` (a year and a half, the short campaign's turns; Phase 17d). */
const pacingArg = arg('pacing', 2);
const pacing: Pacing = pacingArg === '18m' ? '18m' : (Number(pacingArg) as 1 | 2);
/** Phase 17d: `--campaign short` plays in turns of a year and a half. */
const campaign = arg('campaign', 'long') === 'short' ? 'short' : 'long';
/** Phase 17b-2 (N11): easy, normal, hard or very_hard (computer bonuses as in a new game). */
const difficulty = arg('difficulty', 'normal') as 'easy' | 'normal' | 'hard' | 'very_hard';
const DIFFICULTIES = ['easy', 'normal', 'hard', 'very_hard'] as const;
/** Phase 17c-3 (J3): play with starting maps of the known world (`--historical-maps`). */
const historicalMaps = process.argv.includes('--historical-maps');
/** Towns that mark the Americas and the Old World, for the knowledge facts. */
const AMERICAS_MARK = ['cholula', 'tiwanaku', 'cahokia', 'magua'];
const OLD_WORLD_MARK = ['rome', 'cairo', 'kaifeng', 'baghdad'];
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
  /** Phase 17c-2 (J4): ocean voyages: first Ocean navigation, voyage events, fleets lost beyond their waters. */
  oceans: string[];
  lostBeyond: number;
  /** Phase 17c-3 (J3): average share of the known world's towns per realm (start → end), first crossings of knowledge. */
  knowledge: string[];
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
  /** Phase 17b-2 (N11): the playable realms' wealth every 25 turns (medians, and the richest). */
  wealth: WealthSample[];
  invariantFailures: string[];
}

interface WealthSample {
  turn: number;
  year: number;
  realms: number;
  /** Yearly income and upkeep, coin (median over living playable realms). */
  income: number;
  expenses: number;
  treasury: number;
  /** Treasury in years of income (median). */
  treasuryYears: number;
  richestTreasury: number;
  richestRealm: string;
  /** Men under arms: armies in the field and garrisons (median). */
  armyMen: number;
  fieldMen: number;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};

function wealthOf(s: GameState, t: number): WealthSample {
  const realms = scenario.playableFactions.filter((f) => !!s.factions[f]);
  const field: Record<string, number> = {};
  const garrison: Record<string, number> = {};
  for (const id of sortedIds(s.armies)) {
    const a = s.armies[id]!;
    field[a.owner] = (field[a.owner] ?? 0) + a.units.reduce((n, u) => n + u.men, 0);
  }
  for (const id of sortedIds(s.settlements)) {
    const st = s.settlements[id]!;
    garrison[st.owner] = (garrison[st.owner] ?? 0) + st.garrison.reduce((n, u) => n + u.men, 0);
  }
  let richest = '';
  for (const f of realms)
    if (!richest || s.factions[f]!.treasury > s.factions[richest]!.treasury) richest = f;
  const p = s.meta.pacing;
  return {
    turn: t,
    year: dateOfTurn(s.meta.turn, p, s.meta.startYear).year,
    realms: realms.length,
    income: median(realms.map((f) => perTurnToYearly(s.factions[f]!.lastIncome, p))),
    expenses: median(realms.map((f) => perTurnToYearly(s.factions[f]!.lastExpenses, p))),
    treasury: median(realms.map((f) => s.factions[f]!.treasury)),
    treasuryYears:
      Math.round(
        median(
          realms.map(
            (f) =>
              (s.factions[f]!.treasury * 10) /
              Math.max(1, perTurnToYearly(s.factions[f]!.lastIncome, p)),
          ),
        ),
      ) / 10,
    richestTreasury: richest ? s.factions[richest]!.treasury : 0,
    richestRealm: richest,
    armyMen: median(realms.map((f) => (field[f] ?? 0) + (garrison[f] ?? 0))),
    fieldMen: median(realms.map((f) => field[f] ?? 0)),
  };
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

/** Average percentage of all towns a living realm knows (100 without starting maps). */
function knownTownsPct(st: GameState): number {
  const realms = sortedIds(st.factions).filter((f) => f !== 'rebels' && st.knowledge?.[f]);
  if (!realms.length) return 100;
  const towns = sortedIds(st.settlements);
  let sum = 0;
  for (const f of realms)
    sum += towns.filter((sid) => knowsSettlement(world, st, f, sid)).length / towns.length;
  return Math.round((sum * 100) / realms.length);
}
const isAmerican = (f: string) => {
  const c = world.factions[f]?.culture ?? '';
  const g = world.cultures[c]?.group ?? c;
  return ['mesoamerica', 'andes', 'americas_oceania'].includes(g) && c !== 'polynesian';
};
const isNorse = (f: string) => {
  const c = world.factions[f]?.culture ?? '';
  return (world.cultures[c]?.group ?? c) === 'norse_gaelic';
};

const results: SeedResult[] = [];
for (let seed = seedStart; seed < seedStart + seeds; seed++) {
  let s = newGame(world, {
    scenarioId: scenario.id,
    seed,
    pacing,
    campaign,
    startYear: 1000,
    winterSeverityBp: winter,
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: scenario.startingTreasury,
    ...(historicalMaps ? { historicalMaps: true } : {}),
    difficulty: {
      level: difficulty,
      aiIncomePct:
        (data.balance['difficulty.aiIncomePct']!.value as number[])[
          DIFFICULTIES.indexOf(difficulty)
        ] ?? 0,
      aiAggressionPct:
        (data.balance['difficulty.aiAggressionPct']!.value as number[])[
          DIFFICULTIES.indexOf(difficulty)
        ] ?? 100,
    },
  });
  const knowledgeStartPct = knownTownsPct(s);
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
    oceans: [],
    lostBeyond: 0,
    knowledge: [],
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
    wealth: [wealthOf(s, 0)],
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
      if (hit)
        r.gunpowderMedYear = dateOfTurn(st.meta.turn, st.meta.pacing, st.meta.startYear).year;
    }
    // Phase 17c-3: the first Old World realm (not Norse) to know an American town, and the reverse.
    if (historicalMaps && (t + 1) % 10 === 0) {
      const st = res.state;
      const year = dateOfTurn(st.meta.turn, st.meta.pacing, st.meta.startYear).year;
      const tag = (k: string) => r.knowledge.some((x) => x.startsWith(k));
      for (const f of sortedIds(st.factions)) {
        if (f === 'rebels' || !st.knowledge?.[f]) continue;
        const american = isAmerican(f);
        const marks = american ? OLD_WORLD_MARK : AMERICAS_MARK;
        const key = american ? 'americas_know_old_world' : 'old_world_knows_americas';
        if (tag(key) || (!american && isNorse(f))) continue;
        const m = marks.find((sid) => !!st.settlements[sid] && knowsSettlement(world, st, f, sid));
        if (m) r.knowledge.push(`${key}@${year} (${f}: ${m})`);
      }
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
      dateOfTurn(res.state.meta.turn, res.state.meta.pacing, res.state.meta.startYear).year,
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
      else if (e.type === 'FleetStorm' && e.beyond) r.lostBeyond++;
      else if (
        e.type === 'TechAcquired' &&
        e.tech === 'ocean_navigation' &&
        !r.oceans.some((x) => x.startsWith('ocean_navigation'))
      )
        r.oceans.push(
          `ocean_navigation@${dateOfTurn(res.state.meta.turn, res.state.meta.pacing, res.state.meta.startYear).year} (${e.faction})`,
        );
      else if (
        e.type === 'WorldEvent' &&
        (e.event === 'atlantic_contact' || e.event.startsWith('settle_'))
      )
        r.oceans.push(
          `${e.event}@${dateOfTurn(res.state.meta.turn, res.state.meta.pacing, res.state.meta.startYear).year} (${e.faction ?? '—'})`,
        );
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
    if (t % 25 === 24) r.wealth.push(wealthOf(s, t + 1));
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
  if (historicalMaps) r.knowledge.unshift(`towns known ${knowledgeStartPct}%→${knownTownsPct(s)}%`);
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
    `seed ${seed}: ${turns} turns, worst turn ${r.worstTurnMs} ms (turn ${r.worstTurnAt}), average per 100 turns ${r.avgTurnMsPer100.join('/')} ms, wars ${r.wars}, battles ${r.battles}, captures ${r.captures} (first turn ${r.firstCaptureTurn ?? '—'}), riots ${r.riots}, revolts ${r.revolts}, invariant failures ${r.invariantFailures.length}; successions ${r.successions}, dynasties ended ${r.dynastiesEnded.join(' ') || 'none'}, realms conquered ${r.realmsConquered.join(' ') || 'none'}, living characters ${r.livingCharacters}, agents recruited ${r.agentsRecruited}, agent actions ${r.agentActions} (${r.agentSuccesses} succeeded), deals ${r.deals}, sanctioned wars ${r.sanctionedWars}, realm events ${r.stories}, sea battles ${r.seaBattles}, blockades ${r.blockades}, fleets at end ${r.fleetsAtEnd}, AI budget (highest realm average) ${r.maxAvgBudgetPct}% (${r.maxAvgBudgetRealm}), memory ${r.memoryMb} MB (live heap ${r.liveHeapMb ?? '—'} MB), save ${r.saveKb} KB, gunpowder in the Mediterranean ${r.gunpowderMedYear ?? 'not yet'}, largest realm ${r.maxSharePct}% (${r.maxShareRealm}), playable alive at turn 100 ${r.playableAliveAt100Pct ?? '—'}%, alliances at end ${r.alliances}; ambition steps ${r.ambitionSteps}, ambitions fulfilled ${r.ambitionsDone}; oceans ${r.oceans.join(' ') || 'none'}, fleets lost beyond their waters ${r.lostBeyond}; knowledge ${r.knowledge.join(' ') || 'all known'}; crises ${r.crises.join('; ') || 'none'}; quiet turns per 100 ${r.pacing?.quietPctPer100.join('/')}%, longest quiet stretch (median) ${r.pacing?.medianLongestQuiet}, collapses ${r.pacing?.collapses.length} (${r.pacing?.collapses.join(' ') || 'none'}), largest realm in ${r.pacing?.shareAtYear?.year ?? 1350} ${r.pacing?.shareAtYear ? `${r.pacing.shareAtYear.pct}% (${r.pacing.shareAtYear.realm})` : '—'}`,
  );
}

mkdirSync(outDir, { recursive: true });
const tag = `seeds-${seedStart}-${seedStart + seeds - 1}${difficulty === 'normal' ? '' : `-${difficulty}`}`;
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
  `## Wealth of the playable realms (${difficulty}; medians, coin per year)`,
  '',
  '| Seed | Turn | Year | Realms | Income | Upkeep and costs | Treasury | Treasury (years of income) | Richest | Men under arms | In the field |',
  '|---|---|---|---|---|---|---|---|---|---|---|',
  ...results.flatMap((r) =>
    r.wealth.map(
      (w) =>
        `| ${r.seed} | ${w.turn} | ${w.year} | ${w.realms} | ${w.income} | ${w.expenses} | ${w.treasury} | ${w.treasuryYears} | ${w.richestTreasury} (${w.richestRealm}) | ${w.armyMen} | ${w.fieldMen} |`,
    ),
  ),
  '',
].join('\n');
writeFileSync(join(outDir, `${tag}.md`), md);
const failed = results.some((r) => r.invariantFailures.length > 0);
if (failed) {
  console.error('Invariant failures found; see the report.');
  process.exit(1);
}
