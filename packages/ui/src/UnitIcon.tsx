/**
 * Small original icons for kinds of troops, chosen from a unit's tags (owner request, Phase 4
 * playtest; made bolder and colour-coded, December 2026). Each is a round badge whose colour tells
 * the arm at a glance (foot, missile, mounted, beasts, engines, ships, guard), with a bold white
 * drawing of the kind inside. Since Phase 12a the drawing comes from the shared icon set.
 */
import { GLYPHS } from './icons/glyphs.ts';
import { iconForUnit } from './icons/iconFor.ts';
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

/**
 * A kind's glyph when only the tags are known; with a name the finer mapping in iconFor.ts picks
 * sword, axe, crossbow, gun or the kind of ship.
 */
export function UnitIcon({
  tags,
  size = 18,
  name,
  unit,
}: {
  tags: readonly string[];
  size?: number;
  /** The unit's name, when known: picks a more specific glyph (e.g. crossbow, axe, ship type). */
  name?: string;
  /** Phase 17a (M1): the unit's id, when known: its culture picks the kind of bow. */
  unit?: string | undefined;
}) {
  const kind = unitKind(tags);
  const glyph = iconForUnit({ tags, name, id: unit });
  return (
    <svg
      className={styles.unitIcon}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={t(`unitKind.${kind}`)}
    >
      <title>{t(`unitKind.${kind}`)}</title>
      <circle cx="12" cy="12" r="12" fill={ARM[kind]} />
      <circle
        cx="12"
        cy="12"
        r="11.1"
        fill="none"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="0.9"
      />
      <g
        transform="translate(12 12) scale(0.7) translate(-12 -12)"
        fill="#fff"
        style={{ color: '#fff', ['--icon-accent' as string]: 'rgba(255,255,255,0.78)' }}
        dangerouslySetInnerHTML={{ __html: GLYPHS[glyph] ?? '' }}
      />
    </svg>
  );
}
