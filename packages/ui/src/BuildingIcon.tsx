/**
 * Small original icons for buildings, agents and city size (owner request:
 * a one-page city panel built from icons). Simple line drawings, 16×16.
 */
import { useState, type ReactElement, type ReactNode } from 'react';
import type React from 'react';
import styles from './ui.module.css';

const S = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

const BUILDING: Record<string, ReactElement> = {
  core_government: (
    <path
      {...S}
      d="M3 14 L3 6 L5 6 L5 4 L7 4 L7 6 L9 6 L9 4 L11 4 L11 6 L13 6 L13 14 Z M7 14 L7 10 L9 10 L9 14 M8 1.5 L8 4"
    />
  ),
  walls: (
    <path
      {...S}
      d="M1.5 14 L1.5 6 L4 6 L4 8 L6.5 8 L6.5 6 L9.5 6 L9.5 8 L12 8 L12 6 L14.5 6 L14.5 14 Z M1.5 11 L14.5 11"
    />
  ),
  farms: (
    <path
      {...S}
      d="M8 15 L8 4 M8 6 Q5 5 5 2.5 Q8 3 8 6 M8 6 Q11 5 11 2.5 Q8 3 8 6 M8 10 Q5 9 5 6.5 Q8 7 8 10 M8 10 Q11 9 11 6.5 Q8 7 8 10"
    />
  ),
  markets: (
    <path
      {...S}
      d="M2 6 L8 2 L14 6 Z M3 6 L3 13 M13 6 L13 13 M1.5 13.5 L14.5 13.5 M6 13 L6 9 L10 9 L10 13"
    />
  ),
  roads: <path {...S} d="M5 15 L7 1 M11 15 L9 1 M8 3 L8 4.5 M8 7 L8 9 M8 11.5 L8 13.5" />,
  ports: (
    <path
      {...S}
      d="M8 2 L8 14 M5.5 4.5 L10.5 4.5 M3 10 Q4 14 8 14 Q12 14 13 10 M8 2 a1 1 0 1 0 0.1 0"
    />
  ),
  mines: <path {...S} d="M3 13 L11 5 M8 2.5 Q12 2 13.5 3.5 Q14 7 13.5 8 Q12 5 8 2.5 Z" />,
  health: (
    <path
      {...S}
      d="M6 2.5 L10 2.5 L10 6 L13.5 6 L13.5 10 L10 10 L10 13.5 L6 13.5 L6 10 L2.5 10 L2.5 6 L6 6 Z"
    />
  ),
  religion: (
    <path
      {...S}
      d="M3 14 L13 14 L13 9 Q13 4.5 8 4.5 Q3 4.5 3 9 Z M8 4.5 L8 1.5 M6.5 2.5 L9.5 2.5 M7 14 L7 11 Q8 10 9 11 L9 14"
    />
  ),
  learning: (
    <path
      {...S}
      d="M2 3.5 Q5 2.5 8 4 Q11 2.5 14 3.5 L14 13 Q11 12 8 13.5 Q5 12 2 13 Z M8 4 L8 13.5"
    />
  ),
  barracks: (
    <path
      {...S}
      d="M8 2 Q13 2 13 8 L13 10 L10 10 L10 14 L6 14 L6 10 L3 10 L3 8 Q3 2 8 2 Z M3 7 L13 7"
    />
  ),
  archery: <path {...S} d="M5 2 Q12 8 5 14 M5 2 L5 14 M3 8 L13 8 M11 6.5 L13 8 L11 9.5" />,
  stables: (
    <path
      {...S}
      d="M4 3 Q2.5 9 4.5 13 L6.5 13 Q5 9 6 5 Q8 3.5 10 5 Q11 9 9.5 13 L11.5 13 Q13.5 9 12 3 Q8 0.5 4 3 Z"
    />
  ),
  siege_works: (
    <path {...S} d="M2 13 L14 13 M4 13 L7 8 L10 13 M7 8 L12 2 M11 1.5 L13.5 2.5 L12.5 4" />
  ),
  elephant_stables: (
    <path
      {...S}
      d="M3 13 L3 8 Q3 4 7.5 4 Q12 4 12.5 7 L14 9 Q14 11 13 12 M5 13 L5 10 M9.5 13 L9.5 10.5"
    />
  ),
  landmark: (
    <path
      {...S}
      d="M8 1.5 L13 5 L13 14 L3 14 L3 5 Z M5.5 14 L5.5 9 L10.5 9 L10.5 14 M8 1.5 L8 0.5 M6 6.5 L10 6.5"
    />
  ),
  unique: (
    <path
      {...S}
      d="M8 1.5 L9.9 6 L14.5 6.3 L11 9.3 L12.1 14 L8 11.5 L3.9 14 L5 9.3 L1.5 6.3 L6.1 6 Z"
    />
  ),
};

/** Icon key for a building chain: its own id, its category, or a fallback. */
export function buildingKey(chain: string, category?: string): string {
  if (BUILDING[chain]) return chain;
  if (category === 'religion' || chain.startsWith('worship')) return 'religion';
  if (chain.startsWith('landmark_')) return 'landmark';
  if (category === 'unique') return 'unique';
  if (category === 'learning') return 'learning';
  return 'core_government';
}

export function BuildingIcon({
  chain,
  category,
  size = 18,
}: {
  chain: string;
  category?: string;
  size?: number;
}) {
  return (
    <svg
      className={styles.gridIcon}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      {BUILDING[buildingKey(chain, category)]}
    </svg>
  );
}

const AGENT: Record<string, ReactElement> = {
  diplomat: (
    <path
      {...S}
      d="M4 2 L12 2 L12 12 Q12 14 10 14 L4 14 Q2 14 2 12 L4 12 L4 2 M6 5 L10 5 M6 8 L10 8"
    />
  ),
  spy: <path {...S} d="M1.5 8 Q8 1.5 14.5 8 Q8 14.5 1.5 8 Z M8 6 a2 2 0 1 0 0.1 0" />,
  assassin: <path {...S} d="M8 1.5 L9.5 9 L6.5 9 Z M5 9.5 L11 9.5 M8 9.5 L8 14" />,
  merchant: (
    <path
      {...S}
      d="M5 5 Q3 8 3 11 Q3 14 8 14 Q13 14 13 11 Q13 8 11 5 Z M5 5 L11 5 M6 2.5 L8 5 L10 2.5"
    />
  ),
  cleric: <path {...S} d="M6 14 L6 6 L10 6 L10 14 Z M8 6 Q6.5 4 8 1.5 Q9.5 4 8 6" />,
};

export function AgentIcon({ kind, size = 18 }: { kind: string; size?: number }) {
  return (
    <svg
      className={styles.gridIcon}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      {AGENT[kind] ?? AGENT['diplomat']}
    </svg>
  );
}

/** A small crown (capital). */
export function CrownIcon({ size = 16 }: { size?: number }) {
  return (
    <svg className={styles.crownIcon} width={size} height={size} viewBox="0 0 16 16" role="img">
      <path
        d="M2 12 L2.5 5 L5.5 8.5 L8 3.5 L10.5 8.5 L13.5 5 L14 12 Z"
        fill="#e8b923"
        stroke="#5a3a1e"
        strokeWidth="1"
      />
    </svg>
  );
}

/** City size: a little skyline whose number of towers grows with the tier (1–6). */
export function SizeIcon({ tier, size = 16 }: { tier: number; size?: number }) {
  const towers = Math.max(1, Math.min(6, tier));
  const w = 4 + towers * 3;
  return (
    <svg
      className={styles.gridIcon}
      width={(size * w) / 16}
      height={size}
      viewBox={`0 0 ${w} 16`}
      role="img"
    >
      {Array.from({ length: towers }, (_, i) => (
        <rect
          key={i}
          x={2 + i * 3}
          y={14 - 5 - (i % 2) * 3}
          width={2.4}
          height={5 + (i % 2) * 3}
          fill="currentColor"
        />
      ))}
      <line x1={1} y1={14.5} x2={w - 1} y2={14.5} stroke="currentColor" strokeWidth={1} />
    </svg>
  );
}

/** A grid cell: an icon with a number badge, optional green progress fill and greyed state. */
export function Tile({
  icon,
  badge,
  progress,
  dim,
  selected,
  title,
  onClick,
  testId,
  info,
  corner,
}: {
  icon: ReactElement;
  badge?: string | number;
  /** 0–1: how far along a build or recruitment is (drawn as green fill from the bottom). */
  progress?: number;
  dim?: boolean;
  selected?: boolean;
  title: string;
  onClick?: (() => void) | undefined;
  testId?: string;
  /** Shown in a card on hover or focus: what the thing is and does (owner request). */
  info?: ReactNode;
  /** A small mark in the top-left corner (e.g. a hammer for construction). */
  corner?: string;
}) {
  const cls = [
    styles.tile,
    dim ? styles.tileDim : '',
    selected ? styles.tileOn : '',
    onClick ? styles.tileClick : '',
  ].join(' ');
  const body = (
    <>
      {progress !== undefined && (
        <span
          className={styles.tileProgress}
          style={{ height: `${Math.round(progress * 100)}%` }}
        />
      )}
      <span className={styles.tileIcon}>{icon}</span>
      {badge !== undefined && <span className={styles.tileBadge}>{badge}</span>}
      {corner && <span className={styles.tileCorner}>{corner}</span>}
    </>
  );
  // The card is placed on the screen (fixed), under the tile and kept inside the window, so the
  // panel's scrolling never cuts it off.
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const show = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const width = 240;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - width - 8, r.left + r.width / 2 - width / 2),
    );
    const below = r.bottom + 4;
    setAt({ left, top: below + 180 > window.innerHeight ? Math.max(8, r.top - 184) : below });
  };
  const hover = info
    ? {
        onMouseEnter: (ev: React.MouseEvent<HTMLElement>) => show(ev.currentTarget),
        onMouseLeave: () => setAt(null),
        onFocus: (ev: React.FocusEvent<HTMLElement>) => show(ev.currentTarget),
        onBlur: () => setAt(null),
      }
    : {};
  const card =
    info && at ? (
      <span className={styles.tileCard} role="tooltip" style={{ left: at.left, top: at.top }}>
        {info}
      </span>
    ) : null;
  return onClick ? (
    <span className={styles.tileWrap} {...hover}>
      <button
        type="button"
        className={cls}
        title={info ? undefined : title}
        aria-label={title}
        onClick={onClick}
        data-testid={testId}
      >
        {body}
      </button>
      {card}
    </span>
  ) : (
    <span className={styles.tileWrap} tabIndex={0} {...hover}>
      <span
        className={cls}
        title={info ? undefined : title}
        aria-label={title}
        data-testid={testId}
      >
        {body}
      </span>
      {card}
    </span>
  );
}
