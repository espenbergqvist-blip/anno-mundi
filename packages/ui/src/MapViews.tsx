/**
 * The map's views (owner request, 31 December 2026): one "Map" button in the top bar that offers them
 * all, the key to the colours of the one that is on, and the note beside the pointer.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { t } from './i18n.ts';
import styles from './ui.module.css';

export const MAP_MODES = ['land', 'political', 'relations', 'faith', 'culture'] as const;
export type MapMode = (typeof MAP_MODES)[number];

export interface MapMenuProps {
  mode: MapMode;
  onMode: (mode: MapMode) => void;
  /** How the key of each view is written; the plain land has none. */
  keys: Readonly<Partial<Record<MapMode | 'trade', string>>>;
  /** Trade routes over any of the views (3D map); undefined: not to be had here. */
  trade?: boolean | undefined;
  onTrade?: (() => void) | undefined;
}

export function MapMenu({ mode, onMode, keys, trade, onTrade }: MapMenuProps) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', outside, true);
    return () => window.removeEventListener('pointerdown', outside, true);
  }, [open]);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
      return;
    }
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    // (Not for the camera while the list is open.)
    e.preventDefault();
    e.stopPropagation();
    const items = [...(box.current?.querySelectorAll<HTMLElement>('[data-item]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + step + items.length) % items.length]?.focus();
  };
  return (
    <div className={styles.mapMenu} ref={box} onKeyDown={onKeyDown}>
      <button
        type="button"
        ref={button}
        className={mode === 'land' && !trade ? styles.button : styles.mapMenuOn}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        title={t('map.hint')}
        onClick={() => setOpen((o) => !o)}
        data-testid="map-menu"
        data-mode={mode}
      >
        {mode === 'land' ? t('map.button') : t('map.buttonOn', { view: t(`map.short.${mode}`) })}
        {' ▾'}
      </button>
      {open && (
        <div className={styles.mapMenuList} role="menu" id={id} aria-label={t('map.title')}>
          {MAP_MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="menuitemradio"
              aria-checked={mode === m}
              data-item
              className={styles.mapMenuItem}
              onClick={() => {
                onMode(m);
                close();
              }}
              data-testid={`map-${m}`}
            >
              <span aria-hidden="true">{mode === m ? '●' : '○'}</span>
              <span>
                <b>{t(`map.${m}`)}</b>
                <small>{t(`map.${m}.what`)}</small>
              </span>
              <kbd>{keys[m] ?? ''}</kbd>
            </button>
          ))}
          {onTrade && (
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={!!trade}
              data-item
              className={styles.mapMenuTrade}
              onClick={onTrade}
              data-testid="trade-button"
            >
              <span aria-hidden="true">{trade ? '☑' : '☐'}</span>
              <span>
                <b>{t('map.trade')}</b>
                <small>{t('map.trade.what')}</small>
              </span>
              <kbd>{keys.trade ?? ''}</kbd>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** The marks of the eight patterns of colour-blind mode, as on the map (render3d/src/terrain.ts). */
const MARKS: readonly string[] = [
  'M-1 5L5-1M3 13L17-1M11 13L17 7',
  'M-1 7L5 13M-1-1L13 13M11-1L17 5',
  'M0 3H16M0 9H16',
  'M3 0V12M8 0V12M13 0V12',
  'M3 3h.1M8 3h.1M13 3h.1M3 9h.1M8 9h.1M13 9h.1',
  'M0 3H16M0 9H16M3 0V12M8 0V12M13 0V12',
  'M-1 5L5-1M3 13L17-1M11 13L17 7M-1 7L5 13M-1-1L13 13M11-1L17 5',
  'M4 6h.1M12 6h.1',
];

function dark(color: string): boolean {
  const v = parseInt(color.slice(1), 16);
  return ((v >> 16) & 255) * 299 + ((v >> 8) & 255) * 587 + (v & 255) * 114 < 90_000;
}

export function PatternSwatch({ color, pattern }: { color: string; pattern?: number | null }) {
  return (
    <svg className={styles.legendSwatch} viewBox="0 0 16 12" aria-hidden="true">
      <rect width="16" height="12" fill={color} />
      {pattern !== null && pattern !== undefined && (
        <path
          d={MARKS[pattern]}
          stroke={dark(color) ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.65)'}
          strokeWidth={pattern === 7 ? 5 : pattern === 4 ? 2.4 : 1.3}
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
}

export interface MapKeyRow {
  id: string;
  name: string;
  color: string;
  pattern?: number | null;
  /** How many towns (or, on the map of relations, realms); left out where it says nothing. */
  count?: number;
  /** The heading this row stands under, where the rows come in groups. */
  group?: string;
}

/** The key to a view's colours. */
export function MapKey({
  id,
  title,
  note,
  rows,
  back,
  offLabel,
  onClose,
}: {
  /** For the tests: `<id>-legend`, `<id>-map-off`. */
  id: string;
  title: string;
  note?: string | undefined;
  rows: readonly MapKeyRow[];
  /** A way back, where the view shows another realm's relations. */
  back?: { label: string; onBack: () => void } | undefined;
  offLabel: string;
  onClose: () => void;
}) {
  return (
    <section className={styles.faithLegend} aria-label={title} data-testid={`${id}-legend`}>
      <h3>{title}</h3>
      {note && <p className={styles.mapKeyNote}>{note}</p>}
      <div className={styles.legendGrid}>
        {rows.map((r, i) => (
          <div key={r.id} style={{ display: 'contents' }}>
            {r.group && r.group !== rows[i - 1]?.group && (
              <span className={styles.mapKeyGroup}>{r.group}</span>
            )}
            <PatternSwatch color={r.color} pattern={r.pattern ?? null} />
            <span data-testid={`${id}-key-${r.id}`}>
              {r.name} {r.count !== undefined && <small>({r.count})</small>}
            </span>
          </div>
        ))}
      </div>
      <div className={styles.mapKeyFoot}>
        {back && (
          <button
            type="button"
            className={styles.smallButton}
            onClick={back.onBack}
            data-testid={`${id}-back`}
          >
            {back.label}
          </button>
        )}
        <button
          type="button"
          className={styles.smallButton}
          onClick={onClose}
          data-testid={`${id}-map-off`}
        >
          {offLabel}
        </button>
      </div>
    </section>
  );
}

export interface MapNoteView {
  title: string;
  text: string;
  color: string;
}

/**
 * The note beside the pointer. It follows the pointer by itself (`over`: the map), without the page
 * being drawn again.
 */
export function MapNote({
  note,
  over,
}: {
  note: MapNoteView | null;
  over: RefObject<HTMLElement | null>;
}) {
  const el = useRef<HTMLDivElement>(null);
  const at = useRef({ x: -1000, y: -1000 });
  useEffect(() => {
    const host = over.current;
    if (!host) return;
    const move = (e: PointerEvent) => {
      at.current = { x: e.clientX, y: e.clientY };
      place();
    };
    host.addEventListener('pointermove', move, { passive: true });
    return () => host.removeEventListener('pointermove', move);
  }, [over]);
  function place(): void {
    const n = el.current;
    if (!n) return;
    const { x, y } = at.current;
    // To the right of the pointer and below it, or on the other side near the window's edge.
    const left = x + 18 + n.offsetWidth > window.innerWidth ? x - 12 - n.offsetWidth : x + 18;
    const top = y + 20 + n.offsetHeight > window.innerHeight ? y - 12 - n.offsetHeight : y + 20;
    n.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }
  useEffect(place, [note]);
  if (!note) return null;
  return (
    <div
      className={styles.mapNote}
      ref={el}
      style={{ borderLeftColor: note.color }}
      data-testid="map-note"
    >
      <b>{note.title}</b>
      {note.text && <span>{note.text}</span>}
    </div>
  );
}
