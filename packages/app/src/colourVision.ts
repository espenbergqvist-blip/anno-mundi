/**
 * Phase 12b: how realm colours look under the common forms of colour blindness, so the
 * colour-blind palette can be checked and realms that would look alike get different patterns.
 * Display only: never part of the game state.
 *
 * Method: each sRGB colour is linearised, passed through the Machado, Oliveira & Fernandes (2009)
 * simulation matrix for full (severity 1.0) protanopia, deuteranopia or tritanopia, converted to
 * CIELAB (D65 white) and compared by the CIE 1976 colour difference (ΔE*ab). A ΔE of about 2 is
 * just noticeable side by side; fills on a map need far more. The matrices are the ones commonly
 * reproduced from that paper (model knowledge — needs verification against the paper's table).
 */

export type Vision = 'normal' | 'protan' | 'deutan' | 'tritan';
export const VISIONS: readonly Vision[] = ['normal', 'protan', 'deutan', 'tritan'];

type M3 = readonly [number, number, number, number, number, number, number, number, number];
const MATRIX: Record<Exclude<Vision, 'normal'>, M3> = {
  protan: [
    0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
  ],
  deutan: [
    0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
  ],
  tritan: [
    1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039,
  ],
};

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Linear RGB of a #rrggbb colour as seen with the given vision. */
function seen(hex: string, vision: Vision): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  const rgb = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => toLinear(c / 255)) as [
    number,
    number,
    number,
  ];
  if (vision === 'normal') return rgb;
  const m = MATRIX[vision];
  return [
    clamp01(m[0] * rgb[0] + m[1] * rgb[1] + m[2] * rgb[2]),
    clamp01(m[3] * rgb[0] + m[4] * rgb[1] + m[5] * rgb[2]),
    clamp01(m[6] * rgb[0] + m[7] * rgb[1] + m[8] * rgb[2]),
  ];
}

/** CIELAB (D65) of a colour as seen with the given vision. */
export function labOf(hex: string, vision: Vision): [number, number, number] {
  const [r, g, b] = seen(hex, vision);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t) / 116 + 16 / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIE 1976 colour difference between two colours, both seen with the given vision. */
export function deltaE(a: string, b: string, vision: Vision): number {
  const p = labOf(a, vision);
  const q = labOf(b, vision);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** The smallest difference between two colours across normal vision and the red–green forms. */
export function worstDeltaE(a: string, b: string): number {
  return Math.min(deltaE(a, b, 'normal'), deltaE(a, b, 'protan'), deltaE(a, b, 'deutan'));
}

/** Below this ΔE two neighbouring fills count as looking alike (and need different patterns). */
export const ALIKE_DELTA_E = 15;
