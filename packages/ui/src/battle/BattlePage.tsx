/**
 * Phase 13b (brief v3 Pillar D.2): the battle page. A hand-drawn plan of the battle replays the
 * recorded rounds (played back from the record, never re-simulated), with the commanders'
 * portraits, the turning points in prose and the losses. Opens from the attack cards, the turn
 * summary and straight after a battle the player fought. Reduced motion: the last round is shown
 * at once, with the step slider and no automatic play.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { t } from '../i18n.ts';
import { UnitIcon } from '../UnitIcon.tsx';
import { RealmMark } from '../emblems/RealmMark.tsx';
import { reducedMotion } from '../motion/Motion.tsx';
import { INK } from '../portraits/pen.ts';
import { personOf, Portrait, rulerName, rulerOf } from '../portraits/PortraitOf.tsx';
import styles from '../ui.module.css';
import type { BattleReportView, CharacterView } from '../views.ts';
import {
  battleFrames,
  DIAGRAM_H,
  DIAGRAM_W,
  lineYs,
  sceneRand,
  type DiagramBlock,
  type DiagramFrame,
  type Side,
} from './diagram.ts';

const PARCH = '#eddcb2';
const PARCH_DARK = '#d9c28c';
const WATER = '#8fb0b4';
const HILL = '#c9b27a';
const TREE = '#5d7a45';
const STONE = '#cbbd9c';
const STEP_MS = 1100;

/** Scenery in the margins, by the ground; seeded so the same battle always looks the same. */
function Scenery({ terrain, seed }: { terrain: string | null; seed: number }) {
  const rand = sceneRand(seed);
  const spots: { x: number; y: number }[] = [];
  // Left and right margins, and the strips along the top and bottom edges.
  for (let i = 0; i < 14; i++) {
    const band = i % 4;
    const x =
      band === 0
        ? 14 + rand() * 44
        : band === 1
          ? DIAGRAM_W - 58 + rand() * 44
          : 20 + rand() * (DIAGRAM_W - 40);
    const y =
      band === 2 ? 14 + rand() * 30 : band === 3 ? DIAGRAM_H - 24 + rand() * 12 : 40 + rand() * 240;
    spots.push({ x: Math.round(x), y: Math.round(y) });
  }
  const g = terrain ?? 'plains';
  const items: ReactNode[] = spots.map((p, i) => {
    const k = `s${i}`;
    switch (g) {
      case 'sea':
        // Phase 17a (M12): waves for a fight at sea.
        return (
          <path
            key={k}
            d={`M${p.x - 14} ${p.y}q3.5 -4 7 0t7 0t7 0t7 0`}
            fill="none"
            stroke={WATER}
            strokeWidth={1.6}
          />
        );
      case 'hills':
        return (
          <g key={k}>
            <path
              d={`M${p.x - 16} ${p.y + 6}Q${p.x} ${p.y - 12} ${p.x + 16} ${p.y + 6}`}
              fill={HILL}
              stroke={INK}
              strokeWidth={0.9}
            />
            <path
              d={`M${p.x + 3} ${p.y - 2}l4 6M${p.x + 7} ${p.y - 1}l3 5`}
              stroke={INK}
              strokeWidth={0.6}
            />
          </g>
        );
      case 'mountains':
      case 'high_mountains':
        return (
          <g key={k}>
            <path
              d={`M${p.x - 14} ${p.y + 8}L${p.x - 2} ${p.y - 12}L${p.x + 4} ${p.y - 4}L${p.x + 8} ${p.y - 9}L${p.x + 16} ${p.y + 8}Z`}
              fill={STONE}
              stroke={INK}
              strokeWidth={0.9}
              strokeLinejoin="round"
            />
            <path d={`M${p.x - 2} ${p.y - 12}l3 8`} stroke={INK} strokeWidth={0.6} />
          </g>
        );
      case 'forest':
      case 'jungle':
        return (
          <g key={k}>
            {[-7, 0, 7].map((dx) => (
              <g key={dx}>
                <path d={`M${p.x + dx} ${p.y + 8}v-6`} stroke={INK} strokeWidth={0.9} />
                <circle
                  cx={p.x + dx}
                  cy={p.y - 3}
                  r={5}
                  fill={TREE}
                  stroke={INK}
                  strokeWidth={0.8}
                />
              </g>
            ))}
          </g>
        );
      case 'marsh':
        return (
          <g key={k} stroke={INK} strokeWidth={0.7} fill="none">
            <path d={`M${p.x - 10} ${p.y + 4}h20`} stroke={WATER} strokeWidth={2} />
            <path d={`M${p.x - 4} ${p.y + 3}v-9M${p.x} ${p.y + 3}v-11M${p.x + 4} ${p.y + 3}v-8`} />
          </g>
        );
      case 'desert':
        return (
          <g key={k} fill="none" stroke={INK} strokeWidth={0.7}>
            <path d={`M${p.x - 16} ${p.y + 4}q8 -8 16 0q8 -6 16 0`} />
            <circle cx={p.x - 4} cy={p.y + 8} r={0.7} fill={INK} />
            <circle cx={p.x + 6} cy={p.y + 9} r={0.7} fill={INK} />
          </g>
        );
      case 'tundra':
      case 'ice':
        return (
          <g key={k} fill="none" stroke="#7f9fb0" strokeWidth={0.8}>
            <path d={`M${p.x - 8} ${p.y}h16M${p.x - 4} ${p.y + 5}h10`} />
          </g>
        );
      default:
        // Plains, grassland, steppe: tufts of grass.
        return (
          <g key={k} fill="none" stroke={INK} strokeWidth={0.6} opacity={0.75}>
            <path
              d={`M${p.x - 4} ${p.y + 3}l2 -5M${p.x} ${p.y + 3}v-6M${p.x + 4} ${p.y + 3}l-2 -5`}
            />
          </g>
        );
    }
  });
  return <g aria-hidden="true">{items}</g>;
}

/** A crenellated wall across the field with towers and a gate, and roofs of the town behind it. */
function Walls({ y, townAbove }: { y: number; townAbove: boolean }) {
  const x0 = 56;
  const x1 = DIAGRAM_W - 56;
  const merlons: ReactNode[] = [];
  for (let x = x0; x < x1; x += 12)
    merlons.push(
      <rect
        key={x}
        x={x}
        y={y - 5}
        width={6}
        height={5}
        fill={STONE}
        stroke={INK}
        strokeWidth={0.7}
      />,
    );
  const roofsY = townAbove ? y - 46 : y + 26;
  const roofs: ReactNode[] = [];
  for (let i = 0; i < 9; i++) {
    const x = 110 + i * 46;
    roofs.push(
      <g key={i}>
        <rect
          x={x}
          y={roofsY + 6}
          width={22}
          height={10}
          fill="#e3cf9f"
          stroke={INK}
          strokeWidth={0.7}
        />
        <path
          d={`M${x - 2} ${roofsY + 6}L${x + 11} ${roofsY - 2}L${x + 24} ${roofsY + 6}Z`}
          fill="#a8513a"
          stroke={INK}
          strokeWidth={0.7}
          strokeLinejoin="round"
        />
      </g>,
    );
  }
  return (
    <g aria-hidden="true">
      {roofs}
      {merlons}
      <rect x={x0} y={y} width={x1 - x0} height={12} fill={STONE} stroke={INK} strokeWidth={1} />
      {[x0 - 8, DIAGRAM_W / 2 - 10, x1 - 12].map((x) => (
        <g key={x}>
          <rect x={x} y={y - 12} width={20} height={26} fill={STONE} stroke={INK} strokeWidth={1} />
          <path d={`M${x} ${y - 12}h20`} stroke={INK} strokeWidth={1.4} />
        </g>
      ))}
      <path
        d={`M${DIAGRAM_W / 2 - 5} ${y + 14}v-9a5 5 0 0 1 10 0v9`}
        fill="#5a3e24"
        stroke={INK}
        strokeWidth={0.8}
      />
    </g>
  );
}

/** A town besieged behind the besiegers (relief battles). */
function BesiegedTown({ y }: { y: number }) {
  const cx = DIAGRAM_W / 2;
  return (
    <g aria-hidden="true">
      <path
        d={`M${cx - 70} ${y + 30}v-14h10v-6h10v6h100v-6h10v6h10v14Z`}
        fill={STONE}
        stroke={INK}
        strokeWidth={0.9}
        strokeLinejoin="round"
      />
      <path
        d={`M${cx - 20} ${y + 10}L${cx} ${y - 4}L${cx + 20} ${y + 10}Z`}
        fill="#a8513a"
        stroke={INK}
        strokeWidth={0.8}
      />
    </g>
  );
}

function River({ y }: { y: number }) {
  let top = `M0 ${y}`;
  let bottom = `L${DIAGRAM_W} ${y + 18}`;
  for (let x = 0; x <= DIAGRAM_W; x += 40) top += `Q${x + 20} ${y - 5} ${x + 40} ${y}`;
  for (let x = DIAGRAM_W; x >= 0; x -= 40) bottom += `Q${x - 20} ${y + 23} ${x - 40} ${y + 18}`;
  return (
    <g aria-hidden="true">
      <path d={`${top}${bottom}Z`} fill={WATER} stroke={INK} strokeWidth={0.9} opacity={0.9} />
      <path
        d={`M40 ${y + 9}q10 -3 20 0M220 ${y + 8}q10 -3 20 0M420 ${y + 10}q10 -3 20 0`}
        fill="none"
        stroke="#f2ead2"
        strokeWidth={0.8}
      />
    </g>
  );
}

/** The span of a side's main line at a frame. */
function spanOf(blocks: readonly DiagramBlock[]) {
  const main = blocks.filter((b) => b.kind !== 'missile' && b.kind !== 'engines');
  const list = main.length ? main : blocks;
  if (!list.length) return { x0: DIAGRAM_W / 2, x1: DIAGRAM_W / 2, y: DIAGRAM_H / 2 };
  return {
    x0: Math.min(...list.map((b) => b.x)),
    x1: Math.max(...list.map((b) => b.x + b.w)),
    y: list[0]!.y + 9,
  };
}

/** Ink marks for the events of a round: arrows for movement, a badge for the rest. */
function EventMarks({
  frame,
  kind,
  arrow,
  river,
}: {
  frame: DiagramFrame;
  kind: BattleReportView['kind'];
  arrow: string;
  river: number | null;
}) {
  const marks: ReactNode[] = [];
  const toward = (s: Side) => (s === 'attacker' ? -1 : 1);
  const walls = lineYs(kind).walls;
  frame.events.forEach((e, i) => {
    const own = spanOf(frame[e.side]);
    const foe = spanOf(frame[e.side === 'attacker' ? 'defender' : 'attacker']);
    const d = toward(e.side);
    const k = `${e.kind}${i}`;
    const line = (path: string, dash?: string) => (
      <path
        key={k}
        d={path}
        fill="none"
        stroke={INK}
        strokeWidth={1.6}
        strokeDasharray={dash}
        markerEnd={`url(#${arrow})`}
        className={styles.bpMark}
      />
    );
    switch (e.kind) {
      case 'charge': {
        const horse = frame[e.side].filter((b) => b.kind === 'horse');
        horse.forEach((b, j) =>
          marks.push(
            <path
              key={`${k}-${j}`}
              d={`M${b.x + b.w / 2} ${b.y + 6 + d * 8}l0 ${d * 22}`}
              fill="none"
              stroke={INK}
              strokeWidth={1.8}
              markerEnd={`url(#${arrow})`}
              className={styles.bpMark}
            />,
          ),
        );
        break;
      }
      case 'volleys': {
        const from = frame[e.side].find((b) => b.kind === 'missile');
        const x = from ? from.x + from.w / 2 : (own.x0 + own.x1) / 2;
        const y = from ? from.y + 4 : own.y;
        marks.push(
          line(
            `M${x - 30} ${y}Q${x - 20} ${(y + foe.y) / 2 - 14} ${x - 34} ${foe.y + d * 12}`,
            '2 3',
          ),
          line(
            `M${x + 30} ${y}Q${x + 40} ${(y + foe.y) / 2 - 14} ${x + 26} ${foe.y + d * 12}`,
            '2 3',
          ),
        );
        break;
      }
      case 'flanked':
        marks.push(
          line(
            `M${own.x1 + 4} ${own.y}C${own.x1 + 50} ${own.y + d * 10} ${foe.x1 + 46} ${foe.y} ${foe.x1 + 8} ${foe.y - d * 4}`,
          ),
        );
        break;
      case 'rout': {
        const cx = (own.x0 + own.x1) / 2;
        for (const dx of [-0.32, 0, 0.32]) {
          const x = cx + dx * (own.x1 - own.x0);
          marks.push(
            <path
              key={`${k}${dx}`}
              d={`M${x} ${own.y - d * 14}l${dx * 20} ${-d * 26}`}
              fill="none"
              stroke={INK}
              strokeWidth={1.6}
              strokeDasharray="4 2"
              markerEnd={`url(#${arrow})`}
              className={styles.bpMark}
            />,
          );
        }
        break;
      }
      case 'pursuit': {
        const cx = (own.x0 + own.x1) / 2;
        marks.push(
          line(`M${cx + 60} ${own.y + d * 12}l0 ${d * 40}`),
          line(`M${cx - 60} ${own.y + d * 12}l0 ${d * 40}`),
        );
        break;
      }
      default: {
        // A round badge with a small drawing of what happened.
        const x =
          e.kind === 'wallsHeld' || e.kind === 'riverHeld' ? DIAGRAM_W / 2 + 120 : own.x1 + 22;
        const y =
          e.kind === 'wallsHeld' && walls !== null
            ? walls + 6
            : e.kind === 'riverHeld' && river !== null
              ? river + 9
              : own.y;
        marks.push(
          <g key={k} className={styles.bpMark}>
            <circle cx={x} cy={y} r={11} fill={PARCH} stroke={INK} strokeWidth={1.2} />
            <path
              d={glyph(e.kind, x, y)}
              fill="none"
              stroke={INK}
              strokeWidth={1.3}
              strokeLinecap="round"
            />
          </g>,
        );
      }
    }
  });
  return <g aria-hidden="true">{marks}</g>;
}

function glyph(kind: string, x: number, y: number): string {
  switch (kind) {
    case 'wallsHeld':
      return `M${x - 6} ${y + 5}v-8h3v2h2v-2h2v2h2v-2h3v8z`;
    case 'wallArchers':
      return `M${x - 6} ${y + 6}v-5h12v5M${x - 3} ${y - 1}l4 -7M${x + 1} ${y - 8}l-2 0.5M${x + 1} ${y - 8}l0.5 2`;
    case 'riverHeld':
      return `M${x - 7} ${y - 2}q3.5 -3 7 0t7 0M${x - 7} ${y + 3}q3.5 -3 7 0t7 0`;
    case 'spearsHeld':
      return `M${x - 4} ${y + 6}v-11M${x} ${y + 6}v-12M${x + 4} ${y + 6}v-11M${x - 5.5} ${y - 3}l1.5 -3l1.5 3M${x - 1.5} ${y - 4}l1.5 -3l1.5 3M${x + 2.5} ${y - 3}l1.5 -3l1.5 3`;
    case 'elephantsScaredHorse':
      return `M${x - 6} ${y + 5}v-6a6 5 0 0 1 12 0v6M${x + 6} ${y - 1}q3 2 1 6`;
    case 'stalemate':
      return `M${x - 6} ${y - 3}h12M${x - 6} ${y + 3}h12`;
    default:
      return `M${x - 4} ${y}h8`;
  }
}

function Blocks({
  frame,
  side,
  color,
  pat,
}: {
  frame: DiagramFrame;
  side: Side;
  color: string;
  pat: Record<string, string>;
}) {
  const fleeing = frame.fleeing === side;
  return (
    <g>
      {frame[side].map((b) => {
        const geo = { x: b.x, y: b.y, width: b.w, height: b.h };
        const style = { ...geo, opacity: fleeing ? 0.55 : 1 };
        return (
          <g key={b.key} data-block={b.key} data-men={b.men}>
            <rect
              className={styles.bpBlock}
              style={style}
              {...geo}
              fill={color}
              stroke={INK}
              strokeWidth={1.1}
              strokeDasharray={fleeing || b.men === 0 ? '3 2' : undefined}
              rx={b.kind === 'horse' ? 3 : 1}
            >
              <title>{t('bpage.men', { men: b.men.toLocaleString('en') })}</title>
            </rect>
            {pat[b.kind] && (
              <rect
                className={styles.bpBlock}
                style={style}
                {...geo}
                fill={`url(#${pat[b.kind]})`}
                pointerEvents="none"
              />
            )}
          </g>
        );
      })}
    </g>
  );
}

export function BattleDiagram({
  r,
  frames,
  frame,
}: {
  r: BattleReportView;
  frames: readonly DiagramFrame[];
  frame: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const f = frames[Math.min(frame, frames.length - 1)]!;
  const ys = lineYs(r.kind);
  const riverY = r.river && r.kind !== 'assault' ? 150 : null;
  const pat = {
    foot: `${uid}foot`,
    missile: `${uid}missile`,
    horse: `${uid}horse`,
    beasts: `${uid}beasts`,
    engines: `${uid}engines`,
  };
  const arrow = `${uid}arrow`;
  const total = frames.length - 1;
  const label =
    f.round === 0
      ? t('bpage.roundStart')
      : t('bpage.round', { n: f.round, total: frames[total]!.round });
  return (
    <svg
      viewBox={`0 0 ${DIAGRAM_W} ${DIAGRAM_H}`}
      className={styles.bpDiagram}
      role="img"
      aria-label={`${t('bpage.diagram')}. ${label}.`}
      data-testid="battle-diagram"
      data-frame={frame}
      data-frames={frames.length}
    >
      <defs>
        <pattern id={pat.foot} width={4} height={6} patternUnits="userSpaceOnUse">
          <path d="M2 0v6" stroke={INK} strokeWidth={0.7} opacity={0.55} />
        </pattern>
        <pattern id={pat.missile} width={5} height={5} patternUnits="userSpaceOnUse">
          <circle cx={2.5} cy={2.5} r={0.9} fill={INK} opacity={0.6} />
        </pattern>
        <pattern id={pat.horse} width={8} height={13} patternUnits="userSpaceOnUse">
          <path d="M1 9l3 -4l3 4" fill="none" stroke={INK} strokeWidth={0.8} opacity={0.6} />
        </pattern>
        <pattern id={pat.beasts} width={10} height={10} patternUnits="userSpaceOnUse">
          <circle cx={5} cy={5} r={2.6} fill="none" stroke={INK} strokeWidth={0.8} opacity={0.6} />
        </pattern>
        <pattern id={pat.engines} width={8} height={10} patternUnits="userSpaceOnUse">
          <path d="M1 1l6 8M7 1l-6 8" stroke={INK} strokeWidth={0.7} opacity={0.6} />
        </pattern>
        <marker
          id={arrow}
          viewBox="0 0 10 10"
          refX={7}
          refY={5}
          markerWidth={6}
          markerHeight={6}
          orient="auto-start-reverse"
        >
          <path d="M0 0L10 5L0 10Z" fill={INK} />
        </marker>
        <radialGradient id={`${uid}vig`} cx="50%" cy="50%" r="70%">
          <stop offset="60%" stopColor={PARCH} />
          <stop offset="100%" stopColor={PARCH_DARK} />
        </radialGradient>
      </defs>
      <rect width={DIAGRAM_W} height={DIAGRAM_H} fill={`url(#${uid}vig)`} />
      <Scenery terrain={r.terrain ?? null} seed={r.seed ?? 1} />
      {riverY !== null && <River y={riverY} />}
      {r.kind === 'relief' && <BesiegedTown y={22} />}
      {ys.walls !== null && <Walls y={ys.walls} townAbove={r.kind === 'assault'} />}
      <Blocks frame={f} side="defender" color={r.defender.color} pat={pat} />
      <Blocks frame={f} side="attacker" color={r.attacker.color} pat={pat} />
      <EventMarks frame={f} kind={r.kind} arrow={arrow} river={riverY} />
      <g aria-hidden="true">
        <rect
          x={DIAGRAM_W - 150}
          y={8}
          width={140}
          height={22}
          fill={PARCH}
          stroke={INK}
          strokeWidth={0.9}
        />
        <text
          x={DIAGRAM_W - 80}
          y={23}
          textAnchor="middle"
          fontSize={12}
          fill={INK}
          fontFamily="var(--book, Georgia, serif)"
          data-testid="battle-round"
        >
          {label}
        </text>
      </g>
      <rect
        x={3}
        y={3}
        width={DIAGRAM_W - 6}
        height={DIAGRAM_H - 6}
        fill="none"
        stroke={INK}
        strokeWidth={1.4}
      />
      <rect
        x={7}
        y={7}
        width={DIAGRAM_W - 14}
        height={DIAGRAM_H - 14}
        fill="none"
        stroke={INK}
        strokeWidth={0.5}
      />
    </svg>
  );
}

/** One side's commander: the general if known, else the realm's ruler, else the realm's emblem. */
function Commander({
  side,
  general,
  men,
  garrison = false,
}: {
  side: BattleReportView['attacker'];
  general: CharacterView | null | undefined;
  men: number;
  /** Review B3: the town's own garrison defended: its governor led it, never the distant ruler. */
  garrison?: boolean;
}) {
  const ruler = general || garrison ? null : rulerOf(side.owner);
  const face = general ? personOf(general) : ruler;
  const who = general ? general.name : ruler ? (rulerName(side.owner) ?? '') : '';
  const role = general
    ? t(garrison ? 'bpage.governor' : 'bpage.general')
    : ruler
      ? t('bpage.ruler')
      : t(garrison ? 'bpage.garrison' : 'bpage.noLeader');
  return (
    <div className={styles.bpCommander} data-testid="battle-commander">
      {face ? (
        <Portrait p={face} size={56} crop="bust" title={who || side.name} />
      ) : (
        <RealmMark id={side.owner} color={side.color} size={44} title={side.name} />
      )}
      <div>
        <b>
          <RealmMark id={side.owner} color={side.color} size={16} /> {side.name}
        </b>
        {who && <div>{who}</div>}
        <small>{role}</small>
        <div>
          <small>{t('bpage.men', { men: men.toLocaleString('en') })}</small>
        </div>
      </div>
    </div>
  );
}

export function BattleReport({
  r,
  onClose,
  generals,
}: {
  r: BattleReportView;
  onClose: () => void;
  /** The generals of the armies that fought, if the app could find them. */
  generals?: { attacker?: CharacterView | null; defender?: CharacterView | null } | undefined;
}) {
  // Owner decision: only the player's own battles get the plan and the commanders; other
  // realms' battles keep the short report (name, prose, losses).
  const full = r.full !== false;
  const frames = useMemo(() => battleFrames(r), [r]);
  const last = frames.length - 1;
  const still = useMemo(() => reducedMotion() || !full, [full]);
  const [frame, setFrame] = useState(still ? last : 0);
  const [playing, setPlaying] = useState(!still);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFrame(still ? last : 0);
    setPlaying(!still);
  }, [r, last, still]);
  useEffect(() => {
    if (!playing) return;
    if (frame >= last) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(
      () => setFrame((n) => Math.min(last, n + 1)),
      frame === 0 ? 700 : STEP_MS,
    );
    return () => window.clearTimeout(id);
  }, [playing, frame, last]);
  useEffect(() => {
    box.current?.focus();
  }, []);

  const f = frames[frame]!;
  const total = frames[last]!.round;
  const roundText = f.round === 0 ? t('bpage.roundStart') : t('bpage.round', { n: f.round, total });
  const men = (side: Side) => r[side].units.reduce((n, u) => n + u.men, 0);
  const sub = [
    r.kind ? t(`bpage.kind.${r.kind}`) : null,
    r.terrain ? t(`terrain.${r.terrain}`) : null,
    r.river && r.kind !== 'assault' ? t('bpage.atRiver') : null,
    r.rounds ? t('bpage.rounds', { n: r.rounds }) : null,
  ].filter(Boolean);

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label={r.title}>
      <div
        className={full ? styles.battlePage : styles.dialogWide}
        data-testid="battle-report"
        data-full={full}
        ref={box}
        tabIndex={-1}
      >
        <header className={styles.bpHeader}>
          <h2 data-testid="battle-name">{r.title}</h2>
          <p className={styles.note}>
            {sub.join(' · ')}
            {r.mineWon !== null && (
              <>
                {' · '}
                <b className={r.mineWon ? styles.good : styles.bad}>
                  {t(r.mineWon ? 'report.victory' : 'report.defeat')}
                </b>
              </>
            )}
          </p>
        </header>
        <div className={full ? styles.bpGrid : undefined}>
          {full && (
            <section className={styles.bpPlan}>
              <BattleDiagram r={r} frames={frames} frame={frame} />
              <div className={styles.bpControls}>
                <button
                  type="button"
                  className={styles.smallButton}
                  onClick={() => {
                    setPlaying(false);
                    setFrame((n) => Math.max(0, n - 1));
                  }}
                  disabled={frame === 0}
                  aria-label={t('bpage.back')}
                  title={t('bpage.back')}
                >
                  ◀
                </button>
                {!still && (
                  <button
                    type="button"
                    className={styles.smallButton}
                    onClick={() => {
                      if (playing) setPlaying(false);
                      else {
                        if (frame >= last) setFrame(0);
                        setPlaying(true);
                      }
                    }}
                    data-testid="battle-play"
                  >
                    {playing ? t('bpage.pause') : t('bpage.play')}
                  </button>
                )}
                <button
                  type="button"
                  className={styles.smallButton}
                  onClick={() => {
                    setPlaying(false);
                    setFrame((n) => Math.min(last, n + 1));
                  }}
                  disabled={frame === last}
                  aria-label={t('bpage.forward')}
                  title={t('bpage.forward')}
                >
                  ▶
                </button>
                <input
                  type="range"
                  min={0}
                  max={last}
                  value={frame}
                  onChange={(e) => {
                    setPlaying(false);
                    setFrame(Number(e.target.value));
                  }}
                  aria-label={t('bpage.roundSlider')}
                  aria-valuetext={roundText}
                  className={styles.grow}
                  data-testid="battle-slider"
                />
                <span aria-live="polite" className={styles.bpRound}>
                  {roundText}
                </span>
              </div>
              <ul className={styles.bpEvents} aria-live="polite">
                {f.events.length ? (
                  f.events.map((e, i) => <li key={i}>{e.caption}</li>)
                ) : (
                  <li className={styles.note}>{f.round === 0 ? ' ' : t('bpage.noEvents')}</li>
                )}
              </ul>
              <p className={styles.note}>
                {t('bpage.legend', { attacker: r.attacker.name, defender: r.defender.name })}
              </p>
            </section>
          )}
          <section>
            {full && (
              <div className={styles.bpCommanders}>
                <Commander side={r.attacker} general={generals?.attacker} men={men('attacker')} />
                <Commander
                  side={r.defender}
                  general={generals?.defender}
                  men={men('defender')}
                  garrison={!r.defenderArmy && !!r.settlement}
                />
              </div>
            )}
            <h3 className={styles.sectionTitle}>{t('bpage.turning')}</h3>
            <div data-testid="battle-prose">
              {r.story.map((line, i) => (
                <p key={i} className={styles.story}>
                  {line}
                </p>
              ))}
            </div>
          </section>
        </div>
        <h3 className={styles.sectionTitle}>{t('bpage.losses')}</h3>
        <div className={styles.sides}>
          {[r.attacker, r.defender].map((side, i) => (
            <section key={i}>
              <h4 className={styles.bpSideName}>
                <RealmMark id={side.owner} color={side.color} size={18} /> {side.name}
              </h4>
              <table className={styles.casualties}>
                <thead>
                  <tr>
                    <th>{t('report.unit')}</th>
                    <th>{t('report.men')}</th>
                    <th>{t('report.lost')}</th>
                  </tr>
                </thead>
                <tbody>
                  {side.units.map((u, k) => (
                    <tr key={k}>
                      <td>
                        <UnitIcon tags={u.tags ?? []} size={16} name={u.name} unit={u.unit} />{' '}
                        {u.name}
                      </td>
                      <td>{u.men}</td>
                      <td>{u.lost}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
        <div className={styles.dialogButtons}>
          <button type="button" className={styles.primary} onClick={onClose}>
            {t('report.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
