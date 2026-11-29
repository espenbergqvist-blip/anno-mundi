/** The realm event window (Phase 6b, owner decision: a choice of 2–3 answers). */
import { t } from './i18n.ts';
import styles from './ui.module.css';

export interface StoryView {
  key: string;
  title: string;
  text: string;
  turnsLeft: number;
  choices: {
    id: string;
    label: string;
    effects: { key: string; params: Record<string, string | number> }[];
  }[];
}

export function StoryDialog({
  story,
  onChoose,
  onLater,
}: {
  story: StoryView;
  onChoose: (choice: string) => void;
  onLater: () => void;
}) {
  return (
    <div className={styles.backdrop} role="dialog" aria-label={story.title}>
      <div className={styles.dialog} data-testid="story">
        <h2>{story.title}</h2>
        <p className={styles.storyText}>{story.text}</p>
        <div className={styles.storyChoices}>
          {story.choices.map((c) => (
            <button
              key={c.id}
              type="button"
              className={styles.storyChoice}
              onClick={() => onChoose(c.id)}
              data-testid={`story-choice-${c.id}`}
            >
              <b>{c.label}</b>
              <small>
                {c.effects.length
                  ? c.effects.map((e) => t(e.key, e.params)).join(' · ')
                  : t('story.fx.nothing')}
              </small>
            </button>
          ))}
        </div>
        <p className={styles.note}>
          {t('story.later', { n: story.turnsLeft })}{' '}
          <button type="button" className={styles.linkButton} onClick={onLater}>
            {t('story.decideLater')}
          </button>
        </p>
      </div>
    </div>
  );
}
