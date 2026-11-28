import type { Season } from './calendar.ts';

export type GameEvent =
  | { type: 'TurnStarted'; turn: number; year: number; season: Season; winterSeverity: number }
  | { type: 'CommandRejected'; commandType: string; reason: string };
