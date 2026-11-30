/**
 * Sea and lakes (Phase 10): one water surface at height 0, coloured by depth (turquoise shallows
 * to dark ocean), with moving waves, sun glints, a sky reflection and foam along the shore.
 */
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import type { HeightField } from './heights.ts';

export function makeDepthTexture(f: HeightField): THREE.DataTexture {
  const bytes = new Uint8Array(f.w * f.h);
  for (let i = 0; i < bytes.length; i++)
    bytes[i] = f.water[i] ? Math.min(255, Math.round(Math.max(0, -f.y[i]!) * 255)) : 0;
  const t = new THREE.DataTexture(bytes, f.w, f.h, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export interface WaterUniforms {
  uTime: { value: number };
  uCols: { value: number };
  uRows: { value: number };
  uDepth: { value: THREE.Texture };
  uFog: { value: THREE.Texture };
  uFogOn: { value: number };
  uSun: { value: THREE.Vector3 };
  uCam: { value: THREE.Vector3 };
  uHaze: { value: THREE.Color };
  uHazeNear: { value: number };
  uHazeFar: { value: number };
}

export function makeWater(
  map: MapInput,
  depth: THREE.Texture,
  fog: THREE.Texture,
): { mesh: THREE.Mesh; uniforms: WaterUniforms } {
  const uniforms: WaterUniforms = {
    uTime: { value: 0 },
    uCols: { value: map.cols },
    uRows: { value: map.rows },
    uDepth: { value: depth },
    uFog: { value: fog },
    uFogOn: { value: 0 },
    uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
    uCam: { value: new THREE.Vector3() },
    uHaze: { value: new THREE.Color(0xa9c3d6) },
    uHazeNear: { value: 200 },
    uHazeFar: { value: 900 },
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
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `
uniform float uTime, uCols, uRows, uFogOn, uHazeNear, uHazeFar;
uniform sampler2D uDepth, uFog;
uniform vec3 uSun, uCam, uHaze;
varying vec3 vW;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float waveFine = 1.0;
float waves(vec2 p) {
  return vnoise(p * 1.7 + vec2(uTime * 0.07, uTime * 0.05)) * 0.6
       + vnoise(p * 4.3 - vec2(uTime * 0.11, -uTime * 0.08)) * 0.3 * waveFine
       + vnoise(p * 11.0 + vec2(-uTime * 0.2, uTime * 0.17)) * 0.1 * waveFine;
}
void main() {
  vec2 tc = vec2(mod(vW.x, uCols), clamp(vW.z, 0.0, uRows));
  vec2 uv = tc / vec2(uCols, uRows);
  waveFine = 1.0 - smoothstep(0.03, 0.12, length(fwidth(vW.xz)));
  // Beyond the map's edges: open polar sea.
  float d = (vW.z < 0.0 || vW.z > uRows) ? 0.6 : texture(uDepth, uv).r;
  vec3 shallow = vec3(0.17, 0.48, 0.50);
  vec3 mid = vec3(0.07, 0.27, 0.42);
  vec3 deep = vec3(0.02, 0.09, 0.21);
  vec3 col = mix(shallow, mid, smoothstep(0.02, 0.22, d));
  col = mix(col, deep, smoothstep(0.22, 0.75, d));
  float e = 0.05;
  float w0 = waves(vW.xz);
  vec3 n = normalize(vec3((w0 - waves(vW.xz + vec2(e, 0.0))) * 0.9, 1.0, (w0 - waves(vW.xz + vec2(0.0, e))) * 0.9));
  vec3 v = normalize(uCam - vW);
  float fres = pow(1.0 - max(dot(v, n), 0.0), 3.0);
  col = mix(col, vec3(0.62, 0.76, 0.86), fres * 0.45);
  float spec = pow(max(dot(reflect(-uSun, n), v), 0.0), 90.0);
  col += vec3(1.0, 0.95, 0.85) * spec * 0.8;
  float shore = 1.0 - smoothstep(0.0, 0.05, d);
  shore *= waveFine;
  float foam = shore * smoothstep(0.45, 0.8, vnoise(vW.xz * 6.0 + uTime * 0.4) + 0.35 * sin(uTime * 1.5 + d * 60.0));
  col = mix(col, vec3(0.93, 0.96, 0.97), foam * 0.75);
  if (uFogOn > 0.0) {
    float vis = texture(uFog, uv).r;
    col = mix(col * 0.45 + vec3(0.03, 0.04, 0.06), col, 0.3 + 0.7 * vis);
  }
  float alpha = mix(0.62, 0.97, smoothstep(0.01, 0.2, d));
  float dist = length(uCam - vW);
  col = mix(col, uHaze, smoothstep(uHazeNear, uHazeFar, dist));
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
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
