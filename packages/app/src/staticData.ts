/** Static game data bundled into the app (validated at build time by validate-data). */
import {
  BalanceSchema,
  FactionFileSchema,
  MapMetaSchema,
  SettlementFileSchema,
  type Faction,
  type Settlement,
} from '@anno/sim';
import balanceJson from '../../../data/balance.json';
import metaJson from '../../../data/map/tiles.meta.json';

const settlementFiles = import.meta.glob('../../../data/settlements/*.json', {
  eager: true,
  import: 'default',
});
const factionFiles = import.meta.glob('../../../data/factions/*.json', {
  eager: true,
  import: 'default',
});

export const settlements: Settlement[] = Object.keys(settlementFiles)
  .sort()
  .flatMap((k) => SettlementFileSchema.parse(settlementFiles[k]))
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

export const factions: Faction[] = Object.keys(factionFiles)
  .sort()
  .flatMap((k) => FactionFileSchema.parse(factionFiles[k]));

export const factionById = new Map(factions.map((f) => [f.id, f]));
export const settlementById = new Map(settlements.map((s) => [s.id, s]));
export const balance = BalanceSchema.parse(balanceJson);
export const mapMeta = MapMetaSchema.parse(metaJson);

export function balanceNumber(key: string): number {
  const v = balance[key]?.value;
  if (typeof v !== 'number') throw new Error(`balance.json is missing ${key}`);
  return v;
}

export function balanceArray(key: string): number[] {
  const v = balance[key]?.value;
  if (!Array.isArray(v)) throw new Error(`balance.json is missing list ${key}`);
  return v;
}
