import { z } from 'zod';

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

/**
 * Phase 1 settlement record: identity, place, owner and provenance.
 * Economy fields from DATA_SPEC §6 (population, religion shares,
 * buildings, resources, culture) arrive with Phase 2.
 */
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
    tier: z.number().int().min(1).max(5),
    owner1000: z.union([IdSchema, z.literal('independent')]),
    localPolityName: z.string().min(1).nullable(),
    isPort: z.boolean(),
    onRiver: z.boolean(),
    isCapital: z.boolean(),
    greatCity: z.boolean(),
    foundedYear: z.number().int().nullable(),
    provenance: ProvenanceSchema,
    fieldProvenance: z
      .object({
        owner1000: ProvenanceSchema,
        foundedYear: ProvenanceSchema,
        localNames: ProvenanceSchema,
      })
      .catchall(ProvenanceSchema),
  })
  .strict()
  .refine((s) => s.owner1000 !== 'independent' || s.localPolityName !== null, {
    message: 'independent settlements need a localPolityName',
  });
export type Settlement = z.infer<typeof SettlementSchema>;
export const SettlementFileSchema = z.array(SettlementSchema);

/**
 * Phase 1 faction record. Culture, religion, succession and the other
 * DATA_SPEC §3 fields become required in Phase 2 and later.
 */
export const FactionSchema = z
  .object({
    id: IdSchema,
    name: z.string().min(1),
    endonyms: z.array(LocalNameSchema),
    tier: z.enum(['playable', 'ai_major', 'religious_authority']),
    capital: IdSchema,
    color: z.string().regex(/^#[0-9a-f]{6}$/),
    provenance: ProvenanceSchema,
  })
  .strict()
  .refine((f) => f.endonyms.length > 0 || f.provenance.note.includes('[U]'), {
    message: 'a faction without endonyms must explain why with a [U] note',
  });
export type Faction = z.infer<typeof FactionSchema>;
export const FactionFileSchema = z.array(FactionSchema);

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

export const RegionOverrideSchema = z
  .object({
    tile: z.tuple([z.number().int().min(0).max(719), z.number().int().min(0).max(255)]),
    force: z.enum(['land', 'water']),
    why: z.string().min(5),
  })
  .strict();
export const RegionOverridesFileSchema = z.array(RegionOverrideSchema);
