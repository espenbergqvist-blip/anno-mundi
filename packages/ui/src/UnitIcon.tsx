/**
 * Small original icons for kinds of troops, chosen from a unit's tags (owner request, Phase 4
 * playtest; made bolder and colour-coded, December 2026). Each is a round badge whose colour tells
 * the arm at a glance (foot, missile, mounted, beasts, engines, ships, guard), with a bold white
 * drawing of the kind inside. Since Phase 12a the drawing comes from the shared icon set.
 */
import { GLYPHS } from './icons/glyphs.ts';
import { iconForUnit } from './icons/iconFor.ts';
import { soldierPicture } from './simpleArt/soldiers.ts';
import { t } from './i18n.ts';
import { ARM, unitKind, type UnitKind } from './unitKind.ts';
import styles from './ui.module.css';

export { unitKind, type UnitKind };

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
  // Each soldier's own simple picture (owner, 28 December 2026); else the glyph of its kind.
  const drawing =
    (unit ? soldierPicture(unit) : undefined) ??
    GLYPHS[iconForUnit({ tags, name, id: unit })] ??
    '';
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
        transform="translate(12 12) scale(0.72) translate(-12 -12)"
        fill="#fff"
        style={{
          color: '#fff',
          ['--icon-accent' as string]: 'rgba(255,255,255,0.68)',
          ['--icon-ground' as string]: ARM[kind],
        }}
        dangerouslySetInnerHTML={{ __html: drawing }}
      />
    </svg>
  );
}
