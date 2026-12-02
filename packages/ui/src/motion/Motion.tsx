/**
 * Phase 12b (brief v3 Pillar C.6): small motions. A wax seal presses down where an order was
 * confirmed, and numbers count to their new value. Display only; both are skipped when the
 * computer asks for reduced motion.
 */
import { useEffect, useRef, useState } from 'react';
import { RealmMark } from '../emblems/RealmMark.tsx';
import styles from '../ui.module.css';

export function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** A wax seal with the realm's emblem, pressed at (x, y). Give it a new `key` for each stamp. */
export function SealStamp({
  x,
  y,
  realm,
  onDone,
}: {
  x: number;
  y: number;
  realm: string;
  onDone: () => void;
}) {
  useEffect(() => {
    const id = window.setTimeout(onDone, 900);
    return () => window.clearTimeout(id);
  }, [onDone]);
  if (reducedMotion()) return null;
  return (
    <div
      className={styles.seal}
      style={{ left: x - 22, top: y - 22 }}
      aria-hidden="true"
      data-testid="seal"
    >
      <RealmMark id={realm} size={26} />
    </div>
  );
}

const COUNT_MS = 600;

/** A number that counts to its new value (eased over 0.6 s); shows the value at once otherwise. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reducedMotion() || from.current === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / COUNT_MS);
      const eased = 1 - (1 - k) * (1 - k) * (1 - k);
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value]);
  return <>{format(shown)}</>;
}
