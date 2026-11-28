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
      width={720}
      height={256}
      className={styles.minimap}
      aria-label="Minimap"
    />
  );
}
