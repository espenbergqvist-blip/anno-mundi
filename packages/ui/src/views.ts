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

export interface FactionSummaryView {
  id: string;
  name: string;
  color: string;
  treasury: number;
  incomePerTurn: number;
  expensesPerTurn: number;
}

export interface OrderView {
  total: number;
  /** Signed contributions in basis points, in display order. */
  parts: { key: string; value: number }[];
}

export interface IncomeView {
  tax: number;
  trade: number;
  farming: number;
  mining: number;
  corruption: number;
  upkeep: number;
  net: number;
}

export interface BuildOptionView {
  chain: string;
  name: string;
  levelName: string;
  level: number;
  category: string;
  ok: boolean;
  cost: number;
  turns: number;
  reason: string | null;
}

export interface RecruitOptionView {
  unit: string;
  name: string;
  men: number;
  cost: number;
  upkeep: number;
  turns: number;
  tags: string[];
  ok: boolean;
  reason: string | null;
}

export interface SettlementEconomyView {
  id: string;
  owner: string;
  ownerName: string;
  ownerColor: string;
  independentName: string | null;
  isMine: boolean;
  type: 'city' | 'castle';
  tier: number;
  population: number;
  growthBpYear: number;
  taxRate: 0 | 1 | 2 | 3;
  rioting: boolean;
  order: OrderView;
  /** Per turn. */
  income: IncomeView;
  religions: { id: string; name: string; bp: number }[];
  buildings: { chain: string; name: string; level: number; levelName: string }[];
  buildQueue: {
    chain: string;
    name: string;
    level: number;
    levelName: string;
    turnsLeft: number;
    cost: number;
  }[];
  buildOptions: BuildOptionView[];
  garrison: { unit: string; name: string; men: number }[];
  recruitQueue: { unit: string; name: string; turnsLeft: number; cost: number }[];
  recruitOptions: RecruitOptionView[];
}

export interface PlayableFactionView {
  id: string;
  name: string;
  endonym: string | null;
  color: string;
  capitalName: string;
  settlements: number;
  personality: string;
  religionName: string;
}

export interface SummaryLineView {
  kind: 'income' | 'building' | 'unit' | 'tier' | 'riot' | 'revolt' | 'bankruptcy';
  text: string;
  mine: boolean;
}
