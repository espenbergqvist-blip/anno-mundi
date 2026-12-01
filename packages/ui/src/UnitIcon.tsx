/**
 * Small original icons for kinds of troops, chosen from a unit's tags (owner request, Phase 4
 * playtest; made bolder and colour-coded, December 2026). Each is a round badge whose colour tells
 * the arm at a glance (foot, missile, mounted, beasts, engines, ships, guard), with a bold white
 * drawing of the kind inside. 16×16 drawing units.
 */
import type { ReactElement } from 'react';
import { t } from './i18n.ts';
import styles from './ui.module.css';

export type UnitKind =
  | 'guard'
  | 'elephant'
  | 'camel'
  | 'horseArcher'
  | 'heavyCavalry'
  | 'lightCavalry'
  | 'siege'
  | 'naval'
  | 'archer'
  | 'skirmisher'
  | 'spear'
  | 'levy'
  | 'heavyInfantry'
  | 'infantry';

export function unitKind(tags: readonly string[]): UnitKind {
  const has = (x: string) => tags.includes(x);
  if (has('bodyguard')) return 'guard';
  if (has('elephant')) return 'elephant';
  if (has('camel')) return 'camel';
  if (has('cavalry') && has('missile')) return 'horseArcher';
  if (has('cavalry')) return has('light') ? 'lightCavalry' : 'heavyCavalry';
  if (has('siege')) return 'siege';
  if (has('naval')) return 'naval';
  if (has('missile')) return has('light') ? 'skirmisher' : 'archer';
  if (has('spear')) return has('levy') ? 'levy' : 'spear';
  if (has('levy')) return 'levy';
  if (has('heavy') || has('elite')) return 'heavyInfantry';
  return 'infantry';
}

/** The badge colour for each arm, readable on light and dark panels alike. */
const ARM: Record<UnitKind, string> = {
  guard: '#8e1f2c',
  heavyInfantry: '#3d5a80',
  infantry: '#4f6d8f',
  spear: '#2f6f73',
  levy: '#6b7b6e',
  archer: '#3f7d3a',
  skirmisher: '#5f8f3a',
  heavyCavalry: '#9a6a12',
  lightCavalry: '#b98a28',
  horseArcher: '#a7731c',
  camel: '#a86d38',
  elephant: '#6a4c8c',
  siege: '#6e4a2e',
  naval: '#1f6f99',
};

const S = {
  fill: 'none',
  stroke: '#fff',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

const horse = (
  <path
    {...S}
    d="M2.5 13 L4 9 Q4.5 6.5 7 6.5 L10 6.5 L12 3.5 L13.5 4.5 L12.5 7 L12.5 9 M4 9 L4 13 M10.5 9 L10.5 13 M7 9 L7 13"
  />
);

const DRAW: Record<UnitKind, ReactElement> = {
  // A banner with a crown: a leader's own guard.
  guard: (
    <>
      <path {...S} d="M3 14 L3 2 M3 2.5 L12 2.5 L10 5 L12 7.5 L3 7.5" />
      <path {...S} d="M6 13 L6.5 10.5 L8 12 L9.5 10.5 L11 12 L12.5 10.5 L13 13 Z" />
    </>
  ),
  elephant: (
    <path
      {...S}
      d="M3 13 L3 8 Q3 4 7.5 4 Q12 4 12.5 7 L14 9 Q14 11 13 12 M12.5 7 Q13 10 11.5 11 M5 13 L5 10 M9.5 13 L9.5 10.5 M3 8 L2 10"
    />
  ),
  camel: (
    <path
      {...S}
      d="M2 13 L3 9 Q4 6 6 7 Q7 4 8.5 7 Q10 4 11 7 L12 4 L14 4.5 L13 6 L12.5 9 M4 9 L4 13 M11.5 9 L11.5 13"
    />
  ),
  horseArcher: (
    <>
      {horse}
      <path {...S} d="M1.5 2 Q5 4.5 1.5 7 M1.5 2 L1.5 7" />
    </>
  ),
  heavyCavalry: (
    <>
      {horse}
      <path {...S} d="M1 2 L9 9" />
    </>
  ),
  lightCavalry: horse,
  siege: (
    <path
      {...S}
      d="M2 13 L14 13 M4 13 L7 8 L10 13 M7 8 L12 2 M11 1.5 L13.5 2.5 L12.5 4 M3 13 a1 1 0 1 0 0.1 0 M11 13 a1 1 0 1 0 0.1 0"
    />
  ),
  naval: (
    <path
      {...S}
      d="M8 2 L8 14 M5.5 4.5 L10.5 4.5 M3 10 Q4 14 8 14 Q12 14 13 10 M8 2 a1 1 0 1 0 0.1 0"
    />
  ),
  archer: <path {...S} d="M5 2 Q12 8 5 14 M5 2 L5 14 M3 8 L13 8 M11 6.5 L13 8 L11 9.5" />,
  skirmisher: <path {...S} d="M3 13 L13 3 M11 3 L13 3 L13 5 M3 9 L9 3" />,
  spear: <path {...S} d="M8 14 L8 4 M6 5.5 L8 1.5 L10 5.5 Z M4 9 Q4 13 8 13.5 Q12 13 12 9 Z" />,
  levy: <path {...S} d="M8 14 L8 5 M5 2 L5 5 L11 5 L11 2 M8 2 L8 5" />,
  heavyInfantry: (
    <path {...S} d="M3 3 L13 3 L13 8 Q13 13 8 14.5 Q3 13 3 8 Z M8 5 L8 12 M5.5 8 L10.5 8" />
  ),
  infantry: <path {...S} d="M4 12 L12 4 M10.5 3 L13 3 L13 5.5 M3 10 L6 13 M2.5 13.5 L4 12" />,
};

export function UnitIcon({ tags, size = 18 }: { tags: readonly string[]; size?: number }) {
  const kind = unitKind(tags);
  return (
    <svg
      className={styles.unitIcon}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      role="img"
      aria-label={t(`unitKind.${kind}`)}
    >
      <title>{t(`unitKind.${kind}`)}</title>
      <circle cx="8" cy="8" r="8" fill={ARM[kind]} />
      <circle cx="8" cy="8" r="7.4" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.6" />
      <g transform="translate(8 8) scale(0.72) translate(-8 -8)">{DRAW[kind]}</g>
    </svg>
  );
}
