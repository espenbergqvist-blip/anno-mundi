/**
 * Owner request (22 December 2026): when another realm proposes a deal (an alliance, trade rights,
 * military access, peace…), a card opens in the middle of the screen so the offer is not missed.
 * It can be answered there or in the Diplomacy window.
 */
import { t } from './i18n.ts';
import type { OfferView } from './Diplomacy.tsx';
import { RealmMark } from './emblems/RealmMark.tsx';
import { RulerPortrait, rulerName } from './portraits/PortraitOf.tsx';
import styles from './ui.module.css';

export function OfferAlerts({
  items,
  onAnswer,
  onDiplomacy,
  onClose,
}: {
  items: OfferView[];
  onAnswer: (offerId: string, accept: boolean) => void;
  onDiplomacy: () => void;
  onClose: () => void;
}) {
  return (
    <section
      className={styles.warDecl}
      role="alertdialog"
      aria-label={t('offer.alert.heading')}
      data-testid="offer-alerts"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className={styles.warHeading}>{t('offer.alert.heading')}</div>
      {items.slice(0, 4).map((o) => (
        <div key={o.id} className={styles.warItem} data-testid={`offer-alert-${o.id}`}>
          <div className={styles.warTitle}>
            <RealmMark id={o.from} size={30} />
            <RulerPortrait faction={o.from} size={40} title={rulerName(o.from) ?? undefined} />
            <b>{t('offer.alert.title', { realm: o.fromName })}</b>
          </div>
          {o.items.map((i, j) => (
            <div key={j} className={styles.warLine}>
              {t(i.key, i.params)}
            </div>
          ))}
          <div className={styles.warLine}>{t('offer.alert.until', { year: o.expiresYear })}</div>
          <div className={styles.warButtons}>
            <button
              type="button"
              className={styles.button}
              onClick={() => onAnswer(o.id, true)}
              data-testid={`offer-accept-${o.id}`}
            >
              {t('diplomacy.accept')}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => onAnswer(o.id, false)}
              data-testid={`offer-decline-${o.id}`}
            >
              {t('diplomacy.decline')}
            </button>
          </div>
        </div>
      ))}
      {items.length > 4 && (
        <div className={styles.warLine}>{t('offer.alert.more', { n: items.length - 4 })}</div>
      )}
      <div className={styles.warButtons}>
        <button type="button" className={styles.button} onClick={onDiplomacy}>
          {t('war.alert.diplomacy')}
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={onClose}
          data-testid="offer-later"
          autoFocus
        >
          {t('offer.alert.later')}
        </button>
      </div>
    </section>
  );
}
