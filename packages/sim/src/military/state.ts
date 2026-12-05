export interface ArmyUnit {
  unit: string;
  men: number;
  /** Experience chevrons 0–9. */
  exp: number;
  /** A leader's guard: the character it protects (Phase 4). */
  guardOf?: string;
  /** Phase 17b (N7): winters spent in the snow; troops from warm lands get used to the cold. */
  winters?: number;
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
  /** The rest of a multi-turn march, followed at the start of each turn (owner request, Phase 5). */
  plan?: number[];
  /** Movement left this turn, hundredths of a point. */
  movement: number;
  /** Owner request (Phase 17c-3): the own town whose garrison it joins when it gets there. */
  garrisonAt?: string;
  /** Phase 17b (N9): turns of its recent defeats (within `battle.wearinessTurns`), oldest first. */
  defeats?: number[];
}
