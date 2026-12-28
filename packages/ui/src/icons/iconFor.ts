/**
 * Which glyph each game entity uses (Phase 12a). Pure functions over plain data: every building
 * chain, unit, resource, technology, trait and status maps to a fitting glyph id in glyphs.ts,
 * falling back to the generic lozenge only when nothing fits.
 *
 * The inputs are structural (only the fields read here), so the UI never imports the simulation.
 */
import { GENERIC_GLYPH, GLYPHS } from './glyphs.ts';
import { TRAIT_ICON } from './traitIcons.ts';

const has = (id: string): string | undefined => (GLYPHS[id] ? id : undefined);

// ---------------------------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------------------------

export interface BuildingLike {
  id: string;
  category?: string | undefined;
  requiresReligion?: string | null | undefined;
}

/** Each place-of-worship chain gets its faith's own architecture. */
const WORSHIP_BY_RELIGION: Record<string, string> = {
  latin_christianity: 'wor_spire',
  reformed_church: 'wor_meeting_house',
  eastern_orthodox: 'wor_cupola',
  miaphysite: 'wor_conical',
  church_of_the_east: 'wor_east_church',
  sunni_islam: 'wor_dome_minaret',
  shia_islam: 'wor_dome_twin',
  ibadi_islam: 'wor_plain_mosque',
  judaism: 'wor_synagogue',
  zoroastrianism: 'wor_fire_altar',
  norse_traditional: 'wor_hall_shrine',
  slavic_baltic_traditions: 'wor_oak_sanctuary',
  hinduism: 'wor_shikhara',
  jainism: 'wor_jain',
  buddhism: 'wor_stupa',
  chinese_religion: 'wor_east_hall',
  shinto_buddhist: 'wor_torii',
  tengri_steppe: 'wor_cairn',
  uralic_traditions: 'wor_grove',
  west_african_traditional: 'wor_round_shrine',
  bantu_traditions: 'wor_shrine_enclosure',
  mesoamerican_religion: 'wor_pyramid',
  andean_religion: 'wor_andean_gate',
  north_american_traditions: 'wor_platform_mound',
  polynesian_oceanic: 'wor_marae',
  aboriginal_traditions: 'wor_sacred_rock',
  south_american_lowland_traditions: 'wor_maloca',
};

/** The religion a place-of-worship chain serves, from its id (worship_sunni → sunni_islam…). */
export const WORSHIP_CHAIN_RELIGION: Record<string, string> = {
  worship_latin: 'latin_christianity',
  worship_reformed: 'reformed_church',
  worship_orthodox: 'eastern_orthodox',
  worship_miaphysite: 'miaphysite',
  worship_church_of_the_east: 'church_of_the_east',
  worship_sunni: 'sunni_islam',
  worship_shia: 'shia_islam',
  worship_ibadi: 'ibadi_islam',
  worship_jewish: 'judaism',
  worship_zoroastrian: 'zoroastrianism',
  worship_norse: 'norse_traditional',
  worship_slavic_baltic: 'slavic_baltic_traditions',
  worship_hindu: 'hinduism',
  worship_jain: 'jainism',
  worship_buddhist: 'buddhism',
  worship_chinese: 'chinese_religion',
  worship_shinto_buddhist: 'shinto_buddhist',
  worship_steppe: 'tengri_steppe',
  worship_uralic: 'uralic_traditions',
  worship_west_african: 'west_african_traditional',
  worship_bantu: 'bantu_traditions',
  worship_mesoamerican: 'mesoamerican_religion',
  worship_andean: 'andean_religion',
  worship_north_american: 'north_american_traditions',
  worship_polynesian: 'polynesian_oceanic',
  worship_aboriginal: 'aboriginal_traditions',
  worship_south_american_lowland: 'south_american_lowland_traditions',
};

/** Chains with their own icon: the core chains, cultural buildings and realm landmarks. */
const BUILDING_BY_ID: Record<string, string> = {
  core_government: 'bld_government',
  walls: 'bld_walls',
  farms: 'bld_farms',
  markets: 'bld_markets',
  roads: 'bld_roads',
  ports: 'bld_ports',
  mines: 'bld_mines',
  health: 'bld_health',
  learning: 'bld_learning',
  barracks: 'bld_barracks',
  archery: 'bld_archery',
  stables: 'bld_stables',
  siege_works: 'bld_siege_works',
  elephant_stables: 'bld_elephant_stables',
  // Cultural buildings (one per culture group)
  latin_cathedral_chapter: 'bld_cathedral',
  norse_thing_site: 'bld_assembly',
  slavic_gord_market: 'bld_markets',
  byzantine_imperial_workshop: 'bld_workshop',
  andalusi_qaysariyya: 'bld_bazaar',
  persianate_caravanserai: 'bld_caravanserai',
  steppe_ordu: 'bld_yurt',
  sahelian_market_town: 'bld_markets',
  nile_rock_church: 'bld_rock_church',
  swahili_stone_town: 'bld_stone_town',
  south_asia_temple_tank: 'bld_stepwell',
  east_asia_granary: 'bld_granary',
  southeast_asia_baray: 'bld_reservoir',
  mesoamerica_ballcourt: 'bld_ballcourt',
  andes_terraces: 'bld_terraces',
  oceania_ceremonial_mound: 'wor_platform_mound',
  // Realm landmarks, by what they are
  landmark_england: 'bld_cathedral',
  landmark_france: 'bld_cathedral',
  landmark_hre: 'bld_cathedral',
  landmark_denmark: 'bld_ring_fort',
  landmark_venice: 'bld_shipyard',
  landmark_byzantium: 'bld_workshop',
  landmark_bulgaria: 'wor_cupola',
  landmark_rus: 'wor_cupola',
  landmark_hungary: 'bld_cathedral',
  landmark_georgia: 'wor_conical',
  landmark_leon: 'bld_cathedral',
  landmark_cordoba: 'wor_dome_minaret',
  landmark_fatimids: 'bld_learning',
  landmark_zirids: 'wor_dome_minaret',
  landmark_buyids: 'bld_hospital',
  landmark_ghaznavids: 'bld_minar',
  landmark_karakhanids: 'bld_minar',
  landmark_chola: 'wor_shikhara',
  landmark_chalukyas: 'wor_shikhara',
  landmark_pala: 'wor_stupa',
  landmark_song: 'bld_learning',
  landmark_liao: 'bld_pagoda',
  landmark_goryeo: 'tech_woodblock_printing',
  landmark_japan: 'wor_east_hall',
  landmark_daicoviet: 'bld_learning',
  landmark_khmer: 'bld_temple_mountain',
  landmark_srivijaya: 'wor_stupa',
  landmark_ghana: 'bld_palace',
  landmark_kanem: 'bld_palace',
  landmark_makuria: 'bld_palace',
  landmark_toltec: 'wor_pyramid',
  landmark_chichen: 'wor_pyramid',
  landmark_tiwanaku: 'wor_andean_gate',
  // The Haʻamonga ʻa Maui is a trilithon gateway: the monolithic gateway glyph fits it.
  landmark_tonga: 'wor_andean_gate',
  // Regional buildings (one per culture)
  north_indian_stepwell: 'bld_stepwell',
  dravidian_merchant_guild_hall: 'bld_loggia',
  chinese_examination_hall: 'bld_learning',
  japanese_shoen_estate: 'tech_champa_rice',
  korean_celadon_kiln: 'bld_kiln',
  tibetan_gompa: 'wor_stupa',
  mainland_sea_temple_mountain: 'bld_temple_mountain',
  vietic_dyke_works: 'bld_dyke',
  malay_javanese_entrepot: 'status_trade',
  maya_sacbe: 'bld_roads',
  central_mexican_artisans_quarter: 'bld_workshop',
  north_american_great_house: 'bld_pueblo',
  caribbean_amazonian_dark_earth: 'bld_farms',
  polynesian_marae: 'wor_marae',
  frankish_royal_abbey: 'wor_spire',
  german_pfalz: 'bld_palace',
  italian_merchant_loggia: 'bld_loggia',
  iberian_repopulation_charter: 'agent_diplomat',
  english_burh: 'bld_walls',
  norse_naust: 'bld_shipyard',
  gaelic_bardic_school: 'trait_harp',
  west_slavic_ducal_palatium: 'bld_keep',
  east_slavic_veche_square: 'bld_bell',
  south_slavic_glagolitic_school: 'trait_quill',
  magyar_ispan_castle: 'bld_keep',
  greek_theme_fortress: 'bld_keep',
  caucasian_monastic_academy: 'bld_learning',
  finnic_fur_market: 'res_furs',
  baltic_amber_workshop: 'res_amber',
  brythonic_llys: 'bld_palace',
  kurdish_zozan_pastures: 'bld_tent',
  songhai_river_harbour: 'bld_ports',
  yoruba_bead_workshop: 'bld_workshop',
  andalusi_munya: 'bld_garden',
  berber_agadir: 'bld_agadir',
  arab_bimaristan: 'bld_hospital',
  persian_qanat: 'bld_qanat',
  turko_persian_palace_guard: 'bld_barracks',
  turkic_steppe_seasonal_pastures: 'bld_yurt',
  mongolic_dual_chancellery: 'trait_seal',
  mande_gold_market: 'res_gold',
  central_sudanic_birni_walls: 'bld_walls',
  nubian_saqiya_fields: 'bld_waterwheel',
  ethiopian_amba_stronghold: 'bld_amba',
  swahili_dhow_harbour: 'unit_dhow',
  southern_bantu_hill_enclosure: 'bld_stone_enclosure',
  // Phase 17b-2 (N1): culture flair buildings.
  english_wool_staple: 'res_wool',
  english_shire_court: 'trait_scales',
  frankish_fair_grounds: 'bld_markets',
  frankish_bailliage: 'trait_seal',
  german_hanse_kontor: 'status_trade',
  german_mining_works: 'bld_mines',
  iberian_mesta_pastures: 'res_wool',
  iberian_encomienda_castle: 'bld_keep',
  italian_arsenal_harbour: 'bld_shipyard',
  italian_studium_school: 'bld_learning',
  norse_kaupang: 'bld_markets',
  norse_varde_beacon: 'trait_flame',
  magyar_salt_chamber: 'res_salt',
  magyar_hospes_charter: 'agent_diplomat',
  east_slavic_detinets_fortress: 'bld_ring_fort',
  east_slavic_pogost: 'res_furs',
  south_slavic_mining_works: 'res_silver',
  south_slavic_lavra_church: 'wor_cupola',
  greek_xenon: 'bld_hospital',
  greek_kommerkion: 'stat_coin',
  caucasian_tower_stronghold: 'bld_keep',
  caucasian_marani: 'trait_cup',
  arab_dar_al_tiraz_workshop: 'bld_workshop',
  arab_barid_station: 'bld_roads',
  andalusi_paper_workshop: 'tech_paper',
  andalusi_arsenal_harbour: 'bld_shipyard',
  berber_ribat_fortress: 'bld_walls',
  berber_dar_al_sikka: 'res_gold',
  persian_rasadkhana: 'tech_astrolabe',
  persian_bazaar: 'bld_bazaar',
  nubian_scriptorium_school: 'trait_quill',
  nubian_pottery_kiln: 'bld_kiln',
  turko_persian_madrasa_school: 'bld_learning',
  turko_persian_maydan: 'res_horses',
  chinese_maritime_trade_harbour: 'unit_junk',
  chinese_huimin_pharmacy: 'bld_hospital',
  japanese_kokuga_hall: 'trait_seal',
  japanese_swordsmith_workshop: 'bld_workshop',
  korean_sanseong_fortress: 'bld_keep',
  korean_post_station: 'tech_relay_couriers',
  mongolic_herding_pastures: 'res_horses',
  mongolic_nabo_camp: 'bld_tent',
  mainland_sea_arogyasala_hall: 'bld_hospital',
  mainland_sea_vahnigrha_rest_house: 'bld_caravanserai',
  malay_javanese_subak_terraces: 'bld_terraces',
  malay_javanese_pepper_gardens: 'res_spices',
  vietic_don_dien_fields: 'bld_farms',
  vietic_pagoda_temple: 'bld_pagoda',
  north_indian_weavers_workshop: 'res_cotton',
  north_indian_river_ghat: 'trait_water',
  dravidian_temple_treasury: 'wor_shikhara',
  dravidian_ghatika_school: 'bld_learning',
  mande_numu_smiths_workshop: 'bld_workshop',
  mande_kafu_council_hall: 'bld_assembly',
  central_sudanic_caravan_hall: 'bld_caravanserai',
  central_sudanic_horse_pastures: 'res_horses',
  maya_popol_naj: 'bld_assembly',
  maya_coastal_salt_works: 'res_salt',
  central_mexican_chinampa_dyke: 'bld_farms',
  central_mexican_telpochcalli_school: 'bld_barracks',
  andes_llama_caravan_pastures: 'res_wool',
  andes_qullqa_granary: 'bld_granary',
  // Phase 17c-2: Polynesian culture flair.
  polynesian_canoe_harbour: 'bld_shipyard',
  polynesian_tapa_workshop: 'bld_workshop',
};

const BUILDING_BY_CATEGORY: Record<string, string> = {
  government: 'bld_government',
  defence: 'bld_walls',
  economy: 'bld_markets',
  health: 'bld_health',
  religion: 'wor_spire',
  learning: 'bld_learning',
  military: 'bld_barracks',
};

/** How a building's icon was chosen (for the completeness test and tooling). */
export type BuildingIconSource = 'chain' | 'religion' | 'category' | 'generic';

export function resolveBuildingIcon(def: BuildingLike): { glyph: string; via: BuildingIconSource } {
  const byId = BUILDING_BY_ID[def.id];
  if (byId && has(byId)) return { glyph: byId, via: 'chain' };
  const religion =
    def.requiresReligion ??
    WORSHIP_CHAIN_RELIGION[def.id] ??
    // Phase 18b: each faith's great foundation is named after the faith.
    (def.id.startsWith('foundation_') ? def.id.slice('foundation_'.length) : undefined);
  const rel = religion ? WORSHIP_BY_RELIGION[religion] : undefined;
  if (rel) return { glyph: rel, via: 'religion' };
  const cat = def.category ? BUILDING_BY_CATEGORY[def.category] : undefined;
  if (cat) return { glyph: cat, via: 'category' };
  return { glyph: GENERIC_GLYPH, via: 'generic' };
}

export function iconForBuilding(def: BuildingLike): string {
  return resolveBuildingIcon(def).glyph;
}

/** The glyph for a religion's places of worship (also used for faith badges). */
export function iconForReligion(religionId: string): string {
  return WORSHIP_BY_RELIGION[religionId] ?? 'stat_faith';
}

// ---------------------------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------------------------

export interface UnitLike {
  id?: string | undefined;
  name?: string | undefined;
  tags: readonly string[];
}

const SHIP_KEYWORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/double canoe|double-hulled/, 'unit_double_canoe'],
  [/raft/, 'unit_raft'],
  [/\bjong\b/, 'unit_jong'],
  [/paddle/, 'unit_paddle_ship'],
  [/dromon|great galley|great warship/, 'unit_great_galley'],
  [/nile boat|river boat/, 'unit_river_boat'],
  [/longship|knarr|lodya/, 'unit_longship'],
  [/junk/, 'unit_junk'],
  [/\bcog\b|transport ship|qarib|\btransport\b/, 'unit_cog'],
  [/dhow|mtepe/, 'unit_dhow'],
  [/canoe|piragua|war boat/, 'unit_canoe'],
  [/galley|chelandion|shini|warship|war ship/, 'unit_galley'],
];

const MISSILE_KEYWORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/war-wagon|war wagon/, 'unit_wagon'],
  [/handgun|hand-gun|pishchal/, 'unit_gun'],
  [/fire lance/, 'unit_fire_lance'],
  [/fire-arrow|fire arrow/, 'unit_fire_arrow'],
  [/naphtha|naff/, 'unit_fire'],
  [/crossbow/, 'unit_crossbow'],
  [/sling/, 'unit_sling'],
  [/bola/, 'unit_bola'],
  [/atlatl|spear-thrower|dart/, 'unit_atlatl'],
  [/longbow|long bow|welsh|bamboo bow/, 'unit_longbow'],
  [
    /javelin|kern|almog|psiloi|marine|sea raider|expedition|river warrior|canoe warrior|dhow crew/,
    'unit_javelin',
  ],
];

/**
 * Cultures whose bow was the composite (recurved) bow: the steppe, the Islamic and Persianate
 * lands, Byzantium and the Caucasus, Rus' and China (by the unit id's culture prefix).
 */
const COMPOSITE_BOW_PREFIX =
  /^(aa|pt|st|bc|ea|sc)_|^(kurdish|caucasian|persian|arab|turkic|mongolic|chinese|korean)_/;

const FOOT_KEYWORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/axe|varangian|housecarl|huscarl|galloglass|lucht tighe/, 'unit_axe'],
  [/halberd|polearm|\bbill/, 'unit_halberd'],
  [/menavl|long spear|\bpike/, 'unit_pike'],
  [/flail/, 'unit_flail'],
  [/obsidian/, 'unit_obsidian_club'],
  [/club|macana|\btoa\b/, 'unit_club'],
  [/mace/, 'unit_mace'],
  [/horse-cutting|two-hand|great sword|greatsword/, 'unit_two_hand_sword'],
  [/sword-and-shield|sword and shield/, 'unit_sword_shield'],
  [/sword|khadga|saber|sabre|macuahuitl/, 'unit_sword'],
];

function firstMatch(
  text: string,
  table: ReadonlyArray<readonly [RegExp, string]>,
): string | undefined {
  for (const [re, glyph] of table) if (re.test(text)) return glyph;
  return undefined;
}

/**
 * The glyph for a unit, from its tags and (where it helps) its name and id (Phase 17a, M1: a
 * drawing for each kind of troop — bow, weapon, mount and ship type — not only for each arm).
 */
export function iconForUnit(def: UnitLike): string {
  const tag = (x: string) => def.tags.includes(x);
  const id = (def.id ?? '').toLowerCase();
  const text = `${def.name ?? ''} ${id}`.toLowerCase();
  if (tag('naval')) return firstMatch(text, SHIP_KEYWORDS) ?? 'unit_galley';
  if (tag('bodyguard')) return tag('cavalry') ? 'unit_guard_horse' : 'unit_guard_foot';
  if (tag('peasant')) return 'unit_peasant';
  if (tag('elephant')) return tag('missile') ? 'unit_elephant_archer' : 'unit_elephant';
  if (tag('camel')) {
    if (tag('missile') || /archer/.test(text)) return 'unit_camel_archer';
    if (/lance/.test(text)) return 'unit_camel_lancer';
    return 'unit_camel';
  }
  if (tag('siege')) {
    if (/ram\b|ram and/.test(text)) return 'unit_ram';
    if (/trebuchet|manjan|mangonel|stone-thrower/.test(text)) return 'unit_trebuchet';
    return 'unit_siege';
  }
  if (tag('cavalry')) {
    if (tag('missile')) {
      if (/javelin|jinete|zan[aā]ta/.test(text)) return 'unit_javelin_cav';
      return tag('heavy') || /armoured|heavy/.test(text)
        ? 'unit_heavy_horse_archer'
        : 'unit_horse_archer';
    }
    if (tag('light')) return /lance|spear/.test(text) ? 'unit_lancer' : 'unit_light_cav';
    if (tag('heavy') || tag('elite')) return 'unit_heavy_cav';
    return 'unit_lancer';
  }
  if (tag('missile')) {
    const m = firstMatch(text, MISSILE_KEYWORDS);
    if (m) return m;
    return COMPOSITE_BOW_PREFIX.test(id) || /khur[aā]s[aā]n|toxot|turk/.test(text)
      ? 'unit_composite_bow'
      : 'unit_archer';
  }
  const foot = firstMatch(text, FOOT_KEYWORDS);
  if (foot) return foot;
  if (tag('spear')) return tag('levy') ? 'unit_levy' : 'unit_spear';
  if (tag('levy')) return 'unit_levy';
  // Armoured or picked foot without a named weapon: sword and shield; others the plain sword.
  if (tag('heavy') || tag('elite')) return 'unit_sword_shield';
  if (tag('infantry')) return 'unit_sword';
  return GENERIC_GLYPH;
}

// ---------------------------------------------------------------------------------------------
// Resources and technologies: each its own
// ---------------------------------------------------------------------------------------------

export function iconForResource(id: string): string {
  return has(`res_${id}`) ?? GENERIC_GLYPH;
}

export function iconForTech(def: { id: string } | string): string {
  const id = typeof def === 'string' ? def : def.id;
  return has(`tech_${id}`) ?? GENERIC_GLYPH;
}

// ---------------------------------------------------------------------------------------------
// Traits and retinue: by theme
// ---------------------------------------------------------------------------------------------

export interface TraitLike {
  id: string;
  category?: string | undefined;
  /** Retinue members have a slot kind instead of a category. */
  slotKind?: string | undefined;
  name?: string | undefined;
  levels?: ReadonlyArray<{ label: string; effects: Readonly<Record<string, number | undefined>> }>;
  effects?: Readonly<Record<string, number | undefined>> | undefined;
}

/** Retinue members, each by role. */
const RETINUE: Record<string, string> = {
  scribe: 'trait_quill',
  chancellor: 'trait_seal',
  physician: 'bld_hospital',
  astrologer: 'tech_astrolabe',
  spiritual_adviser: 'stat_faith',
  veteran_sergeant: 'status_garrison',
  standard_bearer: 'trait_banner',
  master_of_engines: 'unit_siege',
  master_of_horse: 'res_horses',
  sea_pilot: 'tech_magnetic_compass',
  court_poet: 'trait_harp',
  seasoned_envoy: 'agent_diplomat',
  tax_clerk: 'tech_double_entry',
  master_builder: 'trait_trowel',
  bodyguard: 'trait_shield',
};

/** A word pattern: each alternative must start at a word boundary (a prefix match). */
const w = (...alts: string[]): RegExp => new RegExp(`(?:^|[^\\p{L}])(?:${alts.join('|')})`, 'u');

/**
 * Themes found in a trait's labels (then its id), most specific first. The first match wins, so
 * the order matters: "Builder of Temples" is a builder before it is a temple.
 */
const TRAIT_KEYWORDS: ReadonlyArray<readonly [RegExp, string]> = [
  // temperament, vice and virtue
  [w('tongue-tied'), 'trait_speech'],
  [w('coward', 'timid', 'shaken'), 'trait_broken_sword'],
  [w('cruel', 'harsh', 'terror'), 'trait_chain'],
  [w('calligraph', 'brush', 'ink\\b', 'tea\\b', 'connoisseur'), 'trait_brush'],
  [w('corrupt', 'grasping', 'miserly'), 'trait_chest'],
  [
    w(
      'incorruptible',
      'honest',
      'just judge',
      'fair-minded',
      'qadi',
      'laws?\\b',
      'brehon',
      'feuds?\\b',
      'arbiter',
      'magistrate',
      'sharia',
    ),
    'trait_scales',
  ],
  [
    w(
      'merchant',
      'trade',
      'trader',
      'caravans?',
      'silk road',
      'harbour',
      'ports?\\b',
      'emporium',
      'monsoon',
      'llamas',
    ),
    'status_trade',
  ],
  [w('ambitious'), 'trait_ladder'],
  [w('suspicious', 'shrewd'), 'trait_eye'],
  [w('melanchol'), 'trait_cloud'],
  [w('content\\b', 'sky\\b', 'heaven', 'sun\\b', 'solar'), 'trait_sun'],
  [w('elder'), 'trait_hourglass'],
  [w('devoted parent'), 'stat_people'],
  [w('zeal', 'eternal fire'), 'trait_flame'],
  [w('wine', 'drunk'), 'trait_cup'],
  [w('temperate'), 'trait_jug'],
  [w('glutton', 'feasts?\\b'), 'trait_feast'],
  [w('spendthrift', 'free-handed', 'generous', 'ring-giver', 'open-handed'), 'trait_gift'],
  [w('cattle', 'herds?\\b'), 'trait_cattle'],
  [
    w('merciful', 'clement', 'tolerant', 'trusting', 'friend of the poor', 'all faiths'),
    'trait_hand',
  ],
  [w('frail', 'sickly'), 'trait_candle'],
  [w('robust'), 'trait_heart'],
  [w('scarred'), 'status_attrition'],
  [w('veteran', 'seasoned', 'old campaigner'), 'status_garrison'],
  [w('reckless', 'bold\\b', 'tourney', 'lists\\b'), 'trait_charge'],
  [w('tactician', 'strategist', 'strategos'), 'unit_sword'],
  // arms
  [w('elephant'), 'unit_elephant'],
  [w('siege', 'sapper', 'engines?\\b'), 'unit_siege'],
  [w('wagons?\\b'), 'unit_wagon'],
  [w('bow', 'archer', 'archery', 'arrow', 'feigned flight'), 'unit_archer'],
  [
    w(
      'sea(?!son)',
      'fleet',
      'admiral',
      'galley',
      'canoes?\\b',
      'waves?\\b',
      'wave-',
      'straits?\\b',
      'steersman',
      'voyag',
      'wayfinder',
      'navigat',
      'leiðangr',
    ),
    'unit_cog',
  ],
  [
    w(
      'horses?\\b',
      'saddle',
      'rider',
      'cavalier',
      'cavalry',
      'knight',
      'lancer',
      'lance\\b',
      'horseman',
      'horsemen',
    ),
    'res_horses',
  ],
  [
    w('guards?\\b', 'ghulams?\\b', 'druzhina', 'line\\b', 'shield', 'defender', 'unyielding'),
    'trait_shield',
  ],
  // roads, lands and works
  [w('pilgrim', 'ḥajj', 'hajj', 'saint james', 'compostela', 'taken the cross'), 'trait_pilgrim'],
  [w('tented', 'moving court', 'on the move'), 'bld_tent'],
  [w('pastures?\\b', 'migrations?\\b', 'seasonal camps?', 'four seasons'), 'bld_yurt'],
  [w('winter'), 'status_winter'],
  [w('roads?\\b', 'itinerant', 'progress', 'trails?\\b', 'traveller'), 'bld_roads'],
  [w('sutra copying'), 'trait_quill'],
  [w('sutra blocks'), 'tech_woodblock_printing'],
  [
    w('waters?\\b', 'reservoirs?\\b', 'baray', 'dykes?\\b', 'river', 'delta', 'raised fields?'),
    'trait_water',
  ],
  [
    w('build', 'mason', 'raiser of', 'organiser of labour', 'mounds?\\b', 'endower'),
    'trait_trowel',
  ],
  [w('charters?\\b', 'fueros?\\b', 'towns?\\b', 'repopulat', 'resettler'), 'agent_diplomat'],
  [w('treat', 'embass', 'envoy', 'bakt\\b', 'neighbour'), 'agent_diplomat'],
  [
    w(
      'frontier',
      'march\\b',
      'marches',
      'border',
      'warden',
      'passes',
      'steppe',
      'walls?\\b',
      'fortress',
      'stronghold',
      'gords?\\b',
      'hillforts?\\b',
      'castellan',
      'danevirke',
    ),
    'trait_tower',
  ],
  [w('mountains?\\b', 'highland', 'heights', 'plateau', 'huacas?\\b', 'upland'), 'trait_mountain'],
  [w('tax', 'tribute', 'ledgers?\\b', 'treasury', 'dīwān', 'registers'), 'tech_double_entry'],
  [w('gold'), 'res_gold'],
  [w('silver', 'mines?\\b'), 'bld_mines'],
  [w('furs?\\b', 'pelts'), 'res_furs'],
  [w('fields?\\b', 'gardens?\\b', 'granar', 'nile'), 'bld_farms'],
  [w('artisans?\\b', 'crafts', 'bead', 'brass'), 'bld_workshop'],
  [
    w(
      'vassals?\\b',
      'homage',
      'barons?\\b',
      'iqṭāʿ',
      'iqta',
      'assignee',
      'county',
      'counties',
      'ispán',
      'theme\\b',
      'shires?\\b',
      'reeve',
      'sheriff',
    ),
    'status_vassal',
  ],
  // letters and learning
  [
    w(
      'griots?\\b',
      'skald',
      'bards?\\b',
      'bardic',
      'songs?\\b',
      'singer',
      'runes?\\b',
      'areíto',
      'waka',
      'kakawin',
    ),
    'trait_harp',
  ],
  [
    w(
      'poets?\\b',
      'verse',
      'letters',
      'rhetor',
      'encomium',
      'scribes?\\b',
      'proclamation',
      'writer',
      'slavonic',
      'adab',
      'refinement',
    ),
    'trait_quill',
  ],
  [w('calendar', 'sacred count'), 'tech_astrolabe'],
  [w('feathered serpent', 'priest'), 'stat_faith'],
  // rank and rule
  [
    w(
      'crown',
      'kings?\\b',
      'emperor',
      'imperator',
      'tsar',
      'sultan',
      'khan\\b',
      'ilig',
      'caliph',
      'umayyad',
      'maharaja',
      'monarch',
      'chakravartin',
      'purple',
      'majesty',
      'dignity',
      'grand prince',
      'mai\\b',
      'tunka',
      'sovereign',
      'shahanshah',
      'commander of commanders',
      'rajakesari',
      'lion among',
      'apostolic',
      'anointed',
      'ruler of the',
    ),
    'trait_crown',
  ],
  [
    w(
      'two customs',
      'two peoples',
      'vizier',
      'chamberlain',
      'hajib',
      'logothete',
      'chancell',
      'steward',
      'doge',
      'official',
      'minister',
      'secretar',
      'restorer',
      'unifier',
      'gatherer of lands',
      'domain',
    ),
    'trait_seal',
  ],
  [
    w('genealog', 'lineage', 'ancestors?\\b', 'groves?\\b', 'blood\\b', 'house\\b', 'old family'),
    'trait_tree',
  ],
  [
    w(
      'scholar',
      'learned',
      'well-read',
      'codex',
      'codices',
      'painted books',
      'examination',
      'graduate',
      'universit',
      'educated',
      'philosoph',
      'madrasa',
      'histories',
    ),
    'bld_learning',
  ],
  [w('order\\b'), 'stat_order'],
  // faith
  [
    w(
      'pious',
      'devout',
      'saint',
      'faith',
      'church',
      'temple',
      'monk',
      'monaster',
      'abbey',
      'mosque',
      'pagoda',
      'sangha',
      'dharma',
      'dhamma',
      'icons?\\b',
      'bishop',
      'imam',
      'missionar',
      'ifá',
      'zem',
      'spirit',
      'baptis',
      'apostle',
      'holy',
      'vajrayana',
      'ribāṭ',
      'cenote',
      'worldly',
    ),
    'stat_faith',
  ],
  // speech and standing
  [
    w(
      'eloquent',
      'well-spoken',
      'speaker',
      'orator',
      'courtier',
      'ceremon',
      'counsel',
      'council',
      'witan',
      'assembly',
      'assemblies',
      'veche',
      'mediator',
      'peacemaker',
      'titleholder',
    ),
    'trait_speech',
  ],
  [w('hunt', 'forest'), 'trait_horn'],
  // war in general, then fame
  [
    w(
      'war\\b',
      'wars\\b',
      'warrior',
      'captain',
      'commander',
      'general',
      'campaign',
      'raid',
      'conqueror',
      'victor',
      'captive',
      'captor',
      'fighter',
      'officer',
      'ordo\\b',
      'hundreds',
      'tümen',
      'oath',
    ),
    'unit_sword',
  ],
  [
    w('hero', 'renown', 'famed', 'fame\\b', 'mana\\b', 'praised', 'remembered', 'glory'),
    'trait_star',
  ],
];

const BY_EFFECT: Record<string, string> = {
  command: 'unit_sword',
  morale: 'trait_banner',
  administration: 'trait_seal',
  governorIncomeBp: 'status_income',
  governorOrderBp: 'stat_order',
  piety: 'stat_faith',
  influence: 'trait_speech',
  renown: 'trait_star',
  lifespan: 'trait_heart',
};

const BY_CATEGORY: Record<string, string> = {
  military: 'unit_sword',
  governance: 'trait_seal',
  faith: 'stat_faith',
  personal: 'trait_speech',
  health: 'trait_heart',
  household: 'trait_feast',
  counsel: 'trait_speech',
};

export type TraitIconSource = 'own' | 'retinue' | 'keyword' | 'effects' | 'category' | 'generic';

export function resolveTraitIcon(def: TraitLike): { glyph: string; via: TraitIconSource } {
  // A trait's own drawing first (traitIcons.ts); the rules below serve traits not listed there.
  const own = has(TRAIT_ICON[def.id] ?? '');
  if (own) return { glyph: own, via: 'own' };
  const ret = RETINUE[def.id];
  if (ret) return { glyph: ret, via: 'retinue' };
  const labels = [def.name ?? '', ...(def.levels ?? []).map((l) => l.label)]
    .join(' | ')
    .toLowerCase();
  const kw =
    firstMatch(labels, TRAIT_KEYWORDS) ?? firstMatch(def.id.replace(/_/g, ' '), TRAIT_KEYWORDS);
  if (kw) return { glyph: kw, via: 'keyword' };
  // Otherwise the effect that moves the most (summed over levels), ties broken by the list order.
  const totals: Record<string, number> = {};
  const add = (e: Readonly<Record<string, number | undefined>>) => {
    for (const key of Object.keys(BY_EFFECT)) {
      const v = e[key];
      if (v !== undefined)
        totals[key] = (totals[key] ?? 0) + Math.abs(key.endsWith('Bp') ? v / 200 : v);
    }
  };
  for (const l of def.levels ?? []) add(l.effects);
  if (def.effects) add(def.effects);
  let best: string | undefined;
  for (const key of Object.keys(BY_EFFECT)) {
    if ((totals[key] ?? 0) > (best ? (totals[best] ?? 0) : 0)) best = key;
  }
  if (best) return { glyph: BY_EFFECT[best]!, via: 'effects' };
  const cat = BY_CATEGORY[def.category ?? def.slotKind ?? ''];
  if (cat) return { glyph: cat, via: 'category' };
  return { glyph: GENERIC_GLYPH, via: 'generic' };
}

export function iconForTrait(def: TraitLike): string {
  return resolveTraitIcon(def).glyph;
}

// ---------------------------------------------------------------------------------------------
// Agents, statuses and stat glyphs
// ---------------------------------------------------------------------------------------------

export function iconForAgent(kind: string): string {
  return has(`agent_${kind}`) ?? GENERIC_GLYPH;
}

const STATUS: Record<string, string> = {
  order: 'stat_order',
  public_order: 'stat_order',
  publicorder: 'stat_order',
  unrest: 'status_unrest',
  revolt: 'status_unrest',
  rebellion: 'status_unrest',
  plague: 'status_plague',
  disease: 'status_plague',
  epidemic: 'status_plague',
  famine: 'status_famine',
  hunger: 'status_famine',
  siege: 'status_siege',
  besieged: 'status_siege',
  blockade: 'status_blockade',
  blockaded: 'status_blockade',
  war: 'status_war',
  peace: 'status_peace',
  truce: 'status_peace',
  alliance: 'status_alliance',
  allied: 'status_alliance',
  vassal: 'status_vassal',
  tributary: 'status_vassal',
  trade: 'status_trade',
  trade_agreement: 'status_trade',
  income: 'status_income',
  coin: 'stat_coin',
  treasury: 'stat_coin',
  money: 'stat_coin',
  food: 'stat_food',
  population: 'stat_people',
  people: 'stat_people',
  faith: 'stat_faith',
  religion: 'stat_faith',
  piety: 'stat_faith',
  garrison: 'status_garrison',
  movement: 'status_movement',
  moves: 'status_movement',
  attrition: 'status_attrition',
  winter: 'status_winter',
  snow: 'status_winter',
};

/** The common statuses, by key (case, spaces and hyphens ignored). */
export function iconForStatus(key: string): string {
  const k = key
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  return STATUS[k] ?? STATUS[k.replace(/_/g, '')] ?? GENERIC_GLYPH;
}

/** The five stat glyphs. */
export const STAT_GLYPHS = {
  coin: 'stat_coin',
  people: 'stat_people',
  order: 'stat_order',
  food: 'stat_food',
  faith: 'stat_faith',
} as const;

/** All status keys the mapping knows (for docs and tests). */
export const STATUS_KEYS: readonly string[] = Object.keys(STATUS);
