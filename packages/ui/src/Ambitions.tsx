/**
 * The Ambitions window (Phase 15a; Build Prompt v3, Pillar F item 1): every ambition of the realm,
 * all open at once once their era has begun, each a chain of steps with what it still needs and
 * what finishing it brings.
 */
import { t } from './i18n.ts';
import { effectText } from './SettlementPanel.tsx';
import styles from './ui.module.css';

type Line = { key: string; params: Record<string, string | number> };
export interface AmbitionRowView {
  id: string;
  title: string;
  text: string;
  era: string;
  open: boolean;
  opensYear: number;
  done: number;
  steps: {
    title: string;
    state: 'done' | 'current' | 'later';
    needs: (Line & { have: number; want: number; done: boolean })[];
  }[];
  reward: { coin: number; incomeTurns: number; reputation: number; standing: number };
  bonus: { kind: string; value: number }[];
}
export interface AmbitionsView {
  rows: AmbitionRowView[];
  finished: number;
}

function rewardText(r: AmbitionRowView): string {
  const parts: string[] = [];
  if (r.reward.incomeTurns)
    parts.push(
      r.reward.coin
        ? t('ambition.reward.coin', { n: r.reward.coin, turns: r.reward.incomeTurns })
        : t('ambition.reward.turns', { turns: r.reward.incomeTurns }),
    );
  if (r.reward.reputation) parts.push(t('ambition.reward.reputation', { n: r.reward.reputation }));
  if (r.reward.standing) parts.push(t('ambition.reward.standing', { n: r.reward.standing }));
  for (const b of r.bonus)
    parts.push(t('ambition.reward.lasting', { what: effectText(b.kind, b.value) }));
  return parts.join(' · ');
}

export function AmbitionsWindow({ v, onClose }: { v: AmbitionsView; onClose: () => void }) {
  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t('ambition.title')}
    >
      <div className={styles.dialogTree} data-testid="ambitions">
        <h2>{t('ambition.title')}</h2>
        <p className={styles.note}>
          {t('ambition.summary', { done: v.finished, total: v.rows.length })}
        </p>
        {v.rows.map((r) => {
          const finished = r.done >= r.steps.length;
          return (
            <section
              key={r.id}
              className={`${styles.ambition} ${r.open && !finished ? '' : styles.dim}`}
              data-testid={`ambition-${r.id}`}
            >
              <h4>
                {r.title} {finished ? '✓' : ''}
              </h4>
              <small>
                {finished
                  ? t('ambition.finished')
                  : r.open
                    ? t('ambition.progress', { done: r.done, total: r.steps.length })
                    : t('ambition.opens', { year: r.opensYear })}
              </small>
              <p className={styles.note}>{r.text}</p>
              <ol className={styles.ambitionSteps}>
                {r.steps.map((st, i) => (
                  <li
                    key={i}
                    className={
                      st.state === 'done'
                        ? styles.stepDone
                        : st.state === 'later'
                          ? styles.stepLater
                          : ''
                    }
                  >
                    {st.state === 'done' ? '✓ ' : st.state === 'current' ? '▸ ' : '· '}
                    <b>{st.title}</b>
                    {st.state !== 'done' && (
                      <small>
                        {' — '}
                        {st.needs.map((n, k) => (
                          <span
                            key={k}
                            className={st.state === 'current' && n.done ? styles.needDone : ''}
                          >
                            {k > 0 ? '; ' : ''}
                            {t(n.key, {
                              ...n.params,
                              ...('tier' in n.params
                                ? { tierName: t(`econ.tier.city.${n.params['tier']}`) }
                                : {}),
                            })}
                            {st.state === 'current' && !n.done && n.want > 1
                              ? ` (${t('ambition.have', { have: n.have, want: n.want })})`
                              : ''}
                            {st.state === 'current' && n.done ? ' ✓' : ''}
                          </span>
                        ))}
                      </small>
                    )}
                  </li>
                ))}
              </ol>
              <small>{t('ambition.reward', { what: rewardText(r) })}</small>
            </section>
          );
        })}
        <button type="button" className={styles.button} onClick={onClose}>
          {t('settlement.close')}
        </button>
      </div>
    </div>
  );
}
