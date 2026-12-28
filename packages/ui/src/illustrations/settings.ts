/**
 * The art settings for event pictures (Phase 13a, brief v3 Pillar C item 4): for each region
 * of the world, the painted ground (sky) of its book-painting tradition, its palette, the shape
 * of its buildings, its ships, its trees and how its people dress. Display only.
 *
 * Every choice here is a broad, respectful simplification drawn in code; see
 * docs/HISTORY_NOTES.md "Event pictures" for the reasoning and the [U] items.
 */

/** Scene templates; every event maps to exactly one (data/presentation/event_pictures.json). */
export const EVENT_SCENES = [
  'council',
  'coronation',
  'worship_building',
  'worship',
  'assembly',
  'market',
  'harbour',
  'fleet',
  'army_march',
  'cavalry',
  'fortress',
  'scholars',
  'workshop',
  'famine',
  'plague',
  'river',
  'envoys',
  'caravan',
  'tribute',
  'fields',
  'new_city',
  'winter',
  'new_lands',
  'voyage',
  'divided',
  // Phase 19 (W13): one composition for nearly every event.
  'moot_tree',
  'thing_rock',
  'relic_oath',
  'investiture',
  'seal_document',
  'twin_halls',
  'roofless_palace',
  'savanna_court',
  'mat_house',
  'charter_reading',
  'boundary_stone',
  'great_estate',
  'tutor_garden',
  'church_interior',
  'building_yard',
  'temple_ramp',
  'founding_stone',
  'monastery_hill',
  'temple_tank',
  'mosque_court',
  'monastery_court',
  'monks_arrive',
  'lecture_hall',
  'garden_poet',
  'instruments_table',
  'covered_market',
  'merchant_street',
  'gold_scales',
  'horse_fair',
  'caravan_camp',
  'caravanserai',
  'mat_market',
  'boat_exchange',
  'first_fruits',
  'shore_watch',
  'mountain_pass',
  'ford',
  'muster',
  'jungle_path',
  'gate_departure',
  'hilltop_riders',
  'camp_walls',
  'royal_tents',
  'camp_fire',
  'ships_launch',
  'wall_line',
  'sledges',
  'river_landing',
  'two_hosts',
  'city_welcome',
  'felt_circle',
  'battlement_view',
  'kurultai',
  'wagon_migration',
  'high_pasture',
  'pyramid_stairs',
  'granary_queue',
  'harvest',
  'night_fire',
  'hostel_night',
  'granary_row',
  'terraces',
  'great_ship',
  'strait_patrol',
  'far_shore',
  'canoe_yard',
  'canoe_landing',
  'landfall',
  'storm_shoals',
  'flood_village',
  'dike_breach',
  'dike_cut',
  'dry_channel',
  'flood_plain',
  'refugees_dike',
  'dike_workers',
  'sluice',
  'waterwheel',
  'channels',
  'digging_basin',
] as const;
export type EventScene = (typeof EVENT_SCENES)[number];

export const ART_SETTINGS = [
  'latin',
  'iberia',
  'norse',
  'byzantine',
  'slavic',
  'caucasus',
  'islamic_west',
  'egypt',
  'persia',
  'steppe',
  'sahel',
  'nubia',
  'south_asia',
  'east_asia',
  'korea',
  'japan',
  'vietnam',
  'khmer',
  'malay',
  'mesoamerica',
  'andes',
  'polynesia',
] as const;
export type ArtSetting = (typeof ART_SETTINGS)[number];

export const ART_FAITHS = ['christian', 'islam', 'hindu', 'jain', 'buddhist'] as const;
export type ArtFaith = (typeof ART_FAITHS)[number];

export const SHIP_KINDS = [
  'longship',
  'cog',
  'galley',
  'dhow',
  'indian',
  'junk',
  'jong',
  'caravel',
  'voyaging_canoe',
] as const;
export type ShipKind = (typeof SHIP_KINDS)[number];

/** Optional details that vary a scene. */
export const SCENE_MOTIFS = [
  'mountains',
  'snow',
  'elephants',
  'mounted',
  'camels',
  'herds',
  'banners',
  'palisade',
  'riders',
  'writing',
  'exam',
  'tablet',
  'monastery',
  'obsidian',
  'woodblock',
  'painting',
  'gold',
  'furs',
  'silk',
  'grain',
  'horses',
  'llamas',
  'low',
  'reservoir',
  'coast',
  'mourning',
  'warriors',
  'cenote',
  'empty',
  'rocky',
  'green',
  'churches',
  'khanates',
  'pilgrims',
  'settlers',
  'ships',
] as const;
export type SceneMotif = (typeof SCENE_MOTIFS)[number];

/** One row of data/presentation/event_pictures.json. */
export interface EventPicture {
  event: string;
  scene: EventScene;
  setting: ArtSetting;
  faith?: ArtFaith | undefined;
  ship?: ShipKind | undefined;
  motif?: SceneMotif | undefined;
}

export type SkyKind =
  | 'gold_diaper'
  | 'red_diaper'
  | 'blue_diaper'
  | 'gold'
  | 'lattice'
  | 'lapis'
  | 'ochre'
  | 'red'
  | 'silk'
  | 'silk_gold'
  | 'teal'
  | 'codex'
  | 'night';

export type Arch =
  | 'romanesque'
  | 'wood_north'
  | 'byzantine'
  | 'georgian'
  | 'islamic'
  | 'sahel'
  | 'nubian'
  | 'indic'
  | 'chinese'
  | 'khmer'
  | 'malay'
  | 'meso'
  | 'andes'
  | 'steppe'
  | 'thatch';

export type HeadKind =
  | 'hood'
  | 'cap'
  | 'turban'
  | 'helmet'
  | 'fur'
  | 'conical'
  | 'black_cap'
  | 'eboshi'
  | 'veil'
  | 'wrap'
  | 'feather'
  | 'band'
  | 'hair'
  | 'topknot'
  | 'crown';

export type TreeKind = 'round' | 'cypress' | 'palm' | 'pine' | 'baobab' | 'birch' | 'cactus';

export interface SettingStyle {
  sky: SkyKind;
  /** Frame band colour and the dots on it. */
  band: string;
  dots: string;
  arch: Arch;
  ship: ShipKind;
  tree: TreeKind;
  /** Near ground, far hills, distant mountains, water. */
  earth: string;
  hill: string;
  far: string;
  water: string;
  /** Wall and roof colours of ordinary buildings. */
  wall: string;
  roof: string;
  /** Cloth colours for people; the first two are the "court" colours. */
  cloth: readonly string[];
  skin: readonly string[];
  head: HeadKind;
  /** Head for women in a crowd, where shown. */
  headF: HeadKind;
  soldierHead: HeadKind;
  /** The sacred building drawn when a scene shows worship and no faith is given. */
  faith: ArtFaith | null;
}

const EUROPE_SKIN = ['#f0cfb0', '#e6bd98', '#d9aa86'];
const MED_SKIN = ['#e2b58e', '#d3a07a', '#c08a63'];
const SW_ASIA_SKIN = ['#d6a57a', '#c48f66', '#b07a55'];
const AFRICA_SKIN = ['#8a5a3a', '#6e452c', '#5a3822'];
const S_ASIA_SKIN = ['#b07a52', '#9a6844', '#87583a'];
const E_ASIA_SKIN = ['#efd0aa', '#e4c096', '#d8b088'];
const SE_ASIA_SKIN = ['#c89466', '#b58256', '#a06f48'];
const AMER_SKIN = ['#b98257', '#a87248', '#93613c'];

const REDS = '#a8352b';
const BLUE = '#2f4f9a';
const GREEN = '#3f6b3a';
const OCHRE = '#c08a2a';
const PURPLE = '#6a2f5e';
const WHITE = '#efe6d2';

export const SETTING_STYLE: Record<ArtSetting, SettingStyle> = {
  latin: {
    sky: 'gold_diaper',
    band: REDS,
    dots: '#f1e8d4',
    arch: 'romanesque',
    ship: 'cog',
    tree: 'round',
    earth: '#7d9a4a',
    hill: '#5f7f3e',
    far: '#8aa27a',
    water: '#3d6aa6',
    wall: '#d9ccb0',
    roof: '#a8473a',
    cloth: [REDS, BLUE, GREEN, OCHRE, PURPLE, '#7a5a3a'],
    skin: EUROPE_SKIN,
    head: 'hood',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'christian',
  },
  iberia: {
    sky: 'red_diaper',
    band: '#2f4f9a',
    dots: '#f1e8d4',
    arch: 'romanesque',
    ship: 'cog',
    tree: 'cypress',
    earth: '#a8954e',
    hill: '#8c7a40',
    far: '#b8a77a',
    water: '#3d6aa6',
    wall: '#e0cfa8',
    roof: '#b0573e',
    cloth: [BLUE, REDS, OCHRE, GREEN, '#7a5a3a'],
    skin: MED_SKIN,
    head: 'hood',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'christian',
  },
  norse: {
    sky: 'blue_diaper',
    band: '#7a2a22',
    dots: '#f1e8d4',
    arch: 'wood_north',
    ship: 'longship',
    tree: 'birch',
    earth: '#6d8a4a',
    hill: '#4e6c3c',
    far: '#7e9488',
    water: '#2e557f',
    wall: '#8a5a34',
    roof: '#4f5a3a',
    cloth: ['#8a3a2a', '#2f4f7a', '#5a6a3a', '#a07a3a', '#6a5040'],
    skin: EUROPE_SKIN,
    head: 'hair',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'christian',
  },
  byzantine: {
    sky: 'gold',
    band: '#7a2140',
    dots: '#f1e8d4',
    arch: 'byzantine',
    ship: 'galley',
    tree: 'cypress',
    earth: '#8a9a52',
    hill: '#7a8848',
    far: '#a8a88a',
    water: '#2f5f9a',
    wall: '#e0cdb0',
    roof: '#b0583a',
    cloth: ['#6a2050', REDS, BLUE, GREEN, OCHRE],
    skin: MED_SKIN,
    head: 'hair',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'christian',
  },
  slavic: {
    sky: 'gold',
    band: '#2e5a3a',
    dots: '#f1e8d4',
    arch: 'byzantine',
    ship: 'longship',
    tree: 'birch',
    earth: '#7a9448',
    hill: '#5c7a3c',
    far: '#8a9e80',
    water: '#3a5f8a',
    wall: '#9a6a3e',
    roof: '#5a6a3a',
    cloth: [REDS, '#2e5a3a', BLUE, OCHRE, '#6a4a2a'],
    skin: EUROPE_SKIN,
    head: 'fur',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'christian',
  },
  caucasus: {
    sky: 'gold',
    band: '#8a2a2a',
    dots: '#f1e8d4',
    arch: 'georgian',
    ship: 'galley',
    tree: 'cypress',
    earth: '#86984c',
    hill: '#6a7c42',
    far: '#9aa08a',
    water: '#3a6a8a',
    wall: '#d8c09a',
    roof: '#8a6a4a',
    cloth: [REDS, '#2a4a6a', '#3e6a3a', OCHRE, '#5a2a4a'],
    skin: MED_SKIN,
    head: 'hair',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'christian',
  },
  islamic_west: {
    sky: 'lattice',
    band: REDS,
    dots: '#d6b157',
    arch: 'islamic',
    ship: 'galley',
    tree: 'palm',
    earth: '#b09a5a',
    hill: '#9a8448',
    far: '#c0ae88',
    water: '#2f5f9a',
    wall: '#ecdcb8',
    roof: '#3f7a5a',
    cloth: [WHITE, '#2f5a6a', REDS, OCHRE, '#3f6b3a'],
    skin: SW_ASIA_SKIN,
    head: 'turban',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'islam',
  },
  egypt: {
    sky: 'lattice',
    band: '#2a6a6a',
    dots: '#d6b157',
    arch: 'islamic',
    ship: 'dhow',
    tree: 'palm',
    earth: '#c0a860',
    hill: '#b09a58',
    far: '#d0bf90',
    water: '#2f6a9a',
    wall: '#e8d6b0',
    roof: '#c9b48a',
    cloth: [WHITE, '#2a6a6a', REDS, OCHRE, BLUE],
    skin: SW_ASIA_SKIN,
    head: 'turban',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'islam',
  },
  persia: {
    sky: 'lapis',
    band: '#a8352b',
    dots: '#d6b157',
    arch: 'islamic',
    ship: 'dhow',
    tree: 'cypress',
    earth: '#b0a05a',
    hill: '#c09a6a',
    far: '#c8b08e',
    water: '#2f6a9a',
    wall: '#e2cfa8',
    roof: '#2a7a9a',
    cloth: [REDS, '#2a6a8a', OCHRE, '#5a7a3a', WHITE, PURPLE],
    skin: SW_ASIA_SKIN,
    head: 'turban',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'islam',
  },
  steppe: {
    sky: 'ochre',
    band: '#2e6c70',
    dots: '#f1e8d4',
    arch: 'steppe',
    ship: 'longship',
    tree: 'round',
    earth: '#b8a560',
    hill: '#9a9a5a',
    far: '#b0b08e',
    water: '#3a6a8a',
    wall: '#e6dcc4',
    roof: '#a8352b',
    cloth: ['#2e6c70', REDS, OCHRE, BLUE, '#6a4a2a'],
    skin: E_ASIA_SKIN,
    head: 'conical',
    headF: 'conical',
    soldierHead: 'conical',
    faith: null,
  },
  sahel: {
    sky: 'ochre',
    band: '#a8352b',
    dots: '#1f1b19',
    arch: 'sahel',
    ship: 'dhow',
    tree: 'baobab',
    earth: '#c4a058',
    hill: '#b08048',
    far: '#d0b48a',
    water: '#3a6a8a',
    wall: '#b9814f',
    roof: '#8a6a3a',
    cloth: ['#2a3f6a', WHITE, OCHRE, REDS, '#3f6b3a'],
    skin: AFRICA_SKIN,
    head: 'wrap',
    headF: 'wrap',
    soldierHead: 'wrap',
    faith: 'islam',
  },
  nubia: {
    sky: 'gold',
    band: '#2a4a7a',
    dots: '#f1e8d4',
    arch: 'nubian',
    ship: 'dhow',
    tree: 'palm',
    earth: '#c8ac68',
    hill: '#b4925a',
    far: '#d4be96',
    water: '#2f6a9a',
    wall: '#eee4d0',
    roof: '#c9a878',
    cloth: [WHITE, REDS, '#2a4a7a', OCHRE, '#3f6b3a'],
    skin: AFRICA_SKIN,
    head: 'hair',
    headF: 'veil',
    soldierHead: 'helmet',
    faith: 'christian',
  },
  south_asia: {
    sky: 'red',
    band: '#d4a23a',
    dots: '#f1e8d4',
    arch: 'indic',
    ship: 'indian',
    tree: 'palm',
    earth: '#7a9a4a',
    hill: '#a07a4a',
    far: '#b89a7a',
    water: '#2f6a9a',
    wall: '#d8b88a',
    roof: '#a8573a',
    cloth: [WHITE, OCHRE, '#2a6a5a', REDS, BLUE],
    skin: S_ASIA_SKIN,
    head: 'topknot',
    headF: 'veil',
    soldierHead: 'turban',
    faith: 'hindu',
  },
  east_asia: {
    sky: 'silk',
    band: '#5a4636',
    dots: '#d6b157',
    arch: 'chinese',
    ship: 'junk',
    tree: 'pine',
    earth: '#9aa66a',
    hill: '#6a8a6a',
    far: '#9ab0a0',
    water: '#5a8aa0',
    wall: '#e8dcc0',
    roof: '#3a4a52',
    cloth: [REDS, '#2a5a6a', '#3f6b4a', OCHRE, BLUE, '#5a3a5a'],
    skin: E_ASIA_SKIN,
    head: 'black_cap',
    headF: 'topknot',
    soldierHead: 'helmet',
    faith: 'buddhist',
  },
  korea: {
    sky: 'silk',
    band: '#2a5a6a',
    dots: '#d6b157',
    arch: 'chinese',
    ship: 'junk',
    tree: 'pine',
    earth: '#94a46a',
    hill: '#5f8466',
    far: '#9ab0a6',
    water: '#5a8aa0',
    wall: '#e8dcc0',
    roof: '#3a4a52',
    cloth: ['#2a5a6a', REDS, WHITE, '#3f6b4a', OCHRE],
    skin: E_ASIA_SKIN,
    head: 'black_cap',
    headF: 'topknot',
    soldierHead: 'helmet',
    faith: 'buddhist',
  },
  japan: {
    sky: 'silk_gold',
    band: '#4a3a2a',
    dots: '#d6b157',
    arch: 'chinese',
    ship: 'junk',
    tree: 'pine',
    earth: '#8fa86a',
    hill: '#5a8a5a',
    far: '#9ab4a0',
    water: '#4a7aa0',
    wall: '#e8dcc0',
    roof: '#6a4a3a',
    cloth: [PURPLE, '#2a5a4a', REDS, '#c9a03a', '#3a4a7a'],
    skin: E_ASIA_SKIN,
    head: 'eboshi',
    headF: 'hair',
    soldierHead: 'helmet',
    faith: 'buddhist',
  },
  vietnam: {
    sky: 'silk',
    band: '#8a2a22',
    dots: '#d6b157',
    arch: 'chinese',
    ship: 'junk',
    tree: 'palm',
    earth: '#7aa05a',
    hill: '#4f7f52',
    far: '#8aa898',
    water: '#5a8a90',
    wall: '#e4d4b0',
    roof: '#7a3a2a',
    cloth: [REDS, '#2a5a4a', OCHRE, '#3a3a3a', BLUE],
    skin: SE_ASIA_SKIN,
    head: 'black_cap',
    headF: 'hair',
    soldierHead: 'helmet',
    faith: 'buddhist',
  },
  khmer: {
    sky: 'teal',
    band: '#d6b157',
    dots: '#7e2f24',
    arch: 'khmer',
    ship: 'jong',
    tree: 'palm',
    earth: '#86a44e',
    hill: '#5a8a4a',
    far: '#8aa88a',
    water: '#3a7a9a',
    wall: '#b8a07a',
    roof: '#8a7a5a',
    cloth: [OCHRE, REDS, '#2a5a4a', WHITE, PURPLE],
    skin: SE_ASIA_SKIN,
    head: 'topknot',
    headF: 'topknot',
    soldierHead: 'topknot',
    faith: 'hindu',
  },
  malay: {
    sky: 'teal',
    band: '#7e2f24',
    dots: '#d6b157',
    arch: 'malay',
    ship: 'jong',
    tree: 'palm',
    earth: '#7aa04e',
    hill: '#4f8a52',
    far: '#8aaa9a',
    water: '#2f7a9a',
    wall: '#a8784a',
    roof: '#6a5a3a',
    cloth: [OCHRE, REDS, '#2a5a6a', WHITE, '#3f6b3a'],
    skin: SE_ASIA_SKIN,
    head: 'wrap',
    headF: 'hair',
    soldierHead: 'wrap',
    faith: 'buddhist',
  },
  mesoamerica: {
    sky: 'codex',
    band: '#a8352b',
    dots: '#1f1b19',
    arch: 'meso',
    ship: 'voyaging_canoe',
    tree: 'round',
    earth: '#7a9a4a',
    hill: '#5a8040',
    far: '#9aa88a',
    water: '#2f8a9a',
    wall: '#e0d0b0',
    roof: '#b05a3a',
    cloth: [WHITE, '#2a8a8a', REDS, OCHRE, '#3a4a8a'],
    skin: AMER_SKIN,
    head: 'feather',
    headF: 'hair',
    soldierHead: 'feather',
    faith: null,
  },
  andes: {
    sky: 'ochre',
    band: '#5a3a6a',
    dots: '#f1e8d4',
    arch: 'andes',
    ship: 'voyaging_canoe',
    tree: 'cactus',
    earth: '#a8a060',
    hill: '#8a7a5a',
    far: '#b0a89a',
    water: '#3a6a9a',
    wall: '#a89a84',
    roof: '#c4a05a',
    cloth: [REDS, '#5a3a6a', OCHRE, '#2a6a6a', WHITE],
    skin: AMER_SKIN,
    head: 'band',
    headF: 'hair',
    soldierHead: 'band',
    faith: null,
  },
  polynesia: {
    sky: 'night',
    band: '#8a5a2a',
    dots: '#f1e8d4',
    arch: 'thatch',
    ship: 'voyaging_canoe',
    tree: 'palm',
    earth: '#6a9a4a',
    hill: '#4a7a42',
    far: '#5a7a6a',
    water: '#1f4f7a',
    wall: '#a8844a',
    roof: '#c4a05a',
    cloth: ['#c4a05a', REDS, '#6a4a2a', WHITE],
    skin: AMER_SKIN,
    head: 'hair',
    headF: 'hair',
    soldierHead: 'hair',
    faith: null,
  },
};
