import { deriveRng, type RngState } from '../rng.ts';
import {
  resolveBattle,
  type BattleRules,
  type BattleSideInput,
  type Battlefield,
} from './resolver.ts';

export interface BattlePreview {
  /** Attacker win chance in basis points. */
  attackerWinBp: number;
  /** Average men lost per side. */
  attackerLoss: number;
  defenderLoss: number;
  resolves: number;
}

/**
 * Runs n resolves on streams derived from the game RNG and a salt (brief §6:
 * the preview never advances the game RNG).
 */
export function previewBattle(
  rules: BattleRules,
  attacker: BattleSideInput,
  defender: BattleSideInput,
  field: Battlefield,
  base: RngState,
  salt: number,
  n: number,
): BattlePreview {
  let wins = 0;
  let aLoss = 0;
  let dLoss = 0;
  for (let i = 0; i < n; i++) {
    const r = resolveBattle(
      rules,
      attacker,
      defender,
      field,
      deriveRng(base, (salt * 7919 + i) >>> 0),
    );
    if (r.winner === 'attacker') wins++;
    for (const l of r.attackerLosses) aLoss += l;
    for (const l of r.defenderLosses) dLoss += l;
  }
  return {
    attackerWinBp: Math.trunc((wins * 10000) / Math.max(1, n)),
    attackerLoss: Math.trunc(aLoss / Math.max(1, n)),
    defenderLoss: Math.trunc(dLoss / Math.max(1, n)),
    resolves: n,
  };
}

/** Offensive power and staying power of a side, counted the way the resolver counts them (integers). */
export function sideStrength(
  rules: BattleRules,
  side: BattleSideInput,
): { offence: number; staying: number } {
  let offence = 0;
  let staying = 0;
  for (const b of side.units) {
    const u = b.unit;
    const mounted =
      u.tags.includes('cavalry') || u.tags.includes('camel') || u.tags.includes('elephant');
    const hit = b.men * (u.attack + u.missile + Math.trunc(u.charge / 2));
    offence += mounted ? Math.trunc((hit * rules.mountedDamagePct) / 100) : hit;
    const hold = b.men * (u.defence + u.armour + 2 + Math.trunc(u.morale / 2));
    staying += mounted ? Math.trunc((hold * rules.mountedToughnessPct) / 100) : hold;
  }
  offence = Math.trunc((offence * (100 + (side.leaderPct ?? 0))) / 100);
  return { offence: Math.trunc(offence / 10), staying: Math.trunc(staying / 10) };
}

/**
 * The AI's cheap estimate (brief §5.15): each side's offence × staying power
 * (a Lanchester-style measure) with wall and river multipliers, turned into a
 * win chance P / (P + Q).
 */
export function estimateBattle(
  rules: BattleRules,
  attacker: BattleSideInput,
  defender: BattleSideInput,
  field: Battlefield,
): number {
  const a = sideStrength(rules, attacker);
  const d = sideStrength(rules, defender);
  let offA = a.offence;
  if (field.wallPct > 100) offA = Math.trunc((offA * 100) / field.wallPct);
  if (field.riverCrossing) offA = Math.trunc((offA * rules.riverAttackPct) / 100);
  const p = offA * a.staying;
  const q = d.offence * d.staying;
  if (p + q <= 0) return 5000;
  return Math.trunc((p * 10000) / (p + q));
}
