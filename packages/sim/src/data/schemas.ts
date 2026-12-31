import { z } from 'zod';
import { sortedIds } from '../util/sortedIds.ts';

/** Lowercase slug; never renamed once used because saves refer to ids. */
export const IdSchema = z.string().regex(/^[a-z0-9_]+$/, 'ids are lowercase a–z, 0–9 and _');

export const ProvenanceSchema = z
  .object({
    status: z.enum(['documented', 'estimated', 'invented']),
    sourceIds: z.array(IdSchema),
    note: z.string(),
  })
  .strict()
  .refine((p) => p.status !== 'documented' || p.sourceIds.length > 0, {
    message: 'documented provenance needs at least one source id',
  });
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const LocalNameSchema = z
  .object({
    lang: z.string().regex(/^[a-z]{2,3}$/, 'ISO 639 code'),
    name: z.string().min(1),
    script: z
      .string()
      .regex(/^[A-Z][a-z]{3}$/, 'ISO 15924 code')
      .optional(),
  })
  .strict();
export type LocalName = z.infer<typeof LocalNameSchema>;

/** Religion shares in basis points; must sum to exactly 10000. */
export const ReligionSharesSchema = z
  .record(IdSchema, z.number().int().min(1).max(10000))
  .refine((r) => sortedIds(r).reduce((a, id) => a + (r[id] ?? 0), 0) === 10000, {
    message: 'religion shares must sum to exactly 10000 basis points',
  });

/** City tiers 1–6 and castle tiers 1–5 (brief §5.2). Population thresholds live in balance.json. */
export const SETTLEMENT_TIER_MAX = { city: 6, castle: 5 } as const;

/** Settlement record (brief §7.3). `tile`, `regionType` and `landForced` are derived by the bake. */
export const SettlementSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    localNames: z.array(LocalNameSchema),
    modernName: z.string().min(1),
    lat: z.number().min(-56).max(72),
    lon: z.number().min(-180).max(180),
    regionName: z.string().min(1),
    type: z.enum(['city', 'castle']),
    tier: z.number().int().min(1).max(6),
    gamePopulation: z.number().int().min(50).max(60000),
    historicalPopulationEstimate: z
      .object({ low: z.number().int().min(0), high: z.number().int().min(0) })
      .strict()
      .refine((h) => h.low <= h.high, { message: 'low must not exceed high' })
      .nullable(),
    owner1000: z.union([IdSchema, z.literal('independent')]),
    localPolityName: z.string().min(1).nullable(),
    culture: IdSchema,
    religionShares: ReligionSharesSchema,
    /** [buildingChainId, level] pairs. */
    startingBuildings: z.array(z.tuple([IdSchema, z.number().int().min(1).max(6)])),
    resources: z.array(IdSchema).max(3),
    isPort: z.boolean(),
    onRiver: z.boolean(),
    wallLevel: z.number().int().min(0).max(5),
    isCapital: z.boolean(),
    heartlandOf: z.array(IdSchema),
    greatCity: z.boolean(),
    foundedYear: z.number().int().nullable(),
    /** Uninhabited at the start; settled later by an event (Phase 7: Aotearoa, Rapa Nui). */
    dormant: z.boolean().optional(),
    provenance: ProvenanceSchema,
    fieldProvenance: z
      .object({
        gamePopulation: ProvenanceSchema,
        owner1000: ProvenanceSchema,
        foundedYear: ProvenanceSchema,
        religionShares: ProvenanceSchema,
        localNames: ProvenanceSchema,
      })
      .catchall(ProvenanceSchema),
  })
  .strict()
  .refine((s) => s.owner1000 !== 'independent' || s.localPolityName !== null, {
    message: 'independent settlements need a localPolityName',
  })
  .refine((s) => s.tier <= SETTLEMENT_TIER_MAX[s.type], { message: 'castles have tiers 1–5' });
export type Settlement = z.infer<typeof SettlementSchema>;
export const SettlementFileSchema = z.array(SettlementSchema);

export const SuccessionLawSchema = z.enum([
  'primogeniture',
  'seniority',
  'designation',
  'elective',
]);
export const PersonalitySchema = z.enum([
  'expansionist',
  'defensive',
  'mercantile',
  'devout',
  'opportunist',
]);

/** Faction record (DATA_SPEC §3). Characters, starting technology and emblems arrive in later phases. */
export const FactionSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    endonyms: z.array(LocalNameSchema),
    /** `emergent`: a historical power with no land in 1000 that may arise during play (Phase 7). */
    tier: z.enum(['playable', 'ai_major', 'religious_authority', 'emergent']),
    culture: IdSchema,
    religion: IdSchema,
    religionSubtype: IdSchema.nullable(),
    capital: IdSchema,
    heartland: z.array(IdSchema),
    rivals: z.array(IdSchema),
    personality: PersonalitySchema,
    /** null = use the culture's law (proposed change C2). */
    successionLaw: SuccessionLawSchema.nullable(),
    lineage: z.enum(['patrilineal', 'matrilineal', 'bilateral']),
    femaleRulersAllowed: z.boolean(),
    color: z.string().regex(/^#[0-9a-f]{6}$/),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((f) => f.endonyms.length > 0 || f.provenance.note.includes('[U]'), {
    message: 'a faction without endonyms must explain why with a [U] note',
  });
export type Faction = z.infer<typeof FactionSchema>;
export const FactionFileSchema = z.array(FactionSchema);

const Attribute = z.number().int().min(0).max(10);

/** A starting character (DATA_SPEC §17): a historical ruler, relative or commander of 1000. */
export const CharacterRecordSchema = z
  .object({
    id: IdSchema,
    faction: IdSchema,
    name: z.string().min(1),
    female: z.boolean(),
    birthYear: z.number().int(),
    /** Set for ancestors who died before the start, so the family tree reaches back. */
    deathYear: z.number().int().nullable(),
    father: IdSchema.nullable(),
    mother: IdSchema.nullable(),
    spouse: IdSchema.nullable(),
    /** ruler: the head of the faction; family: a relative or spouse; captain: a commander outside the family. */
    role: z.enum(['ruler', 'family', 'captain']),
    /** The designated or expected heir at the start. */
    heir: z.boolean(),
    /** Starting traits reflecting the person's reputation (estimated). */
    traits: z
      .array(z.object({ id: IdSchema, level: z.number().int().min(1).max(3) }).strict())
      .optional(),
    attributes: z
      .object({
        command: Attribute,
        administration: Attribute,
        piety: Attribute,
        influence: Attribute,
        renown: z.number().int().min(-5).max(5),
      })
      .strict(),
    provenance: ProvenanceSchema,
  })
  .strict();
export type CharacterRecord = z.infer<typeof CharacterRecordSchema>;
export const CharacterFileSchema = z.array(CharacterRecordSchema);

/** Given names per culture group, for characters born or generated in play. */
export const NamesSchema = z
  .object({
    culture: IdSchema,
    male: z.array(z.string().min(1)).min(5),
    female: z.array(z.string().min(1)).min(5),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Names = z.infer<typeof NamesSchema>;
export const NamesFileSchema = z.array(NamesSchema);

/** What a trait level or retinue member changes (closed list). */
export const CharacterEffectsSchema = z
  .object({
    command: z.number().int().min(-5).max(5).optional(),
    administration: z.number().int().min(-5).max(5).optional(),
    piety: z.number().int().min(-5).max(5).optional(),
    influence: z.number().int().min(-5).max(5).optional(),
    renown: z.number().int().min(-5).max(5).optional(),
    /** Years added to (or taken from) the natural lifespan. */
    lifespan: z.number().int().min(-20).max(20).optional(),
    /** As governor: public order in the governed settlement (bp). */
    governorOrderBp: z.number().int().min(-2000).max(2000).optional(),
    /** As governor: income of the governed settlement (bp of its income). */
    governorIncomeBp: z.number().int().min(-2000).max(2000).optional(),
    /** As general: morale points added to every unit of the army in battle. */
    morale: z.number().int().min(-3).max(3).optional(),
  })
  .strict();
export type CharacterEffects = z.infer<typeof CharacterEffectsSchema>;

/** When a trigger is checked: once a year, as a governor (yearly), or after a battle. */
export const TriggerWhenSchema = z.enum(['yearly', 'governor', 'battle']);

export const TraitSchema = z
  .object({
    id: IdSchema,
    category: z.enum(['governance', 'military', 'faith', 'personal', 'health']),
    levels: z
      .array(
        z
          .object({
            level: z.number().int().min(1).max(3),
            label: z.string().min(1),
            effects: CharacterEffectsSchema,
          })
          .strict(),
      )
      .min(1)
      .max(3),
    opposes: z.array(IdSchema),
    triggers: z
      .array(
        z
          .object({
            when: TriggerWhenSchema,
            /** A condition in the trigger language (characters/conditions.ts). */
            if: z.string().min(1),
            chanceBp: z.number().int().min(1).max(10000),
            gain: z.union([z.literal(1), z.literal(-1)]),
          })
          .strict(),
      )
      .min(1),
    /** Only characters of these culture groups can gain it (Phase 6b culture traits). */
    cultures: z.array(IdSchema).optional(),
    /**
     * Phase 15a: how the trait colours a ruler's memory. grudge +1 forgiving, −1 vengeful;
     * gratitude +1 loyal, −1 fickle. The sum over a ruler's traits decides.
     */
    temperament: z
      .object({
        grudge: z.union([z.literal(1), z.literal(-1)]).optional(),
        gratitude: z.union([z.literal(1), z.literal(-1)]).optional(),
      })
      .strict()
      .optional(),
    /** Only characters of these realms can gain it (Phase 6b realm traits). */
    factions: z.array(IdSchema).optional(),
    /** Locale key of the description. */
    description: z.string().regex(/^locale:trait\.[a-z0-9_]+\.desc$/),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Trait = z.infer<typeof TraitSchema>;
export const TraitFileSchema = z.array(TraitSchema);

export const RetinueSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    slotKind: z.enum(['household', 'counsel', 'military', 'faith', 'health']),
    effects: CharacterEffectsSchema,
    gainedBy: z
      .array(
        z
          .object({
            when: TriggerWhenSchema,
            if: z.string().min(1),
            chanceBp: z.number().int().min(1).max(10000),
          })
          .strict(),
      )
      .min(1),
    description: z.string().regex(/^locale:retinue\.[a-z0-9_]+\.desc$/),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Retinue = z.infer<typeof RetinueSchema>;
export const RetinueFileSchema = z.array(RetinueSchema);

/** Which building recruits each agent kind (DATA_SPEC §17). */
export const AgentRecruitSchema = z
  .object({
    kind: z.enum(['diplomat', 'spy', 'assassin', 'merchant', 'cleric']),
    /** [building chain, level]; 'worship' = the faction faith's place of worship. */
    recruitFrom: z.tuple([IdSchema, z.number().int().min(1).max(6)]),
    provenance: ProvenanceSchema,
  })
  .strict();
export const AgentRecruitFileSchema = z.array(AgentRecruitSchema);

/** A treaty or war in force at the start (DATA_SPEC §18). */
export const TreatySchema = z
  .object({
    a: IdSchema,
    b: IdSchema,
    stance: z.enum(['war', 'neutral', 'ceasefire', 'peace', 'alliance', 'overlordship']),
    overlord: IdSchema.optional(),
    tradeRights: z.boolean().optional(),
    marriages: z.number().int().min(0).optional(),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((t) => t.stance !== 'overlordship' || t.overlord === t.a || t.overlord === t.b, {
    message: 'an overlordship must name one of the two factions as overlord',
  });
export type Treaty = z.infer<typeof TreatySchema>;
export const TreatyFileSchema = z.array(TreatySchema);

/** A religious authority (brief §5.11): a seat with its own attitudes; held by a faction or by none. */
export const ReligiousAuthoritySchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    religion: IdSchema,
    /** Settlement of the seat (Rome, Constantinople, Baghdad, Cairo). */
    seat: IdSchema,
    /** Faction that holds the office, if any (the Papacy, the Fatimids). */
    holder: IdSchema.nullable(),
    /** The faith's own term for a sanctioned war, used in descriptions. */
    callTerm: z.string().min(1),
    /** Phase 18b (R1): the holder's title, and how the office passes on. */
    title: z.string().min(1).optional(),
    succession: z.enum(['elected', 'appointed', 'hereditary', 'lineage']).optional(),
    /** Only realms of these cultures (or culture groups) follow it; absent or null: the whole faith. */
    cultures: z.array(IdSchema).nullable().optional(),
    /** False: this office never calls a holy war (absent: it may). */
    callsWars: z.boolean().optional(),
    /** It warns, excommunicates and lays interdicts. */
    censures: z.boolean().optional(),
    /** The office does not exist before this year. */
    fromYear: z.number().int().nullable().optional(),
    /** The holder at the start (null: the ruler of the realm that holds it). */
    first: z
      .object({
        name: z.string().min(1),
        birthYear: z.number().int(),
        sinceYear: z.number().int(),
        temper: z.enum(['gentle', 'zealous', 'worldly', 'scholarly']),
        piety: z.number().int().min(0).max(10),
      })
      .strict()
      .nullable()
      .optional(),
    /** Names in office for later holders, in order. */
    names: z.array(z.string().min(1)).optional(),
    /** Towns the holder may flee to. */
    refuges: z.array(IdSchema).optional(),
    provenance: ProvenanceSchema,
  })
  .strict();
export type ReligiousAuthority = z.infer<typeof ReligiousAuthoritySchema>;
export const ReligiousAuthorityFileSchema = z.array(ReligiousAuthoritySchema);

/** Phase 18b (R2): how religious authority works in a faith. */
export const FaithFormSchema = z
  .object({
    religion: IdSchema,
    form: z.enum([
      'head',
      'council',
      'monasteries',
      'temples',
      'royal_cult',
      'oracles',
      'ancestors',
    ]),
    /** Whose goodwill the ruler's standing measures. */
    institution: z.string().min(1),
    riteName: z.string().min(1),
    riteText: z.string().min(1),
    /** Relics were historically important in this faith. */
    relics: z.boolean(),
    /** What each kind of religious figure is called. */
    figures: z
      .object({
        preacher: z.string().min(1),
        scholar: z.string().min(1),
        mystic: z.string().min(1),
        healer: z.string().min(1),
        reformer: z.string().min(1),
      })
      .strict(),
    provenance: ProvenanceSchema,
  })
  .strict();
export type FaithForm = z.infer<typeof FaithFormSchema>;
export const FaithFormFileSchema = z.array(FaithFormSchema);

/** Phase 18b (R4): a holy site, attached to a town. */
export const HolySiteSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    settlement: IdSchema,
    faiths: z.array(IdSchema).min(1),
    /** 1 regional, 2 great, 3 one of the holiest places of a faith. */
    rank: z.number().int().min(1).max(3),
    fromYear: z.number().int().nullable(),
    provenance: ProvenanceSchema,
  })
  .strict();
export type HolySite = z.infer<typeof HolySiteSchema>;
export const HolySiteFileSchema = z.array(HolySiteSchema);

/** Phase 18b (R7): a religious order a realm can give a home. */
export const ReligiousOrderSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    religion: IdSchema,
    cultures: z.array(IdSchema).nullable(),
    kind: z.enum(['monastic', 'mendicant', 'military', 'sufi', 'scholarly', 'royal']),
    fromYear: z.number().int().nullable(),
    /** Its foundation, in percent of a year's income. */
    costPct: z.number().int().min(1).max(200),
    /** What it asks of the ruler, in plain words. */
    asks: z.string().min(1),
    /** Lasting effects in every town of the realm. */
    effects: z.array(z.lazy(() => EffectSchema)).min(1),
    provenance: ProvenanceSchema,
  })
  .strict();
export type ReligiousOrder = z.infer<typeof ReligiousOrderSchema>;
export const ReligiousOrderFileSchema = z.array(ReligiousOrderSchema);

/** Phase 18d (R8): a call to a holy war that history knew, tied to its conditions. */
export const HolyCallSchema = z
  .object({
    id: IdSchema,
    religion: IdSchema,
    fromYear: z.number().int(),
    toYear: z.number().int(),
    chancePerYearBp: z.number().int().min(1).max(10000),
    /** Towns it may aim at, best first; only one that is not held by the faith. */
    targets: z.array(IdSchema).min(1),
    /** The world event that brings a great host from afar, if any. */
    host: IdSchema.nullable(),
    /** It comes for certain in the last year of its window, if a target remains. */
    certain: z.boolean(),
    reason: z.string().min(1),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((c) => c.fromYear <= c.toYear, { message: 'fromYear must not exceed toYear' });
export type HolyCall = z.infer<typeof HolyCallSchema>;
export const HolyCallFileSchema = z.array(HolyCallSchema);

/** Phase 18d (R9): a religious movement, described by what it asked for. */
export const MovementSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    religion: IdSchema,
    kind: z.enum(['reform', 'dissent', 'devotion', 'doctrine']),
    fromYear: z.number().int(),
    toYear: z.number().int(),
    chancePerYearBp: z.number().int().min(1).max(10000),
    origins: z.array(IdSchema).min(1),
    text: z.string().min(1),
    /** Effects in a town wholly behind it. */
    effects: z.array(z.lazy(() => EffectSchema)).min(1),
    /** The faith it may become, if it breaks away. */
    breaksAway: IdSchema.nullable(),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((c) => c.fromYear <= c.toYear, { message: 'fromYear must not exceed toYear' });
export type MovementDef = z.infer<typeof MovementSchema>;
export const MovementFileSchema = z.array(MovementSchema);

/** Phase 18d (R10): a second claimant of a religious office that history knew. */
export const ClaimantSchema = z
  .object({
    id: IdSchema,
    office: IdSchema,
    title: z.string().min(1),
    name: z.string().min(1),
    birthYear: z.number().int(),
    seat: IdSchema,
    /** The realm that upholds the claim while it holds the seat, if any. */
    realm: IdSchema.nullable(),
    /** Realms of these cultures recognise it from the first. */
    cultures: z.array(IdSchema).nullable(),
    fromYear: z.number().int(),
    toYear: z.number().int(),
    chancePerYearBp: z.number().int().min(0).max(10000),
    atStart: z.boolean(),
    /** It appears when the office's own seat is no longer in the faith's hands. */
    ifSeatLost: z.boolean(),
    names: z.array(z.string().min(1)),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Claimant = z.infer<typeof ClaimantSchema>;
export const ClaimantFileSchema = z.array(ClaimantSchema);

/** Where an event effect or condition applies: the realm's capital, or a named settlement. */
const StoryPlace = z.union([z.literal('capital'), IdSchema]);

/** Conditions an event needs (all must hold; closed list, brief §5.12). */
export const StoryConditionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('holds'), settlement: IdSchema }).strict(),
  z.object({ kind: z.literal('notHolds'), settlement: IdSchema }).strict(),
  z.object({ kind: z.literal('atWar') }).strict(),
  z.object({ kind: z.literal('atPeace') }).strict(),
  z.object({ kind: z.literal('atWarWith'), faction: IdSchema }).strict(),
  z.object({ kind: z.literal('treasuryAtLeast'), value: z.number().int() }).strict(),
  z.object({ kind: z.literal('settlementsAtLeast'), value: z.number().int().min(1) }).strict(),
  z
    .object({
      kind: z.literal('rulerAttrAtLeast'),
      attr: z.enum(['command', 'administration', 'piety', 'influence', 'renown']),
      value: z.number().int(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('building'),
      settlement: StoryPlace,
      chain: IdSchema,
      level: z.number().int().min(1),
    })
    .strict(),
]);
export type StoryCondition = z.infer<typeof StoryConditionSchema>;

/** What a choice does (closed list). */
export const StoryEffectSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('treasury'), value: z.number().int() }).strict(),
  z.object({ kind: z.literal('reputation'), value: z.number().int().min(-50).max(50) }).strict(),
  z.object({ kind: z.literal('standing'), value: z.number().int().min(-50).max(50) }).strict(),
  z
    .object({
      kind: z.literal('trait'),
      who: z.enum(['ruler', 'heir']),
      trait: IdSchema,
      gain: z.union([z.literal(1), z.literal(-1)]),
    })
    .strict(),
  z
    .object({
      kind: z.literal('population'),
      settlement: StoryPlace,
      pct: z.number().int().min(-50).max(50),
    })
    .strict(),
  z.object({ kind: z.literal('buildingLevel'), settlement: StoryPlace, chain: IdSchema }).strict(),
  z
    .object({
      kind: z.literal('units'),
      settlement: StoryPlace,
      unit: IdSchema,
      count: z.number().int().min(1).max(4),
    })
    .strict(),
  z
    .object({
      kind: z.literal('faith'),
      settlement: StoryPlace,
      religion: IdSchema,
      bp: z.number().int().min(-3000).max(3000),
    })
    .strict(),
  z
    .object({
      kind: z.literal('grievance'),
      faction: IdSchema,
      value: z.number().int().min(1).max(50),
    })
    .strict(),
]);
export type StoryEffect = z.infer<typeof StoryEffectSchema>;

/**
 * A realm event (Phase 6b; brief §5.12 format): fires for one faction (or every faction of the
 * listed cultures) in a year window with a chance per year scaled by pacing, offers 2–3 choices.
 * The computer picks the choice with the highest `ai` weight (first on ties).
 */
export const StoryEventSchema = z
  .object({
    id: IdSchema,
    faction: IdSchema.nullable(),
    cultures: z.array(IdSchema).optional(),
    title: z.string().min(3),
    text: z.string().min(40),
    yearFrom: z.number().int(),
    yearTo: z.number().int(),
    chancePerYearBp: z.number().int().min(1).max(10000),
    once: z.boolean(),
    /**
     * Design review, batch 4: the event may also be offered to a human realm after several quiet
     * turns (`events.quietTurnsBeforeNudge`), besides its own yearly chance.
     */
    nudge: z.boolean().optional(),
    conditions: z.array(StoryConditionSchema),
    choices: z
      .array(
        z
          .object({
            id: IdSchema,
            label: z.string().min(2),
            effects: z.array(StoryEffectSchema),
            ai: z.number().int().min(0).max(100),
          })
          .strict(),
      )
      .min(2)
      .max(3),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((e) => e.faction !== null || (e.cultures?.length ?? 0) > 0, {
    message: 'an event needs a faction or cultures',
  })
  .refine((e) => e.yearFrom <= e.yearTo, { message: 'yearFrom must not exceed yearTo' });
export type StoryEvent = z.infer<typeof StoryEventSchema>;
export const StoryEventFileSchema = z.array(StoryEventSchema);

export const BalanceEntrySchema = z
  .object({
    value: z.union([z.number().int(), z.array(z.number().int())]),
    why: z.string().min(10),
  })
  .strict();
export const BalanceSchema = z.record(
  z.string().regex(/^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/),
  BalanceEntrySchema,
);
export type Balance = z.infer<typeof BalanceSchema>;

export const SourceSchema = z
  .object({
    id: IdSchema,
    author: z.string(),
    title: z.string(),
    year: z.number().int().nullable(),
    publisher: z.string().nullable(),
    url: z.string().url().nullable(),
    accessed: z.string().nullable(),
    consultedBy: z.enum(['owner', 'agent-web', 'listed']),
  })
  .strict();
export const SourcesFileSchema = z.array(SourceSchema);

export const NamedSeaSchema = z
  .object({
    id: IdSchema,
    name: z.string(),
    /** [south, north, west, east] in degrees; tiles whose centre is inside count. */
    boxes: z.array(z.tuple([z.number(), z.number(), z.number(), z.number()])).min(1),
    exclude: z.array(z.tuple([z.number(), z.number(), z.number(), z.number()])),
    mustHaveNoOpenOcean: z.boolean(),
  })
  .strict();
export const NamedSeasFileSchema = z.array(NamedSeaSchema);

/** Phase 17a (M5): water tiles armies may walk until a year; ships may not cross them until then. */
export const LandBridgeSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(3),
    /** [col, row] on the baked map; each must be water. */
    tiles: z.array(z.tuple([z.number().int().min(0), z.number().int().min(0)])).min(1),
    untilYear: z.number().int().min(1000).max(1600),
    why: z.string().min(20),
    provenance: ProvenanceSchema,
  })
  .strict();
export type LandBridge = z.infer<typeof LandBridgeSchema>;
export const LandBridgeFileSchema = z.array(LandBridgeSchema);

/** Phase 17c-1 (J1): a river that changes course; each course a line of [lon, lat] points from a date. */
export const RiverCourseSchema = z
  .object({
    id: IdSchema,
    /** First year of this course; the first course of a river starts at or before 1000. */
    fromYear: z.number().int().min(900).max(1600),
    name: z.string().min(3),
    points: z.array(z.tuple([z.number().min(-180).max(180), z.number().min(-60).max(72)])).min(2),
    why: z.string().min(20),
    provenance: ProvenanceSchema,
  })
  .strict();
export const MovingRiverSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(3),
    courses: z.array(RiverCourseSchema).min(2),
  })
  .strict()
  .refine((r) => r.courses.some((c) => c.fromYear <= 1000), {
    message: 'a moving river needs a course in force in 1000',
  });
export type MovingRiverData = z.infer<typeof MovingRiverSchema>;
export const RiverCourseFileSchema = z.array(MovingRiverSchema);

/**
 * Phase 17d (owner request): a river's last stretch to the sea, where the Natural Earth line stops
 * short of the coast of the baked map (whose coast is a quarter of a degree coarse). Traced by the
 * map bake like any river.
 */
export const RiverMouthSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(3),
    /** [lon, lat] from the end of the source line to the sea. */
    points: z.array(z.tuple([z.number().min(-180).max(180), z.number().min(-60).max(72)])).min(2),
    why: z.string().min(20),
    provenance: ProvenanceSchema,
  })
  .strict();
export const RiverMouthFileSchema = z.array(RiverMouthSchema);

/**
 * Phase 17c-2 (J4): an ocean basin whose open water (beyond `map.openOceanKm` from land) no ship may
 * enter without the basin's key: a technology, or a seafaring culture. Coastal water stays open.
 */
export const OceanBasinSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(3),
    /** Boxes of whole degrees [latMin, latMax, lonMin, lonMax]; lonMin > lonMax crosses 180°. */
    boxes: z
      .array(
        z.tuple([
          z.number().int().min(-90).max(90),
          z.number().int().min(-90).max(90),
          z.number().int().min(-180).max(180),
          z.number().int().min(-180).max(180),
        ]),
      )
      .min(1),
    /** Realms holding this technology may sail it. */
    tech: IdSchema.optional(),
    /** Realms of these cultures (groups or regional cultures) may sail it. */
    cultures: z.array(IdSchema).optional(),
    /** A legal voyage this far west (whole degrees) across its open water is a real crossing. */
    crossingWestOfLon: z.number().int().min(-180).max(180).optional(),
    why: z.string().min(20),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((b) => b.tech !== undefined || (b.cultures?.length ?? 0) > 0, {
    message: 'an ocean basin needs a technology or cultures that may sail it',
  });
export type OceanBasinData = z.infer<typeof OceanBasinSchema>;
export const OceanRoutesFileSchema = z.array(OceanBasinSchema);

/**
 * Phase 17c-3 (J3): what each people knew of the world in 1000. `areas` are broad parts of the world
 * as boxes; `knownBy` says which culture groups, regional cultures or realms knew which areas
 * (their own lands, neighbours, trade, pilgrimage and embassy routes); `pilgrimage` lists the holy
 * places every realm of a faith knows. Each realm also knows the land around its own towns and its
 * trade partners' towns (rules in balance.json `knowledge.*`).
 */
const KnowledgeBox = z.tuple([
  z.number().int().min(-90).max(90),
  z.number().int().min(-90).max(90),
  z.number().int().min(-180).max(180),
  z.number().int().min(-180).max(180),
]);
export const KnowledgeFileSchema = z
  .object({
    areas: z.array(
      z
        .object({
          id: IdSchema,
          name: z.string().min(3),
          /** [latMin, latMax, lonMin, lonMax] in whole degrees; lonMin > lonMax crosses 180°. */
          boxes: z.array(KnowledgeBox).min(1),
        })
        .strict(),
    ),
    knownBy: z.array(
      z
        .object({
          /** A culture group, a regional culture or a realm. */
          who: IdSchema,
          areas: z.array(IdSchema).min(1),
          why: z.string().min(20),
          provenance: ProvenanceSchema,
        })
        .strict(),
    ),
    pilgrimage: z.array(
      z
        .object({
          religion: IdSchema,
          settlements: z.array(IdSchema).min(1),
          why: z.string().min(20),
          provenance: ProvenanceSchema,
        })
        .strict(),
    ),
  })
  .strict();
export type KnowledgeData = z.infer<typeof KnowledgeFileSchema>;

export const RegionOverrideSchema = z
  .object({
    tile: z.tuple([z.number().int().min(0).max(1439), z.number().int().min(0).max(511)]),
    force: z.enum(['land', 'water']),
    why: z.string().min(5),
  })
  .strict();
export const RegionOverridesFileSchema = z.array(RegionOverrideSchema);

/** Brief §4: uninhabited and wilderness regions, drawn as polygons (region_polygons.geojson). */
export const REGION_TYPES = ['settled', 'cultural', 'uninhabited', 'wilderness'] as const;
export type RegionType = (typeof REGION_TYPES)[number];
export const RegionPolygonSchema = z
  .object({
    type: z.literal('Feature'),
    properties: z
      .object({
        id: IdSchema,
        name: z.string().min(1),
        type: z.enum(['cultural', 'uninhabited', 'wilderness']),
        why: z.string().min(5),
        terrain: z.array(z.string()).optional(),
      })
      .strict(),
    geometry: z.object({
      type: z.enum(['Polygon', 'MultiPolygon']),
      coordinates: z.array(z.unknown()).min(1),
    }),
  })
  .strict();
export const RegionPolygonsFileSchema = z
  .object({
    type: z.literal('FeatureCollection'),
    name: z.string(),
    note: z.string(),
    keepClearTiles: z.number().int().min(0).max(20),
    features: z.array(RegionPolygonSchema),
  })
  .strict();
export type RegionPolygonsFile = z.infer<typeof RegionPolygonsFileSchema>;

/** Phase 17b (N7): home climates of cultures. */
export const HOME_CLIMATES = ['tropical', 'warm', 'temperate', 'cold', 'desert', 'steppe'] as const;
export type HomeClimate = (typeof HOME_CLIMATES)[number];

export const CultureSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    successionLaw: SuccessionLawSchema,
    comingOfAge: z.number().int().min(12).max(21),
    castleName: z.string().min(1),
    learningBuildingName: z.string().min(1),
    hasHorses: z.boolean(),
    hasCamels: z.boolean(),
    hasElephants: z.boolean(),
    deepWater: z.boolean(),
    /** Phase 17b (N7): the climate its people are used to; warm, tropical and desert peoples suffer in snow. */
    homeClimate: z.enum(HOME_CLIMATES).optional(),
    /** Unique building chain id; null until the culture's content is written (Phase 6b for the full world). */
    uniqueBuilding: IdSchema.nullable(),
    /** Phase 9: the culture group (one of the 16 original cultures) this regional culture belongs to. */
    group: IdSchema.optional(),
    /** Protected-minority custom (e.g. dhimmi status): halves the order cost of other faiths (brief §5.11). */
    protectedMinorities: z.boolean().optional(),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Culture = z.infer<typeof CultureSchema>;
export const CultureFileSchema = z.array(CultureSchema);

export const ReligionSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    subtypes: z.array(IdSchema),
    clericName: z.string().min(1),
    /** Building chain for its places of worship, or null where the religion has none in the game yet. */
    placeOfWorshipChain: IdSchema.nullable(),
    authority: IdSchema.nullable(),
    minorityOnly: z.boolean(),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Religion = z.infer<typeof ReligionSchema>;
export const ReligionFileSchema = z.array(ReligionSchema);

export const ResourceSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    baseValue: z.number().int().min(1).max(500),
    kind: z.enum(['food', 'material', 'mineral', 'luxury', 'animal']),
    mineable: z.boolean(),
    provenance: ProvenanceSchema,
  })
  .strict();
export const ResourceFileSchema = z.array(ResourceSchema);

/** Closed list of building effects (DATA_SPEC §10). Values are integers in the stated unit. */
export const EFFECT_KINDS = [
  'taxBp', // tax income, basis points
  'tradeBp', // trade income, basis points
  'farmBp', // farming surplus, basis points
  'growthBp', // population growth per year, basis points of population
  'healthBp', // reduces squalor, basis points
  'orderBp', // public order, basis points (10000 = 100%)
  'conversionBp', // conversion pressure per year, basis points
  'mineCoin', // coin per year from a mined resource
  'roadLevel',
  'portLevel',
  'wallLevel',
  'garrisonSlots', // free unit upkeep slots
  'recruitSlots', // recruitment queue slots
  'techDiffusionBp',
  'distanceCutBp', // cuts the order and corruption cost of distance from the capital, basis points
] as const;
export const EffectSchema = z
  .object({ kind: z.enum(EFFECT_KINDS), value: z.number().int() })
  .strict();

/**
 * Phase 19: what a monument can do. The building effects (all but recruitment places) and six kinds
 * of their own.
 */
export const MONUMENT_EFFECT_KINDS = [
  'taxBp',
  'tradeBp',
  'farmBp',
  'growthBp',
  'healthBp',
  'orderBp',
  'conversionBp',
  'mineCoin',
  'roadLevel',
  'portLevel',
  'wallLevel',
  'garrisonSlots',
  'techDiffusionBp',
  'distanceCutBp',
  'prestige', // goodwill of the other realms, attitude points
  'pilgrimCoin', // coin a year from visitors
  'agentSkill', // skill points of agents trained in the town
  'buildCostBp', // cheaper ordinary buildings, basis points
  'shipCostBp', // cheaper ships, basis points
  'armyUpkeepBp', // cheaper soldiers in the town, basis points
] as const;
export type MonumentEffectKind = (typeof MONUMENT_EFFECT_KINDS)[number];

export const BuildingLevelSchema = z
  .object({
    level: z.number().int().min(1).max(6),
    name: z.string().min(1),
    minTier: z.number().int().min(1).max(6),
    /** Needs this technology (Phase 7). */
    requiresTech: z.string().optional(),
    cost: z.number().int().min(0),
    /** Build time in years; converted to turns by pacing (rounded up). */
    years: z.number().int().min(1).max(10),
    effects: z.array(EffectSchema),
  })
  .strict();

export const BuildingChainSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    category: z.enum([
      'government',
      'defence',
      'economy',
      'health',
      'religion',
      'learning',
      'military',
      'unique',
    ]),
    levels: z.array(BuildingLevelSchema).min(1).max(6),
    cityOnly: z.boolean(),
    castleOnly: z.boolean(),
    coastal: z.boolean(),
    /** Needs one of these resources in the settlement (mines). */
    requiresResource: z.array(IdSchema),
    requiresReligion: IdSchema.nullable(),
    /** Phase 18b: built once in a realm (the great religious foundations). */
    oncePerRealm: z.boolean().optional(),
    requiresCulture: IdSchema.nullable(),
    /** A realm landmark (Phase 6b): only this faction may build it, at most once in the realm. */
    requiresFaction: IdSchema.optional(),
    /** Culture-specific display names for the chain. */
    nameByCulture: z.record(IdSchema, z.string().min(1)),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((b) => b.levels.every((l, i) => l.level === i + 1), {
    message: 'levels must be numbered 1, 2, 3…',
  });
export type BuildingChain = z.infer<typeof BuildingChainSchema>;
export const BuildingFileSchema = z.array(BuildingChainSchema);

export const UNIT_TAGS = [
  'infantry',
  'missile',
  'cavalry',
  'camel',
  'elephant',
  'siege',
  'spear',
  'heavy',
  'light',
  'elite',
  'levy',
  'naval',
  /** A leader's own guard: never recruited; comes with a character who takes the field. */
  'bodyguard',
  /** Phase 17b (N12): raised in any settlement from the first turn, with no building. */
  'peasant',
] as const;

export const UnitSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    culture: IdSchema,
    men: z.number().int().min(10).max(400),
    attack: z.number().int().min(0).max(20),
    defence: z.number().int().min(0).max(20),
    armour: z.number().int().min(0).max(20),
    morale: z.number().int().min(1).max(20),
    missile: z.number().int().min(0).max(20),
    charge: z.number().int().min(0).max(20),
    /** Coin per year. */
    upkeep: z.number().int().min(0),
    cost: z.number().int().min(0),
    /** Recruitment time in turns at any pacing. */
    turns: z.number().int().min(1).max(4),
    tags: z.array(z.enum(UNIT_TAGS)).min(1),
    /** [buildingChainId, minimum level]. */
    /** [building chain, level]; level 0 = no building needed (Phase 17b peasants). */
    recruitFrom: z.tuple([IdSchema, z.number().int().min(0).max(6)]),
    /** Later-era units: recruitable from this year (Phase 6b; Phase 7 technology replaces it). */
    fromYear: z.number().int().optional(),
    /** Needs this technology (Phase 7). */
    requiresTech: IdSchema.optional(),
    /** Ships (tag `naval`): how many army units the ship carries. */
    capacity: z.number().int().min(0).max(10).optional(),
    description: z.string().min(20),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Unit = z.infer<typeof UnitSchema>;
export const UnitFileSchema = z.array(UnitSchema);

/** A playable scenario: which settlements and factions take part and their starting state. */
export const ScenarioSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    settlements: z.array(IdSchema).min(2),
    playableFactions: z.array(IdSchema).min(1),
    defaultFaction: IdSchema,
    startingTreasury: z.record(IdSchema, z.number().int().min(0)),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Scenario = z.infer<typeof ScenarioSchema>;

/** A technology (Phase 7; brief §5.13): it spreads by contact; there is no research tree. */
export const TechnologySchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    era: z.enum(['early', 'high', 'late', 'gunpowder']),
    /** Culture groups that have it in 1000. */
    holders1000: z.array(IdSchema),
    /** Inventions after 1000: these cultures gain it in that year. */
    origins: z.array(z.object({ culture: IdSchema, year: z.number().int() }).strict()),
    /** Settlement effects for every holder (same kinds as building effects), plus `deepWater`. */
    effects: z.array(
      z.object({ kind: z.enum([...EFFECT_KINDS, 'deepWater']), value: z.number().int() }).strict(),
    ),
    description: z.string().min(20),
    /** Granted by a world event (e.g. new crops after Atlantic contact), then spreads. */
    byEvent: z.boolean().optional(),
    /** Spread rate in percent of normal (guarded military knowledge spreads slowly). */
    spreadPct: z.number().int().min(1).max(200).optional(),
    /**
     * Phase 17c-2 (J4): no realm invents it or learns it before this year, whatever its contacts
     * (the ocean-going ships: never before 1300, by the owner's decision).
     */
    earliestYear: z.number().int().optional(),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((t) => t.holders1000.length > 0 || t.origins.length > 0 || t.byEvent === true, {
    message: 'a technology needs holders in 1000, an origin, or an event that grants it',
  })
  .refine(
    (t) =>
      t.earliestYear === undefined ||
      (t.holders1000.length === 0 && t.origins.every((o) => o.year >= t.earliestYear!)),
    { message: 'a technology with an earliest year can have no holders or origins before it' },
  );
export type Technology = z.infer<typeof TechnologySchema>;
export const TechnologyFileSchema = z.array(TechnologySchema);

/** Fleets of 1000 (Phase 6b): placed in the port's harbour when the realm holds the port. */
export const StartingFleetSchema = z
  .object({
    faction: IdSchema,
    port: IdSchema,
    ships: z.array(IdSchema).min(1).max(20),
    provenance: ProvenanceSchema,
  })
  .strict();
export type StartingFleet = z.infer<typeof StartingFleetSchema>;
export const StartingFleetFileSchema = z.array(StartingFleetSchema);

/** Historical world events (Phase 7; brief §5.12). Kind-specific `params`; see events/world.ts. */
export const WorldEventSchema = z
  .object({
    id: IdSchema,
    kind: z.enum([
      'spawn',
      'schism',
      'littleIceAge',
      'blackDeath',
      'treasureFleets',
      'atlanticContact',
      'polynesian',
      'mongolSplit',
      'bridgeBreach',
      'riverShift',
    ]),
    title: z.string().min(3),
    text: z.string().min(40),
    yearFrom: z.number().int(),
    yearTo: z.number().int(),
    chancePerYearBp: z.number().int().min(1).max(10000),
    params: z.record(z.string(), z.unknown()),
    provenance: ProvenanceSchema,
  })
  .strict();
export const WorldEventFileSchema = z.array(WorldEventSchema);

// ---- Presentation data (Phase 11): display only, never read by the simulation ----

/** Broad world regions used to group realms and to choose a musical palette (Phase 11). */
export const WORLD_REGIONS = [
  'latin_europe',
  'eastern_europe',
  'byzantine',
  'islamic_west',
  'islamic_east',
  'sub_saharan_africa',
  'south_asia',
  'east_asia',
  'southeast_asia',
  'steppe',
  'americas',
  // Phase 17c-2 (owner request J4): the Pacific, for the Tuʻi Tonga.
  'oceania',
] as const;
export const WorldRegionSchema = z.enum(WORLD_REGIONS);
export type WorldRegion = z.infer<typeof WorldRegionSchema>;

/** The card shown when a player picks a realm on the title screen's map (Phase 11). */
export const RealmCardSchema = z
  .object({
    factionId: IdSchema,
    region: WorldRegionSchema,
    /** Exactly three sentences of history, as of 1000 CE. */
    history: z.array(z.string().min(20).max(320)).length(3),
    strengths: z.array(z.string().min(5).max(140)).min(2).max(4),
    dangers: z.array(z.string().min(5).max(140)).min(2).max(4),
    /** 1 (gentle) … 5 (very hard). */
    difficulty: z.number().int().min(1).max(5),
    difficultyNote: z.string().min(10).max(140),
    playStyle: z.enum(['trade', 'conquest', 'faith', 'diplomacy', 'builder', 'survival']),
    ambition: z.string().min(10).max(200),
    /** The opening camera tour: 2–4 of the realm's own settlements, each with a caption. */
    tour: z
      .array(z.object({ settlement: IdSchema, caption: z.string().min(10).max(220) }).strict())
      .min(2)
      .max(4),
    provenance: ProvenanceSchema,
  })
  .strict();
export type RealmCard = z.infer<typeof RealmCardSchema>;
export const RealmCardFileSchema = z.array(RealmCardSchema);

/** A loading-screen picture with a short historical note (Phase 11). */
export const VignetteSchema = z
  .object({
    id: IdSchema,
    region: WorldRegionSchema,
    title: z.string().min(3).max(120),
    text: z.string().min(40).max(420),
    image: z
      .object({
        /** File name under packages/app/public/art/vignettes/. */
        file: z.string().regex(/^[a-z0-9_]+\.jpg$/),
        object: z.string().min(3),
        date: z.string().min(2),
        culture: z.string().min(2),
        institution: z.string().min(3),
        url: z.string().url(),
        licence: z.enum(['CC0', 'public domain']),
      })
      .strict(),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Vignette = z.infer<typeof VignetteSchema>;
export const VignetteFileSchema = z.array(VignetteSchema);

/**
 * Phase 13a: the picture drawn on each event card (display data only; the sim never reads it).
 * The lists must match packages/ui/src/illustrations/settings.ts (a ui test checks this).
 */
export const EventPictureSchema = z
  .object({
    /** A realm event (data/events/realm_events.json) or world event id. */
    event: IdSchema,
    scene: z.enum([
      'council',
      'coronation',
      'worship_building',
      'worship',
      'assembly',
      'market',
      'harbour',
      'fleet',
      'army_march',
      'cavalry',
      'fortress',
      'scholars',
      'workshop',
      'famine',
      'plague',
      'river',
      'envoys',
      'caravan',
      'tribute',
      'fields',
      'new_city',
      'winter',
      'new_lands',
      'voyage',
      'divided',
      // Phase 19 (W13): one composition for nearly every event.
      'moot_tree',
      'thing_rock',
      'relic_oath',
      'investiture',
      'seal_document',
      'twin_halls',
      'roofless_palace',
      'savanna_court',
      'mat_house',
      'charter_reading',
      'boundary_stone',
      'great_estate',
      'tutor_garden',
      'church_interior',
      'building_yard',
      'temple_ramp',
      'founding_stone',
      'monastery_hill',
      'temple_tank',
      'mosque_court',
      'monastery_court',
      'monks_arrive',
      'lecture_hall',
      'garden_poet',
      'instruments_table',
      'covered_market',
      'merchant_street',
      'gold_scales',
      'horse_fair',
      'caravan_camp',
      'caravanserai',
      'mat_market',
      'boat_exchange',
      'first_fruits',
      'shore_watch',
      'mountain_pass',
      'ford',
      'muster',
      'jungle_path',
      'gate_departure',
      'hilltop_riders',
      'camp_walls',
      'royal_tents',
      'camp_fire',
      'ships_launch',
      'wall_line',
      'sledges',
      'river_landing',
      'two_hosts',
      'city_welcome',
      'felt_circle',
      'battlement_view',
      'kurultai',
      'wagon_migration',
      'high_pasture',
      'pyramid_stairs',
      'granary_queue',
      'harvest',
      'night_fire',
      'hostel_night',
      'granary_row',
      'terraces',
      'great_ship',
      'strait_patrol',
      'far_shore',
      'canoe_yard',
      'canoe_landing',
      'landfall',
      'storm_shoals',
      'flood_village',
      'dike_breach',
      'dike_cut',
      'dry_channel',
      'flood_plain',
      'refugees_dike',
      'dike_workers',
      'sluice',
      'waterwheel',
      'channels',
      'digging_basin',
    ]),
    setting: z.enum([
      'latin',
      'iberia',
      'norse',
      'byzantine',
      'slavic',
      'caucasus',
      'islamic_west',
      'egypt',
      'persia',
      'steppe',
      'sahel',
      'nubia',
      'south_asia',
      'east_asia',
      'korea',
      'japan',
      'vietnam',
      'khmer',
      'malay',
      'mesoamerica',
      'andes',
      'polynesia',
    ]),
    /** Phase 15b: drawn in the setting of the realm's own culture (events that come to every realm). */
    ownSetting: z.boolean().optional(),
    faith: z.enum(['christian', 'islam', 'hindu', 'jain', 'buddhist']).optional(),
    ship: z
      .enum([
        'longship',
        'cog',
        'galley',
        'dhow',
        'indian',
        'junk',
        'jong',
        'caravel',
        'voyaging_canoe',
      ])
      .optional(),
    motif: z
      .enum([
        'mountains',
        'snow',
        'elephants',
        'mounted',
        'camels',
        'herds',
        'banners',
        'palisade',
        'riders',
        'writing',
        'exam',
        'tablet',
        'monastery',
        'obsidian',
        'woodblock',
        'painting',
        'gold',
        'furs',
        'silk',
        'grain',
        'horses',
        'llamas',
        'low',
        'reservoir',
        'coast',
        'mourning',
        'warriors',
        'cenote',
        'empty',
        'rocky',
        'green',
        'churches',
        'khanates',
        'pilgrims',
        'settlers',
        'ships',
      ])
      .optional(),
  })
  .strict();
export type EventPictureRow = z.infer<typeof EventPictureSchema>;
export const EventPictureFileSchema = z.array(EventPictureSchema);

/**
 * Phase 14b: event cinematics (display data only; the sim never reads it). Sky events (comets and
 * a new star) are shown, not simulated; world events without a place of their own get one here.
 */
export const SkyEventSchema = z
  .object({
    id: IdSchema,
    kind: z.enum(['comet', 'star']),
    year: z.number().int().min(1000).max(1500),
    title: z.string().min(1),
    text: z.string().min(1),
    provenance: ProvenanceSchema,
  })
  .strict();
export type SkyEvent = z.infer<typeof SkyEventSchema>;
export const CinematicsFileSchema = z
  .object({
    skyEvents: z.array(SkyEventSchema),
    worldEventPlaces: z.array(
      z.object({ event: IdSchema, settlement: IdSchema, provenance: ProvenanceSchema }).strict(),
    ),
  })
  .strict();
export type CinematicsFile = z.infer<typeof CinematicsFileSchema>;

/**
 * Phase 16b: achievements (display data only; the sim never reads them). Each is earned when its
 * condition holds for a human player's realm at the end of a turn: a state condition (what the
 * realm holds or has) or something that happened in that turn.
 */
export const AchievementConditionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('turns'), count: z.number().int().min(1) }).strict(),
  z.object({ kind: z.literal('year'), year: z.number().int().min(1000).max(1500) }).strict(),
  z.object({ kind: z.literal('towns'), count: z.number().int().min(2) }).strict(),
  z.object({ kind: z.literal('population'), count: z.number().int().min(1000) }).strict(),
  z
    .object({
      kind: z.literal('treasury'),
      /** At least this much coin, and at least this many turns of the realm's income. */
      amount: z.number().int().min(1),
      turnsOfIncome: z.number().int().min(1),
    })
    .strict(),
  z.object({ kind: z.literal('techs'), count: z.number().int().min(1) }).strict(),
  z.object({ kind: z.literal('ambitions'), count: z.number().int().min(1) }).strict(),
  z
    .object({
      kind: z.literal('holdsSome'),
      settlements: z.array(IdSchema).min(2),
      count: z.number().int().min(1),
    })
    .strict(),
  z
    .object({
      kind: z.literal('battle'),
      /** Won although the enemy was at least this many percent of the player's strength. */
      outnumberedPct: z.number().int().min(100).optional(),
      decisive: z.boolean().optional(),
    })
    .strict(),
  z.object({ kind: z.literal('seaBattle') }).strict(),
  z.object({ kind: z.literal('capture'), settlement: IdSchema.optional() }).strict(),
  z.object({ kind: z.literal('tierUp'), tier: z.number().int().min(2).max(6) }).strict(),
  z.object({ kind: z.literal('building'), level: z.number().int().min(2).max(6) }).strict(),
  z.object({ kind: z.literal('peace') }).strict(),
  z.object({ kind: z.literal('allyJoined') }).strict(),
  z.object({ kind: z.literal('tribute') }).strict(),
  z.object({ kind: z.literal('marriage') }).strict(),
  z.object({ kind: z.literal('succession') }).strict(),
  z.object({ kind: z.literal('crisisEnded') }).strict(),
  /** Phase 18d: a holy war's goal taken by the realm; and rulings on matters of faith. */
  z.object({ kind: z.literal('holyWarWon') }).strict(),
  z.object({ kind: z.literal('pilgrimage') }).strict(),
  z
    .object({
      kind: z.literal('spoils'),
      choices: z.array(z.enum(['keep', 'give', 'return', 'newRealm'])).min(1),
    })
    .strict(),
  z.object({ kind: z.literal('holyPeace') }).strict(),
  z.object({ kind: z.literal('ruling'), ruling: IdSchema, choice: IdSchema.optional() }).strict(),
  z
    .object({
      kind: z.literal('victory'),
      difficulty: z.array(z.enum(['easy', 'normal', 'hard', 'very_hard'])).optional(),
    })
    .strict(),
]);
export type AchievementCondition = z.infer<typeof AchievementConditionSchema>;
export const AchievementSchema = z
  .object({
    id: IdSchema,
    group: z.enum(['time', 'war', 'realm', 'court', 'peace', 'wonder']),
    title: z.string().min(1),
    text: z.string().min(1),
    condition: AchievementConditionSchema,
  })
  .strict();
export type Achievement = z.infer<typeof AchievementSchema>;
export const AchievementsFileSchema = z.array(AchievementSchema);

/**
 * Phase 15a: ambitions (Build Prompt v3, Pillar F item 1). A realm's ambitions are all open at
 * once (owner decision); each is a chain of 2–3 steps whose needs the game can test, opened by
 * era. Ambitions with `factions` belong to those realms; the others are generic and fit every
 * realm with fewer than two of its own (where `eligible` allows).
 */
export const AmbitionNeedSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('holds'), settlement: IdSchema }).strict(),
  z
    .object({
      kind: z.literal('holdsSome'),
      settlements: z.array(IdSchema).min(2),
      count: z.number().int().min(1),
    })
    .strict(),
  z.object({ kind: z.literal('settlements'), atLeast: z.number().int().min(1) }).strict(),
  /** Hold this percent of the settlements held when the ambition was first seen. */
  z.object({ kind: z.literal('settlementsPct'), pct: z.number().int().min(101) }).strict(),
  z
    .object({
      kind: z.literal('cityTier'),
      tier: z.number().int().min(2).max(6),
      count: z.number().int().min(1),
    })
    .strict(),
  z.object({ kind: z.literal('treasury'), atLeast: z.number().int().min(1) }).strict(),
  /** Income per turn at this percent of the income when the ambition was first seen. */
  z.object({ kind: z.literal('incomePct'), pct: z.number().int().min(101) }).strict(),
  z.object({ kind: z.literal('alliances'), count: z.number().int().min(1) }).strict(),
  z.object({ kind: z.literal('vassals'), count: z.number().int().min(1) }).strict(),
  z.object({ kind: z.literal('ships'), count: z.number().int().min(1) }).strict(),
  z
    .object({
      kind: z.literal('building'),
      chain: IdSchema,
      level: z.number().int().min(1).max(6),
      count: z.number().int().min(1),
    })
    .strict(),
  z.object({ kind: z.literal('standing'), atLeast: z.number().int().min(-100).max(100) }).strict(),
  /** Phase 18d: hold this many undamaged holy sites of the crown's faith. */
  z.object({ kind: z.literal('holySites'), count: z.number().int().min(1) }).strict(),
  /** Phase 18d: this percent of the people hold other faiths under the crown's protection. */
  z.object({ kind: z.literal('protected'), pct: z.number().int().min(1).max(100) }).strict(),
  z.object({ kind: z.literal('tech'), tech: IdSchema }).strict(),
  /** Hold this percent of all settlements of the realm's own culture group. */
  z.object({ kind: z.literal('cultureLands'), pct: z.number().int().min(1).max(100) }).strict(),
]);
export type AmbitionNeed = z.infer<typeof AmbitionNeedSchema>;

export const AMBITION_ERAS = ['early', 'middle', 'late'] as const;
export const AmbitionSchema = z
  .object({
    id: IdSchema,
    /** The realms it belongs to; absent: a generic ambition. */
    factions: z.array(IdSchema).min(1).optional(),
    /** Generic only: which realms it fits. */
    eligible: z.enum(['any', 'coastal', 'authority', 'every']).optional(),
    era: z.enum(AMBITION_ERAS),
    title: z.string().min(1),
    text: z.string().min(1),
    steps: z
      .array(
        z.object({ title: z.string().min(1), needs: z.array(AmbitionNeedSchema).min(1) }).strict(),
      )
      .min(1)
      .max(4),
    reward: z
      .object({
        /** Coin worth this many turns of the realm's income (so it suits small and large). */
        incomeTurns: z.number().int().min(1).max(10).optional(),
        reputation: z.number().int().min(0).max(30).optional(),
        standing: z.number().int().min(0).max(30).optional(),
        /** A lasting bonus in every town of the realm, like a technology's. */
        bonus: z.array(EffectSchema).max(2).optional(),
      })
      .strict(),
    provenance: ProvenanceSchema,
  })
  .strict();
export type Ambition = z.infer<typeof AmbitionSchema>;
export const AmbitionFileSchema = z.array(AmbitionSchema);

/**
 * Phase 15a: era crises (Build Prompt v3, Pillar F item 2). A crisis wraps a world event: it is
 * announced years ahead to the realms of a region, each realm chooses how to prepare, then the
 * event breaks out with effects that depend on the preparation, rages for some years and leaves
 * an aftermath. Owner decision: historically brutal, scaled by difficulty.
 */
export const CRISIS_KINDS = ['horde', 'plague', 'cold'] as const;
export const CRISIS_EFFECTS = [
  'none',
  'fortify',
  'submit',
  'quarantine',
  'care',
  'granaries',
] as const;
export const CrisisSchema = z
  .object({
    id: IdSchema,
    kind: z.enum(CRISIS_KINDS),
    /** The world event this crisis brings about (it no longer fires by itself). */
    worldEvent: IdSchema,
    title: z.string().min(1),
    /** The warning, written for the realms in its path. */
    warning: z.string().min(1),
    aftermath: z.string().min(1),
    /** Window and chance for the warning (the outbreak follows `warningYears` later). */
    yearFrom: z.number().int().min(1000).max(1500),
    yearTo: z.number().int().min(1000).max(1500),
    chancePerYearBp: z.number().int().min(1).max(10000),
    warningYears: z.number().int().min(1).max(10),
    ragingYears: z.number().int().min(1).max(30),
    aftermathYears: z.number().int().min(0).max(40),
    /** The realms threatened: those holding a settlement in this box. */
    region: z
      .object({
        minLon: z.number(),
        maxLon: z.number(),
        minLat: z.number(),
        maxLat: z.number(),
      })
      .strict(),
    choices: z
      .array(
        z
          .object({
            id: IdSchema,
            role: z.enum(['threatened']),
            effect: z.enum(CRISIS_EFFECTS),
            title: z.string().min(1),
            text: z.string().min(1),
            /** Cost: turns of the realm's income (0 = free). */
            costIncomeTurns: z.number().int().min(0).max(10),
            /** How much a computer realm likes this choice. */
            ai: z.number().int().min(0).max(100),
          })
          .strict(),
      )
      .min(2),
    /** Horde: units the new power gains each year while the crisis rages. */
    reinforce: z.array(IdSchema).optional(),
    /** Plague: losses per year in a stricken town, percent, before preparation and difficulty. */
    plagueLossPct: z.number().int().min(1).max(60).optional(),
    /** A bonus for the threatened realms that prepared with `granaries` while it rages, or for all after it (aftermath). */
    preparedBonus: z.array(EffectSchema).max(2).optional(),
    aftermathBonus: z.array(EffectSchema).max(2).optional(),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((c) => c.yearFrom <= c.yearTo, { message: 'yearFrom must not exceed yearTo' });
export type Crisis = z.infer<typeof CrisisSchema>;
export const CrisisFileSchema = z.array(CrisisSchema);

/** Phase 19: the regions of the monuments, with how many each has (the build fails if one is off). */
export const MONUMENT_REGIONS = {
  oceania: 6,
  americas: 11,
  sub_saharan_africa: 12,
  north_africa: 9,
  middle_east: 14,
  central_asia: 8,
  south_asia: 22,
  southeast_asia: 11,
  east_asia: 26,
  europe: 31,
} as const;
export type MonumentRegion = keyof typeof MONUMENT_REGIONS;
export const MONUMENT_KINDS = [
  'worship',
  'fortress',
  'learning',
  'palace',
  'art',
  'city',
  'tomb',
  'water',
  'ruin',
  'tower',
  'health',
  'market',
  'bridge',
  'theatre',
] as const;
export type MonumentRank = 'local' | 'regional' | 'realm';

/** Phase 19: a great building of history that one town can raise, or already has. */
export const MonumentSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    localName: LocalNameSchema.nullable(),
    settlement: IdSchema,
    region: z.enum([
      'oceania',
      'americas',
      'sub_saharan_africa',
      'north_africa',
      'middle_east',
      'central_asia',
      'south_asia',
      'southeast_asia',
      'east_asia',
      'europe',
    ] satisfies MonumentRegion[]),
    /** How far it is felt: its town, the towns around, the whole realm. */
    rank: z.enum(['local', 'regional', 'realm']),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    /** From the real site to the town, kilometres. */
    km: z.number().int().min(0).max(120),
    /** Stood in 1000: its first stage is there at the start. */
    standing: z.boolean(),
    /** Years (negative: BCE); null when unknown. */
    begun: z.number().int().nullable(),
    finished: z.number().int().nullable(),
    datesApprox: z.boolean(),
    /** Who had it built; null when unknown. */
    builder: z.string().min(1).nullable(),
    kind: z.enum(MONUMENT_KINDS),
    /** Faiths it fits; none: anyone may raise it. */
    faiths: z.array(IdSchema),
    effects: z
      .object({
        main: z.enum(MONUMENT_EFFECT_KINDS),
        minor: z.enum(MONUMENT_EFFECT_KINDS).nullable(),
      })
      .strict(),
    /** Why the effect fits its history. */
    why: z.string().min(10).max(140),
    history: z.string().min(40).max(320),
    /** The realm landmark that was the same building (it is no longer offered). */
    replaces: IdSchema.optional(),
    requiresTech: IdSchema.optional(),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((m) => m.standing || m.begun !== null || m.finished !== null, {
    message: 'a monument not standing in 1000 needs a year',
  });
export type Monument = z.infer<typeof MonumentSchema>;
export const MonumentFileSchema = z.array(MonumentSchema);

/**
 * Names written on the map: seas, rivers, ranges, deserts and regions (display only; the sim never
 * reads them). `line` runs west to east (the short way round) and the label follows it.
 */
export const PlaceNameSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(2),
    kind: z.enum([
      'ocean',
      'sea',
      'gulf',
      'strait',
      'lake',
      'river',
      'mountains',
      'desert',
      'region',
    ]),
    /** 1 is shown furthest out, 4 only close in. */
    rank: z.number().int().min(1).max(4),
    /** [lon, lat] points along the feature. */
    line: z
      .array(z.tuple([z.number().min(-180).max(180), z.number().min(-56).max(72)]))
      .min(2)
      .max(6),
    /** A moving river (river_courses.json): follow the course in force instead, where it has one. */
    riverCourse: IdSchema.optional(),
    provenance: ProvenanceSchema,
  })
  .strict();
export type PlaceName = z.infer<typeof PlaceNameSchema>;
export const PlaceNameFileSchema = z.array(PlaceNameSchema);

/** What a realm is called on the map where its full name has no room (display only). */
export const RealmShortNameFileSchema = z.array(
  z.object({ realm: IdSchema, short: z.string().min(2).max(14) }).strict(),
);

/**
 * The iconic religious building of a town, shown on the 3D map as scenery (display only; the sim
 * never reads it).
 */
export const SacredPlaceSchema = z
  .object({
    town: IdSchema,
    name: z.string().min(2),
    /**
     * The first year in which it stood finished, or its first part was in use, and the last; left out
     * if it stood already in 1000, or still in 1500.
     */
    from: z.number().int().min(1).max(1500).optional(),
    until: z.number().int().min(1000).max(1505).optional(),
    /** It outlives its last year in a town that still has one of `faiths`. */
    keep: z.literal(true).optional(),
    /** The heart of the town, elsewhere inside it, out in the country, or on the water's edge. */
    at: z.enum(['centre', 'inside', 'outside', 'shore']),
    side: z.enum(['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']).optional(),
    /** How it is drawn: a text for render3d/src/sacredKits.ts, or `@` and one of sacredHand.ts. */
    building: z.string().min(2).optional(),
    /** The wonder of the game that it is (drawn as that one's model if it has no `building`). */
    monument: IdSchema.optional(),
    /** The wonder on whose ground it stood, or whose model contains it: never shown beside it. */
    before: IdSchema.optional(),
    /**
     * It stands only in a town of these faiths (with `keep`: it outlives its years only there). Only
     * where a building came with a conquest by another great faith.
     */
    faiths: z.array(IdSchema).min(1).optional(),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((p) => p.building !== undefined || p.monument !== undefined, {
    message: 'needs a building or a monument',
  })
  .refine((p) => (p.from ?? 0) <= (p.until ?? 9999), { message: 'ends before it begins' })
  .refine((p) => !p.keep || (p.until !== undefined && p.faiths !== undefined), {
    message: 'keep needs a last year and faiths',
  });
export type SacredPlaceData = z.infer<typeof SacredPlaceSchema>;
export const SacredPlaceFileSchema = z.array(SacredPlaceSchema);
