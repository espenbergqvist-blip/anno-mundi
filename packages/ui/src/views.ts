/** View models the UI renders. app builds these from sim state and static data. */

export type Season = 'summer' | 'winter' | null;

export interface GameView {
  turn: number;
  year: number;
  season: Season;
  pacing: 1 | 2;
  seed: number;
  stateHash: string;
}

export interface ProvenanceView {
  status: 'documented' | 'estimated' | 'invented';
  sourceIds: string[];
  note: string;
}

export interface SettlementView {
  id: string;
  name: string;
  localNames: { lang: string; name: string; script?: string | undefined }[];
  modernName: string;
  regionName: string;
  type: 'city' | 'castle';
  tier: number;
  owner1000: { id: string; name: string; color: string } | null;
  currentOwner: { id: string; name: string; color: string } | null;
  localPolityName: string | null;
  isPort: boolean;
  onRiver: boolean;
  isCapital: boolean;
  greatCity: boolean;
  foundedYear: number | null;
  lat: number;
  lon: number;
  col: number;
  row: number;
  landForced: boolean;
  provenance: ProvenanceView;
  fieldProvenance: Record<string, ProvenanceView>;
}

export interface SaveSlotView {
  slot: string;
  turn: number;
  year: number;
  season: Season;
  hash: string;
}

export interface StatsView {
  avgFps: number;
  worstFrameMs: number;
  ppt: number;
}
