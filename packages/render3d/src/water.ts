/**
 * Sea and lakes (Phase 10): one water surface at height 0, coloured by depth (turquoise shallows
 * to dark ocean), with moving waves, sun glints, a sky reflection and foam along the shore.
 */
import { unchartedGlsl } from '@anno/render';
import type { TerrainOverlays } from './terrain.ts';
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import type { HeightField } from './heights.ts';
import { SHORE_GLSL, type LandTextures } from './shore.ts';
import { CLOUD_GLSL, CLOUD_HEIGHT, cloudShade, cloudTime, paperMix } from './clouds.ts';

/** Depth of the sea floor, carried on under the land so it meets the drawn shore without a step. */
export function makeDepthTexture(f: HeightField): THREE.DataTexture {
  const bytes = new Uint8Array(f.w * f.h);
  for (let i = 0; i < bytes.length; i++)
    bytes[i] = Math.min(255, Math.round((f.form?.depth[i] ?? Math.max(0, -f.y![i]!)) * 255));
  const t = new THREE.DataTexture(bytes, f.w, f.h, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

let waveTex: THREE.DataTexture | null = null;

/**
 * Wave slopes from the shared noise texture (graphics pass): the slope of each texel worked out
 * once, so the water shader reads a wave's tilt in one fetch per octave instead of three.
 */
export function waveTexture(noise: THREE.Texture): THREE.DataTexture {
  if (waveTex) return waveTex;
  const src = (noise.image as { data: Uint8Array; width: number }).data;
  const N = (noise.image as { width: number }).width;
  const d = new Uint8Array(N * N * 4);
  const at = (x: number, y: number) => src[((y + N) % N) * N + ((x + N) % N)]! / 255;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      d[i] = Math.round(128 + (at(x + 1, y) - at(x - 1, y)) * 127);
      d[i + 1] = Math.round(128 + (at(x, y + 1) - at(x, y - 1)) * 127);
      d[i + 2] = Math.round(at(x, y) * 255);
      d[i + 3] = 255;
    }
  waveTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  waveTex.wrapS = waveTex.wrapT = THREE.RepeatWrapping;
  waveTex.magFilter = THREE.LinearFilter;
  waveTex.minFilter = THREE.LinearMipmapLinearFilter;
  waveTex.generateMipmaps = true;
  waveTex.needsUpdate = true;
  return waveTex;
}

export interface WaterUniforms {
  uTime: { value: number };
  uCols: { value: number };
  uRows: { value: number };
  uDepth: { value: THREE.Texture };
  uCoast: { value: THREE.Texture };
  uFog: { value: THREE.Texture };
  uFogOn: { value: number };
  uKnown: { value: THREE.Texture };
  uBeastGrid: { value: THREE.Texture };
  uBeastAtlas: { value: THREE.Texture };
  uSun: { value: THREE.Vector3 };
  uCam: { value: THREE.Vector3 };
  uHaze: { value: THREE.Color };
  uHazeNear: { value: number };
  uHazeFar: { value: number };
  uSkyTop: { value: THREE.Color };
  uNoise: { value: THREE.Texture };
  uWaves: { value: THREE.Texture };
  uCloudTime: { value: number };
  uCloudShade: { value: number };
  uPaper: { value: number };
}

export function makeWater(
  map: MapInput,
  depth: THREE.Texture,
  overlays: TerrainOverlays,
  noise: THREE.Texture,
  land: LandTextures,
): { mesh: THREE.Mesh; uniforms: WaterUniforms } {
  const fog = overlays.fog;
  const uniforms: WaterUniforms = {
    uTime: { value: 0 },
    uCols: { value: map.cols },
    uRows: { value: map.rows },
    uDepth: { value: depth },
    uCoast: land.uCoast,
    uFog: { value: fog },
    uFogOn: { value: 0 },
    uKnown: { value: overlays.known },
    uBeastGrid: { value: overlays.beastGrid },
    uBeastAtlas: { value: overlays.beastAtlas },
    uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
    uCam: { value: new THREE.Vector3() },
    uHaze: { value: new THREE.Color(0xa9c3d6) },
    uHazeNear: { value: 200 },
    uHazeFar: { value: 900 },
    uSkyTop: { value: new THREE.Color(0x4f7fae) },
    uNoise: { value: noise },
    uWaves: { value: waveTexture(noise) },
    uCloudTime: cloudTime,
    uCloudShade: cloudShade,
    uPaper: paperMix,
  };
  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: false,
    vertexShader: `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  // Drawn a little nearer to the camera than it lies: the shore is decided at every pixel by the
  // coastline, not by where the ground's coarser mesh happens to dip below the water.
  vec4 e = viewMatrix * w;
  e.xyz *= 0.9965;
  gl_Position = projectionMatrix * e;
}`,
    fragmentShader: `
uniform float uTime, uCols, uRows, uFogOn, uHazeNear, uHazeFar;
uniform sampler2D uDepth, uFog, uNoise, uWaves;
uniform vec3 uSun, uCam, uHaze, uSkyTop;
uniform float uCloudTime, uCloudShade, uPaper;
varying vec3 vW;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${SHORE_GLSL}
${unchartedGlsl(true)}
${CLOUD_GLSL}
float waveFine = 1.0;
// Wind waves in three octaves drifting in different directions: their slopes, from the wave
// texture (one fetch per octave). Scaled to slope per world unit.
vec2 waveSlope(vec2 p) {
  vec2 s = (texture(uWaves, (p * 1.6 + vec2(uTime * 0.09, uTime * 0.06) + 0.5) / 256.0).rg - 0.5) * 1.6 * 0.55;
  if (waveFine > 0.0) {
    s += (texture(uWaves, (p * 4.1 - vec2(uTime * 0.13, -uTime * 0.1) + 0.5) / 256.0).rg - 0.5) * 4.1 * 0.3 * waveFine;
    s += (texture(uWaves, (p * 10.7 + vec2(-uTime * 0.24, uTime * 0.19) + 0.5) / 256.0).rg - 0.5) * 10.7 * 0.15 * waveFine;
  }
  return s;
}
void main() {
  vec2 tc = vec2(mod(vW.x, uCols), clamp(vW.z, 0.0, uRows));
  vec2 uv = tc / vec2(uCols, uRows);
  float px = length(fwidth(vW.xz));
  waveFine = 1.0 - smoothstep(0.03, 0.12, px);
  // Beyond the map's edges: open polar sea.
  bool off = vW.z < 0.0 || vW.z > uRows;
  float shore = off ? -1.0 : coastRiver(vec2(vW.x, clamp(vW.z, 0.0, uRows)), px).x;
  float aa = clamp(fwidth(shore), 0.002, 0.6);
  float sea = 1.0 - smoothstep(-aa * 0.6, aa * 0.6, shore);
  if (sea <= 0.0) discard;
  float out_ = max(0.0, -shore);
  // Depth: a shelf close to the shore, then the real sea floor.
  float d = off ? 0.6 : 0.045 * smoothstep(0.0, 0.5, out_) + texture(uDepth, uv).r * smoothstep(0.1, 0.95, out_);
  // Water colour by depth: clear green-blue over the shelf, deep ink-blue far out.
  vec3 shallow = vec3(0.075, 0.26, 0.255);
  vec3 shelf = vec3(0.030, 0.145, 0.200);
  vec3 deep = vec3(0.012, 0.062, 0.125);
  vec3 col = mix(shallow, shelf, smoothstep(0.015, 0.13, d));
  col = mix(col, deep, smoothstep(0.13, 0.6, d));
  // Large slow variations (currents, wind on the water), so open sea is never a flat colour.
  col *= 0.86 + 0.28 * vnoise(vW.xz * 0.05 + uTime * 0.004);
  // Wind on the water: long streaks and cat's-paws, seen from the middle distance.
  vec2 wind = vec2(vW.x * 0.82 + vW.z * 0.57, vW.z * 0.82 - vW.x * 0.57);
  float paws = vnoise(vec2(wind.x * 0.5 - uTime * 0.03, wind.y * 0.9)) * 0.6 + vnoise(vec2(wind.x * 1.7 - uTime * 0.06, wind.y * 3.1)) * 0.4;
  col *= 1.0 + (paws - 0.5) * 0.16 * (1.0 - smoothstep(0.1, 0.35, px));
  float amp = 0.55 + 0.45 * smoothstep(0.02, 0.3, d);
  vec2 ws = waveSlope(vW.xz) * 0.056 * amp;
  vec3 n = normalize(vec3(-ws.x, 1.0, -ws.y));
  vec3 v = normalize(uCam - vW);
  // Sky reflection (Schlick's fresnel): more at grazing angles, the sky's colour toward the horizon.
  float cosv = max(dot(v, n), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - cosv, 5.0);
  vec3 sky = mix(uHaze, uSkyTop, clamp(reflect(-v, n).y * 1.5, 0.0, 1.0));
  col = mix(col, sky, clamp(fres * 1.6, 0.0, 0.75));
  // The sun's glitter on the waves (bright enough to bloom).
  vec3 hv = normalize(uSun + v);
  float spec = pow(max(dot(n, hv), 0.0), 220.0) * 6.0 + pow(max(dot(n, hv), 0.0), 40.0) * 0.12;
  col += vec3(1.0, 0.93, 0.8) * spec * (0.4 + 0.6 * waveFine);
  // Shallows: the sea floor shows through, with light ripples (caustics) close in.
  float clear = 1.0 - smoothstep(0.0, 0.06, d);
  float caustic = pow(1.0 - abs(2.0 * vnoise(vW.xz * 5.0 + vec2(uTime * 0.15, -uTime * 0.12)) - 1.0), 6.0);
  col += vec3(0.06, 0.10, 0.08) * clear * caustic * waveFine * 0.5;
  // Surf: lines of foam rolling in toward the shore, broken up by noise.
  float shoreBand = 1.0 - smoothstep(0.05, 0.42, out_);
  float rollers = smoothstep(0.8, 0.99, sin(out_ * 34.0 + uTime * 0.9 + vnoise(vW.xz * 2.0) * 6.0) * 0.5 + 0.5);
  float breakUp = smoothstep(0.35, 0.75, vnoise(vW.xz * 7.0 + uTime * 0.3));
  float edge = 1.0 - smoothstep(0.0, 0.055, out_);
  float foam = clamp(shoreBand * rollers * breakUp * 0.6 + edge * (0.55 + 0.45 * breakUp), 0.0, 1.0) * waveFine;
  // Far away the surf is a soft pale fringe.
  foam = max(foam, edge * 0.2 * (1.0 - waveFine));
  col = mix(col, vec3(0.78, 0.83, 0.84), foam * 0.75);
  // The parchment atlas: a muted sea with engraved ripple lines following the coast.
  if (uPaper > 0.0) {
    float grain = vnoise(vW.xz * 1.7) * 0.6 + vnoise(vW.xz * 7.0) * 0.4;
    vec3 sea = mix(vec3(0.46, 0.56, 0.56), vec3(0.33, 0.45, 0.50), smoothstep(0.05, 0.6, d)) * (0.93 + 0.1 * grain);
    float ripple = smoothstep(0.75, 0.97, sin(out_ * 26.0) * 0.5 + 0.5) * (1.0 - smoothstep(0.5, 0.95, out_));
    sea = mix(sea, vec3(0.30, 0.34, 0.33), ripple * 0.45);
    float coastInk = 1.0 - smoothstep(0.0, 0.25, out_);
    sea = mix(sea, vec3(0.25, 0.18, 0.11), coastInk * 0.85);
    col = mix(col, sea, uPaper);
  }
  if (uCloudShade * (1.0 - uPaper) > 0.0) {
    vec2 cp = vW.xz + uSun.xz / max(0.2, uSun.y) * ${CLOUD_HEIGHT.toFixed(2)};
    col *= 1.0 - 0.3 * cloudCover(cp) * uCloudShade;
  }
  if (uFogOn > 0.0) {
    float vis = texture(uFog, uv).r;
    float g = dot(col, vec3(0.3, 0.55, 0.15));
    vec3 veiled = mix(col, vec3(g), 0.5) * vec3(0.72, 0.76, 0.84) + vec3(0.02, 0.025, 0.04);
    veiled = mix(veiled, mix(col, vec3(g), 0.45) * vec3(0.82, 0.78, 0.7), uPaper);
    col = mix(veiled, col, smoothstep(0.45, 0.95, vis));
  }
  float alpha = mix(mix(0.55, 0.98, smoothstep(0.0, 0.07, d)), 1.0, uPaper);
  alpha = max(alpha, foam) * sea;
  float dist = length(uCam - vW);
  col = mix(col, uHaze, smoothstep(uHazeNear, uHazeFar, dist) * (1.0 - uPaper));
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
  // Never-known sea: the same old chart as the land (terrain.ts), opaque where it covers.
  if (uFogOn > 0.0) {
    float coverW;
    gl_FragColor.rgb = uncharted(gl_FragColor.rgb, tc, coverW);
    gl_FragColor.a = mix(gl_FragColor.a, sea, coverW);
  }
}`,
  });
  // Wide enough to fill the view beyond the map's north and south edges.
  const geometry = new THREE.PlaneGeometry(map.cols * 1.6, map.rows + 800, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 0, map.rows / 2);
  mesh.renderOrder = 1;
  return { mesh, uniforms };
}
