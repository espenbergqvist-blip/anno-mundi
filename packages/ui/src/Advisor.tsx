import { useState } from 'react';
import { t } from './i18n.ts';
import { Initial } from './Court.tsx';
import styles from './ui.module.css';
import type { CharacterView } from './views.ts';

/** Phase 15b: the advisor's hints, most urgent first (already in the player's language). */
export interface AdvisorView {
  counsellor: CharacterView | null;
  hints: { id: string; text: string; settlement?: string | undefined }[];
}

/**
 * The advisor (Phase 15b): a courtier's portrait and one hint at a time. Each hint can be
 * dismissed; "Show me" selects the town it is about. Settings can switch the advisor off.
 */
export function AdvisorCard({
  v,
  onDismiss,
  onShow,
  onOff,
}: {
  v: AdvisorView;
  onDismiss: (id: string) => void;
  onShow: (settlement: string) => void;
  onOff: () => void;
}) {
  const [folded, setFolded] = useState(false);
  const hint = v.hints[0];
  if (!hint) return null;
  const c = v.counsellor;
  if (folded)
    return (
      <button
        type="button"
        className={styles.advisorFolded}
        onClick={() => setFolded(false)}
        title={t('advisor.unfold')}
        aria-label={t('advisor.unfold')}
        data-testid="advisor-unfold"
      >
        {c ? <Initial c={c} size={36} /> : <span aria-hidden="true">✎</span>}
        <span className={styles.advisorCount}>{v.hints.length}</span>
      </button>
    );
  return (
    <aside className={styles.advisorCard} aria-label={t('advisor.title')} data-testid="advisor">
      <div className={styles.advisorHead}>
        {c && <Initial c={c} size={48} />}
        <div>
          <b>{c ? c.name : t('advisor.title')}</b>
          <small>
            {c ? t('advisor.role') : ''}
            {v.hints.length > 1 ? ` · ${t('advisor.more', { n: v.hints.length - 1 })}` : ''}
          </small>
        </div>
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => setFolded(true)}
          title={t('advisor.fold')}
          aria-label={t('advisor.fold')}
          data-testid="advisor-fold"
        >
          ▾
        </button>
      </div>
      <p data-testid="advisor-hint">{hint.text}</p>
      <div className={styles.dialogButtons}>
        {hint.settlement && (
          <button
            type="button"
            className={styles.smallButton}
            onClick={() => onShow(hint.settlement!)}
            data-testid="advisor-show"
          >
            {t('advisor.show')}
          </button>
        )}
        <button
          type="button"
          className={styles.smallButton}
          onClick={() => onDismiss(hint.id)}
          data-testid="advisor-dismiss"
        >
          {t('advisor.dismiss')}
        </button>
        <button
          type="button"
          className={styles.linkButton}
          onClick={onOff}
          data-testid="advisor-off"
        >
          {t('advisor.off')}
        </button>
      </div>
    </aside>
  );
}
