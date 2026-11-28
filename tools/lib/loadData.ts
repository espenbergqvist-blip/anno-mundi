import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { z } from 'zod';
import {
  BalanceSchema,
  FactionFileSchema,
  NamedSeasFileSchema,
  RegionOverridesFileSchema,
  SettlementFileSchema,
  SourcesFileSchema,
  type Balance,
  type Faction,
  type Settlement,
} from '@anno/sim';

export const ROOT = join(import.meta.dirname, '..', '..');
export const DATA = join(ROOT, 'data');

export class DataError extends Error {}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    throw new DataError(`${relative(ROOT, path)}: not valid JSON (${(e as Error).message})`);
  }
}

export function parseFile<T extends z.ZodType>(path: string, schema: T): z.infer<T> {
  const result = schema.safeParse(readJson(path));
  if (!result.success) {
    const lines = result.error.issues
      .slice(0, 10)
      .map((i) => `  at ${i.path.join('.') || '(root)'}: ${i.message}`);
    throw new DataError(`${relative(ROOT, path)} failed validation:\n${lines.join('\n')}`);
  }
  return result.data;
}

function jsonFilesIn(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => join(dir, f));
}

export interface GameData {
  settlements: (Settlement & { file: string })[];
  factions: Faction[];
  balance: Balance;
  sources: z.infer<typeof SourcesFileSchema>;
  namedSeas: z.infer<typeof NamedSeasFileSchema>;
  regionOverrides: z.infer<typeof RegionOverridesFileSchema>;
}

export function loadData(): GameData {
  const settlements = jsonFilesIn(join(DATA, 'settlements')).flatMap((f) =>
    parseFile(f, SettlementFileSchema).map((s) => ({ ...s, file: relative(ROOT, f) })),
  );
  const factions = jsonFilesIn(join(DATA, 'factions')).flatMap((f) =>
    parseFile(f, FactionFileSchema),
  );
  return {
    settlements,
    factions,
    balance: parseFile(join(DATA, 'balance.json'), BalanceSchema),
    sources: parseFile(join(DATA, 'sources.json'), SourcesFileSchema),
    namedSeas: parseFile(join(DATA, 'map', 'named_seas.json'), NamedSeasFileSchema),
    regionOverrides: parseFile(
      join(DATA, 'map', 'region_overrides.json'),
      RegionOverridesFileSchema,
    ),
  };
}

export function bal(balance: Balance, key: string): number {
  const e = balance[key];
  if (!e || typeof e.value !== 'number')
    throw new DataError(`balance.json is missing number "${key}"`);
  return e.value;
}
