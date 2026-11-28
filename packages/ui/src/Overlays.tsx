import { useEffect } from 'react';
import { t } from './i18n.ts';
import styles from './ui.module.css';
import type { GameView, StatsView } from './views.ts';

export function StatusLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className={styles.status} role="status" data-testid="status">
      {message}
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
