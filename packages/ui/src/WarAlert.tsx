/**
 * Owner request (December 2026): when a realm declares war on the player, a declaration card
 * drops in the middle of the screen with the realm's emblem, a red seal and a red glow at the
 * screen's edges, so it cannot be missed. Still when reduced motion is asked for.
 */
import { t } from './i18n.ts';
import { Icon } from './icons/Icon.tsx';
import { RealmMark } from './emblems/RealmMark.tsx';
import { RulerPortrait, rulerName } from './portraits/PortraitOf.tsx';
import styles from './ui.module.css';

export interface WarAlertView {
  /** The realm (or authority) that declared. */
  by: string;
  title: string;
  /** Allies joining them, the player's allies called, and similar. */
  lines: string[];
  /** Where Show on the map goes: their capital, or the town a holy war is called on. */
  at: { col: number; row: number } | null;
}

export function WarDeclarations({
  items,
  onShow,
  onDiplomacy,
  onClose,
}: {
  items: WarAlertView[];
  onShow: (w: WarAlertView) => void;
  onDiplomacy: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <div className={styles.warEdge} aria-hidden="true" />
      <section
        className={styles.warDecl}
        role="alertdialog"
        aria-label={t('war.alert.heading')}
        data-testid="war-alerts"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onClose();
          }
        }}
      >
        <div className={styles.warSeal} aria-hidden="true">
          <Icon name="status_war" size={34} />
        </div>
        <div className={styles.warHeading}>{t('war.alert.heading')}</div>
        {items.slice(0, 4).map((w, i) => (
          <div key={i} className={styles.warItem} data-testid={`war-alert-${i}`}>
            <div className={styles.warTitle}>
              <RealmMark id={w.by} size={30} />
              <RulerPortrait faction={w.by} size={40} title={rulerName(w.by) ?? undefined} />
              <b>{w.title}</b>
            </div>
            {w.lines.map((l, j) => (
              <div key={j} className={styles.warLine}>
                {l}
              </div>
            ))}
            {w.at && (
              <button type="button" className={styles.button} onClick={() => onShow(w)}>
                {t('attack.show')}
              </button>
            )}
          </div>
        ))}
        {items.length > 4 && (
          <div className={styles.warLine}>{t('war.alert.more', { n: items.length - 4 })}</div>
        )}
        <div className={styles.warButtons}>
          <button type="button" className={styles.button} onClick={onDiplomacy}>
            {t('war.alert.diplomacy')}
          </button>
          <button
            type="button"
            className={styles.button}
            onClick={onClose}
            data-testid="war-dismiss"
            autoFocus
          >
            {t('war.alert.ok')}
          </button>
        </div>
      </section>
    </>
  );
}

/** Phase 17a (M8): a realm that fell this turn (built by the app). */
export interface FallenCardView {
  faction: string;
  name: string;
  text: string;
  at: { col: number; row: number } | null;
}

/**
 * Phase 17a (M8): when a realm the player has met is destroyed, a large card with its emblem, its
 * name and who brought it down, and "Show on the map". Realms never met get a small notice instead.
 */
export function RealmFallen({
  items,
  onShow,
  onClose,
}: {
  items: FallenCardView[];
  onShow: (at: { col: number; row: number }) => void;
  onClose: () => void;
}) {
  return (
    <section
      className={styles.fallenDecl}
      role="alertdialog"
      aria-label={t('fallen.heading')}
      data-testid="realm-fallen"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className={styles.warHeading}>{t('fallen.heading')}</div>
      {items.slice(0, 4).map((f, i) => (
        <div key={f.faction} className={styles.warItem} data-testid={`realm-fallen-${i}`}>
          <div className={styles.fallenMark}>
            <RealmMark id={f.faction} size={64} />
          </div>
          <div className={styles.fallenName}>{f.name}</div>
          <div className={styles.warLine}>{f.text}</div>
          {f.at && (
            <button type="button" className={styles.button} onClick={() => onShow(f.at!)}>
              {t('attack.show')}
            </button>
          )}
        </div>
      ))}
      <div className={styles.warButtons}>
        <button
          type="button"
          className={styles.primary}
          onClick={onClose}
          data-testid="realm-fallen-close"
          autoFocus
        >
          {t('fallen.ok')}
        </button>
      </div>
    </section>
  );
}
