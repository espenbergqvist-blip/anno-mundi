import { useEffect, useRef } from 'react';
import { t } from './i18n.ts';
import { RealmMark } from './emblems/RealmMark.tsx';
import { RulerPortrait, rulerName } from './portraits/PortraitOf.tsx';
import { Icon as Glyph } from './icons/Icon.tsx';
import { STAT_GLYPHS } from './icons/iconFor.ts';
import { Tip } from './tips/Tip.tsx';
import { CountUp } from './motion/Motion.tsx';
import { Breakdown, signed } from './tips/Term.tsx';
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
  /** Phase 15a: opens the Ambitions window. */
  onAmbitions?: (() => void) | undefined;
  /** Phase 18b: opens the Religion window. */
  onReligion?: (() => void) | undefined;
  /** Phase 19: opens the Wonders window. */
  onWonders?: (() => void) | undefined;
  /** Phase 12b: the message ledger. */
  onLedger?: (() => void) | undefined;
  /** Phase 13b: the Chronicle. */
  onChronicle?: (() => void) | undefined;
  /** Phase 8: the encyclopedia (also in observer mode). */
  onEncyclopedia?: (() => void) | undefined;
  onSettings?: (() => void) | undefined;
  /** Owner request: settlements with nothing being built, and the list of them. */
  idleCount?: number | undefined;
  /** Phase 10b: trade routes on the 3D map. */
  trade?: boolean | undefined;
  onTrade?: (() => void) | undefined;
  onIdle?: (() => void) | undefined;
  /** Campaign goal and progress (Phase 7). */
  goal?: GoalView | null | undefined;
}

/** Small line icons for the compact top-bar buttons (original drawings, 16×16). */
const ICON: Record<string, string> = {
  save: 'M3 2h8l2 2v10H3z M5 2v4h6V2 M5 10h6v4H5z',
  load: 'M1 4h5l1 2h8v8H1z',
  export: 'M8 2v8 M5 7l3 3 3-3 M2 12v2h12v-2',
  settings:
    'M8 5.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z M8 1v2 M8 13v2 M1 8h2 M13 8h2 M3 3l1.5 1.5 M11.5 11.5L13 13 M3 13l1.5-1.5 M11.5 4.5L13 3',
};
function Icon({ name }: { name: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={ICON[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Review 4c (14 December 2026): the chip shows the nearest way to win: towns, Great Cities (long
 * campaign) or rivals brought down (short campaign), whichever is furthest along.
 */
function goalChipText(goal: GoalView): string {
  const ahead = (n: number, need: number) =>
    need > 0 && n * goal.settlementsNeeded > goal.settlements * need;
  if (goal.campaign === 'long' && ahead(goal.greatCities, goal.greatCitiesNeeded))
    return t('goal.chipGreat', {
      n: goal.greatCities,
      need: goal.greatCitiesNeeded,
      year: goal.endYear,
    });
  if (goal.campaign === 'short' && ahead(goal.rivalsEliminated, goal.rivalsNeeded))
    return t('goal.chipRivals', {
      n: goal.rivalsEliminated,
      need: goal.rivalsNeeded,
      year: goal.endYear,
    });
  return t('goal.chip', { n: goal.settlements, need: goal.settlementsNeeded, year: goal.endYear });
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
  onAmbitions,
  onReligion,
  onWonders,
  onLedger,
  onChronicle,
  onEncyclopedia,
  onSettings,
  idleCount,
  onIdle,
  trade,
  onTrade,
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
      el.dataset['tight'] = el.getBoundingClientRect().width / scale < 2150 ? '1' : '0';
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
      <span className={styles.turnNo} data-testid="turn" title={t(`top.pacing.${game.pacing}`)}>
        {t('top.turn', { turn: game.turn })}
        <span className={styles.pace}> · {t(`top.pacing.${game.pacing}`)}</span>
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
          {goalChipText(goal)}
        </span>
      )}
      <span className={styles.factionBox} data-testid="faction">
        {faction ? (
          <>
            <RealmMark id={faction.id} color={faction.color} size={24} />
            <RulerPortrait
              faction={faction.id}
              size={26}
              title={rulerName(faction.id) ?? undefined}
            />
            <b>{faction.name}</b>
            <Tip
              testId="treasury-tip"
              label={t('explain.treasury')}
              card={() => (
                <Breakdown
                  title={t('explain.treasury')}
                  term="treasury"
                  total={faction.treasury.toLocaleString('en')}
                  lines={
                    faction.parts
                      ? [
                          {
                            label: t('explain.towns'),
                            term: 'income',
                            value: signed(faction.parts.towns),
                          },
                          {
                            label: t('explain.garrisons'),
                            term: 'garrison',
                            value: signed(-faction.parts.garrisons),
                            bad: faction.parts.garrisons > 0,
                          },
                          {
                            label: t('explain.armies'),
                            term: 'upkeep',
                            value: signed(-faction.parts.armies),
                            bad: faction.parts.armies > 0,
                          },
                          ...(faction.parts.size
                            ? [
                                {
                                  label: t('explain.realmSize'),
                                  term: 'upkeep',
                                  value: signed(-faction.parts.size),
                                  bad: true,
                                },
                              ]
                            : []),
                          ...(faction.parts.wonders
                            ? [
                                {
                                  label: t('explain.wonders'),
                                  term: 'upkeep',
                                  value: signed(-faction.parts.wonders),
                                  bad: true,
                                },
                              ]
                            : []),
                          ...(faction.parts.agents
                            ? [
                                {
                                  label: t('explain.agents'),
                                  term: 'upkeep',
                                  value: signed(-faction.parts.agents),
                                  bad: true,
                                },
                              ]
                            : []),
                          { label: t('explain.net'), value: signed(net), bad: net < 0 },
                        ]
                      : [{ label: t('explain.net'), value: signed(net), bad: net < 0 }]
                  }
                />
              )}
            >
              <Glyph name={STAT_GLYPHS.coin} size={18} className={styles.statIcon} />
              <span className={styles.coin} data-testid="treasury" data-value={faction.treasury}>
                <CountUp
                  value={faction.treasury}
                  format={(n) => t('top.treasury', { coin: n.toLocaleString('en') })}
                />
              </span>{' '}
              <small className={net < 0 ? styles.bad : styles.good}>
                {t('top.perTurn', { sign: net >= 0 ? '+' : '', coin: net })}
              </small>
            </Tip>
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
      {faction && onTrade && (
        <button
          type="button"
          className={trade ? styles.primary : styles.button}
          onClick={onTrade}
          aria-pressed={!!trade}
          title={t('top.tradeHint')}
          data-testid="trade-button"
        >
          {t('top.trade')}
        </button>
      )}
      {faction && onIdle && (
        <button
          type="button"
          className={idleCount ? styles.idleButton : styles.button}
          onClick={onIdle}
          title={t('top.idleHint')}
          data-testid="idle-button"
        >
          {t('top.idle', { n: idleCount ?? 0 })}
        </button>
      )}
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
      {faction && onAmbitions && (
        <button
          type="button"
          className={styles.button}
          onClick={onAmbitions}
          title={t('top.ambitionsHint')}
          data-testid="ambitions-button"
        >
          {t('top.ambitions')}
        </button>
      )}
      {faction && onReligion && (
        <button
          type="button"
          className={styles.button}
          onClick={onReligion}
          title={t('top.religionHint')}
          data-testid="religion-button"
        >
          {t('top.religion')}
        </button>
      )}
      {onWonders && (
        <button
          type="button"
          className={styles.button}
          onClick={onWonders}
          title={t('top.wondersHint')}
          data-testid="wonders-button"
        >
          {t('top.wonders')}
        </button>
      )}
      {faction && onLedger && (
        <button
          type="button"
          className={styles.button}
          onClick={onLedger}
          title={t('top.ledgerHint')}
          data-testid="ledger-button"
        >
          {t('top.ledger')}
        </button>
      )}
      {faction && onChronicle && (
        <button
          type="button"
          className={styles.button}
          onClick={onChronicle}
          title={t('top.chronicleHint')}
          data-testid="chronicle-button"
        >
          {t('top.chronicle')}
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
          className={styles.iconButton}
          onClick={onSettings}
          aria-label={t('top.settings')}
          title={t('top.settings')}
          data-testid="settings-button"
        >
          <Icon name="settings" />
        </button>
      )}
      <button type="button" className={styles.button} onClick={onNewGame}>
        {t('top.newGame')}
      </button>
      <button
        type="button"
        className={styles.iconButton}
        onClick={onSave}
        aria-label={t('top.save')}
        title={t('top.save')}
      >
        <Icon name="save" />
      </button>
      <button
        type="button"
        className={styles.iconButton}
        onClick={onLoad}
        aria-label={t('top.load')}
        title={t('top.load')}
      >
        <Icon name="load" />
      </button>
      <button
        type="button"
        className={styles.iconButton}
        onClick={onExport}
        aria-label={t('top.export')}
        title={t('top.exportHint')}
        data-testid="export"
      >
        <Icon name="export" />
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
