import type { Season } from './calendar.ts';

export type GameEvent =
  | { type: 'TurnStarted'; turn: number; year: number; season: Season }
  | { type: 'CommandRejected'; commandType: string; reason: string };
