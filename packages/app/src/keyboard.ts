/**
 * Phase 12b: what a key press on the game screen does, through the player's key map. The map views
 * handle the camera keys themselves; this handles everything else.
 */
import {
  CAMERA_ACTIONS,
  actionForKey,
  keyFromEvent,
  type ActionId,
  type KeyMap,
} from './keymap.ts';

/** Actions that open a window: the same key closes it again. */
const WINDOW_OF: Partial<Record<ActionId, string>> = {
  family: 'family',
  diplomacy: 'diplomacy',
  tech: 'tech',
  religion: 'religion',
  wonders: 'wonders',
  ledger: 'ledger',
  chronicle: 'chronicle',
  encyclopedia: 'encyclopedia',
  settings: 'settings',
  keys: 'keys',
};

export interface KeyContext {
  map: KeyMap;
  /** The open window, if any. */
  dialog: string | null;
  /** A battle window or battle report is open above everything. */
  overlay: boolean;
  /** A settlement, army, fleet or agent is selected. */
  selection: boolean;
  /** The turn summary is showing. */
  summary: boolean;
  run: (action: ActionId) => void;
  closeOverlay: () => void;
  closeDialog: () => void;
  deselect: () => void;
  closeSummary: () => void;
}

/** True while the focus is in a field that takes typed letters. */
export function typingInField(): boolean {
  const el = document.activeElement;
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement ||
    (el instanceof HTMLElement && el.isContentEditable)
  );
}

export function handleGameKey(e: KeyboardEvent, ctx: KeyContext): void {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') {
    // Escape closes the top thing: a battle, then a window, then the selection, then the summary.
    if (ctx.overlay) ctx.closeOverlay();
    else if (ctx.dialog) ctx.closeDialog();
    else if (ctx.selection) ctx.deselect();
    else if (ctx.summary) ctx.closeSummary();
    return;
  }
  if (typingInField()) return;
  const action = actionForKey(ctx.map, keyFromEvent(e));
  if (!action || (CAMERA_ACTIONS as readonly string[]).includes(action)) return;
  if (ctx.dialog) {
    if (WINDOW_OF[action] === ctx.dialog) {
      e.preventDefault();
      ctx.closeDialog();
    }
    return;
  }
  if (ctx.overlay) return;
  e.preventDefault();
  ctx.run(action);
}
