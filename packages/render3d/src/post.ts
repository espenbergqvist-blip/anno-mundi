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
 *
 * Low graphics have no finishing pass: the scene is drawn straight onto the canvas, which has to
 * smooth the edges then. Speed pass 5 (December 2026): that cost the other levels up to 32 bytes of
 * graphics memory a point for nothing, so only a map opened at Low has such a canvas. When another map
 * turns to Low (a weak computer, or the player) its scene is drawn into an image that is smoothed.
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
uniform sampler2D tScene, tShade;
uniform float uShade;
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
  // Contact shade: corners, the feet of walls and trees, narrow valleys.
  if (uShade > 0.0) {
    float s = texture2D(tShade, vUv).r;
    col *= mix(vec3(1.0), mix(vec3(0.16, 0.18, 0.26), vec3(1.0), s), uShade);
  }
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

/** The picture as it is. */
const copyFragment = `
uniform sampler2D tScene;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(tScene, vUv); }`;

/** Ambient occlusion from the depth picture alone, at half size, then softened across. */
const shadeFragment = `
uniform highp sampler2D tDepth;
uniform vec2 uTexel, uProj;
uniform float uNear, uFar, uRadius;
varying vec2 vUv;
float depthAt(vec2 uv) {
  float z = texture2D(tDepth, uv).r;
  return uNear * uFar / (uFar - z * (uFar - uNear));
}
vec3 posAt(vec2 uv) { float d = depthAt(uv); return vec3((uv * 2.0 - 1.0) * uProj * d, -d); }
void main() {
  vec3 p = posAt(vUv);
  if (-p.z > uFar * 0.6) { gl_FragColor = vec4(1.0); return; }
  // The surface's direction, from whichever neighbours lie on the same surface.
  vec3 r = posAt(vUv + vec2(uTexel.x, 0.0)) - p, l = p - posAt(vUv - vec2(uTexel.x, 0.0));
  vec3 t = posAt(vUv + vec2(0.0, uTexel.y)) - p, b = p - posAt(vUv - vec2(0.0, uTexel.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
  float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  vec2 reach = uRadius / (uProj * -p.z) * 0.5;
  float sum = 0.0;
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + 0.5) / 12.0;
    float a = spin + float(i) * 2.39996;
    vec3 v = posAt(vUv + vec2(cos(a), sin(a)) * reach * sqrt(k)) - p;
    float vv = dot(v, v);
    float near = max(0.0, 1.0 - vv / (uRadius * uRadius));
    sum += near * near * max(0.0, dot(v, n) / sqrt(vv + 1e-6) - 0.14);
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - sum / 12.0 * 3.4, 0.0, 1.0)), 1.0);
}`;
const softenFragment = `
uniform sampler2D tShade;
uniform highp sampler2D tDepth;
uniform vec2 uTexel;
uniform float uNear, uFar;
varying vec2 vUv;
float depthAt(vec2 uv) { return uNear * uFar / (uFar - texture2D(tDepth, uv).r * (uFar - uNear)); }
void main() {
  float d = depthAt(vUv), sum = 0.0, all = 0.0;
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    vec2 uv = vUv + (vec2(float(x), float(y)) + 0.5) * uTexel;
    float w = 1.0 / (1.0 + abs(depthAt(uv) - d) / d * 220.0);
    sum += texture2D(tShade, uv).r * w;
    all += w;
  }
  gl_FragColor = vec4(vec3(sum / all), 1.0);
}`;

export interface PostChain {
  render(): void;
  /**
   * Speed pass 5: has the shaders for these things made before the first picture asks for them. The
   * browser makes them beside the page if it can; asking for a picture at once would hold the page
   * up until all are done.
   */
  prepare(things: readonly THREE.Object3D[]): Promise<unknown>;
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
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  });
  const smoothCanvas = renderer.getContextAttributes()?.antialias === true;
  /**
   * The image of Low on any other canvas. three.js treats one marked like this as the screen: tone
   * mapping, colours and the blending of see-through things are exactly those of the canvas.
   */
  const plain = new THREE.WebGLRenderTarget(1, 1, {
    samples: 4,
    resolveDepthBuffer: false,
    colorSpace: THREE.SRGBColorSpace,
    internalFormat: 'RGBA8', // (it holds the screen's own colours: nothing is to be converted)
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  Object.assign(plain, { isXRRenderTarget: true });
  const canvasSize = new THREE.Vector2();
  /** Whether the browser merges that image straight onto the canvas (null: still to be tried). */
  let merges: boolean | null = null;
  const shadeA = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const shadeB = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const shadeU = {
    tDepth: { value: target.depthTexture },
    tShade: { value: shadeA.texture },
    uTexel: { value: new THREE.Vector2() },
    uProj: { value: new THREE.Vector2() },
    uNear: { value: 0.1 },
    uFar: { value: 100 },
    uRadius: { value: 0.3 },
  };
  const pass = (fragment: string) =>
    new THREE.ShaderMaterial({
      uniforms: shadeU,
      vertexShader,
      fragmentShader: fragment,
      depthTest: false,
      depthWrite: false,
    });
  const shadeMat = pass(shadeFragment);
  const softenMat = pass(softenFragment);
  const uniforms = {
    tScene: { value: target.texture },
    tShade: { value: shadeB.texture },
    uShade: { value: 1 },
    uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
    uFocus: { value: 0 },
    uVignette: { value: 0.2 },
    uSaturation: { value: 1.05 },
    uContrast: { value: 1.06 },
    uWarm: { value: new THREE.Vector3(1.03, 1.0, 0.965) },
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
  const copyMat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: plain.texture } },
    vertexShader,
    fragmentShader: copyFragment,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh<THREE.PlaneGeometry, THREE.Material>(
    new THREE.PlaneGeometry(2, 2),
    material,
  );
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let dist = 40;
  // Owner request: the softening starts only at the closest zoom levels (was from distance 40).
  const focus = () => (q === 'low' ? 0 : 1 - Math.min(1, Math.max(0, (dist - 6) / 16)));
  /** Low on a canvas that does not smooth: the very same picture, by way of an image that does. */
  function renderPlain(): void {
    const gl = renderer.getContext();
    if (gl.isContextLost()) return; // (nothing can be drawn, and nothing learnt)
    if (merges !== false) {
      // three.js merges the samples into a texture, which would then have to be copied onto the
      // canvas. Without a frame around that texture it merges them onto the canvas itself, as a
      // browser does for a canvas that smooths: one step fewer, on what may be a weak computer.
      renderer.initRenderTarget(plain);
      const own = renderer.properties.get(plain) as {
        __webglFramebuffer?: WebGLFramebuffer | null;
        __webglMultisampledFramebuffer?: WebGLFramebuffer;
      };
      // (Only if three.js keeps a frame for the samples and another for the texture, as r186 does
      // in all common browsers. Otherwise the picture is copied.)
      if (!own.__webglMultisampledFramebuffer || own.__webglFramebuffer === undefined)
        merges = false;
      else if (own.__webglFramebuffer) {
        // A new image: at first, at another size, or after the graphics chip was lost.
        gl.deleteFramebuffer(own.__webglFramebuffer);
        own.__webglFramebuffer = null;
        merges = null;
      }
    }
    if (merges === null) for (let i = 0; i < 8 && gl.getError(); i++); // (older errors)
    renderer.setRenderTarget(plain);
    renderer.render(scene, camera);
    if (merges === null) {
      // A browser may refuse it when its canvas has another format inside: then by way of the texture.
      merges = !gl.getError();
      if (!merges) {
        plain.dispose();
        renderer.setRenderTarget(plain);
        renderer.render(scene, camera);
      }
    }
    if (merges) return;
    quad.material = copyMat;
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
    quad.material = material;
  }
  return {
    prepare(things) {
      // (A shader depends on where its picture goes, so everything is set as in `render`.)
      const tm = renderer.toneMapping;
      if (q !== 'low') {
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.setRenderTarget(target);
      }
      const made = things.map((o) => renderer.compileAsync(o, camera, scene));
      renderer.toneMapping = tm;
      renderer.setRenderTarget(null);
      if (q !== 'low') made.push(renderer.compileAsync(quadScene, quadCam));
      return Promise.all(made);
    },
    render() {
      if (q === 'low') {
        if (!smoothCanvas) return renderPlain();
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }
      // The scene in linear light (tone mapping waits for the finishing pass).
      const tm = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      // Contact shade shows where buildings, trees and slopes are large enough to see it.
      uniforms.uShade.value = Math.min(1, Math.max(0, (75 - dist) / 30));
      if (uniforms.uShade.value > 0) {
        const c = camera as THREE.PerspectiveCamera;
        const t = Math.tan((c.fov * Math.PI) / 360);
        shadeU.uProj.value.set(t * c.aspect, t);
        shadeU.uNear.value = c.near;
        shadeU.uFar.value = c.far;
        shadeU.uRadius.value = Math.min(0.5, Math.max(0.06, dist * 0.022));
        quad.material = shadeMat;
        renderer.setRenderTarget(shadeA);
        renderer.render(quadScene, quadCam);
        quad.material = softenMat;
        renderer.setRenderTarget(shadeB);
        renderer.render(quadScene, quadCam);
        quad.material = material;
      }
      renderer.toneMapping = tm;
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCam);
    },
    setSize(width, height, scale) {
      renderer.getDrawingBufferSize(canvasSize);
      plain.setSize(canvasSize.x, canvasSize.y);
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      target.setSize(w, h);
      const [hw, hh] = [Math.max(1, w >> 1), Math.max(1, h >> 1)];
      shadeA.setSize(hw, hh);
      shadeB.setSize(hw, hh);
      shadeU.uTexel.value.set(1 / hw, 1 / hh);
      uniforms.uTexel.value.set(1 / w, 1 / h);
      uniforms.uAspect.value = width / Math.max(1, height);
    },
    setDistance(d) {
      dist = d;
      uniforms.uFocus.value = focus();
    },
    setQuality(next) {
      // The images of the level left behind give their memory back.
      if (q === 'low' && next !== 'low') plain.dispose();
      if (q !== 'low' && next === 'low') for (const t of [target, shadeA, shadeB]) t.dispose();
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
      plain.dispose();
      copyMat.dispose();
      target.dispose();
      shadeA.dispose();
      shadeB.dispose();
      shadeMat.dispose();
      softenMat.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
