/**
 * The seasons on the 3D map, moving (Phase 14a, task 5): one small controller the view calls
 * every frame. It blends the snow levels and the season's colour grade when the season changes,
 * drives the drifting weather, mist and heat haze, and draws the northern (and southern) lights:
 * faint green and violet curtains over the far north in winter, seen when the camera is there.
 * Display only.
 */
import * as THREE from 'three';
import {
  Blend,
  displaySeason,
  forwardPhase,
  fxTime,
  SEASON_BLEND_MS,
  seasonPhase,
  seasonW,
  seasonWeights,
  SNOW_BLEND_MS,
  weatherShow,
  weatherTime,
  type DisplaySeason,
} from './seasons.ts';

/** Latitude (degrees) where the lights begin to show, as the camera comes north of it. */
const AURORA_LAT = 56;
const AURORA_LENGTH = 140;

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** How much of the lights to show: local winter, close enough in, and the camera in the far north. */
export function auroraStrength(winter: number, camLat: number, dist: number): number {
  return (
    winter * smoothstep(AURORA_LAT - 4, AURORA_LAT + 4, camLat) * (1 - smoothstep(70, 120, dist))
  );
}

function auroraMesh(noise: THREE.Texture, z: number, show: { value: number }): THREE.Mesh {
  // Three curtains, each a long ribbon of quads; the folds are bent in the vertex shader.
  const SEG = 220;
  const pos: number[] = [];
  const uv: number[] = [];
  const layer: number[] = [];
  const idx: number[] = [];
  for (let l = 0; l < 3; l++) {
    const base = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const x = (i / SEG - 0.5) * AURORA_LENGTH;
      for (let j = 0; j < 2; j++) {
        pos.push(x, j, 0);
        uv.push(i / SEG, j);
        layer.push(l);
      }
    }
    for (let i = 0; i < SEG; i++) {
      const a = base + i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aLayer', new THREE.Float32BufferAttribute(layer, 1));
  g.setIndex(idx);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uNoise: { value: noise }, uT: fxTime, uShow: show },
    vertexShader: /* glsl */ `
attribute float aLayer;
uniform float uT;
varying vec2 vUv;
varying float vX;
varying float vLayer;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float x = w.x;
  // Folds that drift slowly; each curtain hangs at its own height and depth.
  w.z += sin(x * 0.11 + uT * 0.05 + aLayer * 2.1) * 1.6 + sin(x * 0.037 + aLayer * 4.0 - uT * 0.02) * 3.0 + aLayer * 2.2;
  w.y = 1.6 + aLayer * 0.7 + position.y * (4.5 + aLayer * 1.2);
  vUv = uv;
  vX = x;
  vLayer = aLayer;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uNoise;
uniform float uT, uShow;
varying vec2 vUv;
varying float vX;
varying float vLayer;
float vnoise(vec2 p) { return texture2D(uNoise, (p + 0.5) / 256.0).r; }
void main() {
  float v = vUv.y;
  // A sharp, bright lower edge fading upward into rays.
  float vert = smoothstep(0.0, 0.05, v) * pow(1.0 - v, 2.2);
  // Fine vertical rays, shimmering slowly along the curtain.
  float r = vnoise(vec2(vX * 7.0 + uT * 0.5, vLayer * 13.0 + uT * 0.07)) * 0.6 + vnoise(vec2(vX * 17.0 - uT * 0.3, vLayer * 5.0)) * 0.4;
  float rays = 0.1 + 1.6 * r * r * r;
  float bands = smoothstep(0.3, 0.7, vnoise(vec2(vX * 0.05 + uT * 0.012, vLayer * 7.0 + 3.0)));
  float ends = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
  float k = vert * rays * bands * ends * uShow;
  if (k < 0.002) discard;
  vec3 col = mix(vec3(0.2, 1.0, 0.5), vec3(0.62, 0.28, 0.95), smoothstep(0.3, 0.95, v));
  gl_FragColor = vec4(col * k * 0.45, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.position.z = z;
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.visible = false;
  return mesh;
}

export class Atmosphere {
  readonly group = new THREE.Group();
  private readonly north: THREE.Mesh;
  private readonly south: THREE.Mesh | null;
  private readonly northShow = { value: 0 };
  private readonly southShow = { value: 0 };
  private readonly snowN = new Blend(SNOW_BLEND_MS);
  private readonly snowS = new Blend(SNOW_BLEND_MS);
  private readonly phase = new Blend(SEASON_BLEND_MS);
  private season: DisplaySeason | null = null;
  private low = false;
  /** Seconds of animation (weather, mist, haze, lights): stands still on Low graphics. */
  private animT = 0;
  private lastNow = -1;
  /** Snow or season are on their way to another state (speed pass 5: the map does not rest then). */
  blending = false;

  constructor(
    private readonly snow: { north: { value: number }; south: { value: number } },
    noise: THREE.Texture,
    rows: number,
    private readonly equatorRow: number,
  ) {
    // Curtains over the auroral belt (about 68° N) and, if the map reaches far enough south, near
    // its southern edge.
    this.north = auroraMesh(noise, 14, this.northShow);
    this.group.add(this.north);
    const southLat = (rows - equatorRow) / 4;
    this.south = southLat >= AURORA_LAT ? auroraMesh(noise, rows - 15, this.southShow) : null;
    if (this.south) this.group.add(this.south);
    // No snow until the game says otherwise; the first setSnow jumps straight to its levels.
    this.snowN.value = this.snowS.value = -1;
  }

  /** The snow levels for this turn; blends from the current ones (jumps on the first call). */
  setSnow(north: number, south: number, now: number): void {
    this.snowN.set(north, now);
    this.snowS.set(south, now);
  }

  /** The season for the colour grade (null: a one-turn-a-year game, shown as summer). */
  setSeason(s: DisplaySeason | null, now: number): void {
    const next = displaySeason(s);
    if (this.season === null) this.phase.set(seasonPhase(next), now, true);
    else if (next !== this.season) this.phase.set(forwardPhase(this.phase.target, next), now);
    this.season = next;
  }

  /** The snow and the season as they were last set, at once (speed pass 5: behind a loading picture). */
  finish(now: number): void {
    for (const b of [this.snowN, this.snowS, this.phase]) b.finish(now);
  }

  /** Low graphics: weather, mist and haze off; the lights stand still. */
  setLow(low: boolean): void {
    this.low = low;
  }

  /** Every frame. */
  update(now: number, camX: number, camZ: number, dist: number, show: number): void {
    const dt = this.lastNow < 0 ? 0 : Math.min(0.1, (now - this.lastNow) / 1000);
    this.lastNow = now;
    if (!this.low) this.animT += dt;
    const north = this.snowN.step(now);
    const south = this.snowS.step(now);
    const phase = this.phase.step(now);
    this.blending = north || south || phase;
    this.snow.north.value = this.snowN.value;
    this.snow.south.value = this.snowS.value;
    const w = seasonWeights(this.phase.value);
    seasonW.value.set(w[0], w[1], w[2], w[3]);
    weatherTime.value = this.animT;
    fxTime.value = this.animT;
    weatherShow.value = this.low ? 0 : 1;
    const camLat = (this.equatorRow - camZ) / 4;
    // Northern winter is w[3]; the southern winter is the northern summer.
    this.northShow.value = auroraStrength(w[3], camLat, dist) * show;
    this.southShow.value = auroraStrength(w[1], -camLat, dist) * show;
    this.north.visible = this.northShow.value > 0.002;
    this.north.position.x = camX;
    if (this.south) {
      this.south.visible = this.southShow.value > 0.002;
      this.south.position.x = camX;
    }
  }

  dispose(): void {
    for (const m of [this.north, this.south]) {
      if (!m) continue;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}
