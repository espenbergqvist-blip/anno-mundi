/**
 * What a unit looks like on the 3D map (January 2027, display only; `docs/SOLDIERS_ART_GUIDE.md`,
 * section 2): rank and armour from the tags and the armour number it already has, and its weapon,
 * which the tags do not say, from a table of units. Says nothing that the army's own window does not.
 */
export type UnitRank = 'levy' | 'regular' | 'elite';
export type UnitWear = 'none' | 'half' | 'full';
export type UnitWeapon =
  | 'spear'
  | 'lance'
  | 'sword'
  | 'bow'
  | 'crossbow'
  | 'handgun'
  | 'fireLance'
  | 'firePot'
  | 'javelin'
  | 'spearThrower'
  | 'sling'
  | 'bolas'
  | 'pike'
  | 'staff'
  | 'greatAxe'
  | 'axe'
  | 'mace'
  | 'flail'
  | 'club'
  | 'edgedClub'
  | 'broadSpear'
  | 'tool';
export interface UnitLook {
  rank: UnitRank;
  wear: UnitWear;
  weapon: UnitWeapon;
}

/** Weapons that the tags do not tell, by unit. */
export const WEAPON_UNITS: Readonly<Partial<Record<UnitWeapon, readonly string[]>>> = {
  crossbow: [
    'ea_crossbowmen',
    'mongolic_southern_crossbowmen',
    'iberian_ballesteros_crossbowmen',
    'norse_kalmar_crossbowmen',
    'greek_tzangratores',
    'turko_persian_charkh_andaz',
    'lw_crossbowmen',
    'chinese_strong_crossbowmen',
    'vietic_crossbow_militia',
    'italian_communal_crossbowmen',
    'andalusi_crossbowmen',
    'sc_town_crossbowmen',
    'se_crossbowmen',
    'german_burgher_crossbowmen',
  ],
  handgun: [
    'ea_handgunners',
    'korean_hwatong_handgunners',
    'vietic_than_co_handgunners',
    'italian_schioppo_handgunners',
    'lw_handgunners',
    'east_slavic_pishchalniki',
    'magyar_black_army_gunners',
    'west_slavic_war_wagons',
  ],
  fireLance: ['ea_fire_lance_infantry'],
  firePot: ['aa_naffatun', 'pt_naffatun'],
  javelin: [
    'ao_canoe_warriors',
    'an_javelin_men',
    'bc_psiloi',
    'central_sudanic_javelin_horsemen',
    'maya_coastal_canoe_warriors',
    'andalusi_nasrid_javelin_horse',
    'lw_javelin_skirmishers',
    'nh_javelin_men',
    'ng_gaelic_kern',
    'mainland_sea_pony_riders',
    'iberian_almogavers',
    'iberian_jinetes',
    'berber_zanata_horse',
    'persian_gilani_javelinmen',
    'central_sudanic_sorko_river_warriors',
    'sh_javelin_men',
    'sc_javelin_skirmishers',
    'sa_javelin_skirmishers',
    'se_javelin_skirmishers',
    'se_war_boat_marines',
    'sw_javelin_throwers',
    'dravidian_sea_raiders',
    'greek_tzakones',
  ],
  spearThrower: [
    'ao_dart_throwers',
    'maya_itza_dart_shield_warriors',
    'me_dart_throwers',
    'central_mexican_atlatl_warriors',
  ],
  sling: [
    'ao_slingers',
    'an_slingers',
    'an_pukara_slingers',
    'polynesian_sling_warriors',
    'me_slingers',
    'sw_slingers',
  ],
  bolas: ['an_bola_hunters'],
  pike: [
    'bc_menavlatoi',
    'an_long_spear_companies',
    'malay_javanese_tombak_long_spear_levy',
    'german_landsknecht_pikemen',
    'polynesian_long_spearmen',
  ],
  staff: [
    'ea_halberd_infantry',
    'ea_polearm_retainers',
    'german_town_halberdiers',
    'chinese_horse_cutter_infantry',
    'japanese_sohei',
    'english_billmen',
  ],
  greatAxe: [
    'bc_varangian_guard',
    'ng_dane_axe_infantry',
    'ng_housecarls',
    'ng_galloglass',
    'english_huscarls',
  ],
  axe: [
    'an_bronze_axe_warriors',
    'east_slavic_ushkuiniki_axemen',
    'sc_axemen',
    'sw_axe_warriors',
    'pt_daylami_guard',
  ],
  mace: ['south_slavic_boyar_macemen', 'turko_persian_jandar_mace_guard'],
  flail: ['west_slavic_flailmen'],
  spear: [
    'korean_hangmagun',
    'baltic_sambian_warriors',
    'songhai_askia_foot',
    'southern_bantu_household_spears',
  ],
  sword: [
    'swahili_waungwana_swordsmen',
    'mande_court_sword_bearers',
    'nubian_sword_and_shield_men',
  ],
};
const WEAPON_OF = new Map<string, UnitWeapon>(
  Object.entries(WEAPON_UNITS).flatMap(([w, ids]) =>
    ids.map((id) => [id, w as UnitWeapon] as const),
  ),
);
/** What foot soldiers without a word about their weapon carry, where it is not the sword. */
const HAND_ARMS: Readonly<Record<string, UnitWeapon>> = {
  americas_oceania: 'club',
  andes: 'mace',
  mesoamerica: 'edgedClub',
  sahelian: 'broadSpear',
  swahili_southern: 'broadSpear',
  nile_horn: 'broadSpear',
};

/** The look of a unit of these tags and this armour, whose owner belongs to this group of cultures. */
export function unitLook(
  u: { id: string; tags: readonly string[]; armour: number },
  group: string,
): UnitLook {
  const has = (t: string) => u.tags.includes(t);
  const common = has('levy') || has('peasant');
  const mounted = has('cavalry') || has('camel') || has('elephant');
  return {
    rank: has('elite') || has('bodyguard') ? 'elite' : common ? 'levy' : 'regular',
    wear:
      has('heavy') || u.armour >= 8
        ? 'full'
        : common || (has('light') && u.armour < 6)
          ? 'none'
          : 'half',
    weapon:
      WEAPON_OF.get(u.id) ??
      (has('missile')
        ? 'bow'
        : mounted
          ? 'lance'
          : has('peasant')
            ? 'tool'
            : has('spear')
              ? 'spear'
              : (HAND_ARMS[group] ?? 'sword')),
  };
}

/** Years in which some people's dress changes on the map (`starts` in render3d/src/dress*.ts). */
export const DRESS_YEARS: readonly number[] = [
  1000, 1150, 1200, 1250, 1300, 1350, 1370, 1400, 1430, 1460,
];
/** The last of them that has come. */
export const dressYear = (year: number): number =>
  DRESS_YEARS.filter((y) => year >= y).at(-1) ?? DRESS_YEARS[0]!;
