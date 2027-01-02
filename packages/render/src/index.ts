// What the page and the 3D map (packages/render3d) share.
export type { Camera, GraphicsLevel, MapView, MapViewOptions } from './mapView.ts';
export { defaultCameraKey, HeldKeys, type CameraKey } from './cameraKeys.ts';
export {
  DRESS_YEARS,
  dressYear,
  unitLook,
  WEAPON_UNITS,
  type UnitLook,
  type UnitRank,
  type UnitWeapon,
  type UnitWear,
} from './unitLook.ts';
export type {
  AgentMarker,
  ArmyMarker,
  FrameStats,
  MapClick,
  MapCover,
  MapHover,
  MapInput,
  Marker,
  PathPreview,
  SnowLevels,
  SettlementLook,
  TradeRouteView,
  RoadView,
  TownMood,
} from './types.ts';
export { TERRAIN_COLORS, OPEN_OCEAN, RIVER, rgb } from './palette.ts';
export { drawMinimapBase, paintUnknown } from './minimap.ts';
export {
  BEAST_CELL_H,
  BEAST_CELL_W,
  beastAtlas,
  beastGrid,
  knownField,
  unchartedGlsl,
} from './uncharted.ts';
export {
  isWater,
  lettersOf,
  placeNames,
  realmNames,
  type Advance,
  type FitCache,
  type NameStyle,
  type NearRiver,
  type PlacedGlyph,
  type PlacedName,
  type PlaceKind,
  type PlaceLabel,
  type RealmNames,
} from './mapNames.ts';
export { advances, drawLetter, fontsReady, pageFonts, type NameFonts } from './nameFonts.ts';
export { atOnce, pacer, painted, pause } from './pause.ts';
export { forgets, sameBytes, sameData, sameRows, sameUnknown } from './same.ts';
export { Settling } from './settling.ts';
export { Landings, type Landing } from './landings.ts';
