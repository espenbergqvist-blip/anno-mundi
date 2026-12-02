/**
 * Owner request (December 2026): when another realm attacks the player during the turn, a card
 * says so plainly, with the outcome and the losses, and can show the place or the battle report.
 * It arrives with a short shake and a pulsing mark (still when reduced motion is asked for).
 */
import { t } from './i18n.ts';
import { Icon } from './icons/Icon.tsx';
import { RealmMark } from './emblems/RealmMark.tsx';
import styles from './ui.module.css';
import type { BattleReportView } from './views.ts';

export interface AttackAlertView {
  title: string;
  attacker: string;
  won: boolean;
  outcome: string;
  losses: string;
  col: number;
  row: number;
  settlement: string | null;
  report: BattleReportView;
}

export function AttackAlerts({
  items,
  onShow,
  onReport,
  onClose,
}: {
  items: AttackAlertView[];
  onShow: (a: AttackAlertView) => void;
  onReport: (a: AttackAlertView) => void;
  onClose: () => void;
}) {
  return (
    <section
      className={styles.attackAlerts}
      role="alert"
      aria-label={t('attack.heading')}
      data-testid="attack-alerts"
    >
      {items.slice(0, 3).map((a, i) => (
        <div
          key={i}
          className={`${styles.attackCard} ${a.won ? styles.attackWon : styles.attackLost}`}
          data-testid={`attack-${i}`}
        >
          <div className={styles.attackHead}>
            <span className={styles.attackMark}>
              <Icon name="status_war" size={26} />
            </span>
            <RealmMark id={a.attacker} size={22} />
            <b>{a.title}</b>
          </div>
          <div className={styles.attackOutcome} data-testid={`attack-outcome-${i}`}>
            {a.outcome}
          </div>
          <div className={styles.attackLosses}>{a.losses}</div>
          <div className={styles.attackButtons}>
            <button type="button" className={styles.button} onClick={() => onShow(a)}>
              {t('attack.show')}
            </button>
            <button type="button" className={styles.button} onClick={() => onReport(a)}>
              {t('attack.report')}
            </button>
          </div>
        </div>
      ))}
      {items.length > 3 && (
        <div className={styles.attackMore}>{t('attack.more', { n: items.length - 3 })}</div>
      )}
      <button
        type="button"
        className={styles.attackDismiss}
        onClick={onClose}
        data-testid="attack-dismiss"
      >
        {t('notice.dismiss')}
      </button>
    </section>
  );
}
