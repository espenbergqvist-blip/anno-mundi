/** Every monument's picture, by its id (Phase 19, W11): for the tests and the picture sheets. */
import type { MonumentArt } from './card.ts';
import { SAMPLE_ART } from './artSample.ts';
import { OCEANIA_ART } from './artOceania.ts';
import { AMERICAS_ART } from './artAmericas.ts';
import { SUB_SAHARAN_AFRICA_ART } from './artSubSaharanAfrica.ts';
import { NORTH_AFRICA_ART } from './artNorthAfrica.ts';
import { MIDDLE_EAST_ART } from './artMiddleEast.ts';
import { CENTRAL_ASIA_ART } from './artCentralAsia.ts';
import { SOUTH_ASIA_ART } from './artSouthAsia.ts';
import { SOUTHEAST_ASIA_ART } from './artSoutheastAsia.ts';
import { EAST_ASIA1_ART } from './artEastAsia1.ts';
import { EAST_ASIA2_ART } from './artEastAsia2.ts';
import { EUROPE1_ART } from './artEurope1.ts';
import { EUROPE2_ART } from './artEurope2.ts';

export const MONUMENT_ART: Readonly<Record<string, MonumentArt>> = {
  ...SAMPLE_ART,
  ...OCEANIA_ART,
  ...AMERICAS_ART,
  ...SUB_SAHARAN_AFRICA_ART,
  ...NORTH_AFRICA_ART,
  ...MIDDLE_EAST_ART,
  ...CENTRAL_ASIA_ART,
  ...SOUTH_ASIA_ART,
  ...SOUTHEAST_ASIA_ART,
  ...EAST_ASIA1_ART,
  ...EAST_ASIA2_ART,
  ...EUROPE1_ART,
  ...EUROPE2_ART,
};
