import { useEffect } from 'react';
import { t } from './i18n.ts';
import styles from './ui.module.css';
import type { GameView, StatsView, SummaryLineView } from './views.ts';

export function StatusLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className={styles.status} role="status" data-testid="status">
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

export function HelpLine() {
  return <div className={styles.help}>{t('help.controls')}</div>;
}

export function DebugOverlay({ game, stats }: { game: GameView; stats: StatsView }) {
  return (
    <div className={styles.debug} data-testid="debug">
      <div>{t('debug.title')}</div>
      <div>{t('debug.fps', { fps: stats.avgFps, worst: stats.worstFrameMs })}</div>
      <div>{t('debug.zoom', { ppt: stats.ppt.toFixed(1) })}</div>
      <div>{t('debug.seed', { seed: game.seed })}</div>
      <div>{t('debug.hash', { hash: game.stateHash })}</div>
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
      aria-label="Minimap"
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
export function TurnSummary({
  title,
  lines,
  onClose,
  onOpenReport,
}: {
  title: string;
  lines: SummaryLineView[];
  onClose: () => void;
  onOpenReport?: ((index: number) => void) | undefined;
}) {
  const body = (l: SummaryLineView) =>
    l.reportIndex !== undefined && onOpenReport ? (
      <>
        {l.text}{' '}
        <button
          type="button"
          className={styles.summaryLink}
          onClick={() => onOpenReport(l.reportIndex!)}
        >
          {t('report.open')}
        </button>
      </>
    ) : (
      l.text
    );
  const mine = lines.filter((l) => l.mine);
  const others = lines.filter((l) => !l.mine);
  return (
    <aside className={styles.summary} aria-label={title} data-testid="turn-summary">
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
      </ul>
      {others.length > 0 && (
        <>
          <h3 className={styles.sectionTitle}>{t('summary.others')}</h3>
          <ul className={styles.summaryList}>
            {others.slice(0, 12).map((l, i) => (
              <li key={i} className={styles[`line_${l.kind}`]}>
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
  kind: 'lost' | 'won' | 'siege';
  text: string;
}

export function Notices({ items, onClose }: { items: NoticeView[]; onClose: () => void }) {
  return (
    <div className={styles.notices} role="alert" data-testid="notices">
      {items.map((n, i) => (
        <div key={i} className={`${styles.notice} ${styles[`notice_${n.kind}`] ?? ''}`}>
          {n.text}
        </div>
      ))}
      <button type="button" className={styles.linkButton} onClick={onClose}>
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
