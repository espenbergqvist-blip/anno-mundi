/** Victory, defeat and the final ranking (Phase 7; brief §5.14). */
import { t } from './i18n.ts';
import styles from './ui.module.css';
import type { OutcomeView } from './views.ts';

export function EndScreen({
  outcome,
  me,
  onContinue,
  onNewGame,
}: {
  outcome: OutcomeView;
  me: string | null;
  onContinue: () => void;
  onNewGame: () => void;
}) {
  const title =
    outcome.kind === 'victory'
      ? outcome.faction === me
        ? t('end.victory')
        : t('end.victoryOf', {
            name: outcome.ranking.find((r) => r.faction === outcome.faction)?.name ?? '',
          })
      : outcome.kind === 'defeat'
        ? t('end.defeat')
        : t('end.ended', { year: outcome.year });
  const myRank = outcome.ranking.findIndex((r) => r.faction === me);
  const top = outcome.ranking.slice(0, 10);
  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label={title}>
      <div className={styles.dialog} data-testid="end-screen">
        <h2>{title}</h2>
        <p className={styles.note}>{t(`end.reason.${outcome.reason}`, { year: outcome.year })}</p>
        <h3 className={styles.sectionTitle}>{t('end.ranking')}</h3>
        <ol className={styles.list} data-testid="ranking">
          {top.map((r) => (
            <li key={r.faction} className={r.faction === me ? styles.tileOn : ''}>
              <span className={styles.grow}>{r.name}</span>
              <b>{r.score.toLocaleString('en')}</b>
            </li>
          ))}
        </ol>
        {myRank >= 10 && (
          <p className={styles.note}>
            {t('end.yourRank', { rank: myRank + 1, score: outcome.ranking[myRank]!.score })}
          </p>
        )}
        <p>
          <button
            type="button"
            className={styles.button}
            onClick={onContinue}
            data-testid="end-continue"
          >
            {t('end.continue')}
          </button>{' '}
          <button type="button" className={styles.button} onClick={onNewGame}>
            {t('top.newGame')}
          </button>
        </p>
      </div>
    </div>
  );
}
