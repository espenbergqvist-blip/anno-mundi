/**
 * Multiplayer seats (owner request, 19 December 2026): who may give which orders.
 * - Every realm has at most one player: two seats can never hold the same realm.
 * - A player's orders are only for the player's own realm (`EndTurn` only for the player's own
 *   seat). The interface and the online session both check this; the rules check it again here.
 * Pure and deterministic: no clocks. The turn time limit is kept in `meta.session` for the
 * interface; when a player's time runs out, the session simply ends that player's turn.
 */
import { z } from 'zod';
import { CommandSchema, validateCommand, type Command } from './commands.ts';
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
 * Whether one player may give this order at all: the player must exist and hold a realm, and the
 * order must be for that realm (or end that player's own turn). Null when allowed.
 */
export function ownershipProblem(state: GameState, playerId: string, cmd: Command): string | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return `unknown player ${playerId}`;
  if (cmd.type === 'EndTurn') return cmd.playerId === playerId ? null : 'not your turn to end';
  if (player.factionId === null) return 'you have no realm';
  return cmd.factionId === player.factionId ? null : 'not your realm';
}

/** `ownershipProblem`, then the usual rules. */
export function validatePlayerCommand(
  world: World,
  state: GameState,
  playerId: string,
  cmd: Command,
): string | null {
  return ownershipProblem(state, playerId, cmd) ?? validateCommand(world, state, cmd);
}

/** Multiplayer: an order received from another laptop, checked for shape (null if malformed). */
export function parseCommand(raw: unknown): Command | null {
  const r = CommandSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** Multiplayer: a list of orders received from another laptop (null if any is malformed). */
export function parseCommands(raw: unknown): Command[] | null {
  const r = z.array(CommandSchema).safeParse(raw);
  return r.success ? r.data : null;
}
