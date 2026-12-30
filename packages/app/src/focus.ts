/**
 * Phase 12b: keyboard focus round the windows. When a window marked aria-modal opens, the focus
 * moves into it (unless something inside already took it); Tab and Shift+Tab stay inside the top
 * window; when the window closes, the focus goes back to where it was before it opened. (Speed pass
 * 5: a loading picture, which is no dialog but covers the page like one, is marked data-modal.)
 */
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function topModal(): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>('[aria-modal="true"], [data-modal]');
  return all.length ? all[all.length - 1]! : null;
}

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.getClientRects().length > 0,
  );
}

/** Focus the first element of the given selector that can take it, once it is drawn. */
export function focusFirstIn(selector: string, tries = 10): void {
  const before = document.activeElement;
  const step = (left: number) => {
    const root = document.querySelector<HTMLElement>(selector);
    // On a slow computer the picture can come late: a player who has gone on to something in the
    // window by then (the march list, by its key) keeps the focus there (speed pass 4).
    const now = document.activeElement;
    if (root && now !== before && root.contains(now)) return;
    const first = root ? focusables(root)[0] : undefined;
    if (first) first.focus({ preventScroll: true });
    else if (left > 0) window.requestAnimationFrame(() => step(left - 1));
  };
  window.requestAnimationFrame(() => step(tries));
}

export function installFocusManager(): () => void {
  const stack: { modal: HTMLElement; returnTo: HTMLElement | null }[] = [];
  /** The last few elements that had the focus, newest last. */
  const history: HTMLElement[] = [];
  const onFocusIn = (e: FocusEvent) => {
    if (!(e.target instanceof HTMLElement)) return;
    history.push(e.target);
    if (history.length > 8) history.shift();
  };
  const sync = () => {
    // Windows that closed: give the focus back if it was lost with them.
    let returnTo: HTMLElement | null = null;
    for (let i = stack.length - 1; i >= 0; i--) {
      if (!stack[i]!.modal.isConnected) {
        returnTo = stack[i]!.returnTo;
        stack.splice(i, 1);
      }
    }
    const modal = topModal();
    if (modal && !stack.some((s) => s.modal === modal)) {
      // Opened just now: remember where the focus was outside it, and move it in.
      const before =
        [...history].reverse().find((el) => el.isConnected && !modal.contains(el)) ?? null;
      stack.push({ modal, returnTo: before });
      if (!modal.contains(document.activeElement)) {
        if (!modal.hasAttribute('tabindex')) modal.tabIndex = -1;
        modal.focus({ preventScroll: true });
      }
      return;
    }
    const active = document.activeElement;
    const lost = !active || active === document.body || !active.isConnected;
    if (returnTo && lost && returnTo.isConnected) {
      if (!modal || modal.contains(returnTo)) returnTo.focus({ preventScroll: true });
    } else if (modal && lost) {
      modal.focus({ preventScroll: true });
    }
  };
  const observer = new MutationObserver(sync);
  observer.observe(document.body, { childList: true, subtree: true });
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
    const modal = topModal();
    if (!modal) return;
    const items = focusables(modal);
    const active = document.activeElement as HTMLElement | null;
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      e.preventDefault();
      return;
    }
    const inside = !!active && modal.contains(active) && active !== modal;
    if (!inside) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    }
  };
  document.addEventListener('focusin', onFocusIn);
  window.addEventListener('keydown', onKey, { capture: true });
  sync();
  return () => {
    observer.disconnect();
    document.removeEventListener('focusin', onFocusIn);
    window.removeEventListener('keydown', onKey, { capture: true });
  };
}
