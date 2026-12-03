/**
 * The Hall of Chronicles (Phase 16b): a gallery of finished campaigns, and of any game the player
 * placed there. Each entry shows the realm's world at the end and its main numbers, and opens its
 * Chronicle. Removing needs a second click. Display only.
 */
import { useState } from 'react';
import { t } from './i18n.ts';
import styles from './ui.module.css';

export interface HallRowView {
  id: string;
  realmName: string;
  outcome: 'victory' | 'defeat' | 'ended' | 'unfinished';
  /** "1000–1187 CE · 375 turns · Hard". */
  span: string;
  /** "41 towns · 3 ambitions · 2nd of 64 (score 9,140)". */
  numbers: string;
  picture: string;
}

export function HallWindow({
  rows,
  onRead,
  onDownload,
  onRemove,
  onClose,
}: {
  rows: HallRowView[];
  onRead: (id: string) => void;
  onDownload: (id: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}) {
  const [removing, setRemoving] = useState<string | null>(null);
  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t('hall.title')}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.dialogWide} data-testid="hall">
        <h2>{t('hall.title')}</h2>
        <p className={styles.note}>{t('hall.intro')}</p>
        {rows.length === 0 && (
          <p className={styles.note} data-testid="hall-empty">
            {t('hall.empty')}
          </p>
        )}
        <ul className={styles.hallList}>
          {rows.map((r) => (
            <li key={r.id} data-testid={`hall-${r.id}`}>
              {r.picture ? (
                <img className={styles.hallPicture} src={r.picture} alt="" />
              ) : (
                <div className={styles.hallPicture} />
              )}
              <div className={styles.grow}>
                <b>{r.realmName}</b>{' '}
                <span className={styles.hallOutcome} data-outcome={r.outcome}>
                  {t(`hall.outcome.${r.outcome}`)}
                </span>
                <br />
                <small>{r.span}</small>
                <br />
                <small>{r.numbers}</small>
                <div className={styles.hallButtons}>
                  <button
                    type="button"
                    className={styles.button}
                    onClick={() => onRead(r.id)}
                    data-testid="hall-read"
                  >
                    {t('hall.read')}
                  </button>
                  <button type="button" className={styles.button} onClick={() => onDownload(r.id)}>
                    {t('chronicle.download')}
                  </button>
                  {removing === r.id ? (
                    <>
                      <button
                        type="button"
                        className={styles.button}
                        onClick={() => {
                          setRemoving(null);
                          onRemove(r.id);
                        }}
                        data-testid="hall-remove-yes"
                      >
                        {t('hall.removeYes')}
                      </button>
                      <button
                        type="button"
                        className={styles.button}
                        onClick={() => setRemoving(null)}
                      >
                        {t('hall.keep')}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={styles.button}
                      onClick={() => setRemoving(r.id)}
                      data-testid="hall-remove"
                    >
                      {t('hall.remove')}
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" className={styles.button} onClick={onClose}>
          {t('settlement.close')}
        </button>
      </div>
    </div>
  );
}
