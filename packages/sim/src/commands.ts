import { z } from 'zod';
import type { GameState } from './state.ts';

export const EndTurnSchema = z.object({
  type: z.literal('EndTurn'),
  playerId: z.string().min(1),
});

export const CommandSchema = z.discriminatedUnion('type', [EndTurnSchema]);
export type Command = z.infer<typeof CommandSchema>;

/** Returns null when legal, otherwise a reason. */
export function validateCommand(state: GameState, cmd: Command): string | null {
  switch (cmd.type) {
    case 'EndTurn':
      return state.players.some((p) => p.id === cmd.playerId)
        ? null
        : `unknown player ${cmd.playerId}`;
  }
}
