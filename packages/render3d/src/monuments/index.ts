/** Every monument's 3D model, by its id, at any stage of its life (Phase 19, W10). */
import { aged, underWay, wrecked, type Parts } from './kit.ts';
import { SAMPLE_MODELS, type MonumentModel } from './sample.ts';
import { OCEANIA_MODELS } from './modelsOceania.ts';
import { AMERICAS_MODELS } from './modelsAmericas.ts';
import { SUB_SAHARAN_AFRICA_MODELS } from './modelsSubSaharanAfrica.ts';
import { NORTH_AFRICA_MODELS } from './modelsNorthAfrica.ts';
import { MIDDLE_EAST_MODELS } from './modelsMiddleEast.ts';
import { CENTRAL_ASIA_MODELS } from './modelsCentralAsia.ts';
import { SOUTH_ASIA_MODELS } from './modelsSouthAsia.ts';
import { SOUTHEAST_ASIA_MODELS } from './modelsSoutheastAsia.ts';
import { EAST_ASIA1_MODELS } from './modelsEastAsia1.ts';
import { EAST_ASIA2_MODELS } from './modelsEastAsia2.ts';
import { EUROPE1_MODELS } from './modelsEurope1.ts';
import { EUROPE2_MODELS } from './modelsEurope2.ts';

export type { MonumentModel };

export const MONUMENT_MODELS: Readonly<Record<string, MonumentModel>> = {
  ...SAMPLE_MODELS,
  ...OCEANIA_MODELS,
  ...AMERICAS_MODELS,
  ...SUB_SAHARAN_AFRICA_MODELS,
  ...NORTH_AFRICA_MODELS,
  ...MIDDLE_EAST_MODELS,
  ...CENTRAL_ASIA_MODELS,
  ...SOUTH_ASIA_MODELS,
  ...SOUTHEAST_ASIA_MODELS,
  ...EAST_ASIA1_MODELS,
  ...EAST_ASIA2_MODELS,
  ...EUROPE1_MODELS,
  ...EUROPE2_MODELS,
};

/** What the map shows of a town's monument: stages 1 and 2 under way, 3 finished. */
export interface MonumentLook {
  id: string;
  stage: 1 | 2 | 3;
  damaged?: boolean;
  /** It stood already in 1000 and is not restored yet; `busy` while work is under way. */
  old?: boolean;
  busy?: boolean;
}

const ISLAM: ReadonlySet<string> = new Set(['sunni_islam', 'shia_islam', 'ibadi_islam']);

export function monumentParts(m: MonumentLook, faith = ''): Parts {
  const def = MONUMENT_MODELS[m.id];
  if (!def) return [];
  const parts = (ISLAM.has(faith) && def.asMosque ? def.asMosque : def.build)();
  if (m.stage < 3 && m.old && !m.damaged) return aged(parts, def.works, m.busy === true);
  if (m.stage < 3 && !m.old) return underWay(parts, def.works, m.stage as 1 | 2);
  return m.damaged ? wrecked(parts, def.works) : parts;
}
