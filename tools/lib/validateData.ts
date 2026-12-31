import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  EventPictureFileSchema,
  CinematicsFileSchema,
  AchievementsFileSchema,
  RealmCardFileSchema,
  RealmShortNameFileSchema,
  VignetteFileSchema,
  MONUMENT_REGIONS,
  parseCondition,
} from '@anno/sim';
import { loadBakedMap } from './bakedMap.ts';
import { DATA, DataError, ROOT, balList, loadData, parseFile, type GameData } from './loadData.ts';

import { runMapChecks } from './mapChecks.ts';
import { loadPlaceNames, placeNameProblems } from './placeNames.ts';
import { loadSacredPlaces, sacredPlaceProblems } from './sacredPlaces.ts';

/** CLAUDE.md respectful-representation rule; attributed quotations go in locale text marked «quote». */
export const BANNED_TERMS = [
  'savage',
  'primitive',
  'barbarian',
  'pagan',
  'tribe',
  'tribal',
  'heathen',
  'uncivilised',
  'uncivilized',
];

export function bannedTermHits(text: string): string[] {
  const unquoted = text.replace(/«quote»[\s\S]*?«\/quote»/g, '');
  return BANNED_TERMS.filter((t) => new RegExp(`\\b${t}s?\\b`, 'i').test(unquoted));
}

export function crossReferenceProblems(data: GameData): string[] {
  const problems: string[] = [];
  const dupes = (ids: string[], kind: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) problems.push(`duplicate ${kind} id "${id}"`);
      seen.add(id);
    }
  };
  dupes(
    data.settlements.map((s) => s.id),
    'settlement',
  );
  dupes(
    data.factions.map((f) => f.id),
    'faction',
  );
  dupes(
    data.sources.map((s) => s.id),
    'source',
  );
  const factionIds = new Set(data.factions.map((f) => f.id));
  const sourceIds = new Set(data.sources.map((s) => s.id));
  const byId = new Map(data.settlements.map((s) => [s.id, s]));
  for (const s of data.settlements) {
    if (s.owner1000 !== 'independent' && !factionIds.has(s.owner1000)) {
      problems.push(`${s.file}: ${s.id} owner "${s.owner1000}" is not a faction`);
    }
    if (s.owner1000 !== 'independent' && s.localPolityName !== null) {
      problems.push(`${s.file}: ${s.id} has a localPolityName but is not independent`);
    }
    const provs = [s.provenance, ...Object.values(s.fieldProvenance)];
    for (const p of provs) {
      for (const src of p.sourceIds)
        if (!sourceIds.has(src)) problems.push(`${s.id}: unknown source "${src}"`);
    }
  }
  const cultureIds = new Set(data.cultures.map((c) => c.id));
  const religionIds = new Set(data.religions.map((r) => r.id));
  const resourceIds = new Set(data.resources.map((r) => r.id));
  const chains = new Map(data.buildings.map((b) => [b.id, b]));
  dupes(
    data.cultures.map((c) => c.id),
    'culture',
  );
  dupes(
    data.religions.map((r) => r.id),
    'religion',
  );
  dupes(
    data.resources.map((r) => r.id),
    'resource',
  );
  dupes(
    data.buildings.map((b) => b.id),
    'building chain',
  );
  dupes(
    data.units.map((u) => u.id),
    'unit',
  );
  const cityMin = data.balance['settlement.cityTierMinPop']
    ? balList(data.balance, 'settlement.cityTierMinPop')
    : null;
  const castleCap = data.balance['settlement.castleTierPopCap']
    ? balList(data.balance, 'settlement.castleTierPopCap')
    : null;

  for (const s of data.settlements) {
    const where = `${s.file}: ${s.id}`;
    if (!cultureIds.has(s.culture)) problems.push(`${where} culture "${s.culture}" does not exist`);
    for (const r of Object.keys(s.religionShares))
      if (!religionIds.has(r)) problems.push(`${where} religion "${r}" does not exist`);
    for (const r of s.resources)
      if (!resourceIds.has(r)) problems.push(`${where} resource "${r}" does not exist`);
    for (const h of s.heartlandOf)
      if (!factionIds.has(h)) problems.push(`${where} heartlandOf "${h}" is not a faction`);
    if (s.type === 'city' && cityMin && s.gamePopulation < cityMin[s.tier - 1]!) {
      problems.push(
        `${where} population ${s.gamePopulation} is below the city tier ${s.tier} minimum ${cityMin[s.tier - 1]}`,
      );
    }
    if (s.type === 'castle' && castleCap && s.gamePopulation > castleCap[s.tier - 1]!) {
      problems.push(
        `${where} population ${s.gamePopulation} is above the castle tier ${s.tier} cap ${castleCap[s.tier - 1]}`,
      );
    }
    let gov = 0;
    let walls = 0;
    const seen = new Set<string>();
    for (const [cid, level] of s.startingBuildings) {
      const c = chains.get(cid);
      if (!c) {
        problems.push(`${where} building chain "${cid}" does not exist`);
        continue;
      }
      if (seen.has(cid)) problems.push(`${where} lists building chain "${cid}" twice`);
      seen.add(cid);
      const lv = c.levels[level - 1];
      if (!lv) problems.push(`${where} ${cid} has no level ${level}`);
      else if (lv.minTier > s.tier)
        problems.push(`${where} ${cid} level ${level} needs tier ${lv.minTier}`);
      if (c.coastal && !s.isPort) problems.push(`${where} ${cid} needs a port`);
      if (c.cityOnly && s.type !== 'city') problems.push(`${where} ${cid} is for cities only`);
      if (c.castleOnly && s.type !== 'castle') problems.push(`${where} ${cid} is for castles only`);
      if (c.requiresResource.length && !c.requiresResource.some((r) => s.resources.includes(r))) {
        problems.push(`${where} ${cid} needs one of: ${c.requiresResource.join(', ')}`);
      }
      if (c.requiresReligion && !s.religionShares[c.requiresReligion])
        problems.push(`${where} ${cid} needs ${c.requiresReligion} present`);
      // Phase 9: a building of a culture group is open to every regional culture in the group.
      const sGroup = data.cultures.find((x) => x.id === s.culture)?.group ?? s.culture;
      if (c.requiresCulture && c.requiresCulture !== s.culture && c.requiresCulture !== sGroup)
        problems.push(`${where} ${cid} is unique to ${c.requiresCulture}`);
      if (cid === 'core_government') gov = level;
      if (cid === 'walls') walls = level;
    }
    if (gov !== s.tier)
      problems.push(`${where} core_government level ${gov} must equal tier ${s.tier}`);
    if (walls !== s.wallLevel)
      problems.push(
        `${where} wallLevel ${s.wallLevel} must equal its walls building level ${walls}`,
      );
  }

  // Culture groups (Phase 9): a regional culture's group exists and is itself a group.
  const groupOf = (id: string) => data.cultures.find((x) => x.id === id)?.group ?? id;
  for (const c of data.cultures) {
    if (!c.group) continue;
    const g = data.cultures.find((x) => x.id === c.group);
    if (!g) problems.push(`culture ${c.id}: group "${c.group}" does not exist`);
    else if (g.group) problems.push(`culture ${c.id}: group "${c.group}" is itself in a group`);
  }
  // Phase 17b (N7): every culture says what climate its people are used to.
  for (const c of data.cultures)
    if (!c.homeClimate) problems.push(`culture ${c.id}: homeClimate is missing`);
  for (const c of data.cultures) {
    if (c.uniqueBuilding && !chains.has(c.uniqueBuilding))
      problems.push(`culture ${c.id}: unique building "${c.uniqueBuilding}" does not exist`);
  }
  for (const r of data.religions) {
    if (r.placeOfWorshipChain && !chains.has(r.placeOfWorshipChain))
      problems.push(`religion ${r.id}: worship chain "${r.placeOfWorshipChain}" does not exist`);
    if (r.authority && !factionIds.has(r.authority))
      problems.push(`religion ${r.id}: authority "${r.authority}" is not a faction`);
  }
  for (const b of data.buildings) {
    for (const r of b.requiresResource)
      if (!resourceIds.has(r)) problems.push(`building ${b.id}: resource "${r}" does not exist`);
    if (b.requiresReligion && !religionIds.has(b.requiresReligion))
      problems.push(`building ${b.id}: religion "${b.requiresReligion}" does not exist`);
    if (b.requiresCulture && !cultureIds.has(b.requiresCulture))
      problems.push(`building ${b.id}: culture "${b.requiresCulture}" does not exist`);
    for (const k of Object.keys(b.nameByCulture))
      if (!cultureIds.has(k))
        problems.push(`building ${b.id}: nameByCulture "${k}" is not a culture`);
  }
  for (const u of data.units) {
    if (!cultureIds.has(u.culture))
      problems.push(`unit ${u.id}: culture "${u.culture}" does not exist`);
    const c = chains.get(u.recruitFrom[0]);
    if (!c) problems.push(`unit ${u.id}: recruits from unknown chain "${u.recruitFrom[0]}"`);
    else if (u.recruitFrom[1] > 0 && !c.levels[u.recruitFrom[1] - 1])
      problems.push(`unit ${u.id}: ${c.id} has no level ${u.recruitFrom[1]}`);
    // Level 0 (no building) is only for peasants (Phase 17b, N12).
    if (u.recruitFrom[1] === 0 && !u.tags.includes('peasant'))
      problems.push(`unit ${u.id}: only peasants are raised without a building`);
    const culture = data.cultures.find((x) => x.id === u.culture);
    if (culture && u.tags.includes('cavalry') && !culture.hasHorses && !culture.hasCamels)
      problems.push(`unit ${u.id}: cavalry for a culture without horses or camels`);
    if (culture && u.tags.includes('elephant') && !culture.hasElephants)
      problems.push(`unit ${u.id}: elephants for a culture that did not field them`);
  }
  for (const sc of data.scenarios) {
    const inScenario = new Set(sc.settlements);
    for (const id of sc.settlements)
      if (!byId.has(id)) problems.push(`scenario ${sc.id}: settlement "${id}" does not exist`);
    if (!sc.playableFactions.includes(sc.defaultFaction))
      problems.push(`scenario ${sc.id}: default faction is not playable`);
    const owners = new Set(
      sc.settlements
        .map((id) => byId.get(id)?.owner1000)
        .filter((o): o is string => !!o && o !== 'independent'),
    );
    for (const f of sc.playableFactions) {
      const held = sc.settlements.filter((id) => byId.get(id)?.owner1000 === f).length;
      if (held < 2)
        problems.push(
          `scenario ${sc.id}: playable faction ${f} holds ${held} settlement(s); needs at least 2`,
        );
    }
    for (const o of owners)
      if (sc.startingTreasury[o] === undefined)
        problems.push(`scenario ${sc.id}: no starting treasury for ${o}`);
    for (const f of Object.keys(sc.startingTreasury))
      if (!owners.has(f))
        problems.push(`scenario ${sc.id}: treasury for ${f}, which holds nothing in the scenario`);
    void inScenario;
  }

  for (const f of data.factions) {
    if (!cultureIds.has(f.culture))
      problems.push(`faction ${f.id}: culture "${f.culture}" does not exist`);
    if (!religionIds.has(f.religion))
      problems.push(`faction ${f.id}: religion "${f.religion}" does not exist`);
    for (const h of f.heartland)
      if (!byId.has(h)) problems.push(`faction ${f.id}: heartland "${h}" is not a settlement`);
    for (const r of f.rivals)
      if (!factionIds.has(r)) problems.push(`faction ${f.id}: rival "${r}" is not a faction`);
    const cap = byId.get(f.capital);
    if (!cap) problems.push(`faction ${f.id}: capital "${f.capital}" is not a settlement`);
    else if (f.tier !== 'emergent' && cap.owner1000 !== f.id)
      problems.push(`faction ${f.id}: capital ${f.capital} is owned by ${cap.owner1000}`);
    // Emergent powers (Phase 7) hold nothing in 1000; they arise during play.
    if (f.tier !== 'emergent' && !data.settlements.some((s) => s.owner1000 === f.id))
      problems.push(`faction ${f.id} owns no settlement`);
  }

  // Characters (Phase 4): links exist, spouses match, one ruler per faction, the living are younger than 100.
  dupes(
    data.characters.map((c) => c.id),
    'character',
  );
  const people = new Map(data.characters.map((c) => [c.id, c]));
  const rulers = new Map<string, number>();
  for (const c of data.characters) {
    const where = `character ${c.id}`;
    if (!factionIds.has(c.faction))
      problems.push(`${where}: faction "${c.faction}" does not exist`);
    for (const [field, ref] of [
      ['father', c.father],
      ['mother', c.mother],
      ['spouse', c.spouse],
    ] as const) {
      if (ref === null) continue;
      const other = people.get(ref);
      if (!other) problems.push(`${where}: ${field} "${ref}" is not a character`);
      else if (field === 'spouse' && other.spouse !== c.id)
        problems.push(`${where}: spouse ${ref} does not name ${c.id} as spouse`);
      else if (field === 'father' && other.female)
        problems.push(`${where}: father ${ref} is female`);
      else if (field === 'mother' && !other.female)
        problems.push(`${where}: mother ${ref} is male`);
      else if (field !== 'spouse' && other.birthYear >= c.birthYear - 12)
        problems.push(`${where}: ${field} ${ref} is not old enough to be a parent`);
    }
    for (const tr of c.traits ?? []) {
      const def = data.traits.find((x) => x.id === tr.id);
      if (!def) problems.push(`${where}: unknown trait "${tr.id}"`);
      else if (tr.level > def.levels.length)
        problems.push(`${where}: trait ${tr.id} has only ${def.levels.length} level(s)`);
    }
    if (c.deathYear !== null && c.deathYear < c.birthYear)
      problems.push(`${where}: dies before birth`);
    if (c.deathYear === null && c.birthYear < 905)
      problems.push(`${where}: alive at over 95 in 1000`);
    if (c.role === 'ruler') {
      rulers.set(c.faction, (rulers.get(c.faction) ?? 0) + 1);
      if (c.deathYear !== null) problems.push(`${where}: a ruler cannot be dead at the start`);
    }
  }
  for (const [f, n] of rulers)
    if (n > 1) problems.push(`faction ${f}: ${n} rulers in the character data`);
  // Traits and retinue: conditions parse, opposing traits exist, descriptions are in the locale file.
  const locale = JSON.parse(readFileSync(join(ROOT, 'locales', 'en.json'), 'utf8')) as Record<
    string,
    string
  >;
  dupes(
    data.traits.map((t) => t.id),
    'trait',
  );
  dupes(
    data.retinue.map((r) => r.id),
    'retinue',
  );
  const traitIds = new Set(data.traits.map((t) => t.id));
  const conds: [string, string][] = [
    ...data.traits.flatMap((t) =>
      t.triggers.map((g) => [`trait ${t.id}`, g.if] as [string, string]),
    ),
    ...data.retinue.flatMap((r) =>
      r.gainedBy.map((g) => [`retinue ${r.id}`, g.if] as [string, string]),
    ),
  ];
  for (const [where, src] of conds) {
    try {
      parseCondition(src);
    } catch (e) {
      problems.push(`${where}: ${(e as Error).message}`);
    }
  }
  for (const t of data.traits) {
    for (const o of t.opposes)
      if (!traitIds.has(o)) problems.push(`trait ${t.id}: opposes unknown trait "${o}"`);
    t.levels.forEach((l, i) => {
      if (l.level !== i + 1) problems.push(`trait ${t.id}: levels must be numbered 1, 2, 3`);
    });
  }
  for (const key of [...data.traits, ...data.retinue].map((x) => x.description.slice(7)))
    if (!locale[key]) problems.push(`locales/en.json: missing "${key}"`);
  // Treaties of 1000 and religious authorities (Phase 5).
  const pairs = new Set<string>();
  for (const t of data.treaties) {
    const where = `treaty ${t.a}–${t.b}`;
    for (const f of [t.a, t.b])
      if (!factionIds.has(f)) problems.push(`${where}: unknown faction "${f}"`);
    if (t.a === t.b) problems.push(`${where}: a treaty needs two factions`);
    const key = t.a < t.b ? `${t.a}|${t.b}` : `${t.b}|${t.a}`;
    if (pairs.has(key)) problems.push(`${where}: listed twice`);
    pairs.add(key);
  }
  for (const a of data.authorities) {
    if (!religionIds.has(a.religion))
      problems.push(`authority ${a.id}: unknown religion "${a.religion}"`);
    if (!byId.has(a.seat)) problems.push(`authority ${a.id}: seat "${a.seat}" is not a settlement`);
    if (a.holder && !factionIds.has(a.holder))
      problems.push(`authority ${a.id}: unknown holder "${a.holder}"`);
  }
  // Phase 18b: religious life. Every faith has its form of authority; every reference exists.
  dupes(
    data.holySites.map((x) => x.id),
    'holy site',
  );
  dupes(
    data.religiousOrders.map((x) => x.id),
    'religious order',
  );
  dupes(
    data.faithForms.map((x) => x.religion),
    'form of faith',
  );
  for (const r of religionIds)
    if (!data.faithForms.some((x) => x.religion === r))
      problems.push(`data/faith/forms.json: no form for religion "${r}"`);
  for (const a of data.authorities)
    for (const t of a.refuges ?? [])
      if (!byId.has(t)) problems.push(`authority ${a.id}: refuge "${t}" is not a settlement`);
  for (const x of data.holySites) {
    if (!byId.has(x.settlement))
      problems.push(`holy site ${x.id}: "${x.settlement}" is not a settlement`);
    for (const r of x.faiths)
      if (!religionIds.has(r)) problems.push(`holy site ${x.id}: unknown religion "${r}"`);
  }
  for (const x of data.religiousOrders) {
    if (!religionIds.has(x.religion))
      problems.push(`religious order ${x.id}: unknown religion "${x.religion}"`);
    for (const c of x.cultures ?? [])
      if (!cultureIds.has(c)) problems.push(`religious order ${x.id}: unknown culture "${c}"`);
  }
  // Phase 18d: calls, movements and claimants name real towns, faiths, offices and realms.
  dupes(
    data.holyCalls.map((x) => x.id),
    'call to holy war',
  );
  dupes(
    data.movementDefs.map((x) => x.id),
    'movement',
  );
  dupes(
    data.claimants.map((x) => x.id),
    'claimant',
  );
  const eventById = new Map(data.worldEvents.map((e) => [e.id, e]));
  for (const x of data.holyCalls) {
    if (!data.authorities.some((a) => a.religion === x.religion && a.callsWars !== false))
      problems.push(`call ${x.id}: no office of "${x.religion}" calls holy wars`);
    for (const id of x.targets)
      if (!byId.has(id)) problems.push(`call ${x.id}: "${id}" is not a settlement`);
    if (x.host && eventById.get(x.host)?.kind !== 'spawn')
      problems.push(`call ${x.id}: host "${x.host}" is not a world event that brings a realm`);
  }
  for (const x of data.movementDefs) {
    if (!religionIds.has(x.religion))
      problems.push(`movement ${x.id}: unknown religion "${x.religion}"`);
    if (x.breaksAway && !religionIds.has(x.breaksAway))
      problems.push(`movement ${x.id}: unknown religion "${x.breaksAway}"`);
    for (const id of x.origins)
      if (!byId.has(id)) problems.push(`movement ${x.id}: "${id}" is not a settlement`);
  }
  for (const x of data.claimants) {
    if (!data.authorities.some((a) => a.id === x.office))
      problems.push(`claimant ${x.id}: unknown office "${x.office}"`);
    if (!byId.has(x.seat)) problems.push(`claimant ${x.id}: "${x.seat}" is not a settlement`);
    if (x.realm && !factionIds.has(x.realm))
      problems.push(`claimant ${x.id}: unknown realm "${x.realm}"`);
    for (const c of x.cultures ?? [])
      if (!cultureIds.has(c)) problems.push(`claimant ${x.id}: unknown culture "${c}"`);
  }
  // Realm events (Phase 6b): every reference exists; each playable faction has at least 2.
  const unitIds = new Set(data.units.map((u) => u.id));
  dupes(
    data.stories.map((e) => e.id),
    'event',
  );
  for (const e of data.stories) {
    const where = `event ${e.id}`;
    if (e.faction && !factionIds.has(e.faction))
      problems.push(`${where}: unknown faction "${e.faction}"`);
    for (const c of e.cultures ?? [])
      if (!cultureIds.has(c)) problems.push(`${where}: unknown culture "${c}"`);
    const place = (p: string) => p === 'capital' || byId.has(p);
    for (const c of e.conditions) {
      if ('settlement' in c && !place(c.settlement))
        problems.push(`${where}: unknown settlement "${c.settlement}"`);
      if ('faction' in c && !factionIds.has(c.faction))
        problems.push(`${where}: unknown faction "${c.faction}"`);
      if ('chain' in c && !chains.has(c.chain))
        problems.push(`${where}: unknown building "${c.chain}"`);
    }
    for (const ch of e.choices)
      for (const fx of ch.effects) {
        if ('settlement' in fx && !place(fx.settlement))
          problems.push(`${where}: unknown settlement "${fx.settlement}"`);
        if (fx.kind === 'trait' && !traitIds.has(fx.trait))
          problems.push(`${where}: unknown trait "${fx.trait}"`);
        if (fx.kind === 'units' && !unitIds.has(fx.unit))
          problems.push(`${where}: unknown unit "${fx.unit}"`);
        if (fx.kind === 'buildingLevel' && !chains.has(fx.chain))
          problems.push(`${where}: unknown building "${fx.chain}"`);
        if (fx.kind === 'faith' && !religionIds.has(fx.religion))
          problems.push(`${where}: unknown religion "${fx.religion}"`);
        if (fx.kind === 'grievance' && !factionIds.has(fx.faction))
          problems.push(`${where}: unknown faction "${fx.faction}"`);
      }
  }
  // Culture and realm traits (Phase 6b, owner decision): references exist; 3+ per culture and per playable realm.
  for (const t of data.traits) {
    for (const c of t.cultures ?? [])
      if (!cultureIds.has(c)) problems.push(`trait ${t.id}: unknown culture "${c}"`);
    for (const f of t.factions ?? [])
      if (!factionIds.has(f)) problems.push(`trait ${t.id}: unknown faction "${f}"`);
  }
  for (const c of data.cultures) {
    const n = data.traits.filter((t) => t.cultures?.includes(c.id)).length;
    if (n < 3) problems.push(`culture ${c.id}: ${n} culture trait(s); needs at least 3`);
  }
  for (const f of data.factions.filter((x) => x.tier === 'playable')) {
    const n = data.traits.filter((t) => t.factions?.includes(f.id)).length;
    if (n < 3) problems.push(`faction ${f.id}: ${n} realm trait(s); equal depth needs at least 3`);
  }
  // Rosters and buildings (Phase 6b): 10+ recruitable units and a unique building per culture;
  // a landmark per playable realm; landmark owners exist.
  for (const b of data.buildings)
    if (b.requiresFaction && !factionIds.has(b.requiresFaction))
      problems.push(`building ${b.id}: unknown faction "${b.requiresFaction}"`);
  for (const c of data.cultures) {
    const recruitable = (id: string) =>
      data.units.filter((u) => u.culture === id && !u.tags.includes('bodyguard')).length;
    const own = recruitable(c.id);
    const n = c.group ? own + recruitable(c.group) : own;
    if (n < 10) problems.push(`culture ${c.id}: ${n} recruitable units; needs at least 10`);
    // Phase 9 (owner request): a regional culture has 2+ units of its own on top of its group's.
    if (c.group && own < 2)
      problems.push(`culture ${c.id}: ${own} unique unit(s); a regional culture needs at least 2`);
    if (!c.uniqueBuilding) problems.push(`culture ${c.id}: no unique building`);
  }
  for (const f of data.factions.filter((x) => x.tier === 'playable'))
    if (!data.buildings.some((b) => b.requiresFaction === f.id))
      problems.push(`faction ${f.id}: no realm landmark`);
  // Fleets of 1000: the faction holds the port, the port has a harbour, the ships are its culture's.
  for (const f of data.startingFleets) {
    const where = `starting fleet ${f.faction}/${f.port}`;
    const port = byId.get(f.port);
    if (!factionIds.has(f.faction)) problems.push(`${where}: unknown faction`);
    if (!port) problems.push(`${where}: unknown port`);
    else if (port.owner1000 !== f.faction)
      problems.push(`${where}: the port is not the faction's in 1000`);
    const culture = data.factions.find((x) => x.id === f.faction)?.culture;
    for (const sh of f.ships) {
      const u = data.units.find((x) => x.id === sh);
      if (!u || !u.tags.includes('naval')) problems.push(`${where}: "${sh}" is not a ship`);
      else if (u.culture !== culture && u.culture !== groupOf(culture ?? ''))
        problems.push(`${where}: "${sh}" belongs to another culture`);
    }
  }
  // Technologies (Phase 7): cultures exist; every unit and building level that needs one names a real one.
  const techIds = new Set(data.technologies.map((t) => t.id));
  dupes(
    data.technologies.map((t) => t.id),
    'technology',
  );
  for (const t of data.technologies) {
    for (const c of t.holders1000)
      if (!cultureIds.has(c)) problems.push(`technology ${t.id}: unknown culture "${c}"`);
    for (const o of t.origins)
      if (!cultureIds.has(o.culture))
        problems.push(`technology ${t.id}: unknown origin culture "${o.culture}"`);
  }
  // Phase 17c-3 (J3): the knowledge of 1000 names real areas, cultures, realms, faiths and towns.
  {
    const k = data.knowledge;
    const areaIds = new Set(k.areas.map((a) => a.id));
    dupes([...areaIds], 'knowledge area');
    const townIds = new Set(data.settlements.map((s) => s.id));
    for (const e of k.knownBy) {
      if (!cultureIds.has(e.who) && !factionIds.has(e.who))
        problems.push(`knowledge: "${e.who}" is neither a culture nor a realm`);
      for (const a of e.areas)
        if (!areaIds.has(a)) problems.push(`knowledge ${e.who}: unknown area "${a}"`);
    }
    for (const p of k.pilgrimage) {
      if (!religionIds.has(p.religion)) problems.push(`knowledge: unknown faith "${p.religion}"`);
      for (const sid of p.settlements)
        if (!townIds.has(sid)) problems.push(`knowledge ${p.religion}: unknown town "${sid}"`);
    }
    // A world event that teaches an area (the Atlantic contact) names a real one.
    for (const e of data.worldEvents) {
      const params = e.params as Record<string, unknown> | undefined;
      const named = [params?.['learnArea'], ...((params?.['toldAreas'] as unknown[]) ?? [])];
      for (const a of named)
        if (a !== undefined && (typeof a !== 'string' || !areaIds.has(a)))
          problems.push(`world event ${e.id}: unknown knowledge area "${String(a)}"`);
    }
  }
  // Phase 17c-2 (J4): an ocean basin's key is a real technology or real cultures.
  dupes(
    data.oceanRoutes.map((b) => b.id),
    'ocean basin',
  );
  for (const b of data.oceanRoutes) {
    if (b.tech && !techIds.has(b.tech))
      problems.push(`ocean basin ${b.id}: unknown technology "${b.tech}"`);
    for (const c of b.cultures ?? [])
      if (!cultureIds.has(c)) problems.push(`ocean basin ${b.id}: unknown culture "${c}"`);
  }
  for (const u of data.units)
    if (u.requiresTech && !techIds.has(u.requiresTech))
      problems.push(`unit ${u.id}: unknown technology "${u.requiresTech}"`);
  for (const b of data.buildings)
    for (const lv of b.levels)
      if (lv.requiresTech && !techIds.has(lv.requiresTech))
        problems.push(
          `building ${b.id} level ${lv.level}: unknown technology "${lv.requiresTech}"`,
        );
  // World events (Phase 7): every settlement, faction and unit they name exists.
  for (const e of data.worldEvents) {
    const where = `world event ${e.id}`;
    const p = e.params as Record<string, unknown>;
    const ids = (k: string) => (p[k] as string[] | undefined) ?? [];
    for (const k of ['candidates', 'origins', 'ports'])
      for (const sid of ids(k))
        if (!byId.has(sid)) problems.push(`${where}: unknown settlement "${sid}"`);
    if (typeof p['settlement'] === 'string' && !byId.has(p['settlement'] as string))
      problems.push(`${where}: unknown settlement "${p['settlement'] as string}"`);
    for (const u of [...ids('units'), ...ids('ships')])
      if (!data.units.some((x) => x.id === u)) problems.push(`${where}: unknown unit "${u}"`);
    const fs = [
      p['faction'],
      ...((p['successors'] as { faction: string }[] | undefined) ?? []).map((x) => x.faction),
    ];
    for (const f of fs)
      if (typeof f === 'string' && !factionIds.has(f))
        problems.push(`${where}: unknown faction "${f}"`);
  }
  // Equal depth (brief §7.1): every playable faction has at least 2 events of its own.
  for (const f of data.factions.filter((x) => x.tier === 'playable')) {
    const n = data.stories.filter((e) => e.faction === f.id).length;
    if (n < 2) problems.push(`faction ${f.id}: ${n} realm event(s); equal depth needs at least 2`);
  }
  const nameCultures = new Set(data.names.map((n) => n.culture));
  for (const sc of data.scenarios) {
    const owners = new Set(
      sc.settlements.map((id) => byId.get(id)?.owner1000).filter((o) => o && o !== 'independent'),
    );
    for (const f of owners) {
      const culture = data.factions.find((x) => x.id === f)?.culture;
      if (culture && !nameCultures.has(culture))
        problems.push(`scenario ${sc.id}: no given names for culture ${culture} (faction ${f})`);
    }
  }
  return problems;
}

function allTextFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return allTextFiles(p);
    return p.endsWith('.json') && !p.endsWith('bake_report.json') ? [p] : [];
  });
}

/** The effects each kind of crisis can offer (anything else would do nothing). */
const CRISIS_FITS: Record<string, readonly string[]> = {
  horde: ['none', 'fortify', 'submit'],
  plague: ['none', 'care', 'quarantine'],
  cold: ['none', 'granaries'],
};

/**
 * Phase 15a: crises name a real world event of the right kind, real units and religions; every
 * role has a free choice (the one taken by a realm that never chooses); choices fit the kind.
 */
export function crisisProblems(data: GameData, summary: string[]): string[] {
  const problems: string[] = [];
  const events = new Map(data.worldEvents.map((e) => [e.id, e]));
  const units = new Set(data.units.map((u) => u.id));
  const seen = new Set<string>();
  const wrapped = new Set<string>();
  for (const c of data.crises) {
    const where = `crisis ${c.id}`;
    if (seen.has(c.id)) problems.push(`${where}: duplicate id`);
    seen.add(c.id);
    const ev = events.get(c.worldEvent);
    if (!ev) problems.push(`${where}: unknown world event ${c.worldEvent}`);
    if (wrapped.has(c.worldEvent))
      problems.push(`${where}: world event ${c.worldEvent} wrapped twice`);
    wrapped.add(c.worldEvent);
    const wantKind = {
      horde: 'spawn',
      plague: 'blackDeath',
      cold: 'littleIceAge',
    }[c.kind];
    if (ev && ev.kind !== wantKind)
      problems.push(`${where}: a ${c.kind} crisis needs a ${wantKind} world event, not ${ev.kind}`);
    for (const u of c.reinforce ?? [])
      if (!units.has(u)) problems.push(`${where}: unknown unit ${u}`);
    const ids = new Set<string>();
    for (const ch of c.choices) {
      if (ids.has(ch.id)) problems.push(`${where}: duplicate choice ${ch.id}`);
      ids.add(ch.id);
      if (!CRISIS_FITS[c.kind]!.includes(ch.effect))
        problems.push(
          `${where}: choice ${ch.id} (${ch.effect}) does nothing in a ${c.kind} crisis`,
        );
    }
    const roles = ['threatened'] as const;
    for (const role of roles)
      if (!c.choices.some((x) => x.role === role && x.costIncomeTurns === 0))
        problems.push(`${where}: no free choice for ${role} realms`);
    if (c.kind === 'plague' && !c.plagueLossPct)
      problems.push(`${where}: plague needs plagueLossPct`);
    if (c.kind === 'cold' && !c.preparedBonus?.length)
      problems.push(`${where}: cold needs a preparedBonus for granaries`);
    if (c.region.minLon > c.region.maxLon || c.region.minLat > c.region.maxLat)
      problems.push(`${where}: empty region`);
  }
  summary.push(`${data.crises.length} era crises`);
  return problems;
}

/**
 * Phase 15a: ambitions name real places, buildings, technologies and realms; every featured realm
 * (one with a realm card) has 3–5 of its own; the generic ones give every other realm at least 2.
 */
export function ambitionProblems(data: GameData, summary: string[]): string[] {
  const problems: string[] = [];
  const settlements = new Set(data.settlements.map((s) => s.id));
  const factions = new Set(data.factions.map((f) => f.id));
  const chains = new Set(data.buildings.map((b) => b.id));
  const techs = new Set(data.technologies.map((t) => t.id));
  const seen = new Set<string>();
  const own = new Map<string, number>();
  for (const a of data.ambitions) {
    const where = `ambition ${a.id}`;
    if (seen.has(a.id)) problems.push(`${where}: duplicate id`);
    seen.add(a.id);
    for (const f of a.factions ?? []) {
      if (!factions.has(f)) problems.push(`${where}: faction "${f}" does not exist`);
      own.set(f, (own.get(f) ?? 0) + 1);
    }
    if (a.factions && a.eligible) problems.push(`${where}: "eligible" is for generic ambitions`);
    for (const step of a.steps)
      for (const n of step.needs) {
        const places =
          n.kind === 'holds' ? [n.settlement] : n.kind === 'holdsSome' ? n.settlements : [];
        for (const p of places)
          if (!settlements.has(p)) problems.push(`${where}: settlement "${p}" does not exist`);
        if (n.kind === 'holdsSome' && n.count > n.settlements.length)
          problems.push(`${where}: needs ${n.count} of only ${n.settlements.length} places`);
        if (n.kind === 'building' && !chains.has(n.chain))
          problems.push(`${where}: building chain "${n.chain}" does not exist`);
        if (n.kind === 'tech' && !techs.has(n.tech))
          problems.push(`${where}: technology "${n.tech}" does not exist`);
      }
    for (const hit of bannedTermHits(
      `${a.title} ${a.text} ${a.steps.map((s) => s.title).join(' ')}`,
    ))
      problems.push(`${where}: banned term "${hit}" (CLAUDE.md rule 12)`);
  }
  const cardsFile = join(DATA, 'presentation', 'realm_cards.json');
  const cards = JSON.parse(readFileSync(cardsFile, 'utf8')) as { factionId: string }[];
  for (const c of cards) {
    const n = own.get(c.factionId) ?? 0;
    if (n > 5 || n < 3)
      problems.push(`ambitions: featured realm ${c.factionId} has ${n} of its own (3–5 wanted)`);
  }
  const generic = data.ambitions.filter((a) => !a.factions && (a.eligible ?? 'any') === 'any');
  if (generic.length < 2)
    problems.push('ambitions: fewer than 2 generic ambitions fit every realm');
  summary.push(
    `${data.ambitions.length} ambitions (${data.ambitions.length - generic.length - data.ambitions.filter((a) => !a.factions && a.eligible && a.eligible !== 'any').length} for named realms, ${own.size} realms with their own)`,
  );
  return problems;
}

export interface ValidationResult {
  problems: string[];
  summary: string[];
}

const regionNeighbours = () =>
  (
    JSON.parse(readFileSync(join(DATA, 'map', 'regions.json'), 'utf8')) as {
      adjacency: [string, string][];
    }
  ).adjacency;

/** Phase 19: the monuments: one to a town, the agreed regional totals, a varied mix. */
export function monumentProblems(
  data: Pick<
    GameData,
    | 'monuments'
    | 'settlements'
    | 'religions'
    | 'technologies'
    | 'buildings'
    | 'sources'
    | 'holySites'
  >,
  summary: string[] = [],
  adjacency: readonly (readonly [string, string])[] = [],
): string[] {
  const problems: string[] = [];
  const list = data.monuments;
  const towns = new Map(data.settlements.map((s) => [s.id, s]));
  const faiths = new Set(data.religions.map((r) => r.id));
  const techs = new Set(data.technologies.map((t) => t.id));
  const chains = new Map(data.buildings.map((b) => [b.id, b]));
  const sources = new Set(data.sources.map((s) => s.id));
  const ids = new Set<string>();
  const at = new Map<string, string>();
  const count = new Map<string, number>();
  const add = (k: string) => count.set(k, (count.get(k) ?? 0) + 1);
  for (const m of list) {
    const where = `monument ${m.id}`;
    if (ids.has(m.id)) problems.push(`${where}: this id is used twice`);
    ids.add(m.id);
    const town = towns.get(m.settlement);
    if (!town) problems.push(`${where}: no town "${m.settlement}"`);
    const other = at.get(m.settlement);
    if (other) problems.push(`${where}: ${m.settlement} already has ${other}`);
    at.set(m.settlement, m.id);
    for (const f of m.faiths) if (!faiths.has(f)) problems.push(`${where}: no faith "${f}"`);
    for (const s of m.provenance.sourceIds)
      if (!sources.has(s)) problems.push(`${where}: unknown source "${s}"`);
    if (m.requiresTech && !techs.has(m.requiresTech))
      problems.push(`${where}: no technology "${m.requiresTech}"`);
    if (m.replaces && !chains.get(m.replaces)?.requiresFaction)
      problems.push(`${where}: "${m.replaces}" is not a realm landmark`);
    if (m.effects.main === m.effects.minor) problems.push(`${where}: the same effect twice`);
    if (m.finished !== null && m.begun !== null && m.finished < m.begun)
      problems.push(`${where}: finished before it was begun`);
    if (!m.standing && (m.finished ?? 9999) < 1000)
      problems.push(`${where}: finished before 1000, so it should be standing`);
    // A place already counted as holy gets no second religious bonus.
    const sacred = [m.effects.main, m.effects.minor].some(
      (k) => k === 'conversionBp' || k === 'pilgrimCoin',
    );
    if (
      sacred &&
      data.holySites.some(
        (h) => h.settlement === m.settlement && h.faiths.some((f) => m.faiths.includes(f)),
      )
    )
      problems.push(`${where}: a religious effect in a town that is a holy site already`);
    add(`region ${m.region}`);
    add(`rank ${m.rank}`);
    add(`main ${m.effects.main}`);
    if (m.kind === 'worship') add('worship');
  }
  const has = (k: string) => count.get(k) ?? 0;
  for (const [region, want] of Object.entries(MONUMENT_REGIONS))
    if (has(`region ${region}`) !== want)
      problems.push(`monuments: ${has(`region ${region}`)} in ${region}, ${want} are agreed`);
  if (has('rank realm') !== 12)
    problems.push(`monuments: ${has('rank realm')} realm-wide, 12 are agreed`);
  if (has('worship') * 2 > list.length)
    problems.push('monuments: more than half are places of worship');
  for (const [k, n] of count)
    if (k.startsWith('main ') && n * 5 > list.length)
      problems.push(`monuments: more than a fifth have ${k.slice(5)} as their main effect`);
  const main = new Map(list.map((m) => [m.settlement, m.effects.main]));
  for (const [a, b] of adjacency)
    if (main.has(a) && main.get(a) === main.get(b))
      problems.push(`monuments: the neighbours ${a} and ${b} have the same main effect`);
  summary.push(
    `${list.length} monuments: ${has('rank local')} local, ${has('rank regional')} regional, ${has('rank realm')} realm-wide; ${list.filter((m) => m.standing).length} stand in 1000`,
  );
  return problems;
}

export function validateAll(): ValidationResult {
  const problems: string[] = [];
  const summary: string[] = [];
  let data: GameData;
  try {
    data = loadData();
  } catch (e) {
    if (e instanceof DataError) return { problems: [e.message], summary };
    throw e;
  }
  summary.push(
    `${data.settlements.length} settlements, ${data.factions.length} factions, ${Object.keys(data.balance).length} balance entries, ${data.sources.length} sources`,
  );
  problems.push(...crossReferenceProblems(data));
  problems.push(...presentationProblems(data, summary));
  problems.push(...ambitionProblems(data, summary));
  problems.push(...crisisProblems(data, summary));
  problems.push(...monumentProblems(data, summary, regionNeighbours()));

  for (const file of [...allTextFiles(DATA), join(ROOT, 'locales', 'en.json')]) {
    const hits = bannedTermHits(readFileSync(file, 'utf8'));
    if (hits.length)
      problems.push(
        `${relative(ROOT, file)}: banned term(s) ${hits.join(', ')} (CLAUDE.md rule 12)`,
      );
  }
  try {
    JSON.parse(readFileSync(join(ROOT, 'locales', 'en.json'), 'utf8'));
  } catch {
    problems.push('locales/en.json is not valid JSON');
  }

  try {
    const { layers, meta } = loadBakedMap();
    const { checks } = runMapChecks(layers, meta, data);
    const places = loadPlaceNames();
    problems.push(...placeNameProblems(places, layers));
    summary.push(`map names: ${places.length}`);
    const sacred = loadSacredPlaces();
    problems.push(...sacredPlaceProblems(sacred, data));
    summary.push(`holy buildings on the map: ${sacred.length}`);
    for (const c of checks) {
      if (!c.pass) problems.push(`map check ${c.id}: ${c.detail}`);
    }
    summary.push(`map checks: ${checks.filter((c) => c.pass).length}/${checks.length} pass`);
    const regionsFile = JSON.parse(readFileSync(join(DATA, 'map', 'regions.json'), 'utf8')) as {
      regions: { settlement: string | null; type: string; name: string; tiles: number }[];
      adjacency: [string, string][];
      seaLanes: [string, string, number, number?][];
    };
    const baked = regionsFile.regions.flatMap((r) => (r.settlement ? [r.settlement] : [])).sort();
    const wanted = data.settlements.map((s) => s.id).sort();
    if (baked.join() !== wanted.join())
      problems.push('data/map/regions.json is out of date: run npm run bake-regions');
    for (const r of regionsFile.regions)
      // An uninhabited polygon may be empty when a dormant settlement holds the island (Phase 7).
      if (r.tiles < 1 && r.type !== 'uninhabited')
        problems.push(`region ${r.settlement ?? r.name} has no land tiles`);
    const active = new Set(data.scenarios.flatMap((sc) => sc.settlements));
    // Islands count as linked by a sea lane (coastal or deep-water).
    const linked = new Set([
      ...regionsFile.adjacency.flat(),
      ...regionsFile.seaLanes.flatMap(([a, b]) => [a, b]),
    ]);
    for (const id of active)
      if (!linked.has(id))
        problems.push(`scenario settlement ${id} has no neighbouring region or sea lane`);
    summary.push(
      `${regionsFile.regions.filter((r) => r.type === 'settled').length} settled and ${regionsFile.regions.filter((r) => r.type !== 'settled').length} other regions, ${regionsFile.adjacency.length} neighbour pairs`,
    );
  } catch (e) {
    problems.push(e instanceof Error ? e.message : String(e));
  }
  return { problems, summary };
}

/**
 * Phase 11: the realm cards and loading pictures. Every playable realm of every scenario has one
 * card; each tour stop is the realm's own settlement in 1000; every picture file exists.
 */
export function presentationProblems(data: GameData, summary: string[]): string[] {
  const problems: string[] = [];
  const dir = join(DATA, 'presentation');
  const cardsFile = join(dir, 'realm_cards.json');
  const cards = existsSync(cardsFile) ? parseFile(cardsFile, RealmCardFileSchema) : [];
  const playable = new Set(data.scenarios.flatMap((s) => s.playableFactions));
  const owner = new Map(data.settlements.map((s) => [s.id, s.owner1000]));
  const seen = new Set<string>();
  for (const c of cards) {
    if (seen.has(c.factionId)) problems.push(`realm_cards: ${c.factionId} has two cards`);
    seen.add(c.factionId);
    if (!playable.has(c.factionId))
      problems.push(`realm_cards: ${c.factionId} is not playable in any scenario`);
    for (const st of c.tour)
      if (owner.get(st.settlement) !== c.factionId)
        problems.push(
          `realm_cards: ${c.factionId} tour stop ${st.settlement} is not its settlement in 1000`,
        );
  }
  for (const f of [...playable].sort())
    if (!seen.has(f)) problems.push(`realm_cards: no card for playable realm ${f}`);
  // The names on the map (owner request, 31 December 2026): short forms of real realms, once each.
  const shortFile = join(dir, 'realm_short_names.json');
  const shorts = existsSync(shortFile) ? parseFile(shortFile, RealmShortNameFileSchema) : [];
  const fullNames = new Map(data.factions.map((f) => [f.id, f.name]));
  const shortened = new Set<string>();
  for (const { realm, short } of shorts) {
    if (shortened.has(realm)) problems.push(`realm_short_names: ${realm} has two short names`);
    shortened.add(realm);
    const full = fullNames.get(realm);
    if (full === undefined) problems.push(`realm_short_names: ${realm} is not a realm`);
    else if (short.length > full.length)
      problems.push(`realm_short_names: ${short} is longer than ${full}`);
  }
  const vigFile = join(dir, 'vignettes.json');
  const vigs = existsSync(vigFile) ? parseFile(vigFile, VignetteFileSchema) : [];
  const ids = new Set<string>();
  for (const v of vigs) {
    if (ids.has(v.id)) problems.push(`vignettes: duplicate id ${v.id}`);
    ids.add(v.id);
    if (!existsSync(join(ROOT, 'packages', 'app', 'public', 'art', 'vignettes', v.image.file)))
      problems.push(`vignettes: ${v.id} picture ${v.image.file} is missing`);
  }
  // Phase 13a: every realm event and world event has exactly one picture.
  const picFile = join(dir, 'event_pictures.json');
  const pics = existsSync(picFile) ? parseFile(picFile, EventPictureFileSchema) : [];
  const events = new Set([...data.stories.map((e) => e.id), ...data.worldEvents.map((e) => e.id)]);
  const pictured = new Set<string>();
  for (const p of pics) {
    if (pictured.has(p.event)) problems.push(`event_pictures: ${p.event} has two pictures`);
    pictured.add(p.event);
    if (!events.has(p.event)) problems.push(`event_pictures: ${p.event} is not an event`);
  }
  for (const id of [...events].sort())
    if (!pictured.has(id)) problems.push(`event_pictures: no picture for event ${id}`);
  // Phase 14b: sky events and the places of world events for the cinematics.
  const cineFile = join(dir, 'cinematics.json');
  const cine = existsSync(cineFile)
    ? parseFile(cineFile, CinematicsFileSchema)
    : { skyEvents: [], worldEventPlaces: [] };
  const skyIds = new Set<string>();
  for (const e of cine.skyEvents) {
    if (skyIds.has(e.id)) problems.push(`cinematics: duplicate sky event ${e.id}`);
    skyIds.add(e.id);
  }
  const settlementIds = new Set(data.settlements.map((s) => s.id));
  const worldIds = new Set(data.worldEvents.map((e) => e.id));
  for (const p of cine.worldEventPlaces) {
    if (!worldIds.has(p.event)) problems.push(`cinematics: ${p.event} is not a world event`);
    if (!settlementIds.has(p.settlement))
      problems.push(`cinematics: ${p.event} place ${p.settlement} is not a settlement`);
  }
  // Phase 16b: achievements (display only).
  const achFile = join(dir, 'achievements.json');
  const achievements = existsSync(achFile) ? parseFile(achFile, AchievementsFileSchema) : [];
  const achIds = new Set<string>();
  for (const a of achievements) {
    if (achIds.has(a.id)) problems.push(`achievements: duplicate id ${a.id}`);
    achIds.add(a.id);
    const c = a.condition;
    const places =
      c.kind === 'holdsSome'
        ? c.settlements
        : c.kind === 'capture' && c.settlement
          ? [c.settlement]
          : [];
    for (const sid of places)
      if (!settlementIds.has(sid))
        problems.push(`achievements: ${a.id} names ${sid}, which is not a settlement`);
  }
  summary.push(
    `presentation: ${achievements.length} achievements, ${cards.length} realm cards, ${vigs.length} loading pictures, ${pics.length} event pictures, ${cine.skyEvents.length} sky events`,
  );
  return problems;
}
