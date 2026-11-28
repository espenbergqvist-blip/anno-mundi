/** What the renderer needs to know about the map. Supplied by app. */
export interface MapInput {
  cols: number;
  rows: number;
  terrain: Uint8Array;
  flags: Uint8Array;
  distLand: Uint8Array;
  /** terrain id → key, e.g. 'forest'. */
  terrainKeys: readonly string[];
  /** Water at or beyond this distLand value (tens of km) is open ocean. */
  openOceanTens: number;
  flagBits: { riverEast: number; riverSouth: number; coastal: number };
  /** Per-tile snow tier from the simulation's climate rule; `noSnow` = never. */
  snowTier: Uint8Array;
  noSnow: number;
  /** First southern-hemisphere row. */
  equatorRow: number;
  /** Region index per tile (0 = water or unclaimed). */
  region: Uint16Array;
}

export interface Marker {
  id: string;
  col: number;
  row: number;
  label: string;
  color: string;
  major: boolean;
}

export interface FrameStats {
  avgFps: number;
  worstFrameMs: number;
  frames: number;
}
