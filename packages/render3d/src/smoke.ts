/**
 * Smoke from hearths and workshops (graphics pass, December 2026): soft puffs rising from every
 * town and drifting away with the wind, more for bigger towns. Seen only close in. One set of
 * points for the whole map; each puff's path is worked out on the graphics card from its seed and
 * the time, so nothing is updated per frame but one number.
 */
import * as THREE from 'three';

export const smokeTime = { value: 0 };
/** 0–1: shown close in, gone by the middle zoom. */
export const smokeShow = { value: 0 };
/** Screen pixels per world unit at the camera's target, for the puffs' size. */
export const smokeScale = { value: 100 };

export interface SmokeSource {
  x: number;
  y: number;
  z: number;
  /** Number of chimneys (1–5). */
  count: number;
  seed: number;
  /** How far from the middle the chimneys stand (world units; default a small town's). */
  spread?: number;
}

const PUFFS = 7;

export function buildSmoke(sources: readonly SmokeSource[]): THREE.Points | null {
  const pos: number[] = [];
  const seed: number[] = [];
  for (const s of sources)
    for (let c = 0; c < s.count; c++) {
      // Chimneys scattered over the town (in the town's footprint, drawn 2.2 times larger).
      const a = ((s.seed * 7919 + c * 2654435761) % 6283) / 1000;
      const r = (s.spread ?? 0.38) * (0.2 + (((s.seed * 31 + c * 37) % 100) / 100) * 0.8);
      for (let p = 0; p < PUFFS; p++) {
        pos.push(s.x + Math.cos(a) * r, s.y + 0.06, s.z + Math.sin(a) * r);
        seed.push(c * 0.37 + p / PUFFS + ((s.seed % 97) / 97) * 0.13);
      }
    }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: smokeTime, uShow: smokeShow, uScale: smokeScale },
    vertexShader: `
attribute float seed;
uniform float uTime, uScale;
varying float vLife;
void main() {
  float life = fract(uTime * 0.07 + seed);
  vLife = life;
  vec3 p = position;
  // Rising, slowing as it cools, and leaning away with the wind.
  p.y += sqrt(life) * 0.42;
  p.x += life * life * 0.35 + sin(seed * 40.0 + life * 3.0) * 0.03;
  p.z += life * 0.12;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // World size over distance, in pixels (uScale: pixels per world unit at distance 1).
  gl_PointSize = (0.025 + life * 0.15) * uScale / max(0.1, -mv.z);
}`,
    fragmentShader: `
uniform float uShow;
varying float vLife;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (r > 0.5) discard;
  float soft = smoothstep(0.5, 0.1, r);
  float a = soft * smoothstep(0.0, 0.12, vLife) * (1.0 - vLife) * 0.45 * uShow;
  vec3 col = mix(vec3(0.42, 0.40, 0.38), vec3(0.82, 0.82, 0.8), vLife);
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`,
  });
  const points = new THREE.Points(g, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return points;
}
