/**
 * Phase 11: turns what the screen shows into what the sound engine plays. Display only: it reads
 * the game view and the camera, never the game state itself, and changes nothing in the game.
 */
import {
  createAudio,
  regionOfGroup,
  type Listener,
  type Mood,
  type Region,
  type SoundEvent,
} from '@anno/audio';
import type { Command } from '@anno/sim';
import type { MapInput } from '@anno/render';
import { cultureById, factionById, mapMeta, scenario, settlementById } from './staticData.ts';
import realmCardsJson from '../../../data/presentation/realm_cards.json';

/** One engine for the page; it stays silent until the player's first click or key press. */
export const audio = createAudio('./audio/');

const realmRegion = new Map(
  (realmCardsJson as { factionId: string; region: Region }[]).map((c) => [c.factionId, c.region]),
);

/** The musical region of a realm: its card's region, else its culture's. */
export function regionOfFaction(id: string | null): Region | null {
  if (!id) return null;
  const card = realmRegion.get(id);
  if (card) return card;
  const f = factionById.get(id);
  const group = f ? cultureById.get(f.culture)?.group : undefined;
  return group ? regionOfGroup(group) : null;
}

/** The musical region of a settlement, from its people's culture. */
export function regionOfSettlement(id: string): Region | null {
  const s = settlementById.get(id);
  const group = s ? cultureById.get(s.culture)?.group : undefined;
  return group ? regionOfGroup(group) : null;
}

export function moodOf(
  v: {
    music: { atWar: boolean; siege: boolean; plague: boolean };
    outcome: { kind: 'victory' | 'defeat' | 'ended'; ranking: { faction: string }[] } | null;
    playerFactionId: string | null;
  } | null,
): Mood {
  if (!v) return 'title';
  if (v.outcome) {
    const won =
      v.outcome.kind === 'victory' ||
      (v.outcome.kind === 'ended' && v.outcome.ranking[0]?.faction === v.playerFactionId);
    return won ? 'victory' : 'defeat';
  }
  if (v.music.siege) return 'siege';
  if (v.music.plague) return 'plague';
  if (v.music.atWar) return 'war';
  return 'peace';
}

/** The sound an order makes when the game accepts it. */
export function commandSound(cmd: Command): SoundEvent {
  const type: string = cmd.type;
  if (type === 'QueueBuilding') return 'build';
  if (type === 'RecruitUnit' || type === 'RecruitAgent') return 'recruit';
  if (type === 'SetTaxRate') return 'coins';
  if (type === 'DeclareWar') return 'war';
  // Phase 18d: marching sounds like war, coin like coin, and a ruling is sealed.
  if (type === 'JoinSanctionedWar' || type === 'DeclareSanctionedWar') return 'war';
  if (cmd.type === 'FaithRuling')
    return cmd.choice === 'pay' ? 'coins' : cmd.ruling === 'spoils' ? 'treaty' : 'seal';
  if (type === 'AttackArmy' || type === 'AttackSettlement' || type === 'Sally') return 'siege';
  if (/^(Move|Sail)/.test(type) || (cmd.type === 'FormArmy' && cmd.path)) return 'order';
  if (/Peace|Deal|Offer/.test(type)) return 'treaty';
  return 'click';
}

/** The majority faith of a settlement. */
function faithOf(id: string): string {
  const shares = settlementById.get(id)?.religionShares ?? {};
  let best = '';
  let n = -1;
  for (const k of Object.keys(shares).sort())
    if ((shares[k] ?? 0) > n) {
      n = shares[k] ?? 0;
      best = k;
    }
  return best;
}

const settlementPositions = scenario.settlements.flatMap((id) => {
  const t = mapMeta.settlements[id];
  const s = settlementById.get(id);
  return t && s
    ? [{ id, col: t.col, row: t.row, tier: s.tier, port: s.isPort, faith: faithOf(id) }]
    : [];
});

/** The camera's view as the ambience needs it (land under the view, towns and armies in it). */
export function listenerFor(
  map: MapInput,
  cam: { cx: number; cy: number; ppt: number; screenW: number; screenH: number },
  season: 'summer' | 'winter' | null,
  winterSeverity: number,
  armies: readonly { col: number; row: number }[],
  /** Phase 17b-2 (N10): content and rioting towns in sight. */
  moods: Readonly<Record<string, 'content' | 'riot'>> = {},
): Listener {
  const halfW = Math.max(2, Math.min(60, cam.screenW / cam.ppt / 2));
  const halfH = Math.max(2, Math.min(40, cam.screenH / cam.ppt / 2));
  const land = {
    sea: 0,
    coast: 0,
    forest: 0,
    jungle: 0,
    desert: 0,
    grass: 0,
    farm: 0,
    mountain: 0,
    snow: 0,
    marsh: 0,
    river: 0,
  };
  // A 9 × 9 sample of the central half of the view.
  let n = 0;
  for (let j = -4; j <= 4; j++)
    for (let i = -4; i <= 4; i++) {
      const col = Math.floor(cam.cx + (i / 4) * halfW * 0.5);
      const row = Math.floor(cam.cy + (j / 4) * halfH * 0.5);
      if (row < 0 || row >= map.rows) continue;
      const c = ((col % map.cols) + map.cols) % map.cols;
      const k = row * map.cols + c;
      const key = map.terrainKeys[map.terrain[k]!] ?? 'plains';
      const flags = map.flags[k]!;
      n++;
      if (flags & (map.flagBits.riverEast | map.flagBits.riverSouth)) land.river++;
      if (flags & map.flagBits.coastal) land.coast++;
      switch (key) {
        case 'deep_ocean':
        case 'shallow_sea':
        case 'coastal_water':
        case 'lake':
          land.sea++;
          break;
        case 'forest':
          land.forest++;
          break;
        case 'jungle':
          land.jungle++;
          break;
        case 'desert':
          land.desert++;
          break;
        case 'steppe':
        case 'grassland':
          land.grass++;
          break;
        case 'plains':
          land.farm++;
          break;
        case 'hills':
        case 'mountains':
          land.mountain++;
          break;
        case 'high_mountains':
        case 'ice':
        case 'tundra':
          land.snow++;
          break;
        case 'marsh':
          land.marsh++;
          break;
        default:
          land.farm++;
      }
    }
  for (const k of Object.keys(land) as (keyof typeof land)[]) land[k] = n ? land[k] / n : 0;
  const nearOf = (col: number, row: number) => {
    let dx = col - cam.cx;
    dx -= Math.round(dx / map.cols) * map.cols;
    const dy = row - cam.cy;
    const d = Math.hypot(dx / halfW, dy / halfH);
    return { pan: Math.max(-1, Math.min(1, dx / halfW)), near: Math.max(0, 1 - d) };
  };
  const towns = settlementPositions.flatMap((s) => {
    const p = nearOf(s.col + 0.5, s.row + 0.5);
    return p.near > 0.05
      ? [
          {
            id: s.id,
            pan: p.pan,
            near: p.near,
            tier: s.tier,
            port: s.port,
            faith: s.faith,
            ...(moods[s.id] ? { mood: moods[s.id] } : {}),
          },
        ]
      : [];
  });
  const near = armies.flatMap((a) => {
    const p = nearOf(a.col + 0.5, a.row + 0.5);
    return p.near > 0.1 ? [p] : [];
  });
  return {
    ppt: cam.ppt,
    land,
    season,
    north: cam.cy < map.equatorRow,
    winterSeverity,
    raining: false,
    towns,
    armies: near,
  };
}

/** The musical region of the land under the camera: the nearest town within 30 tiles. */
export function regionNear(col: number, row: number, cols: number): Region | null {
  let best: string | null = null;
  let bestD = 30 * 30;
  for (const s of settlementPositions) {
    let dx = s.col - col;
    dx -= Math.round(dx / cols) * cols;
    const d = dx * dx + (s.row - row) * (s.row - row);
    if (d < bestD) {
      bestD = d;
      best = s.id;
    }
  }
  return best ? regionOfSettlement(best) : null;
}

// Tests and the debug overlay read what the sound engine is doing.
(globalThis as { __annoAudio?: typeof audio }).__annoAudio = audio;
