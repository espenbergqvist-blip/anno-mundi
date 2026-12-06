/**
 * Light war and peace until Phase 5 diplomacy (brief §5.15): wars are
 * declared by command; peace is proposed and accepted by rule when the
 * receiving side is losing or war-weary.
 */
import { yearsOfTurns } from '../calendar.ts';
import { byLevel, humanRealm } from '../difficulty.ts';
import { z } from 'zod';
import type { Balance } from '../data/schemas.ts';
import type { GameState } from '../state.ts';
import { compareIds } from '../util/sortedIds.ts';

export interface WarRecord {
  sinceTurn: number;
  /** Men lost in battles of this war, per faction. */
  lost: Record<string, number>;
  /** Settlements lost to the other side, per faction. */
  settlementsLost: Record<string, number>;
}

export interface WarRules {
  peaceMinYears: number;
  wearinessYears: number;
  losingLossPct: number;
  /**
   * Owner request (6 December 2026): years before a computer realm takes a human realm's offer of
   * peace, in percent of the usual, by difficulty [Easy, Normal, Hard, Very hard].
   */
  humanPeaceYearsPct?: readonly number[];
}

export function warRulesFrom(balance: Balance): WarRules {
  const v = (k: string) => balance[k]!.value as number;
  return {
    peaceMinYears: v('war.peaceMinYears'),
    wearinessYears: v('war.wearinessYears'),
    losingLossPct: v('war.losingLossPct'),
    humanPeaceYearsPct: balance['war.humanPeaceYearsPct']!.value as number[],
  };
}

export const ProposePeaceSchema = z
  .object({
    type: z.literal('ProposePeace'),
    factionId: z.string().min(1),
    target: z.string().min(1),
  })
  .strict();
export type ProposePeace = z.infer<typeof ProposePeaceSchema>;

export function warKeyOf(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function startWar(state: GameState, a: string, b: string): GameState {
  const key = warKeyOf(a, b);
  if (state.wars.includes(key)) return state;
  return {
    ...state,
    wars: [...state.wars, key].sort(compareIds),
    warInfo: {
      ...state.warInfo,
      [key]: {
        sinceTurn: state.meta.turn,
        lost: { [a]: 0, [b]: 0 },
        settlementsLost: { [a]: 0, [b]: 0 },
      },
    },
  };
}

export function endWar(state: GameState, a: string, b: string): GameState {
  const key = warKeyOf(a, b);
  const warInfo = { ...state.warInfo };
  delete warInfo[key];
  return { ...state, wars: state.wars.filter((w) => w !== key), warInfo };
}

/** Adds battle losses or a lost settlement to a war's record (no-op if the pair is not at war). */
export function recordWar(
  state: GameState,
  a: string,
  b: string,
  lostA: number,
  lostB: number,
  settlementLostBy: string | null,
): GameState {
  const key = warKeyOf(a, b);
  const w = state.warInfo[key];
  if (!w) return state;
  const lost = { ...w.lost, [a]: (w.lost[a] ?? 0) + lostA, [b]: (w.lost[b] ?? 0) + lostB };
  const settlementsLost = { ...w.settlementsLost };
  if (settlementLostBy)
    settlementsLost[settlementLostBy] = (settlementsLost[settlementLostBy] ?? 0) + 1;
  return { ...state, warInfo: { ...state.warInfo, [key]: { ...w, lost, settlementsLost } } };
}

/** Whether `faction` is losing its war with `other`. */
export function isLosing(
  rules: WarRules,
  state: GameState,
  faction: string,
  other: string,
): boolean {
  const w = state.warInfo[warKeyOf(faction, other)];
  if (!w) return false;
  if ((w.settlementsLost[faction] ?? 0) > (w.settlementsLost[other] ?? 0)) return true;
  const mine = w.lost[faction] ?? 0;
  const theirs = w.lost[other] ?? 0;
  return mine > 0 && mine * 100 > theirs * rules.losingLossPct;
}

export function yearsAtWar(state: GameState, a: string, b: string): number {
  const w = state.warInfo[warKeyOf(a, b)];
  return w ? yearsOfTurns(state.meta.turn - w.sinceTurn, state.meta.pacing) : 0;
}

/**
 * Peace acceptance by rule: after the minimum years, the receiving side
 * accepts when it is losing or war-weary. Human players are never asked in
 * Phase 3 (they propose; the computer decides).
 */
export function acceptsPeace(
  rules: WarRules,
  state: GameState,
  receiver: string,
  proposer: string,
): boolean {
  if (state.players.some((p) => p.factionId === receiver)) return false;
  const years = yearsAtWar(state, receiver, proposer);
  // Owner request (6 December 2026): against a human realm the computer holds out longer on the
  // harder levels (and gives in sooner on Easy).
  const pct = humanRealm(state, proposer)
    ? byLevel(rules.humanPeaceYearsPct, state.rules.difficulty, 100)
    : 100;
  if (years * 100 < rules.peaceMinYears * pct) return false;
  return isLosing(rules, state, receiver, proposer) || years * 100 >= rules.wearinessYears * pct;
}
