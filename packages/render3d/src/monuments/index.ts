/** Every monument's 3D model, by its id, at any stage of its life (Phase 19, W10). */
import { underWay, wrecked, type Parts } from './kit.ts';
import { SAMPLE_MODELS, type MonumentModel } from './sample.ts';

export type { MonumentModel };

export const MONUMENT_MODELS: Readonly<Record<string, MonumentModel>> = { ...SAMPLE_MODELS };

/** What the map shows of a town's monument: stages 1 and 2 under way, 3 finished. */
export interface MonumentLook {
  id: string;
  stage: 1 | 2 | 3;
  damaged?: boolean;
}

export function monumentParts(m: MonumentLook): Parts {
  const def = MONUMENT_MODELS[m.id];
  if (!def) return [];
  const parts = def.build();
  if (m.stage < 3) return underWay(parts, def.works, m.stage as 1 | 2);
  return m.damaged ? wrecked(parts, def.works) : parts;
}
