/**
 * The camera's keys, which both maps share. Speed pass 5: apart from the 2D map (mapView.ts), so that
 * the 3D map does not bring the 2D map's drawing library along.
 */

/** Camera actions the map views handle themselves. Turning and tilting are 3D-only. */
export type CameraKey =
  | 'panUp'
  | 'panDown'
  | 'panLeft'
  | 'panRight'
  | 'zoomIn'
  | 'zoomOut'
  | 'rotateLeft'
  | 'rotateRight'
  | 'tiltUp'
  | 'tiltDown';

const DEFAULT_CAMERA_KEYS: Readonly<Record<string, CameraKey>> = {
  w: 'panUp',
  arrowup: 'panUp',
  s: 'panDown',
  arrowdown: 'panDown',
  a: 'panLeft',
  arrowleft: 'panLeft',
  d: 'panRight',
  arrowright: 'panRight',
  '+': 'zoomIn',
  '=': 'zoomIn',
  '-': 'zoomOut',
  _: 'zoomOut',
  '[': 'rotateLeft',
  ']': 'rotateRight',
  pageup: 'tiltUp',
  pagedown: 'tiltDown',
};

/** The camera keys used when no key map is given. */
export function defaultCameraKey(e: KeyboardEvent): CameraKey | null {
  return DEFAULT_CAMERA_KEYS[e.key.toLowerCase()] ?? null;
}

/**
 * The camera keys held down, each remembered by its place on the keyboard. (Speed pass 5: by its sign
 * one was missed when another key was let go first: Option and 8 are "[" on many keyboards, 8 alone is
 * not, and the map turned on and on.)
 */
export class HeldKeys {
  private readonly held = new Map<string, CameraKey>();

  get size(): number {
    return this.held.size;
  }
  has(k: CameraKey): boolean {
    for (const h of this.held.values()) if (h === k) return true;
    return false;
  }
  down(e: KeyboardEvent, k: CameraKey): void {
    this.held.set(placeOf(e), k);
  }
  up(e: KeyboardEvent): void {
    // (On a Mac nothing is heard of a key let go while Command is down: all of them end with it.)
    if (e.key === 'Meta') this.held.clear();
    else this.held.delete(placeOf(e));
  }
  /** The window has lost the focus: what is let go from now on is not heard of. */
  clear(): void {
    this.held.clear();
  }
}

/** (Some keyboards on a screen name no place, and a browser that fills in a field not even a key.) */
const placeOf = (e: KeyboardEvent): string => e.code || e.key?.toLowerCase();
