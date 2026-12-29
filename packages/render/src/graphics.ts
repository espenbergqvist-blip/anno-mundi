/**
 * How finely the 2D map is drawn (speed pass 5). At Low, and at Automatic on a computer whose
 * browser has no graphics chip to use, it has one image point for each point of the screen (up to
 * four on a sharp screen) and no smoothed edges; everything else is drawn as always.
 */
export type GraphicsLevel = 'auto' | 'high' | 'medium' | 'low';

/** Whether the map is drawn the plain way. `onProcessor` is asked only where the answer matters. */
export function drawnPlainly(level: GraphicsLevel, onProcessor: () => boolean): boolean {
  return level === 'low' || (level === 'auto' && onProcessor());
}

/** Image points along the side of a point of the screen. */
export function sharpness(plain: boolean, devicePixelRatio: number): number {
  return Math.min(plain ? 1 : 2, devicePixelRatio || 1);
}

type Gl = Pick<WebGL2RenderingContext, 'getExtension' | 'getParameter'> & { RENDERER: number };

/** True when the browser says it draws on the processor (the 3D map asks the same, mapView3d.ts). */
export function softwareDrawn(gl: Gl): boolean {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

let here: boolean | null = null;
/**
 * Whether this browser draws on the processor. Smoothing is chosen when the map's canvas is made
 * and stays with it, so the question comes first, to a small canvas that is given back at once; the
 * answer is kept until the page closes.
 */
export function browserDrawsOnProcessor(): boolean {
  if (here === null) {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    here = !gl || softwareDrawn(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return here;
}
