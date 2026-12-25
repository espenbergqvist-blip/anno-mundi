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

export function makeClouds(noise: THREE.Texture, sun: THREE.Vector3): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uNoise: { value: noise },
      uCloudTime: cloudTime,
      uShow: cloudShow,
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
uniform sampler2D uNoise;
uniform float uCloudTime, uShow;
uniform vec3 uSun;
varying vec3 vW;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${CLOUD_GLSL}
void main() {
  float c = cloudCover(vW.xz);
  if (c < 0.01 || uShow < 0.01) discard;
  // Billows and wisps: the soft bank is eaten away from its edges by finer and finer noise.
  vec2 q = vW.xz + vec2(uCloudTime * 0.25, uCloudTime * 0.08);
  float billow = vnoise(q * 0.42) * 0.42 + vnoise(q * 0.97 + 11.0) * 0.28 + vnoise(q * 2.1 + 23.0) * 0.18 + vnoise(q * 4.6 + 5.0) * 0.12;
  c = smoothstep(0.0, 0.75, c * 1.15 - (1.0 - billow) * 0.85);
  if (c < 0.01) discard;
  // Lit from the sun's side, greyer underneath and away from it.
  float toward = cloudCover(vW.xz + normalize(uSun.xz) * 1.6);
  float lit = clamp(0.62 + (c - toward) * 0.8 + (billow - 0.5) * 1.3, 0.35, 1.05);
  vec3 col = mix(vec3(0.58, 0.63, 0.7), vec3(1.0, 0.98, 0.95), lit);
  gl_FragColor = vec4(col, c * 0.72 * uShow);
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
