/**
 * Multiplayer seats (owner request, 19 December 2026): who may give which orders.
 * - Every realm has at most one player: two seats can never hold the same realm.
 * - A player's orders are only for the player's own realm (`EndTurn` only for the player's own
 *   seat). The interface and the online session both check this; the rules check it again here.
 * Pure and deterministic: no clocks. The turn time limit is kept in `meta.session` for the
 * interface; when a player's time runs out, the session simply ends that player's turn.
 */
import type { Command } from './commands.ts';
import { validateCommand } from './commands.ts';
import type { World } from './economy/world.ts';
import type { GameState, PlayerSlot } from './state.ts';

/** Allowed turn time limits, in seconds (0 = no limit). */
export const TURN_LIMITS = [0, 120, 300] as const;
export type TurnLimit = (typeof TURN_LIMITS)[number];

/** How a game with several people is played: online (one laptop each) or on one computer. */
export interface SessionInfo {
  mode: 'online' | 'local';
  turnLimitSec: TurnLimit;
}

/** Longest display name a player may type (shown in lobbies and turn lists). */
export const MAX_NAME_LENGTH = 24;

/** Why a list of seats is not allowed, or null: unique ids, and no realm with two players. */
export function seatsProblem(players: readonly PlayerSlot[]): string | null {
  const ids = new Set<string>();
  const realms = new Set<string>();
  for (const p of players) {
    if (ids.has(p.id)) return `two seats are called ${p.id}`;
    ids.add(p.id);
    if (p.factionId === null) continue;
    if (realms.has(p.factionId)) return `${p.factionId} already has a player`;
    realms.add(p.factionId);
    if (p.name !== undefined && p.name.length > MAX_NAME_LENGTH) return 'name too long';
  }
  return null;
}

/** The realm a command acts for (EndTurn: the realm of the player it names). */
export function commandFaction(state: GameState, cmd: Command): string | null {
  if (cmd.type === 'EndTurn')
    return state.players.find((p) => p.id === cmd.playerId)?.factionId ?? null;
  return cmd.factionId;
}

/**
 * Validates an order given by one player: the player must exist and hold a realm, and the order
 * must be for that realm (or end that player's own turn). Then the usual rules apply.
 */
export function validatePlayerCommand(
  world: World,
  state: GameState,
  playerId: string,
  cmd: Command,
): string | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return `unknown player ${playerId}`;
  if (cmd.type === 'EndTurn') {
    if (cmd.playerId !== playerId) return 'not your turn to end';
  } else {
    if (player.factionId === null) return 'you have no realm';
    if (cmd.factionId !== player.factionId) return 'not your realm';
  }
  return validateCommand(world, state, cmd);
}
