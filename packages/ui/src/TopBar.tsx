import { t } from './i18n.ts';
import styles from './ui.module.css';
import type { GameView } from './views.ts';

export interface TopBarProps {
  game: GameView;
  busy: boolean;
  onEndTurn: () => void;
  onSave: () => void;
  onLoad: () => void;
  onNewGame: () => void;
}

export function TopBar({ game, busy, onEndTurn, onSave, onLoad, onNewGame }: TopBarProps) {
  const season = game.season ? `${t(`top.season.${game.season}`)} ` : '';
  return (
    <header className={styles.topBar} role="banner">
      <span className={styles.title}>{t('app.title')}</span>
      <span className={styles.date} data-testid="date">
        {season}
        {t('top.year', { year: game.year })}
      </span>
      <span className={styles.turnNo} data-testid="turn">
        {t('top.turn', { turn: game.turn })} · {t(`top.pacing.${game.pacing}`)}
      </span>
      <span className={styles.spacer} />
      <button type="button" className={styles.button} onClick={onNewGame}>
        {t('top.newGame')}
      </button>
      <button type="button" className={styles.button} onClick={onSave}>
        {t('top.save')}
      </button>
      <button type="button" className={styles.button} onClick={onLoad}>
        {t('top.load')}
      </button>
      <button
        type="button"
        className={styles.primary}
        onClick={onEndTurn}
        disabled={busy}
        title={t('top.endTurnHint')}
        data-testid="end-turn"
      >
        {t('top.endTurn')}
      </button>
    </header>
  );
}
