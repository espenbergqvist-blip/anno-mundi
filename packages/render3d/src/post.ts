/**
 * The camera finish for the 3D map (graphics pass, December 2026): what turns a rendered scene
 * into the look of a finished game.
 * - Multisampled, high-precision rendering (smooth edges, no banding in the sky and the sea).
 * - Bloom: sun glints on the water and bright snow softly glow.
 * - Depth of field when zoomed in: the top and bottom of the screen soften, as through a camera
 *   lens over a model landscape ("tilt-shift"), keeping the middle of the view crisp.
 * - Colour grading: warm light, cool shade, a touch more saturation and contrast, a soft vignette.
 * All from three.js's own post-processing (no new dependency).
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export type Quality = 'low' | 'medium' | 'high';

const FinishShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
    /** Depth of field strength, 0 (none) to 1 (close zoom). */
    uFocus: { value: 0 },
    uVignette: { value: 0.32 },
    uSaturation: { value: 1.05 },
    uContrast: { value: 1.06 },
    uWarm: { value: new THREE.Vector3(1.04, 1.0, 0.94) },
    uCool: { value: new THREE.Vector3(0.93, 0.98, 1.08) },
    uAspect: { value: 1.6 },
  },
  vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: `
uniform sampler2D tDiffuse;
uniform vec2 uTexel;
uniform float uFocus, uVignette, uSaturation, uContrast, uAspect;
uniform vec3 uWarm, uCool;
varying vec2 vUv;
// Twelve taps on a disc (Poisson-like), for a smooth lens blur in one pass.
const vec2 DISC[12] = vec2[12](
  vec2(-0.326, -0.406), vec2(-0.840, -0.074), vec2(-0.696, 0.457), vec2(-0.203, 0.621),
  vec2(0.962, -0.195), vec2(0.473, -0.480), vec2(0.519, 0.767), vec2(0.185, -0.893),
  vec2(0.507, 0.064), vec2(0.896, 0.412), vec2(-0.322, -0.933), vec2(-0.792, -0.598)
);
void main() {
  vec3 col = texture2D(tDiffuse, vUv).rgb;
  // Depth of field: sharp in a band a little below the middle (where the camera looks), softer
  // toward the top (far away) and the very bottom (close to the lens).
  if (uFocus > 0.001) {
    float d = vUv.y > 0.46 ? (vUv.y - 0.46) * 1.45 : (0.46 - vUv.y) * 0.9;
    float r = smoothstep(0.12, 0.62, d) * uFocus * 7.0;
    if (r > 0.25) {
      vec3 sum = col;
      for (int i = 0; i < 12; i++) sum += texture2D(tDiffuse, vUv + DISC[i] * uTexel * r).rgb;
      col = sum / 13.0;
    }
  }
  // Grading, in linear light before tone mapping: warm highlights, cool shadows, then saturation
  // and contrast around a mid grey.
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col *= mix(uCool, uWarm, smoothstep(0.05, 0.6, lum));
  lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(vec3(0.0), mix(vec3(lum), col, uSaturation));
  col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);
  // Vignette: the corners darken gently, drawing the eye to the middle.
  vec2 v = (vUv - 0.5) * vec2(uAspect, 1.0);
  col *= 1.0 - uVignette * smoothstep(0.35, 1.05, length(v));
  gl_FragColor = vec4(col, 1.0);
}`,
};

export interface PostChain {
  render(): void;
  setSize(width: number, height: number, pixelRatio: number): void;
  /** Camera distance, for the depth of field (strong close in, off when zoomed out). */
  setDistance(dist: number): void;
  setQuality(q: Quality): void;
  dispose(): void;
}

export function makePost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  quality: Quality,
): PostChain {
  let q = quality;
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.55, 0.92);
  composer.addPass(bloom);
  const finish = new ShaderPass(FinishShader);
  composer.addPass(finish);
  composer.addPass(new OutputPass());
  const apply = () => {
    bloom.enabled = q === 'high';
    (target as THREE.WebGLRenderTarget).samples = q === 'low' ? 0 : 4;
  };
  apply();
  return {
    render() {
      if (q === 'low') renderer.render(scene, camera);
      else composer.render();
    },
    setSize(width, height, pixelRatio) {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
      // Bloom works at half size: cheaper, and softer anyway.
      bloom.resolution.set(Math.max(1, width / 2), Math.max(1, height / 2));
      finish.uniforms['uTexel']!.value.set(1 / (width * pixelRatio), 1 / (height * pixelRatio));
      finish.uniforms['uAspect']!.value = width / Math.max(1, height);
    },
    setDistance(dist) {
      // Full close in, gone by the middle zoom.
      finish.uniforms['uFocus']!.value =
        q === 'low' ? 0 : 1 - Math.min(1, Math.max(0, (dist - 6) / 34));
    },
    setQuality(next) {
      q = next;
      apply();
    },
    dispose() {
      composer.dispose();
      target.dispose();
    },
  };
}
