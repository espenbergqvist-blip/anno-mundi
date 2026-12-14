/**
 * Town policies (Phase 15b; Build Prompt v3, Pillar F item 4). A player may give any town a
 * standing order: grow, fortify the border, make money, or keep order. A realm-wide default
 * covers every town without its own policy (owner decision), and a town may be set to "none" to
 * stay in the player's hands. Towns on a policy share a spending limit: a share of each turn's
 * income (owner decision). The automation itself is a planner in packages/ai, which turns the
 * policies into ordinary commands before the turn is processed; this module holds the state and
 * the commands that set it.
 */
import { z } from 'zod';
import type { World } from './economy/world.ts';
import type { GameState } from './state.ts';

export const POLICIES = ['grow', 'fortify', 'money', 'order'] as const;
export type Policy = (typeof POLICIES)[number];

export interface RealmPolicies {
  /** The policy of every town without its own (null: no automation). */
  default: Policy | null;
  /** Towns with their own: a policy, or 'none' to keep a town in the player's hands. */
  towns: Record<string, Policy | 'none'>;
  /** Share of each turn's income the automated towns may spend, percent. */
  spendPct: number;
}
export type PolicyState = Record<string, RealmPolicies>;

/** Design review (14 December 2026): was 50, which left automated realms sitting on unspent coin. */
export const DEFAULT_SPEND_PCT = 75;
export const NO_POLICIES: RealmPolicies = { default: null, towns: {}, spendPct: DEFAULT_SPEND_PCT };

export const SetPolicySchema = z
  .object({
    type: z.literal('SetPolicy'),
    factionId: z.string().min(1),
    /** A town, or null for the realm-wide default. */
    settlementId: z.string().min(1).nullable(),
    /** A policy; 'none' keeps a town in hand; null clears (a town follows the default again). */
    policy: z.enum([...POLICIES, 'none']).nullable(),
  })
  .strict();
export type SetPolicy = z.infer<typeof SetPolicySchema>;

export const SetPolicySpendSchema = z
  .object({
    type: z.literal('SetPolicySpend'),
    factionId: z.string().min(1),
    pct: z.number().int().min(0).max(100),
  })
  .strict();
export type SetPolicySpend = z.infer<typeof SetPolicySpendSchema>;

export const policiesOf = (s: GameState, f: string): RealmPolicies =>
  s.policies?.[f] ?? NO_POLICIES;

/** The policy a town follows now (its own, else the realm's default), or null. */
export function policyOf(s: GameState, f: string, sid: string): Policy | null {
  const p = policiesOf(s, f);
  const own = p.towns[sid];
  if (own === 'none') return null;
  return own ?? p.default;
}

export function setPolicyProblem(world: World, s: GameState, cmd: SetPolicy): string | null {
  if (!s.factions[cmd.factionId]) return 'unknown realm';
  if (cmd.settlementId === null) return cmd.policy === 'none' ? 'not a realm-wide policy' : null;
  if (!world.settlements[cmd.settlementId]) return 'unknown settlement';
  if (s.settlements[cmd.settlementId]?.owner !== cmd.factionId) return 'not your settlement';
  return null;
}

export function applySetPolicy(s: GameState, cmd: SetPolicy): GameState {
  const cur = policiesOf(s, cmd.factionId);
  let next: RealmPolicies;
  if (cmd.settlementId === null)
    next = { ...cur, default: cmd.policy === 'none' ? null : cmd.policy };
  else {
    const towns = { ...cur.towns };
    if (cmd.policy === null) delete towns[cmd.settlementId];
    else towns[cmd.settlementId] = cmd.policy;
    next = { ...cur, towns };
  }
  return { ...s, policies: { ...(s.policies ?? {}), [cmd.factionId]: next } };
}

export function applySetPolicySpend(s: GameState, cmd: SetPolicySpend): GameState {
  const cur = policiesOf(s, cmd.factionId);
  return {
    ...s,
    policies: { ...(s.policies ?? {}), [cmd.factionId]: { ...cur, spendPct: cmd.pct } },
  };
}
