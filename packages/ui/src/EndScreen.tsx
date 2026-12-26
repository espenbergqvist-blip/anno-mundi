/** Victory, defeat and the final ranking (Phase 7; brief §5.14). */
import { t } from './i18n.ts';
import styles from './ui.module.css';
import type { OutcomeView } from './views.ts';

type Part = keyof NonNullable<OutcomeView['parts']>;
const PARTS: readonly Part[] = [
  'settlements',
  'people',
  'treasury',
  'learning',
  'standing',
  'buildings',
];
/**
 * Design review, batch 4: the part the realm is remembered for. The parts run on different
 * scales (a town is 100 points, standing rarely passes 100), so each is weighed before comparing.
 */
const WEIGHT: Record<Part, number> = {
  settlements: 1,
  people: 2,
  treasury: 4,
  learning: 2,
  standing: 40,
  buildings: 2,
};
export function verdictPart(parts: NonNullable<OutcomeView['parts']>): Part {
  let best: Part = 'settlements';
  for (const p of PARTS) if (parts[p] * WEIGHT[p] > parts[best] * WEIGHT[best]) best = p;
  return best;
}

export function EndScreen({
  outcome,
  me,
  realmName,
  earned = [],
  onContinue,
  onNewGame,
  onChronicle,
  onHall,
  onTryNeighbour,
}: {
  outcome: OutcomeView;
  me: string | null;
  /** The player's realm, for the verdict line. */
  realmName?: string | undefined;
  /** Titles of the achievements earned during this campaign. */
  earned?: readonly string[];
  onContinue: () => void;
  /** Left out online (owner request, 22 December 2026): a new game there would not be online. */
  onNewGame?: (() => void) | undefined;
  onChronicle?: (() => void) | undefined;
  onHall?: (() => void) | undefined;
  onTryNeighbour?: ((factionId: string) => void) | undefined;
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
        {realmName && (
          <p className={styles.verdict} data-testid="end-verdict">
            {outcome.kind === 'defeat' && outcome.faction === me
              ? t('end.verdict.defeat', { realm: realmName })
              : outcome.parts
                ? t(`end.verdict.${verdictPart(outcome.parts)}`, { realm: realmName })
                : null}
          </p>
        )}
        {outcome.legacy && (
          <p className={styles.note} data-testid="end-legacy">
            {t(outcome.legacy.key, { ...outcome.legacy.params, realm: realmName ?? '' })}
          </p>
        )}
        {outcome.parts && (
          <>
            <h3 className={styles.sectionTitle}>{t('end.parts')}</h3>
            <dl className={styles.facts} data-testid="end-parts">
              {PARTS.map((p) => (
                <span key={p} style={{ display: 'contents' }}>
                  <dt>{t(`end.part.${p}`)}</dt>
                  <dd>{outcome.parts![p].toLocaleString('en')}</dd>
                </span>
              ))}
            </dl>
          </>
        )}
        {earned.length > 0 && (
          <p className={styles.note} data-testid="end-earned">
            {t('end.earned', { list: earned.join(' · ') })}
          </p>
        )}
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
          {onNewGame && (
            <button
              type="button"
              className={styles.button}
              onClick={onNewGame}
              data-testid="end-new-game"
            >
              {t('top.newGame')}
            </button>
          )}
        </p>
        <p>
          {onChronicle && (
            <button
              type="button"
              className={styles.smallButton}
              onClick={onChronicle}
              data-testid="end-chronicle"
            >
              {t('end.readChronicle')}
            </button>
          )}{' '}
          {onHall && (
            <button type="button" className={styles.smallButton} onClick={onHall}>
              {t('hall.open')}
            </button>
          )}{' '}
          {onTryNeighbour && outcome.neighbour && (
            <button
              type="button"
              className={styles.smallButton}
              onClick={() => onTryNeighbour(outcome.neighbour!.id)}
              data-testid="end-try"
            >
              {t('end.tryNeighbour', { realm: outcome.neighbour.name })}
            </button>
          )}
        </p>
      </div>
    </div>
  );
}
