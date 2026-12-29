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
