export interface ArmyUnit {
  unit: string;
  men: number;
  /** Experience chevrons 0–9. */
  exp: number;
}

export interface ArmyState {
  id: string;
  owner: string;
  /** Tile index (row × cols + col). */
  tile: number;
  units: ArmyUnit[];
  captain: { command: number };
  /** Movement left this turn, hundredths of a point. */
  movement: number;
}
