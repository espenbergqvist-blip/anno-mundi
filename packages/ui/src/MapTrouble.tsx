import { t } from './i18n.ts';
import { slotLabel } from './Dialogs.tsx';
import styles from './mapTrouble.module.css';
import type { SaveSlotView } from './views.ts';

/**
 * Why there is no map: the browser has no 3D graphics, opening the map failed, or the browser took
 * the graphics chip away and has not given it back, or the map has neither come nor failed.
 */
export type MapTroubleKind = 'unsupported' | 'failed' | 'lost' | 'slow';

export interface MapTroubleProps<T extends SaveSlotView> {
  kind: MapTroubleKind;
  /** What the browser said, for a report; not needed to understand the message. */
  reason: string | null;
  /** The map is being opened once more. */
  trying: boolean;
  onTry: () => void;
  /** Only while a game is being played. */
  game?: { onSave: () => void; onDownload: () => void } | undefined;
  saves: readonly T[];
  onDownload: (save: T) => void;
  /** What came of saving or downloading. */
  said: string | null;
}

/**
 * The game cannot be played without its map (1 January 2027: there is no second, simpler one any
 * more). This covers the page, says why in plain words and what helps, and lets the player take the
 * games along.
 */
export function MapTrouble<T extends SaveSlotView>({
  kind,
  reason,
  trying,
  onTry,
  game,
  saves,
  onDownload,
  said,
}: MapTroubleProps<T>) {
  const names = saves.map((s) => s.slot);
  return (
    <div
      className={styles.cover}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="map-trouble-title"
      aria-describedby="map-trouble-text"
      data-testid="map-trouble"
      data-kind={kind}
    >
      <div className={styles.sheet}>
        <h1 id="map-trouble-title">{t('mapTrouble.title')}</h1>
        <div id="map-trouble-text">
          <p>{t(`mapTrouble.${kind}`)}</p>
          {game && <p data-testid="map-trouble-safe">{t('mapTrouble.safe')}</p>}
        </div>
        <h2>{t('mapTrouble.what')}</h2>
        <ul>
          {/* (Without 3D graphics it is of no use until something has been changed.) */}
          {kind !== 'unsupported' && <li>{t('mapTrouble.again')}</li>}
          <li>{t('mapTrouble.update')}</li>
          <li>{t('mapTrouble.hardware')}</li>
          <li>
            {t('mapTrouble.elsewhere')}
            {(game || saves.length > 0) && ` ${t('mapTrouble.takeAlong')}`}
          </li>
        </ul>
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.primary}
            // (Not `disabled`, which would take the keyboard's focus away from it.)
            aria-disabled={trying}
            onClick={() => !trying && onTry()}
            data-testid="map-trouble-try"
          >
            {t(trying ? 'mapTrouble.trying' : 'mapTrouble.try')}
          </button>
          {game && (
            <>
              <button type="button" onClick={game.onSave} data-testid="map-trouble-save">
                {t('mapTrouble.save')}
              </button>
              <button type="button" onClick={game.onDownload} data-testid="map-trouble-download">
                {t('mapTrouble.download')}
              </button>
            </>
          )}
        </div>
        <p className={styles.said} role="status" data-testid="map-trouble-said">
          {said}
        </p>
        {saves.length > 0 && (
          <>
            <h2>{t('mapTrouble.saves')}</h2>
            <ul className={styles.saves} data-testid="map-trouble-saves">
              {saves.map((s) => {
                const name = slotLabel(s.slot, names);
                return (
                  <li key={s.slot}>
                    <span>
                      <b>{name}</b> · {s.season ? `${t(`top.season.${s.season}`)} ` : ''}
                      {s.year} · {t('top.turn', { turn: s.turn })}
                    </span>
                    <button
                      type="button"
                      aria-label={t('mapTrouble.downloadOneLabel', { name })}
                      onClick={() => onDownload(s)}
                    >
                      {t('mapTrouble.downloadOne')}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {reason && <p className={styles.reason}>{t('mapTrouble.reason', { reason })}</p>}
      </div>
    </div>
  );
}
