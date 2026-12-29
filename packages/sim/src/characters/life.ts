/**
 * Ruling families (brief §5.6): ageing by calendar year, natural death,
 * marriages, births, and succession by the four laws. Everything here runs
 * once per calendar year, so pacing never changes lifespans.
 */
import type { CharacterRecord } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import type { ArmyState, FactionState, PlayerSlot, SettlementState } from '../state.ts';
import { nextInt, rollBp, type RngState } from '../rng.ts';
import { compareIds, sortedIds, stableIds } from '../util/sortedIds.ts';
import { runSteps, type Steps } from '../util/steps.ts';
import type { Attributes, CharacterState, Court } from './state.ts';
import { effectiveLifespan, runTriggers, type TraitEvent } from './traits.ts';
import { namesOf } from '../culture.ts';

export type SuccessionLaw = 'primogeniture' | 'seniority' | 'designation' | 'elective';

export type LifeEvent =
  | { type: 'CharacterDied'; characterId: string; faction: string; age: number }
  | { type: 'Married'; characterId: string; spouseId: string; faction: string }
  | { type: 'MarriageAnnulled'; characterId: string; spouseId: string; faction: string }
  | { type: 'ChildBorn'; characterId: string; faction: string; father: string; mother: string }
  | {
      type: 'Succession';
      faction: string;
      from: string | null;
      to: string;
      law: SuccessionLaw;
      disputed: boolean;
    }
  | { type: 'FactionDestroyed'; faction: string; reason?: 'landless' }
  | { type: 'CaptainNamed'; characterId: string; faction: string }
  | { type: 'RelativeFound'; characterId: string; faction: string };

export const ageOf = (c: CharacterState, year: number): number => year - c.birthYear;
export const isAlive = (c: CharacterState): boolean => c.deathYear === null;

export function lawOf(world: World, faction: string): SuccessionLaw {
  const f = world.factions[faction];
  return f?.successionLaw ?? world.cultures[f?.culture ?? '']?.successionLaw ?? 'primogeniture';
}

function comingOfAge(world: World, faction: string): number {
  return world.cultures[world.factions[faction]?.culture ?? '']?.comingOfAge ?? 16;
}

function clampAttr(n: number): number {
  return Math.max(0, Math.min(10, n));
}

/** Rolls a lifespan (years) from the bands in balance.json; at least `minAge` + 1. */
export function rollLifespan(world: World, rng: RngState, minAge: number): [number, RngState] {
  const r = world.characterRules;
  const total = r.lifespanBandsBp.reduce((a, b) => a + b, 0);
  let [pick, s] = nextInt(rng, Math.max(1, total));
  let band = 0;
  for (; band < r.lifespanBandsBp.length - 1; band++) {
    if (pick < r.lifespanBandsBp[band]!) break;
    pick -= r.lifespanBandsBp[band]!;
  }
  const from = r.lifespanBandYears[band * 2] ?? 40;
  const to = r.lifespanBandYears[band * 2 + 1] ?? 70;
  const [span, s2] = nextInt(s, to - from + 1);
  s = s2;
  let years = from + span;
  if (years <= minAge) {
    // Already older than the roll: they live on for a while yet (0–20 years).
    let extra: number;
    [extra, s] = nextInt(s, 21);
    years = minAge + 1 + extra;
  }
  return [years, s];
}

function pickName(
  world: World,
  faction: string,
  female: boolean,
  rng: RngState,
): [string, RngState] {
  const culture = world.factions[faction]?.culture ?? '';
  const names = namesOf(world, culture) ?? world.names[stableIds(world.names)[0] ?? ''];
  const list = (female ? names?.female : names?.male) ?? ['Unnamed'];
  const [i, s] = nextInt(rng, list.length);
  return [list[i]!, s];
}

function rollAttrs(base: Attributes, spread: number, rng: RngState): [Attributes, RngState] {
  let s = rng;
  const out = { ...base };
  for (const k of ['command', 'administration', 'piety', 'influence'] as const) {
    let d: number;
    [d, s] = nextInt(s, spread * 2 + 1);
    out[k] = clampAttr(base[k] + d - spread);
  }
  out.renown = 0;
  return [out, s];
}

/** Mutable working set for one year of family life. */
export interface LifeState {
  characters: Record<string, CharacterState>;
  courts: Record<string, Court>;
  factions: Record<string, FactionState>;
  settlements: Record<string, SettlementState>;
  armies: Record<string, ArmyState>;
  wars: string[];
  players: PlayerSlot[];
  nextCharacterId: number;
}

function newCharacter(
  life: LifeState,
  fields: Omit<CharacterState, 'id' | 'traits' | 'retinue' | 'deathYear' | 'adoptable'>,
): CharacterState {
  const id = `ch_${life.nextCharacterId++}`;
  const c: CharacterState = {
    ...fields,
    id,
    deathYear: null,
    traits: {},
    retinue: [],
    adoptable: false,
  };
  life.characters[id] = c;
  return c;
}

/** Characters of the game start, from data, with rolled lifespans; factions without data get a generated family. */
export function initialCharacters(
  world: World,
  factionIds: readonly string[],
  startYear: number,
  rngIn: RngState,
): {
  characters: Record<string, CharacterState>;
  courts: Record<string, Court>;
  nextCharacterId: number;
  rng: RngState;
} {
  let rng = rngIn;
  const present = new Set(factionIds);
  const characters: Record<string, CharacterState> = {};
  const courts: Record<string, Court> = {};
  const records = [...world.startingCharacters]
    .filter((c) => present.has(c.faction))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const rec of records) {
    let lifespan = rec.deathYear !== null ? rec.deathYear - rec.birthYear : 0;
    if (rec.deathYear === null)
      [lifespan, rng] = rollLifespan(world, rng, startYear - rec.birthYear);
    characters[rec.id] = fromRecord(rec, lifespan);
  }
  for (const f of [...factionIds].sort()) {
    const ruler = records.find((r) => r.faction === f && r.role === 'ruler');
    const heir = records.find((r) => r.faction === f && r.heir);
    courts[f] = { ruler: ruler?.id ?? null, heir: heir?.id ?? null };
  }
  const life: LifeState = {
    characters,
    courts,
    factions: {},
    settlements: {},
    armies: {},
    wars: [],
    players: [],
    nextCharacterId: 1,
  };
  for (const f of [...factionIds].sort()) {
    if (courts[f]!.ruler) continue;
    rng = generateFamily(world, life, f, startYear, rng);
  }
  // Relatives the sources do not record: thin dynasties get generated adult cousins so that
  // one unlucky death does not end a realm in the first years.
  for (const f of [...factionIds].sort()) {
    const court = courts[f]!;
    if (!court.ruler || world.factions[f]?.tier === 'religious_authority') continue;
    const law = lawOf(world, f);
    const heirs = sortedIds(characters).filter(
      (id) => id !== court.ruler && isEligible(world, characters[id]!, f, law, startYear),
    ).length;
    for (let i = heirs; i < world.characterRules.minStartingHeirs; i++)
      rng = generateCousin(world, life, f, startYear, rng);
  }
  for (const f of [...factionIds].sort()) {
    const court = courts[f]!;
    if (!court.heir)
      courts[f] = { ...court, heir: expectedHeir(world, characters, court, f, startYear) };
  }
  return { characters, courts, nextCharacterId: life.nextCharacterId, rng };
}

function fromRecord(rec: CharacterRecord, lifespan: number): CharacterState {
  return {
    id: rec.id,
    name: rec.name,
    faction: rec.faction,
    female: rec.female,
    birthYear: rec.birthYear,
    deathYear: rec.deathYear,
    lifespan,
    father: rec.father,
    mother: rec.mother,
    spouse: rec.spouse,
    dynasty: rec.role === 'captain' || isMarriedIn(rec) ? null : rec.faction,
    family: rec.role !== 'captain',
    attrs: { ...rec.attributes },
    traits: Object.fromEntries((rec.traits ?? []).map((t) => [t.id, t.level])),
    retinue: [],
    adoptable: false,
  };
}

/** A spouse with no parents in the data married into the family (not of the dynasty). */
function isMarriedIn(rec: CharacterRecord): boolean {
  return (
    rec.role === 'family' &&
    rec.spouse !== null &&
    rec.father === null &&
    rec.mother === null &&
    !rec.heir
  );
}

/** A generated adult cousin of the dynasty (18–40), unmarried. */
function generateCousin(
  world: World,
  life: LifeState,
  faction: string,
  year: number,
  rngIn: RngState,
): RngState {
  let rng = rngIn;
  const [ageRoll, r1] = nextInt(rng, 23);
  rng = r1;
  const age = 18 + ageRoll;
  const [name, r2] = pickName(world, faction, false, rng);
  rng = r2;
  const [lifespan, r3] = rollLifespan(world, rng, age);
  rng = r3;
  const [attrs, r4] = rollAttrs(
    { command: 4, administration: 4, piety: 4, influence: 4, renown: 0 },
    2,
    rng,
  );
  rng = r4;
  newCharacter(life, {
    name,
    faction,
    female: false,
    birthYear: year - age,
    lifespan,
    father: null,
    mother: null,
    spouse: null,
    dynasty: faction,
    family: true,
    attrs,
  });
  return rng;
}

/** A generated ruling family: a ruler, a spouse and 1–3 children. Used when data has none. */
export function generateFamily(
  world: World,
  life: LifeState,
  faction: string,
  year: number,
  rngIn: RngState,
  opts: { celibate?: boolean } = {},
): RngState {
  let rng = rngIn;
  const fd = world.factions[faction];
  const female = false;
  const [ageRoll, r1] = nextInt(rng, 26);
  rng = r1;
  const age = ageRoll + (opts.celibate ? 50 : 25);
  const [name, r2] = pickName(world, faction, female, rng);
  rng = r2;
  const [lifespan, r3] = rollLifespan(world, rng, age);
  rng = r3;
  const [attrs, r4] = rollAttrs(
    { command: 4, administration: 4, piety: 4, influence: 4, renown: 0 },
    2,
    rng,
  );
  rng = r4;
  const ruler = newCharacter(life, {
    name,
    faction,
    female,
    birthYear: year - age,
    lifespan,
    father: null,
    mother: null,
    spouse: null,
    dynasty: faction,
    family: true,
    attrs,
  });
  life.courts[faction] = { ruler: ruler.id, heir: null };
  if (opts.celibate || !fd) return rng;
  rng = marry(world, life, ruler, year, rng);
  const spouse = life.characters[ruler.spouse!]!;
  const [kids, r5] = nextInt(rng, 3);
  rng = r5;
  for (let i = 0; i <= kids; i++) {
    const [kidAge, r6] = nextInt(rng, Math.max(1, Math.min(age, ageOf(spouse, year)) - 17));
    rng = r6;
    rng = bear(world, life, ruler, spouse, year - kidAge, year, rng);
  }
  if (!expectedHeir(world, life.characters, life.courts[faction]!, faction, year)) {
    // No son who could inherit: the ruler has a younger brother.
    const [gap, r9] = nextInt(rng, 8);
    rng = r9;
    const [brotherName, r10] = pickName(world, faction, false, rng);
    rng = r10;
    const [span, r11] = rollLifespan(world, rng, age - 1 - gap);
    rng = r11;
    newCharacter(life, {
      name: brotherName,
      faction,
      female: false,
      birthYear: year - age + 1 + gap,
      lifespan: span,
      father: null,
      mother: null,
      spouse: null,
      dynasty: faction,
      family: true,
      attrs: { ...attrs },
    });
  }
  return rng;
}

function marry(
  world: World,
  life: LifeState,
  c: CharacterState,
  year: number,
  rngIn: RngState,
  /** Seek a spouse young enough for children (heirless rulers). */
  young = false,
): RngState {
  let rng = rngIn;
  const r = world.characterRules;
  const [younger = 8, older = 6] = r.spouseAgeGap;
  const [gap, r7] = nextInt(rng, younger + older + 1);
  rng = r7;
  const minAge = comingOfAge(world, c.faction);
  const age = young
    ? Math.min(ageOf(c, year), minAge + Math.trunc(gap / 2))
    : Math.max(minAge, ageOf(c, year) - younger + gap);
  const [name, r8] = pickName(world, c.faction, !c.female, rng);
  rng = r8;
  const [lifespan, r9] = rollLifespan(world, rng, age);
  rng = r9;
  const [attrs, r10] = rollAttrs(
    { command: 2, administration: 4, piety: 4, influence: 4, renown: 0 },
    2,
    rng,
  );
  rng = r10;
  const spouse = newCharacter(life, {
    name,
    faction: c.faction,
    female: !c.female,
    birthYear: year - age,
    lifespan,
    father: null,
    mother: null,
    spouse: c.id,
    dynasty: null,
    family: true,
    attrs,
  });
  c.spouse = spouse.id;
  return rng;
}

/** Dynasty of a child by the faction's lineage rule (DATA_SPEC §3). */
function childDynasty(world: World, father: CharacterState, mother: CharacterState): string | null {
  const lineage = world.factions[father.faction]?.lineage ?? 'patrilineal';
  if (lineage === 'matrilineal') return mother.dynasty;
  if (lineage === 'bilateral') return father.dynasty ?? mother.dynasty;
  return father.dynasty;
}

function bear(
  world: World,
  life: LifeState,
  a: CharacterState,
  b: CharacterState,
  birthYear: number,
  year: number,
  rngIn: RngState,
): RngState {
  let rng = rngIn;
  const father = a.female ? b : a;
  const mother = a.female ? a : b;
  const [girl, r11] = rollBp(rng, 5000);
  rng = r11;
  const [name, r12] = pickName(world, father.faction, girl, rng);
  rng = r12;
  const [lifespan, r13] = rollLifespan(world, rng, year - birthYear);
  rng = r13;
  const base: Attributes = {
    command: Math.trunc((father.attrs.command + mother.attrs.command) / 2),
    administration: Math.trunc((father.attrs.administration + mother.attrs.administration) / 2),
    piety: Math.trunc((father.attrs.piety + mother.attrs.piety) / 2),
    influence: Math.trunc((father.attrs.influence + mother.attrs.influence) / 2),
    renown: 0,
  };
  const [attrs, r14] = rollAttrs(base, world.characterRules.inheritSpread, rng);
  rng = r14;
  newCharacter(life, {
    name,
    faction: father.dynasty === father.faction ? father.faction : mother.faction,
    female: girl,
    birthYear,
    lifespan,
    father: father.id,
    mother: mother.id,
    spouse: null,
    dynasty: childDynasty(world, father, mother),
    family: true,
    attrs,
  });
  return rng;
}

// ---- Succession ----

function childrenIndex(characters: Record<string, CharacterState>): Map<string, CharacterState[]> {
  const idx = new Map<string, CharacterState[]>();
  for (const id of sortedIds(characters)) {
    const c = characters[id]!;
    for (const p of [c.father, c.mother]) {
      if (!p) continue;
      const list = idx.get(p) ?? [];
      list.push(c);
      idx.set(p, list);
    }
  }
  for (const list of idx.values()) list.sort(bySexAndAge);
  return idx;
}

/** Sons before daughters, elder before younger. */
function bySexAndAge(x: CharacterState, y: CharacterState): number {
  return Number(x.female) - Number(y.female) || x.birthYear - y.birthYear || (x.id < y.id ? -1 : 1);
}

/** Can this character take the throne of `faction` under `law` in `year`? */
export function isEligible(
  world: World,
  c: CharacterState,
  faction: string,
  law: SuccessionLaw,
  year: number,
): boolean {
  if (!isAlive(c) || c.faction !== faction || c.dynasty !== faction || !c.family) return false;
  if (c.female && !world.factions[faction]?.femaleRulersAllowed) return false;
  if ((law === 'seniority' || law === 'elective') && ageOf(c, year) < comingOfAge(world, faction))
    return false;
  return true;
}

/** Primogeniture order: the ruler's line first (sons before daughters, elder before younger, each with their own line), then the lines of earlier generations. */
export function primogenitureOrder(
  characters: Record<string, CharacterState>,
  rulerId: string,
  /** The children index of `characters`, when the caller already has it. */
  kids: Lookup = childrenIndex(characters),
): CharacterState[] {
  const out: CharacterState[] = [];
  const seen = new Set<string>([rulerId]);
  const line = (id: string) => {
    for (const k of kids.get(id) ?? []) {
      if (seen.has(k.id)) continue;
      seen.add(k.id);
      out.push(k);
      line(k.id);
    }
  };
  let cur: CharacterState | undefined = characters[rulerId];
  for (let gen = 0; cur && gen < 6; gen++) {
    line(cur.id);
    const up: string | null = cur.father ?? cur.mother;
    cur = up ? characters[up] : undefined;
    if (cur) seen.add(cur.id);
    if (cur && isAlive(cur)) out.push(cur);
  }
  return out;
}

function electiveWeight(c: CharacterState): number {
  return 1 + c.attrs.influence * 2 + Math.max(0, c.attrs.renown + 5);
}

/** People by an id: a realm's servants, a parent's children. */
export interface Lookup {
  get(id: string): readonly CharacterState[] | undefined;
}

/**
 * The people who serve each realm (in id order; the living are enough, for only they inherit), and
 * who is whose child: handed to `expectedHeir` when it is asked for every court in a row (speed
 * pass). Only valid while the characters record is not changed.
 */
export interface FamilyIndex {
  byFaction: Lookup;
  kids: Lookup;
}

/**
 * The register of people as one New Year goes through it (speed pass 4). The dead of all centuries
 * stay in the register (five in six of it after four hundred turns), and nothing here concerns
 * them but whose children they were. So the living are listed once, and the children of every
 * parent, and both are kept up with those who join: everyone who joins gets the next number
 * (`newCharacter`). Each question is answered as a walk through the whole register would.
 */
export interface YearBook {
  /** Those alive now, in id order. */
  living(): readonly string[];
  /** A person's children, dead ones too: sons first, then by age. */
  children(id: string): CharacterState[];
  /** The living who serve a realm now, in id order. */
  servants(faction: string): CharacterState[];
  /** The living by the realm they serve, as they are at this moment. */
  byFaction(): Map<string, CharacterState[]>;
}

export function yearBook(life: LifeState): YearBook {
  const all = sortedIds(life.characters);
  let next = life.nextCharacterId;
  let alive = all.filter((id) => isAlive(life.characters[id]!));
  const kids = new Map<string, string[]>();
  const enter = (id: string): void => {
    const c = life.characters[id]!;
    for (const p of [c.father, c.mother]) {
      if (!p) continue;
      const list = kids.get(p);
      if (list) list.push(id);
      else kids.set(p, [id]);
    }
  };
  for (const id of all) enter(id);
  /** Those who have joined and are not in the list of the living yet. */
  let joined: string[] = [];
  const update = (): void => {
    for (; next < life.nextCharacterId; next++) {
      joined.push(`ch_${next}`);
      enter(`ch_${next}`);
    }
  };
  const living = (): readonly string[] => {
    update();
    const now = joined.length ? [...alive, ...joined].sort(compareIds) : alive;
    joined = [];
    return (alive = now.filter((id) => isAlive(life.characters[id]!)));
  };
  return {
    living,
    children: (id) => {
      update();
      return (kids.get(id) ?? []).map((k) => life.characters[k]!).sort(bySexAndAge);
    },
    servants: (faction) =>
      living()
        .map((id) => life.characters[id]!)
        .filter((c) => c.faction === faction),
    byFaction: () => {
      const out = new Map<string, CharacterState[]>();
      for (const id of living()) {
        const c = life.characters[id]!;
        const list = out.get(c.faction);
        if (list) list.push(c);
        else out.set(c.faction, [c]);
      }
      return out;
    },
  };
}

/** Who would inherit now (no dice): used for the displayed heir and as the base of every law. */
export function expectedHeir(
  world: World,
  characters: Record<string, CharacterState>,
  court: Court,
  faction: string,
  year: number,
  /** When the caller has it (the New Year asks for many courts in a row). */
  index?: FamilyIndex,
): string | null {
  const law = lawOf(world, faction);
  const eligible = (c: CharacterState) =>
    c.id !== court.ruler && isEligible(world, c, faction, law, year);
  // Only those who serve the realm can be eligible, so with an index only they are looked at.
  const candidates = index
    ? (index.byFaction.get(faction) ?? [])
    : sortedIds(characters).map((id) => characters[id]!);
  const dynasty = candidates.filter(eligible);
  if (dynasty.length === 0) {
    // Elective and seniority fall back to minors rather than end the dynasty.
    const minors = candidates.filter(
      (c) => c.id !== court.ruler && isEligible(world, c, faction, 'primogeniture', year),
    );
    return (
      minors.sort((a, b) => a.birthYear - b.birthYear || (a.id < b.id ? -1 : 1))[0]?.id ?? null
    );
  }
  const bySeniority = [...dynasty].sort(
    (a, b) =>
      Number(a.female) - Number(b.female) || a.birthYear - b.birthYear || (a.id < b.id ? -1 : 1),
  );
  if (law === 'seniority') return bySeniority[0]!.id;
  if (law === 'elective')
    return [...dynasty].sort(
      (a, b) =>
        electiveWeight(b) - electiveWeight(a) ||
        a.birthYear - b.birthYear ||
        (a.id < b.id ? -1 : 1),
    )[0]!.id;
  if (
    law === 'designation' &&
    court.heir &&
    characters[court.heir] &&
    eligible(characters[court.heir]!)
  )
    return court.heir;
  if (court.ruler) {
    const first = primogenitureOrder(characters, court.ruler, index?.kids).find(eligible);
    if (first) return first.id;
  }
  return bySeniority[0]!.id;
}

/** Picks the new ruler when the throne is empty, rolling the dice the law calls for. */
export function chooseSuccessor(
  world: World,
  characters: Record<string, CharacterState>,
  court: Court,
  faction: string,
  year: number,
  rngIn: RngState,
  index?: FamilyIndex,
): { heir: string | null; disputed: boolean; rng: RngState } {
  let rng = rngIn;
  const law = lawOf(world, faction);
  const expected = expectedHeir(world, characters, court, faction, year, index);
  // Only the living who serve the realm are ever eligible.
  const people = (): readonly CharacterState[] =>
    index
      ? (index.byFaction.get(faction) ?? [])
      : sortedIds(characters).map((id) => characters[id]!);
  if (!expected) return { heir: null, disputed: false, rng };
  if (law === 'elective') {
    // The council weighs qualified relatives by Influence and Renown.
    const pool = people().filter((c) => isEligible(world, c, faction, law, year));
    if (pool.length === 0) return { heir: expected, disputed: false, rng };
    const total = pool.reduce((t, c) => t + electiveWeight(c), 0);
    const [roll, r15] = nextInt(rng, total);
    rng = r15;
    let pick = roll;
    for (const c of pool) {
      pick -= electiveWeight(c);
      if (pick < 0) return { heir: c.id, disputed: false, rng };
    }
    return { heir: expected, disputed: false, rng };
  }
  if (law === 'designation') {
    const [base = 6000, per = 700] = world.characterRules.designationDisputeBp;
    const heir = characters[expected]!;
    const chance = Math.max(500, Math.min(9500, base - heir.attrs.influence * per));
    const [disputed, r16] = rollBp(rng, chance);
    rng = r16;
    if (disputed) {
      // A rival with more standing seizes the throne.
      const rival = people()
        .filter((c) => c.id !== expected && isEligible(world, c, faction, 'seniority', year))
        .sort((a, b) => electiveWeight(b) - electiveWeight(a) || (a.id < b.id ? -1 : 1))[0];
      if (rival && electiveWeight(rival) > electiveWeight(heir))
        return { heir: rival.id, disputed: true, rng };
    }
  }
  return { heir: expected, disputed: false, rng };
}

function destroyFaction(world: World, life: LifeState, faction: string): void {
  for (const id of stableIds(life.settlements)) {
    const st = life.settlements[id]!;
    if (st.owner !== faction) continue;
    st.owner = 'independent';
    st.independentName =
      world.settlements[id]?.localPolityName ?? world.settlements[id]?.name ?? id;
    st.buildQueue = [];
    st.recruitQueue = [];
    st.siege = null;
  }
  for (const aid of sortedIds(life.armies))
    if (life.armies[aid]!.owner === faction)
      life.armies[aid] = { ...life.armies[aid]!, owner: 'independent' };
  for (const sid of stableIds(life.settlements)) {
    const st = life.settlements[sid]!;
    if (st.siege && st.siege.by === faction) st.siege = { ...st.siege, by: 'independent' };
  }
  life.wars = life.wars.filter((w) => !w.split('|').includes(faction));
  delete life.factions[faction];
  delete life.courts[faction];
  for (const p of life.players) if (p.factionId === faction) p.factionId = null;
}

/**
 * The court circle: the people whose marriages and children the game follows.
 * The ruler and heir, the ruler's parents, children, grandchildren, siblings,
 * nephews and nieces, and their spouses. More distant relatives can still
 * inherit, but their branches are no longer followed, which keeps families
 * to a believable size.
 */
export function courtCircle(
  life: LifeState,
  kids: Lookup = childrenIndex(life.characters),
): Set<string> {
  const out = new Set<string>();
  const add = (id: string | null | undefined) => {
    if (!id || !life.characters[id]) return;
    out.add(id);
    const sp = life.characters[id]!.spouse;
    if (sp) out.add(sp);
  };
  const childrenOf = (id: string) => (kids.get(id) ?? []).map((k) => k.id);
  for (const f of sortedIds(life.courts)) {
    const { ruler, heir } = life.courts[f]!;
    if (!ruler || !life.characters[ruler]) continue;
    const r = life.characters[ruler]!;
    add(ruler);
    add(heir);
    for (const p of [r.father, r.mother]) {
      add(p);
      if (!p) continue;
      for (const sib of childrenOf(p)) add(sib);
    }
    for (const child of childrenOf(ruler)) add(child);
    if (heir) for (const child of childrenOf(heir)) add(child);
  }
  return out;
}

/** One calendar year of family life for every faction. */
export function yearlyLife(
  world: World,
  life: LifeState,
  year: number,
  rngIn: RngState,
): { events: (LifeEvent | TraitEvent)[]; rng: RngState } {
  return runSteps(yearlyLifeSteps(world, life, year, rngIn));
}

/** `yearlyLife` in pieces (speed pass 4); `life` belongs to the caller's turn alone. */
export function* yearlyLifeSteps(
  world: World,
  life: LifeState,
  year: number,
  rngIn: RngState,
): Steps<{ events: (LifeEvent | TraitEvent)[]; rng: RngState }> {
  let rng = rngIn;
  const events: (LifeEvent | TraitEvent)[] = [];
  const r = world.characterRules;
  const book = yearBook(life);
  const ids = book.living;
  const kidsNow: Lookup = { get: book.children };
  yield;

  // 1. Natural deaths.
  for (const id of ids()) {
    const c = life.characters[id]!;
    if (!isAlive(c) || ageOf(c, year) < effectiveLifespan(world, c)) continue;
    life.characters[id] = { ...c, deathYear: year };
    if (c.spouse && life.characters[c.spouse] && isAlive(life.characters[c.spouse]!))
      life.characters[c.spouse] = { ...life.characters[c.spouse]!, spouse: null };
    events.push({
      type: 'CharacterDied',
      characterId: id,
      faction: c.faction,
      age: ageOf(c, year),
    });
  }

  yield;
  // 2a. An heirless ruler whose wife can no longer bear children has the marriage annulled
  // (as Robert II of France did in 1001) so that he can marry again.
  for (const f of sortedIds(life.courts)) {
    const { ruler, heir } = life.courts[f]!;
    const king = ruler ? life.characters[ruler] : undefined;
    if (!king || heir || king.female || !isAlive(king) || !king.spouse) continue;
    const wife = life.characters[king.spouse];
    if (!wife || !isAlive(wife) || ageOf(wife, year) <= (r.fertileYears[1] ?? 42)) continue;
    if (ageOf(king, year) > r.heirlessMarriageMaxAge) continue;
    life.characters[king.id] = { ...king, spouse: null };
    life.characters[wife.id] = { ...wife, spouse: null };
    events.push({ type: 'MarriageAnnulled', characterId: king.id, spouseId: wife.id, faction: f });
  }

  // 2b. Marriages for unmarried adults of the dynasty at court.
  const circle = courtCircle(life, kidsNow);
  for (const id of ids()) {
    const c = life.characters[id]!;
    if (!isAlive(c) || c.spouse || !c.family || c.dynasty === null || !life.factions[c.faction])
      continue;
    if (!circle.has(id)) continue;
    const age = ageOf(c, year);
    // A ruler with no heir keeps seeking a match much longer, and always finds one.
    const heirless = life.courts[c.faction]?.ruler === id && !life.courts[c.faction]?.heir;
    if (age < comingOfAge(world, c.faction)) continue;
    if (age > (heirless ? r.heirlessMarriageMaxAge : r.marriageMaxAge)) continue;
    const [yes, r17] = rollBp(rng, heirless ? 10000 : r.marriageChanceBp);
    rng = r17;
    if (!yes) continue;
    const copy = { ...c };
    life.characters[id] = copy;
    rng = marry(world, life, copy, year, rng, heirless);
    events.push({ type: 'Married', characterId: id, spouseId: copy.spouse!, faction: c.faction });
  }

  yield;
  // 3. Births.
  const [fertileFrom = 16, fertileTo = 42] = r.fertileYears;
  for (const id of ids()) {
    const wife = life.characters[id]!;
    if (!wife.female || !isAlive(wife) || !wife.spouse) continue;
    const husband = life.characters[wife.spouse];
    if (!husband || !isAlive(husband)) continue;
    if (!life.factions[husband.faction] && !life.factions[wife.faction]) continue;
    if (!circle.has(husband.id) && !circle.has(wife.id)) continue;
    const age = ageOf(wife, year);
    if (age < fertileFrom || age > fertileTo) continue;
    const born = book.children(wife.id).filter((k) => k.father === husband.id).length;
    const [yes, r18] = rollBp(
      rng,
      Math.max(0, r.birthChanceBp - born * r.birthChanceDropPerChildBp),
    );
    rng = r18;
    if (!yes) continue;
    const before = life.nextCharacterId;
    rng = bear(world, life, husband, wife, year, year, rng);
    events.push({
      type: 'ChildBorn',
      characterId: `ch_${before}`,
      faction: life.characters[`ch_${before}`]!.faction,
      father: husband.id,
      mother: wife.id,
    });
  }

  yield;
  // 3b. Yearly trait triggers and retinue offers for adults (brief §5.6).
  // (Speed pass: counted once here, not for every character. Neither the settlements nor the
  // wars change while the triggers run.)
  const heldBy = new Map<string, number>();
  for (const sid of stableIds(life.settlements)) {
    const o = life.settlements[sid]!.owner;
    heldBy.set(o, (heldBy.get(o) ?? 0) + 1);
  }
  const fighting = new Set<string>();
  for (const w of life.wars) for (const f of w.split('|')) fighting.add(f);
  let asked = 0;
  for (const id of ids()) {
    const c = life.characters[id]!;
    if (!isAlive(c) || !life.factions[c.faction]) continue;
    if (ageOf(c, year) < comingOfAge(world, c.faction)) continue;
    const court = life.courts[c.faction];
    const vars = {
      age: ageOf(c, year),
      female: c.female ? 1 : 0,
      ruler: court?.ruler === id ? 1 : 0,
      heir: court?.heir === id ? 1 : 0,
      married: c.spouse ? 1 : 0,
      children: book.children(id).filter(isAlive).length,
      atWar: fighting.has(c.faction) ? 1 : 0,
      settlements: heldBy.get(c.faction) ?? 0,
    };
    const res = runTriggers(world, c, 'yearly', vars, rng);
    rng = res.rng;
    life.characters[id] = res.character;
    events.push(...res.events);
    if (++asked % 200 === 0) yield;
  }

  yield;
  // 4. Successions, and families for factions that have none.
  const heirsNow: FamilyIndex = { byFaction: { get: book.servants }, kids: kidsNow };
  for (const f of sortedIds(life.factions)) {
    const court = life.courts[f] ?? { ruler: null, heir: null };
    life.courts[f] = court;
    const ruler = court.ruler ? life.characters[court.ruler] : undefined;
    if (ruler && isAlive(ruler)) continue;
    if (!ruler && !court.ruler) {
      rng = generateFamily(world, life, f, year, rng);
      continue;
    }
    const chosen = chooseSuccessor(world, life.characters, court, f, year, rng, heirsNow);
    rng = chosen.rng;
    if (chosen.heir) {
      life.courts[f] = { ruler: chosen.heir, heir: null };
      events.push({
        type: 'Succession',
        faction: f,
        from: court.ruler,
        to: chosen.heir,
        law: lawOf(world, f),
        disputed: chosen.disputed,
      });
    } else if (world.factions[f]?.tier === 'religious_authority') {
      // Offices like the papacy are filled by election from outside any family.
      rng = generateFamily(world, life, f, year, rng, { celibate: true });
      events.push({
        type: 'Succession',
        faction: f,
        from: court.ruler,
        to: life.courts[f]!.ruler!,
        law: 'elective',
        disputed: false,
      });
    } else {
      destroyFaction(world, life, f);
      events.push({ type: 'FactionDestroyed', faction: f });
    }
  }

  yield;
  // 4b. A dynasty down to fewer than two possible heirs: a distant relative may come forward.
  // (Speed pass: the characters grouped by realm once. A relative found below joins his own
  // realm, whose heirs have been counted by then, so the groups stay right for the others.)
  const servants = book.byFaction();
  for (const f of sortedIds(life.courts)) {
    const court = life.courts[f]!;
    if (!court.ruler || world.factions[f]?.tier === 'religious_authority') continue;
    const law = lawOf(world, f);
    const heirs = (servants.get(f) ?? []).filter(
      (c) => c.id !== court.ruler && isEligible(world, c, f, law, year),
    ).length;
    if (heirs >= r.minStartingHeirs) continue;
    const [found, rf] = rollBp(rng, r.distantRelativeBp);
    rng = rf;
    if (!found) continue;
    const before = life.nextCharacterId;
    rng = generateCousin(world, life, f, year, rng);
    events.push({ type: 'RelativeFound', characterId: `ch_${before}`, faction: f });
  }

  yield;
  // 5. The expected heir, for display and for designation.
  const families: FamilyIndex = { byFaction: book.byFaction(), kids: kidsNow };
  for (const f of sortedIds(life.courts)) {
    const court = life.courts[f]!;
    const heir = expectedHeir(world, life.characters, court, f, year, families);
    life.courts[f] = { ...court, heir: heir === court.ruler ? null : heir };
  }
  return { events, rng };
}
