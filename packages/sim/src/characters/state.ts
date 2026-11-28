/** Attributes 0–10, and Renown from Feared (−5) to Honoured (+5) (brief §5.6). */
export interface Attributes {
  command: number;
  administration: number;
  piety: number;
  influence: number;
  renown: number;
}

export interface CharacterState {
  id: string;
  name: string;
  /** Faction the character serves. */
  faction: string;
  female: boolean;
  birthYear: number;
  /** null while alive. Dead characters stay for the family tree. */
  deathYear: number | null;
  /** Rolled at birth: the age at which the character dies of natural causes. */
  lifespan: number;
  father: string | null;
  mother: string | null;
  spouse: string | null;
  /** Dynasty id (the faction's id for its ruling house); null for spouses who married in and for captains. */
  dynasty: string | null;
  /** false = a captain: a commander outside the family with experience only. */
  family: boolean;
  attrs: Attributes;
  /** Trait id → level (1–3). Filled in milestone 4c. */
  traits: Record<string, number>;
  /** Retinue member ids (at most 8). */
  retinue: string[];
  /** A captain who has won a major battle and may be adopted into the family. */
  adoptable: boolean;
}

/** A faction's ruler and heir (heir = designated or expected; recomputed every year). */
export interface Court {
  ruler: string | null;
  heir: string | null;
}
