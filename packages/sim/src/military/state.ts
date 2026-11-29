export interface ArmyUnit {
  unit: string;
  men: number;
  /** Experience chevrons 0–9. */
  exp: number;
  /** A leader's guard: the character it protects (Phase 4). */
  guardOf?: string;
}

export interface ArmyState {
  id: string;
  owner: string;
  /** Tile index (row × cols + col). */
  tile: number;
  units: ArmyUnit[];
  captain: { command: number };
  /** The character leading the army (Phase 4); null = the unnamed captain. */
  general: string | null;
  /** Came ashore from the sea this turn (for sea-raiding traits). */
  landed: boolean;
  /** Movement left this turn, hundredths of a point. */
  movement: number;
}
