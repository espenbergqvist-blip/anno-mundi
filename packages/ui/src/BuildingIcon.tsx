/**
 * Building, agent and city-size icons (owner request: a one-page city panel built from icons).
 * Since Phase 12a the drawings come from the shared icon set (icons/glyphs.ts); this file keeps
 * its earlier API.
 */
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import type React from 'react';
import { Icon } from './icons/Icon.tsx';
import { iconForAgent, iconForBuilding } from './icons/iconFor.ts';
import { buildingPicture } from './simpleArt/buildings.ts';
import styles from './ui.module.css';

/** The building roles that have their own description (locale keys `building.role.*`). */
const ROLE_KEYS = new Set([
  'core_government',
  'walls',
  'farms',
  'markets',
  'roads',
  'ports',
  'mines',
  'health',
  'religion',
  'learning',
  'barracks',
  'archery',
  'stables',
  'siege_works',
  'elephant_stables',
  'landmark',
  'foundation',
  'unique',
]);

/** Role key for a building chain: its own id, its category, or a fallback. */
export function buildingKey(chain: string, category?: string): string {
  if (ROLE_KEYS.has(chain)) return chain;
  if (category === 'religion' || chain.startsWith('worship')) return 'religion';
  if (chain.startsWith('landmark_')) return 'landmark';
  if (chain.startsWith('foundation_')) return 'foundation';
  if (category === 'unique') return 'unique';
  if (category === 'learning') return 'learning';
  return 'core_government';
}

export function BuildingIcon({
  chain,
  category,
  level,
  size = 18,
}: {
  chain: string;
  category?: string;
  /** Which step of the building: each has its own picture (owner, 28 December 2026). */
  level?: number;
  size?: number;
}) {
  const own = buildingPicture(chain, level);
  if (own)
    return (
      <svg
        className={styles.gridIcon}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden
        dangerouslySetInnerHTML={{ __html: own }}
      />
    );
  const name = iconForBuilding({ id: chain, category });
  return <Icon className={styles.gridIcon} name={name} size={size} />;
}

export function AgentIcon({ kind, size = 18 }: { kind: string; size?: number }) {
  return <Icon className={styles.gridIcon} name={iconForAgent(kind)} size={size} />;
}

/** A small crown (capital). Decorative unless given a label (Phase 12b: screen readers). */
export function CrownIcon({ size = 16, label }: { size?: number; label?: string }) {
  return (
    <svg
      className={styles.crownIcon}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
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
export function SizeIcon({
  tier,
  size = 16,
  label,
}: {
  tier: number;
  size?: number;
  label?: string;
}) {
  const towers = Math.max(1, Math.min(6, tier));
  const w = 4 + towers * 3;
  return (
    <svg
      className={styles.gridIcon}
      width={(size * w) / 16}
      height={size}
      viewBox={`0 0 ${w} 16`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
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
  /** Highlighted or not, for a tile that can be (else left out). */
  selected?: boolean | undefined;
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
  const [at, setAt] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const show = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const width = 240;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - width - 8, r.left + r.width / 2 - width / 2),
    );
    const below = r.bottom + 4;
    // Above the tile when there is little room below it, whatever the card's height.
    if (below + 300 > window.innerHeight && r.top > window.innerHeight / 2)
      setAt({ left, bottom: window.innerHeight - r.top + 4 });
    else setAt({ left, top: below });
  };
  // Owner bug report (December 2026): a card sometimes stayed open after the pointer moved away.
  // The browser can miss "mouse left" when the tile changes under the pointer (a click that starts
  // a build) or the pointer moves fast, so while a card is open every pointer move is checked
  // against the tile, and scrolling or a click elsewhere closes it. Focus opens a card only when
  // it came from the keyboard, so a clicked tile does not keep its card.
  const wrap = useRef<HTMLElement | null>(null);
  const keyboard = useRef(false);
  const open = at !== null;
  useEffect(() => {
    if (!open) return;
    const hide = () => {
      keyboard.current = false;
      setAt(null);
    };
    const onMove = (e: PointerEvent) => {
      if (keyboard.current) return;
      const r = wrap.current?.getBoundingClientRect();
      if (
        !r ||
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        hide();
    };
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) hide();
    };
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('blur', hide);
    return () => {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('blur', hide);
    };
  }, [open]);
  const hover = info
    ? {
        ref: (el: HTMLElement | null) => {
          wrap.current = el;
        },
        onPointerEnter: (ev: React.PointerEvent<HTMLElement>) => {
          keyboard.current = false;
          show(ev.currentTarget);
        },
        onPointerLeave: () => {
          if (!keyboard.current) setAt(null);
        },
        onFocus: (ev: React.FocusEvent<HTMLElement>) => {
          const el = ev.target as HTMLElement;
          if (!el.matches?.(':focus-visible')) return;
          keyboard.current = true;
          show(ev.currentTarget);
        },
        onBlur: () => {
          keyboard.current = false;
          setAt(null);
        },
      }
    : {};
  const card =
    info && at ? (
      <span className={styles.tileCard} role="tooltip" style={at}>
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
        aria-pressed={selected}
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
