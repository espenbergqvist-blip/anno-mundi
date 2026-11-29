import { useEffect, useRef } from 'react';
import { t } from './i18n.ts';
import styles from './ui.module.css';
import type { FactionSummaryView, GameView, GoalView } from './views.ts';

export interface TopBarProps {
  game: GameView;
  faction: FactionSummaryView | null;
  political: boolean;
  onTogglePolitical: () => void;
  busy: boolean;
  onEndTurn: () => void;
  onSave: () => void;
  onLoad: () => void;
  onNewGame: () => void;
  onExport: () => void;
  /** Phase 3: opens the diplomacy window (only with a faction). */
  onDiplomacy?: (() => void) | undefined;
  /** Phase 4: opens the family tree. */
  onFamily?: (() => void) | undefined;
  onTech?: (() => void) | undefined;
  /** Phase 8: the encyclopedia (also in observer mode). */
  onEncyclopedia?: (() => void) | undefined;
  onSettings?: (() => void) | undefined;
  /** Campaign goal and progress (Phase 7). */
  goal?: GoalView | null | undefined;
}

export function TopBar({
  game,
  faction,
  political,
  onTogglePolitical,
  busy,
  onEndTurn,
  onSave,
  onLoad,
  onNewGame,
  onExport,
  onDiplomacy,
  onFamily,
  onTech,
  onEncyclopedia,
  onSettings,
  goal,
}: TopBarProps) {
  const net = faction ? faction.incomePerTurn - faction.expensesPerTurn : 0;
  // Panels sit below the bar, which may wrap onto two rows at large interface sizes.
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const scale =
        Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')) || 1;
      const h = Math.round(el.getBoundingClientRect().height / scale);
      document.documentElement.style.setProperty('--topbar-h', `${h}px`);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const season = game.season ? `${t(`top.season.${game.season}`)} ` : '';
  return (
    <header className={styles.topBar} role="banner" ref={bar}>
      <span className={styles.title}>{t('app.title')}</span>
      <span className={styles.date} data-testid="date">
        {season}
        {t('top.year', { year: game.year })}
      </span>
      <span className={styles.turnNo} data-testid="turn">
        {t('top.turn', { turn: game.turn })} · {t(`top.pacing.${game.pacing}`)}
      </span>
      {goal && (
        <span
          className={styles.goalChip}
          data-testid="goal"
          title={t(`goal.${goal.campaign}.detail`, {
            settlements: goal.settlements,
            need: goal.settlementsNeeded,
            heart: goal.heartlandHeld,
            heartNeed: goal.heartlandNeeded,
            rivals: goal.rivalsEliminated,
            rivalsNeed: goal.rivalsNeeded,
            great: goal.greatCities,
            year: goal.endYear,
          })}
        >
          {t('goal.chip', {
            n: goal.settlements,
            need: goal.settlementsNeeded,
            year: goal.endYear,
          })}
        </span>
      )}
      <span className={styles.factionBox} data-testid="faction">
        {faction ? (
          <>
            <span className={styles.swatch} style={{ background: faction.color }} />
            <b>{faction.name}</b>
            <span className={styles.coin} data-testid="treasury">
              {t('top.treasury', { coin: faction.treasury.toLocaleString('en') })}
            </span>
            <small className={net < 0 ? styles.bad : styles.good}>
              {t('top.perTurn', { sign: net >= 0 ? '+' : '', coin: net })}
            </small>
          </>
        ) : (
          <i>{t('top.observer')}</i>
        )}
      </span>
      <span className={styles.spacer} />
      <button
        type="button"
        className={political ? styles.chipOn : styles.button}
        aria-pressed={political}
        onClick={onTogglePolitical}
        data-testid="political"
      >
        {t('top.political')}
      </button>
      {faction && onFamily && (
        <button
          type="button"
          className={styles.button}
          onClick={onFamily}
          title={t('top.familyHint')}
          data-testid="family-button"
        >
          {t('top.family')}
        </button>
      )}
      {faction && onTech && (
        <button
          type="button"
          className={styles.button}
          onClick={onTech}
          title={t('top.techHint')}
          data-testid="tech-button"
        >
          {t('top.tech')}
        </button>
      )}
      {faction && onDiplomacy && (
        <button
          type="button"
          className={styles.button}
          onClick={onDiplomacy}
          title={t('top.diplomacyHint')}
          data-testid="diplomacy-button"
        >
          {t('top.diplomacy')}
        </button>
      )}
      {onEncyclopedia && (
        <button
          type="button"
          className={styles.button}
          onClick={onEncyclopedia}
          title={t('top.encyclopediaHint')}
          data-testid="encyclopedia-button"
        >
          {t('top.encyclopedia')}
        </button>
      )}
      {onSettings && (
        <button
          type="button"
          className={styles.button}
          onClick={onSettings}
          data-testid="settings-button"
        >
          {t('top.settings')}
        </button>
      )}
      <button type="button" className={styles.button} onClick={onNewGame}>
        {t('top.newGame')}
      </button>
      <button type="button" className={styles.button} onClick={onSave}>
        {t('top.save')}
      </button>
      <button type="button" className={styles.button} onClick={onLoad}>
        {t('top.load')}
      </button>
      <button type="button" className={styles.button} onClick={onExport} data-testid="export">
        {t('top.export')}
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
