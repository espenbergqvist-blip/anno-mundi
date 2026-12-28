import { useEffect, useState } from 'react';
import { agentKindLabel, t } from './i18n.ts';
import {
  DIGEST_TOP,
  DIGEST_TOP_MIN_SCORE,
  digestScore,
  rankDigest,
  type Standing,
} from './digest.ts';
import styles from './ui.module.css';
import type { GameView, GoalView, StatsView, SummaryLineView } from './views.ts';
import { EventPicture } from './illustrations/EventPicture.tsx';

export function StatusLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className={styles.status} role="status" aria-live="polite" data-testid="status">
      {message}
    </div>
  );
}

/** The region under the pointer: its name and, for wilderness and uninhabited land, what that means (brief §4). */
export function RegionLabel({ region }: { region: { name: string; type: string } | null }) {
  if (!region || !region.name) return null;
  const note =
    region.type === 'wilderness'
      ? t('region.wilderness')
      : region.type === 'uninhabited'
        ? t('region.uninhabited')
        : null;
  return (
    <div className={styles.regionLabel} data-testid="region-label">
      <strong>{region.name}</strong>
      {note && <span> · {note}</span>}
    </div>
  );
}

/** The controls line at the foot of the map; `keys` fills in the player's own keys (Phase 12b). */
export function HelpLine({ keys = {} }: { keys?: Readonly<Record<string, string>> }) {
  return (
    <div className={styles.help} data-testid="help-line">
      {t('help.controls', keys)}
    </div>
  );
}

export function DebugOverlay({
  game,
  stats,
  hash,
}: {
  game: GameView;
  stats: StatsView;
  /** The state hash, asked for while the overlay is open (null until it arrives). */
  hash: string | null;
}) {
  return (
    <div className={styles.debug} data-testid="debug">
      <div>{t('debug.title')}</div>
      <div>{t('debug.fps', { fps: stats.avgFps, worst: stats.worstFrameMs })}</div>
      <div>{t('debug.zoom', { ppt: stats.ppt.toFixed(1) })}</div>
      <div>{t('debug.seed', { seed: game.seed })}</div>
      {hash !== null && <div>{t('debug.hash', { hash })}</div>}
    </div>
  );
}

export function MinimapCanvas({ canvasRef }: { canvasRef: (c: HTMLCanvasElement | null) => void }) {
  return (
    <canvas
      ref={canvasRef}
      width={1440}
      height={512}
      className={styles.minimap}
      aria-label={t('minimap.label')}
      data-minimap=""
    />
  );
}

/** Big season banner shown for a moment after each turn. */
export function TurnBanner({
  title,
  subtitle,
  onDone,
}: {
  title: string;
  subtitle: string;
  onDone: () => void;
}) {
  useEffect(() => {
    const id = window.setTimeout(onDone, 3200);
    return () => window.clearTimeout(id);
  }, [onDone]);
  return (
    <div className={styles.banner} role="status" aria-live="polite" data-testid="turn-banner">
      <div className={styles.bannerTitle}>{title}</div>
      <div className={styles.bannerSubtitle}>{subtitle}</div>
    </div>
  );
}

/** Turn summary: what happened to the player, then notable events elsewhere. */
type ElsewhereFilter = 'near' | 'wars' | 'rulers' | 'all';
const FILTER_KEY = 'anno-mundi.elsewhere';
const WAR_KINDS = new Set(['battle', 'capture', 'war', 'peace', 'siege', 'revolt', 'starvation']);
const RULER_KINDS = new Set(['family', 'succession', 'trait']);
const ELSEWHERE_MAX = 20;

function storedFilter(): ElsewhereFilter {
  try {
    const v = window.localStorage.getItem(FILTER_KEY);
    return v === 'wars' || v === 'rulers' || v === 'all' ? v : 'near';
  } catch {
    return 'near';
  }
}

/** Review 3d: the order of the player's own summary lines (others follow in their own order). */
const MINE_ORDER: readonly SummaryLineView['kind'][] = [
  'capture',
  'war',
  'revolt',
  'siege',
  'battle',
  'wonder',
  'starvation',
  'bankruptcy',
  'riot',
  'succession',
  'peace',
  'agent',
];
/** Review 3d: this many completed buildings or more are folded into one line. */
const FOLD_BUILDINGS = 3;

export function TurnSummary({
  title,
  lines,
  onClose,
  onOpenReport,
  contacts,
  standing,
  onShowPlace,
}: {
  title: string;
  lines: SummaryLineView[];
  onClose: () => void;
  onOpenReport?: ((index: number) => void) | undefined;
  /** Review 3e: show the town a line is about. */
  onShowPlace?: ((settlementId: string) => void) | undefined;
  /** Realms in contact with the player; "Near me" shows news about them (Phase 9 follow-up). */
  contacts?: readonly string[] | undefined;
  /** Phase 13b: enemies, friends and neighbours, to rank "while you waited". */
  standing?: { enemies: string[]; friends: string[]; neighbours: string[] } | undefined;
}) {
  const [filter, setFilterState] = useState<ElsewhereFilter>(storedFilter);
  const setFilter = (f: ElsewhereFilter) => {
    setFilterState(f);
    try {
      window.localStorage.setItem(FILTER_KEY, f);
    } catch {
      // Storage blocked: the choice lasts for this visit.
    }
  };
  const near = new Set(contacts ?? []);
  const body = (l: SummaryLineView) =>
    l.picture ? (
      <>
        <EventPicture picture={l.picture} title={l.text} />
        {l.text}
      </>
    ) : (
      <>
        {l.text}
        {l.reportIndex !== undefined && onOpenReport && (
          <>
            {' '}
            <button
              type="button"
              className={styles.summaryLink}
              onClick={() => onOpenReport(l.reportIndex!)}
            >
              {t('summary.openBattle')}
            </button>
          </>
        )}
        {l.at && onShowPlace && (
          <>
            {' '}
            <button
              type="button"
              className={styles.summaryLink}
              onClick={() => onShowPlace(l.at!)}
              data-testid="summary-show"
            >
              {t('summary.show')}
            </button>
          </>
        )}
      </>
    );
  // Review 3d (14 December 2026): the player's own news, what matters most first (towns lost or
  // taken, wars, revolts, sieges, battles), and routine completions folded into one line.
  const rank = (l: SummaryLineView) => {
    const i = MINE_ORDER.indexOf(l.kind);
    return i < 0 ? MINE_ORDER.length : i;
  };
  const mineAll = lines
    .filter((l) => l.mine)
    .map((l, i) => ({ l, i }))
    .sort((a, b) => rank(a.l) - rank(b.l) || a.i - b.i)
    .map((x) => x.l);
  const built = mineAll.filter((l) => l.kind === 'building');
  const foldBuilt = built.length >= FOLD_BUILDINGS;
  const mine = foldBuilt ? mineAll.filter((l) => l.kind !== 'building') : mineAll;
  // Phase 13b (owner decision): "while you waited", ranked by how much it matters to the player.
  const st: Standing = {
    enemies: standing?.enemies ?? [],
    friends: standing?.friends ?? [],
    neighbours: standing?.neighbours ?? [],
    contacts: contacts ?? [],
  };
  const allOthers = rankDigest(
    lines.filter((l) => !l.mine),
    st,
  );
  const others = allOthers.filter((l) =>
    filter === 'all'
      ? true
      : filter === 'wars'
        ? WAR_KINDS.has(l.kind)
        : filter === 'rulers'
          ? RULER_KINDS.has(l.kind)
          : l.global === true ||
            (l.realms ?? []).some((r) => near.has(r)) ||
            digestScore(l, st) >= DIGEST_TOP_MIN_SCORE,
  );
  const top = new Set(
    others.slice(0, DIGEST_TOP).filter((l) => digestScore(l, st) >= DIGEST_TOP_MIN_SCORE),
  );
  return (
    <aside
      className={styles.summary}
      aria-label={title}
      aria-live="polite"
      data-testid="turn-summary"
    >
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label={t('summary.close')}
      >
        ×
      </button>
      <h2>{title}</h2>
      {mine.length === 0 && others.length === 0 && (
        <p className={styles.note}>{t('summary.none')}</p>
      )}
      <ul className={styles.summaryList}>
        {mine.map((l, i) => (
          <li key={i} className={styles[`line_${l.kind}`]}>
            {body(l)}
          </li>
        ))}
        {foldBuilt && (
          <li className={styles.line_building} data-testid="summary-built">
            <details>
              <summary>{t('summary.builtMany', { n: built.length })}</summary>
              <ul className={styles.summaryList}>
                {built.map((l, i) => (
                  <li key={i}>{body(l)}</li>
                ))}
              </ul>
            </details>
          </li>
        )}
      </ul>
      {allOthers.length > 0 && (
        <>
          <h3 className={styles.sectionTitle} data-testid="waited-title">
            {t('summary.others')}
          </h3>
          <div className={styles.summaryFilters} role="group" aria-label={t('summary.filter')}>
            {(['near', 'wars', 'rulers', 'all'] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={filter === f ? styles.filterOn : styles.filterChip}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                data-testid={`elsewhere-${f}`}
              >
                {t(`summary.filter.${f}`)}
              </button>
            ))}
          </div>
          {others.length === 0 && <p className={styles.note}>{t('summary.filterNone')}</p>}
          {others.length > ELSEWHERE_MAX && (
            <p className={styles.note}>
              {t('summary.filterMore', { shown: ELSEWHERE_MAX, total: others.length })}
            </p>
          )}
          <ul className={styles.summaryList} data-testid="elsewhere-list">
            {others.slice(0, ELSEWHERE_MAX).map((l, i) => (
              <li
                key={i}
                className={`${styles[`line_${l.kind}`] ?? ''} ${top.has(l) ? styles.digestTop : ''}`}
                data-top={top.has(l) ? '' : undefined}
              >
                {body(l)}
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  );
}

/** Plain notices for sieges and captures (owner request, Phase 7). */
export interface NoticeView {
  /** 'taken': a town that changed hands between other realms, within the player's sight (Phase 17a). */
  kind: 'lost' | 'won' | 'siege' | 'taken' | 'fallen' | 'evicted';
  text: string;
  /** Phase 17a (M9): where "Show on the map" goes. */
  at?: { col: number; row: number } | null;
}

export function Notices({
  items,
  onClose,
  onShow,
}: {
  items: NoticeView[];
  onClose: () => void;
  onShow?: (at: { col: number; row: number }) => void;
}) {
  return (
    <div className={styles.notices} role="status" aria-live="polite" data-testid="notices">
      {items.map((n, i) => (
        <div key={i} className={`${styles.notice} ${styles[`notice_${n.kind}`] ?? ''}`}>
          {n.text}
          {n.at && onShow && (
            <button
              type="button"
              className={styles.noticeShow}
              onClick={() => onShow(n.at!)}
              data-testid={`notice-show-${i}`}
            >
              {t('attack.show')}
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        className={styles.dismissButton}
        onClick={onClose}
        data-testid="notices-dismiss"
      >
        {t('notice.dismiss')}
      </button>
    </div>
  );
}

/**
 * Hot-seat (Phase 8): an opaque screen between players. It hides the map and every panel until
 * the next player confirms they are at the keyboard.
 */
export function Handover({
  name,
  color,
  playerNo,
  onReady,
}: {
  name: string;
  color: string;
  playerNo: number;
  onReady: () => void;
}) {
  return (
    <div
      className={styles.handover}
      role="dialog"
      aria-modal="true"
      aria-label={t('handover.title')}
      data-testid="handover"
    >
      <div className={styles.handoverCard}>
        <span className={styles.handoverSwatch} style={{ background: color }} />
        <h2>{t('handover.title')}</h2>
        <p>{t('handover.pass', { n: playerNo, name })}</p>
        <button
          type="button"
          className={styles.button}
          onClick={onReady}
          data-testid="handover-ready"
          autoFocus
        >
          {t('handover.ready', { name })}
        </button>
      </div>
    </div>
  );
}

export interface CreditRowView {
  name: string;
  by: string;
  licence: string;
  use: string;
  url?: string;
}

/** Credits and licences (Phase 8): data, bundled libraries and build tools. */
export function CreditsWindow({
  data,
  runtime,
  tools,
  version,
  onClose,
}: {
  data: CreditRowView[];
  runtime: CreditRowView[];
  tools: CreditRowView[];
  version: string;
  onClose: () => void;
}) {
  const table = (rows: CreditRowView[], id: string) => (
    <ul className={styles.list} data-testid={`credits-${id}`}>
      {rows.map((r) => (
        <li key={r.name}>
          <span className={styles.grow}>
            <b>
              {r.url ? (
                <a href={r.url} target="_blank" rel="noreferrer">
                  {r.name}
                </a>
              ) : (
                r.name
              )}
            </b>
            <br />
            <small>
              {r.by} · {r.licence} · {r.use}
            </small>
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t('credits.title')}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.dialogWide} data-testid="credits">
        <h2>{t('credits.title')}</h2>
        <p className={styles.note} data-testid="credits-version">
          {t('credits.game', { version })}
        </p>
        <h3 className={styles.sectionTitle}>{t('credits.data')}</h3>
        {table(data, 'data')}
        <h3 className={styles.sectionTitle}>{t('credits.runtime')}</h3>
        {table(runtime, 'runtime')}
        <p className={styles.note}>
          <a href="licenses.txt" target="_blank" rel="noreferrer" data-testid="licence-texts">
            {t('credits.fullTexts')}
          </a>
        </p>
        <h3 className={styles.sectionTitle}>{t('credits.tools')}</h3>
        {table(tools, 'tools')}
        <p className={styles.note}>{t('credits.original')}</p>
        <button type="button" className={styles.button} onClick={onClose}>
          {t('settlement.close')}
        </button>
      </div>
    </div>
  );
}

export interface TutorialView {
  turn: number;
  total: number;
  finished: boolean;
  steps: { id: string; done: boolean }[];
}

/** The tutorial card (Phase 8): this turn's steps, ticked off as the player does them. */
export function TutorialCard({
  v,
  onHide,
  onFinish,
}: {
  v: TutorialView;
  onHide: () => void;
  onFinish: () => void;
}) {
  const allDone = v.steps.every((s) => s.done);
  return (
    <aside className={styles.tutorialCard} aria-label={t('tutorial.title')} data-testid="tutorial">
      <h3>
        {v.finished
          ? t('tutorial.finishedTitle')
          : t('tutorial.turnOf', { n: v.turn + 1, total: v.total })}
      </h3>
      {v.finished ? (
        <p>{t('tutorial.finished')}</p>
      ) : (
        <>
          <p>{t(`tutorial.intro.${v.turn}`)}</p>
          <ul className={styles.tutorialSteps}>
            {v.steps.map((s) => (
              <li
                key={s.id}
                className={s.done ? styles.tutorialDone : ''}
                data-testid={`tut-${s.id}`}
              >
                <span aria-hidden="true">{s.done ? '✓' : '○'}</span> {t(`tutorial.step.${s.id}`)}
              </li>
            ))}
            <li className={allDone ? styles.tutorialNext : ''}>
              <span aria-hidden="true">→</span> {t('tutorial.endTurn')}
            </li>
          </ul>
        </>
      )}
      <div className={styles.dialogButtons}>
        {v.finished ? (
          <button
            type="button"
            className={styles.primary}
            onClick={onFinish}
            data-testid="tut-finish"
          >
            {t('tutorial.close')}
          </button>
        ) : (
          <button
            type="button"
            className={styles.smallButton}
            onClick={onHide}
            data-testid="tut-hide"
          >
            {t('tutorial.hide')}
          </button>
        )}
      </div>
    </aside>
  );
}

/**
 * Review 4a (14 December 2026): "Your chronicle begins", the opening card of a new campaign: the
 * ways to win, the named rivals, the ambitions, and a one-click standing order for the towns.
 */
export function OpeningCard({
  goal,
  ambitions,
  idle,
  onGovernors,
  onAmbitions,
  onClose,
}: {
  goal: GoalView;
  ambitions: string[];
  /** Towns building nothing (the button is offered when there are several). */
  idle: number;
  onGovernors: () => void;
  onAmbitions: () => void;
  onClose: () => void;
}) {
  const [delegated, setDelegated] = useState(false);
  const rivals = goal.rivalNames ?? [];
  return (
    <aside
      className={styles.openingCard}
      aria-label={t('opening.title')}
      data-testid="opening-card"
    >
      <h3>{t('opening.title')}</h3>
      <p>{t('opening.winBy', { year: goal.endYear })}</p>
      <ul className={styles.tutorialSteps}>
        <li>
          {goal.campaign === 'short' && goal.heartlandNeeded > 0
            ? t('opening.winTownsHeart', {
                need: goal.settlementsNeeded,
                heart: goal.heartlandNeeded,
              })
            : t('opening.winTowns', { need: goal.settlementsNeeded })}
        </li>
        {goal.campaign === 'long' ? (
          <li>
            {t('opening.winGreat', {
              need: goal.greatCitiesNeeded,
              cities: (goal.greatCityNames ?? []).join(', '),
            })}
          </li>
        ) : (
          goal.rivalsNeeded > 0 && <li>{t('opening.winRivals', { need: goal.rivalsNeeded })}</li>
        )}
      </ul>
      {rivals.length > 0 && <p>{t('opening.rivals', { names: rivals.join(', ') })}</p>}
      {ambitions.length > 0 && (
        <p>
          {t('opening.ambitions', { names: ambitions.join(' · ') })}{' '}
          <button type="button" className={styles.summaryLink} onClick={onAmbitions}>
            {t('opening.seeAmbitions')}
          </button>
        </p>
      )}
      <div className={styles.dialogButtons}>
        {idle > 3 && (
          <button
            type="button"
            className={styles.smallButton}
            disabled={delegated}
            onClick={() => {
              onGovernors();
              setDelegated(true);
            }}
            data-testid="opening-governors"
          >
            {delegated ? t('opening.governorsDone') : t('opening.governors')}
          </button>
        )}
        <button
          type="button"
          className={styles.primary}
          onClick={onClose}
          data-testid="opening-close"
        >
          {t('opening.begin')}
        </button>
      </div>
    </aside>
  );
}

/** Owner requests: the player's settlements building nothing, and armies (also aboard) and agents with
 * nothing to do. The towns come last: a large realm has many. */
export function IdleSettlements({
  items,
  armies = [],
  agents = [],
  onPick,
  onPickArmy,
  onPickAgent,
  onClose,
}: {
  items: { id: string; name: string; tier: number }[];
  armies?: { id: string; name: string; units: number; near: string; aboard?: object | null }[];
  agents?: { id: string; name: string; kind: string; clericName: string | null; near: string }[];
  onPick: (id: string) => void;
  onPickArmy?: (id: string) => void;
  onPickAgent?: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <aside className={styles.idleCard} aria-label={t('idle.title')} data-testid="idle-list">
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label={t('summary.close')}
      >
        ×
      </button>
      <h3>{t('idle.title')}</h3>
      <h4 className={styles.idleHeading}>{t('idle.armies', { n: armies.length })}</h4>
      {armies.length === 0 ? (
        <p className={styles.note}>{t('idle.noArmies')}</p>
      ) : (
        <ul className={styles.idleList}>
          {armies.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={styles.idleItem}
                onClick={() => onPickArmy?.(a.id)}
                data-testid={`idle-army-${a.id}`}
              >
                {a.name
                  ? t('idle.armyLed', { name: a.name, near: a.near })
                  : t('idle.army', { near: a.near })}{' '}
                <small>{t(a.aboard ? 'idle.unitsAboard' : 'idle.units', { n: a.units })}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <h4 className={styles.idleHeading}>{t('idle.agents', { n: agents.length })}</h4>
      {agents.length === 0 ? (
        <p className={styles.note}>{t('idle.noAgents')}</p>
      ) : (
        <ul className={styles.idleList}>
          {agents.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={styles.idleItem}
                onClick={() => onPickAgent?.(a.id)}
                data-testid={`idle-agent-${a.id}`}
              >
                {t('idle.agent', { name: a.name, near: a.near })}{' '}
                <small>
                  {a.kind === 'cleric'
                    ? t('idle.noTask', { kind: agentKindLabel(a) })
                    : a.kind === 'merchant'
                      ? t('idle.noTrade', { kind: agentKindLabel(a) })
                      : agentKindLabel(a)}
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <h4 className={styles.idleHeading}>{t('idle.settlements', { n: items.length })}</h4>
      {items.length === 0 ? (
        <p className={styles.note}>{t('idle.none')}</p>
      ) : (
        <ul className={styles.idleList}>
          {items.map((it) => (
            <li key={it.id}>
              <button
                type="button"
                className={styles.idleItem}
                onClick={() => onPick(it.id)}
                data-testid={`idle-${it.id}`}
              >
                {it.name} <small>{t('idle.size', { tier: it.tier })}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
