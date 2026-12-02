import { useEffect, useState } from 'react';
import { t } from './i18n.ts';
import styles from './ui.module.css';

/** One action in the key list (Phase 12b). */
export interface KeyRowView {
  id: string;
  group: string;
  label: string;
  /** The action's key as written on screen. */
  key: string;
  /** Fixed second keys, as written on screen ("" for none). */
  also: string;
}

const GROUPS = ['map', 'game', 'windows', 'select'] as const;
const MOUSE_ROWS: [string, string][] = [
  ['keys.mouseClick', 'keys.click'],
  ['keys.mouseRight', 'keys.rightClick'],
  ['keys.mouseWheel', 'keys.zoom'],
  ['keys.mouseDrag', 'keys.drag'],
];

/**
 * Every keyboard shortcut, and where the player changes them (Phase 12b; replaces the Phase 8
 * list). Choose a row, then press the new key: the window listens before anything else, so the key
 * does nothing else meanwhile. Escape stops listening.
 */
export function KeysWindow({
  rows,
  onAssign,
  onReset,
  onClose,
}: {
  rows: KeyRowView[];
  /** Gives the pressed key to the action; returns what to tell the player, or null to keep listening. */
  onAssign: (id: string, e: KeyboardEvent) => string | null;
  onReset: () => void;
  onClose: () => void;
}) {
  const [listening, setListening] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    // Escape closes the window (also on the title screen, where the game's keys are off).
    if (listening) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listening, onClose]);
  useEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Escape') {
        setListening(null);
        setMessage(t('keys.remap.cancelled'));
        return;
      }
      const said = onAssign(listening, e);
      if (said === null) return;
      setMessage(said);
      setListening(null);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [listening, onAssign]);
  const label = (id: string) => rows.find((r) => r.id === id)?.label ?? id;
  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t('keys.title')}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.dialogWide} data-testid="shortcuts">
        <h2>{t('keys.title')}</h2>
        <p className={styles.note}>{t('keys.remap.how')}</p>
        <p className={styles.keyMessage} role="status" data-testid="keys-message">
          {listening ? t('keys.remap.listening', { action: label(listening) }) : message}
        </p>
        {GROUPS.map((g) => (
          <section key={g}>
            <h3 className={styles.sectionTitle}>{t(`keys.group.${g}`)}</h3>
            <ul className={styles.list}>
              {rows
                .filter((r) => r.group === g)
                .map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      className={listening === r.id ? styles.keyRowOn : styles.keyRow}
                      onClick={() => {
                        setMessage('');
                        setListening(listening === r.id ? null : r.id);
                      }}
                      aria-pressed={listening === r.id}
                      data-testid={`key-${r.id}`}
                    >
                      <span className={styles.grow}>{r.label}</span>
                      <kbd data-testid={`key-${r.id}-key`}>{r.key}</kbd>
                      {r.also && <small>{t('keys.also', { keys: r.also })}</small>}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        <h3 className={styles.sectionTitle}>{t('keys.fixed')}</h3>
        <p className={styles.note}>{t('keys.fixedList')}</p>
        <h3 className={styles.sectionTitle}>{t('keys.mouse')}</h3>
        <dl className={styles.encyFacts}>
          {MOUSE_ROWS.map(([k, l]) => (
            <div key={k}>
              <dt>{t(k)}</dt>
              <dd>{t(l)}</dd>
            </div>
          ))}
        </dl>
        <div className={styles.dialogButtons}>
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              setListening(null);
              onReset();
              setMessage(t('keys.remap.reset'));
            }}
            data-testid="keys-reset"
          >
            {t('keys.remap.resetButton')}
          </button>
          <button
            type="button"
            className={styles.primary}
            onClick={onClose}
            data-testid="keys-close"
          >
            {t('settlement.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
