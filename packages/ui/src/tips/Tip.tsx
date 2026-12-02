/**
 * Phase 12b: nested tooltip cards (owner decision: open after a short hover; a click pins a card
 * so the terms inside it can be hovered for their own cards).
 *
 * <Tip card={…}>anchor</Tip> opens a card near the anchor. Inside a card, <Term id="order">
 * opens the glossary card for that term, which may itself contain terms, to any depth.
 * A card stays open while the pointer is on its anchor, on the card, or on any card opened from
 * it. Escape closes the top card; a click outside closes unpinned and pinned cards alike.
 * Keyboard: the anchor is focusable; focus opens the card, Enter pins it.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n.ts';
import styles from '../ui.module.css';

const OPEN_DELAY_MS = 300;
const CLOSE_DELAY_MS = 220;

interface Chain {
  /** Keeps the parent card (and its parents) open while a child is in use. */
  hold: () => void;
  release: () => void;
  depth: number;
}
const ChainContext = createContext<Chain | null>(null);

/** Cards open at the moment, top last: Escape closes the top one. */
const openStack: (() => void)[] = [];

export function Tip({
  card,
  children,
  className,
  testId,
  label,
}: {
  card: ReactNode | (() => ReactNode);
  children: ReactNode;
  className?: string | undefined;
  testId?: string | undefined;
  /** Accessible name of the anchor when its text alone is not enough. */
  label?: string | undefined;
}) {
  const parent = useContext(ChainContext);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const holds = useRef(0);
  const hovering = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const id = useId();

  const clear = () => window.clearTimeout(timer.current);
  const close = useCallback(() => {
    clear();
    setOpen(false);
    setPinned(false);
  }, []);
  const scheduleClose = useCallback(() => {
    clear();
    timer.current = window.setTimeout(() => {
      if (!hovering.current && holds.current === 0) setOpen(false);
    }, CLOSE_DELAY_MS);
  }, []);
  const enter = () => {
    hovering.current = true;
    clear();
    if (!open) timer.current = window.setTimeout(() => setOpen(true), OPEN_DELAY_MS);
  };
  const leave = () => {
    hovering.current = false;
    if (!pinned) scheduleClose();
    else clear();
  };

  // While open, keep the parent card open too.
  useEffect(() => {
    if (!open || !parent) return;
    parent.hold();
    return () => parent.release();
  }, [open, parent]);
  // Escape closes the top card first.
  useEffect(() => {
    if (!open) return;
    openStack.push(close);
    return () => {
      const i = openStack.lastIndexOf(close);
      if (i >= 0) openStack.splice(i, 1);
    };
  }, [open, close]);
  // A click outside every card closes a pinned card.
  useEffect(() => {
    if (!pinned) return;
    const onDown = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (el?.closest?.('[data-tip-card]') || anchor.current?.contains(el)) return;
      close();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [pinned, close]);
  useEffect(() => () => clear(), []);

  // Place the card below the anchor, or above when there is no room; keep it on screen.
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const a = anchor.current?.getBoundingClientRect();
    const c = cardRef.current?.getBoundingClientRect();
    if (!a || !c) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.max(6, Math.min(a.left, vw - c.width - 6));
    const below = a.bottom + 6;
    const top = below + c.height <= vh - 6 ? below : Math.max(6, a.top - c.height - 6);
    setPos({ left, top });
  }, [open]);

  const chain: Chain = {
    hold: () => {
      holds.current++;
      clear();
    },
    release: () => {
      holds.current = Math.max(0, holds.current - 1);
      if (!pinned && !hovering.current) scheduleClose();
    },
    depth: (parent?.depth ?? 0) + 1,
  };
  const body = typeof card === 'function' ? (open ? card() : null) : card;

  return (
    <>
      <span
        ref={anchor}
        className={className ?? styles.tipAnchor}
        tabIndex={0}
        role="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        data-testid={testId}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onFocus={() => setOpen(true)}
        onBlur={(e) => {
          if (!pinned && !cardRef.current?.contains(e.relatedTarget as Node | null)) close();
        }}
        onClick={(e) => {
          e.stopPropagation();
          clear();
          setOpen(true);
          setPinned((p) => !p || !open);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen(true);
            setPinned(true);
          } else if (e.key === 'Escape' && openStack.length > 0) {
            // The top card closes first, wherever the focus is.
            e.stopPropagation();
            closeTopTip();
          }
        }}
      >
        {children}
      </span>
      {open &&
        createPortal(
          <ChainContext.Provider value={chain}>
            <div
              ref={cardRef}
              id={id}
              role="tooltip"
              data-tip-card=""
              data-testid={testId ? `${testId}-card` : undefined}
              className={pinned ? styles.tipCardPinned : styles.tipCard}
              style={{
                left: pos?.left ?? -9999,
                top: pos?.top ?? -9999,
                zIndex: 200 + chain.depth,
              }}
              onPointerEnter={() => {
                hovering.current = true;
                clear();
              }}
              onPointerLeave={leave}
              onClick={(e) => {
                e.stopPropagation();
                setPinned(true);
              }}
            >
              {body}
              {pinned && <div className={styles.tipPinned}>{t('tip.pinned')}</div>}
            </div>
          </ChainContext.Provider>,
          document.body,
        )}
    </>
  );
}

/** Closes the top open card; returns false if none was open (Escape then does its usual job). */
export function closeTopTip(): boolean {
  const top = openStack[openStack.length - 1];
  if (!top) return false;
  top();
  return true;
}
