/** Every monument's picture, by its id (Phase 19, W11). */
import type { MonumentArt } from './card.ts';
import { SAMPLE_ART } from './artSample.ts';

export const MONUMENT_ART: Readonly<Record<string, MonumentArt>> = { ...SAMPLE_ART };
