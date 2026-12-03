/**
 * Achievements (Phase 16b): the window listing every achievement, earned or not, and the short
 * notice when one is earned. All are visible (owner decision), with how to earn them; earned ones
 * show the realm, year and difficulty of the first time. Display only.
 */
import { useEffect } from 'react';
import { t } from './i18n.ts';
import { Icon } from './icons/Icon.tsx';
import styles from './ui.module.css';

export interface AchievementRowView {
  id: string;
  group: string;
  title: string;
  text: string;
  /** "Byzantine Empire, 1071, Hard", once earned. */
  earned: string | null;
}

const GROUP_GLYPH: Record<string, string> = {
  time: 'trait_hourglass',
  war: 'trait_banner',
  realm: 'trait_crown',
  court: 'trait_seal',
  peace: 'trait_scales',
  wonder: 'trait_tower',
};
export const ACHIEVEMENT_GROUPS = ['time', 'realm', 'war', 'peace', 'court', 'wonder'] as const;

export function AchievementsWindow({
  rows,
  onClose,
}: {
  rows: AchievementRowView[];
  onClose: () => void;
}) {
  const done = rows.filter((r) => r.earned).length;
  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t('achievements.title')}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.dialogWide} data-testid="achievements">
        <h2>{t('achievements.title')}</h2>
        <p className={styles.note} data-testid="achievements-count">
          {t('achievements.count', { done, all: rows.length })}
        </p>
        {ACHIEVEMENT_GROUPS.map((g) => {
          const list = rows.filter((r) => r.group === g);
          if (!list.length) return null;
          return (
            <section key={g}>
              <h3 className={styles.sectionTitle}>{t(`achievements.group.${g}`)}</h3>
              <ul className={styles.achList}>
                {list.map((r) => (
                  <li
                    key={r.id}
                    className={r.earned ? styles.achEarned : styles.achOpen}
                    data-testid={`ach-${r.id}`}
                    data-earned={r.earned ? 'yes' : 'no'}
                  >
                    <Icon name={GROUP_GLYPH[g] ?? 'trait_star'} size={26} />
                    <span className={styles.grow}>
                      <b>{r.title}</b>
                      <br />
                      <small>{r.text}</small>
                      {r.earned && (
                        <>
                          <br />
                          <small className={styles.achWhen}>
                            {t('achievements.earned', { when: r.earned })}
                          </small>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <p className={styles.note}>{t('achievements.kept')}</p>
        <button type="button" className={styles.button} onClick={onClose}>
          {t('settlement.close')}
        </button>
      </div>
    </div>
  );
}

/** How long a notice stays (ms; presentation only). */
const NOTICE_MS = 6000;

/** "Achievement: Blooded", at the top of the screen for a few seconds. */
export function AchievementNotice({
  items,
  onDone,
  onOpen,
}: {
  items: { id: string; title: string; who: string | null }[];
  onDone: () => void;
  onOpen: () => void;
}) {
  useEffect(() => {
    const id = window.setTimeout(onDone, NOTICE_MS);
    return () => window.clearTimeout(id);
  }, [items, onDone]);
  if (!items.length) return null;
  return (
    <button
      type="button"
      className={styles.achNotice}
      onClick={onOpen}
      data-testid="achievement-notice"
      data-sound="open"
      aria-live="polite"
    >
      <Icon name="trait_star" size={28} />
      <span>
        <small>{t(items.length > 1 ? 'achievements.newMany' : 'achievements.new')}</small>
        <br />
        {items.map((i) => (i.who ? `${i.title} (${i.who})` : i.title)).join(' · ')}
      </span>
    </button>
  );
}
