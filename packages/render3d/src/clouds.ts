/**
 * Clouds over the 3D map (graphics pass, December 2026). A soft cloud layer drifts with the wind
 * at a fixed height; it shows from the middle zoom outward and thins away when the camera comes
 * close, so it never hides what the player is working on. The same cloud pattern darkens the
 * ground and the sea beneath it (CLOUD_GLSL, shared with the terrain and water shaders), so
 * cloud shadows slide across the land.
 */
import * as THREE from 'three';

/** Height of the cloud layer in world units (a tile is one unit; 4,000 m is one unit). */
export const CLOUD_HEIGHT = 4.5;

export const cloudTime = { value: 0 };
/** 0–1: how much of the cloud layer is shown (follows the zoom). */
export const cloudShow = { value: 0 };
/** 0–1: strength of cloud shadows on the ground (0 when clouds are off). */
export const cloudShade = { value: 1 };
/** 0–1: how far the map has turned into the parchment atlas (zoomed far out). */
export const paperMix = { value: 0 };

/**
 * GLSL: cloud cover (0–1) at a world position on the cloud layer. Needs `vnoise(vec2)` (the shared
 * noise texture) and the uniform `uCloudTime`.
 */
export const CLOUD_GLSL = `
float cloudCover(vec2 p) {
  vec2 w = p * 0.045 + vec2(uCloudTime * 0.012, uCloudTime * 0.004);
  float n = vnoise(w) * 0.55 + vnoise(w * 2.1 + 13.0) * 0.28 + vnoise(w * 4.7 + 29.0) * 0.17;
  // Large regions of fair weather between banks of cloud.
  float region = vnoise(p * 0.009 + vec2(uCloudTime * 0.003, 0.0));
  return smoothstep(0.5, 0.78, n + (region - 0.5) * 0.45);
}
`;

/** The clouds thin out over towns and armies: 0 open country, 1 somebody to be seen (see `calmOver`). */
const CALM_W = 720;
const CALM_H = 256;
const calmBytes = new Uint8Array(CALM_W * CALM_H);
const calm = new THREE.DataTexture(calmBytes, CALM_W, CALM_H, THREE.RedFormat);
calm.wrapS = THREE.RepeatWrapping;
calm.magFilter = calm.minFilter = THREE.LinearFilter;

/** Tells the clouds where towns and armies stand (tiles), on a map of so many tiles. */
export function calmOver(
  places: readonly { col: number; row: number }[],
  cols: number,
  rows: number,
): void {
  calmBytes.fill(0);
  const R = 5;
  for (const p of places) {
    const x = ((p.col + 0.5) / cols) * CALM_W;
    const y = ((p.row + 0.5) / rows) * CALM_H;
    for (let j = Math.max(0, Math.ceil(y - R)); j <= Math.min(CALM_H - 1, y + R); j++)
      for (let i = Math.ceil(x - R); i <= x + R; i++) {
        const d = Math.hypot(i + 0.5 - x, j + 0.5 - y) / R;
        if (d >= 1) continue;
        const at = j * CALM_W + (((i % CALM_W) + CALM_W) % CALM_W);
        calmBytes[at] = Math.max(calmBytes[at]!, 255 * (1 - d * d * (3 - 2 * d)));
      }
  }
  calm.needsUpdate = true;
}

export function makeClouds(noise: THREE.Texture, sun: THREE.Vector3): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uNoise: { value: noise },
      uCloudTime: cloudTime,
      uShow: cloudShow,
      uCalm: { value: calm },
      uTiles: { value: new THREE.Vector2(1440, 512) },
      uSun: { value: sun.clone() },
    },
    vertexShader: `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `
uniform sampler2D uNoise, uCalm;
uniform vec2 uTiles;
uniform float uCloudTime, uShow;
uniform vec3 uSun;
varying vec3 vW;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${CLOUD_GLSL}
/** How high the billows are heaped (0–1): round heads on broad ones. */
float heap(vec2 q) {
  // (Turned from size to size, so that no lines of the noise's own squares show.)
  vec2 p = mat2(0.80, 0.60, -0.60, 0.80) * q, r = mat2(0.28, 0.96, -0.96, 0.28) * q;
  float a = vnoise(q * 0.22), b = vnoise(p * 0.47 + 11.0), d = vnoise(r * 1.05 + 23.0);
  // (Round heads, narrow hollows between them.)
  b = 1.0 - (1.0 - b) * (1.0 - b); d = 1.0 - (1.0 - d) * (1.0 - d);
  return a * 0.50 + b * 0.28 + d * 0.15 + vnoise(p * 2.6 + 5.0) * 0.07;
}
void main() {
  float c = cloudCover(vW.xz);
  if (c < 0.01 || uShow < 0.01) discard;
  // Billows and wisps: a bank that is thick in the middle and frays at its edges.
  vec2 q = vW.xz + vec2(uCloudTime * 0.25, uCloudTime * 0.08);
#ifdef PLAIN
  // (Without a graphics chip: the plain bank of old.)
  float high = vnoise(q * 0.31) * 0.46 + vnoise(q * 0.73 + 11.0) * 0.3 + vnoise(q * 1.7 + 23.0) * 0.16 + vnoise(q * 3.9 + 5.0) * 0.08;
  c = smoothstep(-0.1, 0.95, c * 1.25 - (1.0 - high) * 0.8);
#else
  float high = heap(q);
  c = smoothstep(-0.12, 0.55, c * 1.35 - (1.0 - high) * 1.0);
#endif
  // Over towns and armies there is only a haze. (Seen along the slanting view.)
  vec3 look = normalize(vW - cameraPosition);
  vec2 under = vW.xz - look.xz / min(look.y, -0.2) * vW.y;
  c *= 1.0 - 0.86 * texture(uCalm, under / uTiles).r;
  if (c < 0.01) discard;
#ifdef PLAIN
  float toward = cloudCover(vW.xz + normalize(uSun.xz) * 1.6);
  float lit = clamp(0.72 + (cloudCover(vW.xz) - toward) * 0.35 + (high - 0.5) * 0.9, 0.3, 1.0);
  gl_FragColor = vec4(mix(vec3(0.76, 0.80, 0.85), vec3(0.98, 0.97, 0.95), lit), c * 0.58 * uShow);
#else
  // Heads that stand in the sun, and the blue-grey side and hollows away from it.
  vec2 to = normalize(uSun.xz);
  float near_ = heap(q + to * 0.55), far_ = heap(q + to * 1.7);
  float bank = cloudCover(vW.xz) - cloudCover(vW.xz + to * 3.0);
  float lit = clamp(0.60 + (high - near_) * 1.5 + (high - far_) * 1.1 + bank * 0.45 + (high - 0.55) * 0.8 + 0.3 * (1.0 - c), 0.0, 1.0);
  vec3 col = mix(vec3(0.50, 0.56, 0.64), vec3(0.97, 0.96, 0.93), smoothstep(0.1, 1.0, lit));
  // (Coming and going with the zoom it is a white veil, not grey murk.)
  col = mix(vec3(0.97, 0.96, 0.94), col, smoothstep(0.1, 0.9, uShow));
  // (Never so thick that the land beneath is lost.)
  gl_FragColor = vec4(col, c * 0.66 * uShow);
#endif
  #include <colorspace_fragment>
}`,
  });
  const geometry = new THREE.PlaneGeometry(2400, 1400, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = CLOUD_HEIGHT;
  mesh.renderOrder = 6;
  mesh.frustumCulled = false;
  return mesh;
}
