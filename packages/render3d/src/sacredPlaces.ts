/**
 * The iconic religious building of every town that has one (display only: scenery, without any effect
 * in the game). What stood where and when is told in data/presentation/sacred_places.json, checked by
 * `SacredPlaceSchema` (npm run validate-data); every entry says how far its years were checked.
 * Before its first year a town shows its earlier entry, or else the ordinary house of worship.
 */
import places from '../../../data/presentation/sacred_places.json';

/** As `SacredPlaceSchema` (sim/src/data/schemas.ts), but for what only the data's readers need. */
export interface SacredPlace {
  town: string;
  name: string;
  from?: number;
  until?: number;
  keep?: boolean;
  at: 'centre' | 'inside' | 'outside' | 'shore';
  side?: 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';
  building?: string;
  monument?: string;
  before?: string;
  faiths?: readonly string[];
}

export const SACRED_PLACES = places as readonly SacredPlace[];
