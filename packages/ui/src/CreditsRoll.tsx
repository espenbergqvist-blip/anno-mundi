/**
 * The credits roll (Phase 16a): opened from the title screen, it scrolls slowly over the living
 * map. Scrolling, a key or a click takes over for a few seconds; with reduced motion it does not
 * move by itself. "All licences" opens the full licence window. Display only.
 */
import { useEffect, useRef } from 'react';
import { t } from './i18n.ts';
import fd from './frontdoor.module.css';

export interface CreditsRollSection {
  id: string;
  title: string;
  note?: string;
  rows: { name: string; by: string; licence?: string }[];
}

/** Scroll speed of the roll (px per second) and the pause after the player scrolls (ms). */
const ROLL_PX_PER_S = 38;
const ROLL_PAUSE_MS = 4000;

export function CreditsRoll(p: {
  sections: CreditsRollSection[];
  version: string;
  onLicences: () => void;
  onClose: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const { onClose } = p;
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let pausedUntil = 0;
    // Sub-pixel progress, since the browser rounds scrollTop.
    let pos = el.scrollTop;
    const pause = () => {
      pausedUntil = performance.now() + ROLL_PAUSE_MS;
    };
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      // Moved by someone else (scroll bar, keys, a link): follow them and pause.
      if (Math.abs(el.scrollTop - pos) > 2) pause();
      if (now < pausedUntil) {
        pos = el.scrollTop;
        return;
      }
      pos += ROLL_PX_PER_S * dt;
      el.scrollTop = pos;
    };
    if (!still) raf = requestAnimationFrame(step);
    el.addEventListener('wheel', pause, { passive: true });
    el.addEventListener('pointerdown', pause);
    el.addEventListener('keydown', pause);
    el.addEventListener('touchstart', pause, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      el.removeEventListener('wheel', pause);
      el.removeEventListener('pointerdown', pause);
      el.removeEventListener('keydown', pause);
      el.removeEventListener('touchstart', pause);
    };
  }, [onClose]);

  return (
    <div className={fd.roll} role="dialog" aria-modal="true" aria-label={t('roll.label')}>
      <div className={fd.rollScroll} ref={scroller} tabIndex={0} data-testid="credits-roll">
        <div className={fd.rollBody}>
          <h1 className={fd.gilded}>{t('app.title')}</h1>
          <p className={fd.tagline}>{t('front.tagline')}</p>
          {p.sections.map((s) => (
            <section key={s.id} className={fd.rollSection} data-testid={`roll-${s.id}`}>
              <h2>{s.title}</h2>
              {s.rows.map((r) => (
                <div key={r.name} className={fd.rollRow}>
                  <b>{r.name}</b>
                  {r.by && <span>{r.by}</span>}
                  {r.licence && <small>{r.licence}</small>}
                </div>
              ))}
              {s.note && <p className={fd.rollNote}>{s.note}</p>}
            </section>
          ))}
          <p className={fd.rollThanks}>{t('roll.thanks')}</p>
          <p className={fd.rollNote}>{p.version}</p>
        </div>
      </div>
      <div className={fd.rollButtons}>
        <button
          type="button"
          className={fd.menuItem}
          onClick={p.onLicences}
          data-testid="roll-licences"
        >
          <span>{t('roll.licences')}</span>
        </button>
        <button type="button" className={fd.menuItem} onClick={p.onClose} data-testid="roll-close">
          <span>{t('roll.close')}</span>
        </button>
      </div>
    </div>
  );
}
