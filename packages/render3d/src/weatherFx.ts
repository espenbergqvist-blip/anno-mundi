/**
 * Weather one can see fall (Phase 18e, display only).
 *
 * `Precipitation`: rain, or snow where the land is snowed in, under the slow weather fronts the
 * ground already shows (seasons.ts). One set of short lines round the camera, worked out on the
 * graphics card; none on Low graphics or with reduced motion, and none seen from far away.
 *
 * `Squalls`: a storm over a fleet, a sandstorm or a blizzard over an army, for those the game says
 * were struck this turn (`ArmyMarker.struck`).
 */
import * as THREE from 'three';
import { SEASON_GLSL, seasonW, weatherShow, weatherTime, fxTime } from './seasons.ts';
import { swayTime } from './geometry.ts';

const N = 2600;
const pxPerUnit = { value: 100 };

export class Precipitation {
  readonly mesh = new THREE.Group();
  private readonly rain: THREE.LineSegments;
  private readonly flakes: THREE.Points;
  private readonly show = { value: 0 };
  private readonly at = { value: new THREE.Vector3() };
  private readonly span = { value: 20 };
  private readonly snow = { value: 0 };
  private readonly dry = { value: 0 };
  private readonly clock = { value: 0 };
  private last = -1;

  constructor(noise: THREE.Texture, cols: number, rows: number, equatorRow: number) {
    const seed = new Float32Array(N * 2 * 3);
    const end = new Float32Array(N * 2);
    // A fixed scatter (the golden ratio's kin): no two drops alike, the same every time.
    for (let i = 0; i < N; i++) {
      const s = [(i * 0.754877666) % 1, (i * 0.569840291) % 1, (i * 0.6180339887 + 0.37) % 1];
      for (const k of [0, 1]) {
        seed.set(s, (i * 2 + k) * 3);
        end[i * 2 + k] = k;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const unused = { value: 0 };
    const make = (flakes: boolean) =>
      new THREE.ShaderMaterial({
        defines: flakes ? { FLAKES: '' } : {},
        transparent: true,
        depthWrite: false,
        uniforms: {
          uNoise: { value: noise },
          uSeasonW: seasonW,
          uWeatherTime: weatherTime,
          uFxTime: fxTime,
          uWeatherShow: weatherShow,
          uAt: this.at,
          uSpan: this.span,
          uSnowing: this.snow,
          uDry: this.dry,
          uShow: this.show,
          uClock: this.clock,
          uPx: pxPerUnit,
          uSnow: { value: null },
          uSnowNorth: unused,
          uSnowSouth: unused,
          uEquatorRow: { value: equatorRow },
          uCols: { value: cols },
          uRows: { value: rows },
        },
        vertexShader: /* glsl */ `
attribute float aEnd;
uniform sampler2D uNoise;
uniform sampler2D uSnow;
uniform float uSnowNorth, uSnowSouth, uEquatorRow, uCols, uRows;
uniform vec3 uAt;
uniform float uSpan, uSnowing, uDry, uShow, uClock, uPx;
varying float vA;
float vnoise(vec2 p) { return texture2D(uNoise, (p + 0.5) / 256.0).r; }
${SEASON_GLSL}
void main() {
  // Each drop keeps its own place in the world, wrapped into a box round the camera's target.
  vec2 home = position.xy * uSpan;
  vec2 xz = uAt.xz + mod(home - uAt.xz, uSpan) - uSpan * 0.5;
  float h = uSpan * 0.3;
#ifdef FLAKES
  float kind = 1.0, much = uSnowing;
#else
  float kind = 0.0, much = 1.0 - uSnowing;
#endif
  float speed = mix(2.6, 0.32, kind) * (0.8 + 0.4 * position.x);
  float y = uAt.y - 0.1 + h * (1.0 - fract(position.z + uClock * speed / 3.0));
  float len = mix(0.034, 0.0, kind) * uSpan * 0.42;
  vec3 p = vec3(xz.x, y, xz.y);
  p.x += mix((y - uAt.y) * 0.12, sin(uClock * 0.9 + position.x * 40.0) * 0.12, kind);
  p += aEnd * vec3(0.12, 1.0, 0.0) * len;
  float wx = weatherAt(xz, (uEquatorRow - xz.y) / 4.0, uDry);
  float edge = 1.0 - smoothstep(0.32, 0.5, length((xz - uAt.xz) / uSpan));
  vA = smoothstep(0.05, 0.6, wx) * edge * uShow * uWeatherShow * much;
#ifdef FLAKES
  // Near flakes larger; never so small that they flicker.
  float dist = length((viewMatrix * vec4(p, 1.0)).xyz);
  gl_PointSize = clamp(uPx * 0.055 / dist, 2.5, 9.0) * (0.7 + 0.6 * position.y);
#endif
  gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
        fragmentShader: /* glsl */ `
uniform float uSnowing;
varying float vA;
void main() {
#ifdef FLAKES
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vec3(0.97), vA * 0.85 * (1.0 - smoothstep(0.35, 1.0, r)));
#else
  gl_FragColor = vec4(vec3(0.62, 0.68, 0.74), vA * 0.34);
#endif
  #include <colorspace_fragment>
}`,
      });
    this.rain = new THREE.LineSegments(g, make(false));
    // Snow falls as soft round flakes: one for each drop.
    const f = new THREE.BufferGeometry();
    f.setAttribute(
      'position',
      new THREE.BufferAttribute(
        seed.filter((_, i) => i % 6 < 3),
        3,
      ),
    );
    f.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array(N), 1));
    this.flakes = new THREE.Points(f, make(true));
    for (const o of [this.rain, this.flakes]) {
      o.frustumCulled = false;
      o.renderOrder = 6;
      this.mesh.add(o);
    }
    this.mesh.visible = false;
  }

  /** `ground`: what lies under the camera (0 plain land or sea, 1 dry, 2 snow). */
  update(
    now: number,
    at: { x: number; y: number; z: number },
    dist: number,
    ground: 0 | 1 | 2,
    on: boolean,
  ): void {
    const gone = this.last < 0 ? 0 : now - this.last;
    const dt = Math.min(0.1, gone);
    this.last = now;
    this.clock.value += dt;
    const near = on ? 1 - Math.min(1, Math.max(0, (dist - 26) / 16)) : 0;
    this.show.value = near;
    this.mesh.visible = near > 0.01;
    this.at.value.set(at.x, at.y, at.z);
    this.span.value = Math.min(60, Math.max(9, dist * 1.7));
    // (By the whole time gone by: after a rest without pictures, such as under the hand-over card,
    // the last player's snow does not fall on over the next one's land.)
    const k = Math.min(1, gone * 1.2);
    this.snow.value += ((ground === 2 ? 1 : 0) - this.snow.value) * k;
    this.rain.visible = this.snow.value < 0.98;
    this.flakes.visible = this.snow.value > 0.02;
    this.dry.value += ((ground === 1 ? 1 : 0) - this.dry.value) * k;
  }

  dispose(): void {
    for (const o of [this.rain, this.flakes]) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  }
}

export type Struck = 'storm' | 'sand' | 'cold';

const PUFF_MAT = new Map<Struck, THREE.ShaderMaterial>();
/** Screen pixels per world unit at distance 1 (as for smoke). */
export function setSquallScale(v: number): void {
  pxPerUnit.value = v;
}

function puffMaterial(kind: Struck): THREE.ShaderMaterial {
  let m = PUFF_MAT.get(kind);
  if (m) return m;
  const look = {
    // colour (linear), strength, height, turning
    storm: ['vec3(0.075, 0.09, 0.115)', '0.5', '0.62', '0.35'],
    sand: ['vec3(0.52, 0.36, 0.18)', '0.34', '0.04', '1.5'],
    cold: ['vec3(0.86, 0.9, 0.95)', '0.3', '0.05', '1.1'],
  }[kind] as [string, string, string, string];
  m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: swayTime, uScale: pxPerUnit },
    vertexShader: /* glsl */ `
attribute vec3 aSeed;
uniform float uTime, uScale;
varying float vA;
void main() {
  // Banks of dust, snow or cloud turning slowly round the middle.
  float r = 0.1 + 0.52 * sqrt(aSeed.x);
  float a = aSeed.y * 6.2832 + uTime * ${look[3]} * (0.35 / (r + 0.25));
  vec3 p = vec3(cos(a) * r, ${look[2]} + aSeed.z * ${kind === 'storm' ? '0.14' : '0.3'}, sin(a) * r * 0.8);
  p.y += sin(uTime * 0.8 + aSeed.y * 20.0) * 0.015;
  vA = (1.0 - smoothstep(0.35, 0.64, r)) * (0.55 + 0.45 * aSeed.z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float s = length(modelMatrix[0].xyz);
  gl_PointSize = (${kind === 'storm' ? '0.3' : '0.24'} + 0.12 * aSeed.x) * s * uScale / max(0.1, -mv.z);
}`,
    fragmentShader: /* glsl */ `
varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  gl_FragColor = vec4(${look[0]}, smoothstep(0.5, 0.05, r) * vA * ${look[1]});
  #include <colorspace_fragment>
}`,
  });
  PUFF_MAT.set(kind, m);
  return m;
}

const RAIN_MAT = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uTime: swayTime },
  vertexShader: /* glsl */ `
attribute vec3 aSeed;
attribute float aEnd;
uniform float uTime;
varying float vA;
void main() {
  float r = 0.5 * sqrt(aSeed.x);
  float a = aSeed.y * 6.2832;
  float y = 0.66 * (1.0 - fract(aSeed.z + uTime * 1.3)) + aEnd * 0.07;
  vec3 p = vec3(cos(a) * r + y * 0.12, y, sin(a) * r * 0.8);
  vA = 0.4 * (1.0 - smoothstep(0.3, 0.5, r));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
  fragmentShader: /* glsl */ `
varying float vA;
void main() {
  gl_FragColor = vec4(0.62, 0.69, 0.76, vA);
  #include <colorspace_fragment>
}`,
});

/** A storm, sandstorm or blizzard to stand over an army or fleet, in the army's own units. */
export function squall(kind: Struck): THREE.Group {
  const g = new THREE.Group();
  const n = kind === 'storm' ? 46 : 58;
  const scatter = (count: number, copies: number) => {
    const s = new Float32Array(count * copies * 3);
    for (let i = 0; i < count; i++)
      for (let k = 0; k < copies; k++)
        s.set(
          [(i * 0.754877666 + 0.11) % 1, (i * 0.569840291) % 1, (i * 0.6180339887) % 1],
          (i * copies + k) * 3,
        );
    const geo = new THREE.BufferGeometry();
    // (three.js wants a position; the shader works from the seeds.)
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.length), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(s, 3));
    return geo;
  };
  const puffs = new THREE.Points(scatter(n, 1), puffMaterial(kind));
  puffs.frustumCulled = false;
  puffs.renderOrder = 6;
  g.add(puffs);
  if (kind === 'storm') {
    const geo = scatter(150, 2);
    geo.setAttribute(
      'aEnd',
      new THREE.BufferAttribute(
        new Float32Array(300).map((_, i) => i % 2),
        1,
      ),
    );
    const rain = new THREE.LineSegments(geo, RAIN_MAT);
    rain.frustumCulled = false;
    rain.renderOrder = 6;
    g.add(rain);
  }
  return g;
}
