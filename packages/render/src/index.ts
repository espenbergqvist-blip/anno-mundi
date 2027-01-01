// Speed pass 5: what the page and the 3D map share with the 2D map. The 2D map itself (createMapView)
// is '@anno/render/map2d': it brings Pixi, a large library, and is loaded only where it is shown.
export type { MapView, MapViewOptions } from './mapView.ts';
export { defaultCameraKey, HeldKeys, type CameraKey } from './cameraKeys.ts';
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
  SettlementLook,
  TradeRouteView,
  RoadView,
  TownMood,
} from './types.ts';
export { TERRAIN_COLORS, OPEN_OCEAN, RIVER, rgb } from './palette.ts';
export { drawMinimapBase, paintUnknown, UNCHARTED_RGB } from './minimap.ts';
export {
  BEAST_CELL_H,
  BEAST_CELL_W,
  beastAtlas,
  beastGrid,
  knownField,
  PARCHMENT_RGB,
  unchartedGlsl,
} from './uncharted.ts';
export {
  bandOf,
  isWater,
  lettersOf,
  placeNames,
  realmNames,
  shownAt,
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
export type { SnowLevels } from './snow.ts';
export { Landings, type Landing } from './landings.ts';
