/**
 * The camera finish for the 3D map (graphics pass, December 2026): what turns a rendered scene
 * into the look of a finished game, in two steps kept lean for speed.
 * 1. The scene is drawn once into a multisampled, high-precision image (smooth edges, no banding)
 *    at the render scale (see `setSize`: on sharp screens the 3D image may be drawn a little
 *    smaller and scaled up, which the eye does not notice; the labels and the interface are drawn
 *    by the browser and stay sharp).
 * 2. One finishing pass onto the screen:
 *    - depth of field when zoomed in: the top and bottom of the view soften, as through a lens
 *      over a model landscape, keeping the middle crisp;
 *    - colour grading: warm light, cool shade, a touch more saturation and contrast;
 *    - a soft vignette;
 *    - tone mapping and the screen's colour space.
 */
import * as THREE from 'three';

export type Quality = 'low' | 'medium' | 'high';

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = `
uniform sampler2D tScene;
uniform vec2 uTexel;
uniform float uFocus, uVignette, uSaturation, uContrast, uAspect;
uniform vec3 uWarm, uCool;
varying vec2 vUv;
// Twelve taps on a disc, for a smooth lens blur in one pass.
const vec2 DISC[12] = vec2[12](
  vec2(-0.326, -0.406), vec2(-0.840, -0.074), vec2(-0.696, 0.457), vec2(-0.203, 0.621),
  vec2(0.962, -0.195), vec2(0.473, -0.480), vec2(0.519, 0.767), vec2(0.185, -0.893),
  vec2(0.507, 0.064), vec2(0.896, 0.412), vec2(-0.322, -0.933), vec2(-0.792, -0.598)
);
void main() {
  vec3 col = texture2D(tScene, vUv).rgb;
  // Depth of field (owner request, December 2026: much gentler): the screen is sharp except for a
  // faint softening toward the far horizon at the top, and only when zoomed right in.
  if (uFocus > 0.001) {
    float d = max(0.0, vUv.y - 0.62);
    float r = smoothstep(0.0, 0.38, d) * uFocus * 2.5;
    if (r > 0.4) {
      vec3 sum = col;
      for (int i = 0; i < 12; i++) sum += texture2D(tScene, vUv + DISC[i] * uTexel * r).rgb;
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
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface PostChain {
  render(): void;
  /** Canvas size in CSS pixels and the render scale (image pixels per CSS pixel). */
  setSize(width: number, height: number, scale: number): void;
  /** Camera distance, for the depth of field (strong close in, off when zoomed out). */
  setDistance(dist: number): void;
  setQuality(q: Quality): void;
  setSamples(n: number): void;
  dispose(): void;
}

export function makePost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  quality: Quality,
): PostChain {
  let q = quality;
  let samples = 4;
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples,
    depthBuffer: true,
  });
  const uniforms = {
    tScene: { value: target.texture },
    uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
    uFocus: { value: 0 },
    uVignette: { value: 0.32 },
    uSaturation: { value: 1.05 },
    uContrast: { value: 1.06 },
    uWarm: { value: new THREE.Vector3(1.04, 1.0, 0.94) },
    uCool: { value: new THREE.Vector3(0.93, 0.98, 1.08) },
    uAspect: { value: 1.6 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let dist = 40;
  // Owner request: the softening starts only at the closest zoom levels (was from distance 40).
  const focus = () => (q === 'low' ? 0 : 1 - Math.min(1, Math.max(0, (dist - 6) / 16)));
  return {
    render() {
      if (q === 'low') {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }
      // The scene in linear light (tone mapping waits for the finishing pass).
      const tm = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.toneMapping = tm;
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCam);
    },
    setSize(width, height, scale) {
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      target.setSize(w, h);
      uniforms.uTexel.value.set(1 / w, 1 / h);
      uniforms.uAspect.value = width / Math.max(1, height);
    },
    setDistance(d) {
      dist = d;
      uniforms.uFocus.value = focus();
    },
    setQuality(next) {
      q = next;
      uniforms.uFocus.value = focus();
    },
    setSamples(n) {
      if (n === samples) return;
      samples = n;
      target.samples = n;
      target.dispose();
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
