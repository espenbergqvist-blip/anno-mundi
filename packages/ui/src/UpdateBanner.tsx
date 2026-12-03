import { t } from './i18n.ts';
import styles from './ui.module.css';

/** Phase 16a: a new version of the game is ready; it starts when the player reloads. */
export function UpdateBanner({ onReload }: { onReload: () => void }) {
  return (
    <div className={styles.updateBanner} role="status" data-testid="update-banner">
      <span>{t('update.ready')}</span>
      <button type="button" className={styles.smallButton} onClick={onReload}>
        {t('update.reload')}
      </button>
    </div>
  );
}
