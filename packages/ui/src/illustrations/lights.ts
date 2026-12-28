/**
 * Phase 19 (W13): the hour, the weather and the painted ground of single events. Where two events
 * share a scene this sets them apart; elsewhere it fits the light to the story (a camp by night,
 * a breach in the rain). Display only.
 */
import type { SkyKind } from './settings.ts';
import type { Light } from './sceneKit.ts';

export interface EventLook {
  light?: Light;
  /** A painted ground other than the region's usual one, from the same book tradition. */
  sky?: SkyKind;
}

export const EVENT_LOOK: Readonly<Record<string, EventLook>> = {
  england_danegeld: { light: 'overcast', sky: 'blue_diaper' },
  england_shire_courts: { sky: 'red_diaper' },
  hre_italian_journey: { sky: 'blue_diaper' },
  denmark_england_raid: { light: 'dawn' },
  denmark_churches: { light: 'mist' },
  venice_dalmatia: { sky: 'red_diaper' },
  byz_allelengyon: { light: 'leaves' },
  bulgaria_mountain_forts: { light: 'mist' },
  rus_pecheneg_walls: { light: 'overcast' },
  rus_novgorod: { light: 'snow' },
  hungary_koppany: { light: 'storm' },
  leon_santiago: { light: 'dawn' },
  cordoba_almanzor: { sky: 'gold' },
  fatimid_nile: { sky: 'ochre' },
  buyid_ashura: { light: 'dusk' },
  ghaz_india: { light: 'dusk' },
  ghaz_poets: { light: 'blossom' },
  chola_navy: { light: 'dawn' },
  pala_restoration: { light: 'mist' },
  song_liao_peace: { light: 'snow' },
  liao_south: { light: 'overcast' },
  goryeo_khitan: { light: 'mist' },
  japan_regency: { light: 'blossom' },
  dcv_champa: { light: 'rain' },
  khmer_succession: { light: 'dusk' },
  srivijaya_monks: { light: 'dawn', sky: 'ochre' },
  ghana_muslim_town: { light: 'dusk' },
  tiwanaku_llamas: { light: 'dawn' },
  recurring_lean_harvest: { light: 'rain' },
  recurring_floods: { light: 'rain' },
  region_furs: { light: 'leaves' },
  region_salt_caravans: { light: 'dusk' },
  region_monsoon_ships: { light: 'rain' },
  region_temple_endowment: { light: 'dusk' },
  region_pastures: { sky: 'teal' },
  almoravid_movement: { light: 'dawn' },
  norman_adventurers: { sky: 'red_diaper' },
  first_crusade: { light: 'dusk' },
  rise_of_mongols: { light: 'dawn' },
  mongol_successors: { light: 'dusk' },
  turkic_frontier: { light: 'dusk' },
  seljuk_migration: { light: 'dusk' },
  schism_1054: { light: 'storm' },
  huang_he_1048: { light: 'overcast' },
  huang_he_1128: { light: 'dusk' },
  huang_he_1344: { light: 'rain' },
  huang_he_1391: { light: 'mist' },
};
