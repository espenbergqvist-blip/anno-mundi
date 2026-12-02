/** The Technology window (Phase 7; brief §5.13): no research tree, technologies spread by contact. */
import { t } from './i18n.ts';
import { Icon } from './icons/Icon.tsx';
import { iconForTech } from './icons/iconFor.ts';
import styles from './ui.module.css';

export interface TechRowView {
  id: string;
  name: string;
  era: string;
  description: string;
  held: boolean;
  known: boolean;
  chancePct: number;
  partners: number;
  border: boolean;
  war: boolean;
  inventedHere: boolean;
  inventionYear: number | null;
}
export interface TechView {
  era: string;
  year: number;
  rows: TechRowView[];
}

const ERAS = ['early', 'high', 'late', 'gunpowder'];

export function TechWindow({ v, onClose }: { v: TechView; onClose: () => void }) {
  const held = v.rows.filter((r) => r.held).length;
  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label={t('tech.title')}>
      <div className={styles.dialogTree} data-testid="tech">
        <h2>{t('tech.title')}</h2>
        <p className={styles.note}>
          {t('tech.summary', { era: t(`era.${v.era}`), held, total: v.rows.length })}
        </p>
        <p className={styles.note}>{t('tech.how')}</p>
        {ERAS.map((era) => (
          <section key={era}>
            <h3 className={styles.sectionTitle}>{t(`era.${era}`)}</h3>
            <ul className={styles.list}>
              {v.rows
                .filter((r) => r.era === era)
                .map((r) => (
                  <li key={r.id} className={r.held ? '' : styles.dim} title={r.description}>
                    <Icon name={iconForTech(r.id)} size={28} className={styles.techIcon} />
                    <span className={styles.grow}>
                      <b>{r.name}</b> {r.held ? '✓' : ''}
                      <br />
                      <small>
                        {r.held
                          ? r.description
                          : r.known
                            ? t('tech.chance', {
                                pct: r.chancePct,
                                why:
                                  [
                                    r.partners ? t('tech.whyPartners', { n: r.partners }) : '',
                                    r.border ? t('tech.whyBorder') : '',
                                    r.war ? t('tech.whyWar') : '',
                                  ]
                                    .filter(Boolean)
                                    .join(', ') || t('tech.whyFar'),
                              })
                            : r.inventedHere && r.inventionYear
                              ? t('tech.inventedHere', { year: r.inventionYear })
                              : t('tech.unknown')}
                      </small>
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        <button type="button" className={styles.button} onClick={onClose}>
          {t('settlement.close')}
        </button>
      </div>
    </div>
  );
}
