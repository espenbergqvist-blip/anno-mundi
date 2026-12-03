/**
 * Browser half of `npm run bake-trees`: loads each model and photographs it into impostor frames.
 * For every variant: 8 directions around × 2 heights (low and high view), each an orthographic
 * picture of the whole tree at the same scale. Two opaque sheets come out (opaque, because a
 * canvas would premultiply and lose the colours bled under transparent pixels):
 *   colour — the tree's own colours, unlit, darkened inside the crown (baked shade);
 *   shape  — r, g: the surface direction across the camera's frame (z follows, since a cut-out
 *            faces the camera); b: coverage (the outline).
 * The map lights the cut-outs itself with these, so sun, seasons and snow still work.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface BakeVariant {
  /**
   * Path the dev server serves the .gltf from, or `proc:palm:<bark url>:<leaf url>` for a palm
   * built here from photographed bark and leaf textures (no CC0 palm model exists).
   */
  url: string;
  /** Node names to keep (others are dropped); empty keeps all. */
  nodes: string[];
  /** Materials to drop (ground plates, rocks under a tree). */
  dropMaterials?: string[];
  /** Multiply leaf colours (to keep the sheet's greens consistent). */
  tint?: [number, number, number];
  /** Squeeze sideways (a slender cypress from a fir). */
  squeeze?: number;
}

export interface BakeResult {
  albedo: string;
  normal: string;
  /** Per variant: half-size of the frame and the frame centre's height, as fractions of height. */
  frames: { half: number; centre: number; height: number }[];
  /** For checking by eye: colours cut out by coverage, on a light background. */
  preview: string;
}

const AZ = 8;
const ELEV = [0.35, 1.0]; // radians above the horizon: a low and a high view

const NORMAL_VS = /* glsl */ `
  varying vec3 vN;
  varying vec2 vUv;
  varying float vDepth;
  uniform vec3 uCentre;
  uniform float uRadius;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    // Blend the surface normal with the direction out of the crown: leaf cards alone give
    // speckled light; real crowns shade as a rounded mass.
    vec3 n = normalize(mat3(modelMatrix) * normal);
    vec3 out_ = normalize(w.xyz - uCentre + vec3(0.0, 0.0001, 0.0));
    vN = normalize(mat3(viewMatrix) * normalize(mix(n, out_, 0.55)));
    vec4 v = viewMatrix * w;
    vec4 c = viewMatrix * vec4(uCentre, 1.0);
    vDepth = clamp(0.5 + (v.z - c.z) / (2.0 * uRadius), 0.0, 1.0);
    gl_Position = projectionMatrix * v;
  }`;
const NORMAL_FS = /* glsl */ `
  varying vec3 vN;
  varying vec2 vUv;
  varying float vDepth;
  uniform sampler2D uMap;
  uniform float uHasMap;
  void main() {
    float a = uHasMap > 0.5 ? texture2D(uMap, vUv).a : 1.0;
    if (a < 0.5) discard;
    vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    if (n.z < 0.0) n = reflect(n, vec3(0.0, 0.0, 1.0)); // a cut-out only ever faces the camera
    float ao = 0.68 + 0.32 * smoothstep(0.15, 0.85, vDepth);
    gl_FragColor = vec4(n.xy * 0.5 + 0.5, ao, 1.0);
  }`;

function loadModel(url: string): Promise<THREE.Group> {
  if (url.startsWith('proc:palm:')) {
    const [bark, leaf] = url.slice('proc:palm:'.length).split('|') as [string, string];
    const tl = new THREE.TextureLoader();
    return Promise.all([tl.loadAsync(bark), tl.loadAsync(leaf)]).then(([b, l]) => palm(b, l));
  }
  return new Promise((res, rej) => new GLTFLoader().load(url, (g) => res(g.scene), undefined, rej));
}

/** A small deterministic random sequence (the palm must come out the same every bake). */
function seq(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * A date palm: a gently curved, tapering trunk and about fourteen drooping feathered fronds,
 * each a stem with narrow leaflets on both sides.
 */
function palm(bark: THREE.Texture, leafTex: THREE.Texture): THREE.Group {
  bark.colorSpace = THREE.SRGBColorSpace;
  bark.wrapS = bark.wrapT = THREE.RepeatWrapping;
  bark.repeat.set(1, 6);
  leafTex.colorSpace = THREE.SRGBColorSpace;
  const rnd = seq(7);
  const g = new THREE.Group();
  const H = 13;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.25, H * 0.35, 0.05),
    new THREE.Vector3(0.55, H * 0.7, 0.1),
    new THREE.Vector3(0.7, H, 0.12),
  ]);
  const trunk = new THREE.TubeGeometry(curve, 24, 0.22, 8, false);
  // Taper: shrink each ring towards the top.
  const pos = trunk.attributes.position!;
  const centre = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const ring = Math.floor(i / 9);
    const t = ring / 24;
    curve.getPointAt(Math.min(1, t), centre);
    const k = 1.25 - 0.55 * t;
    pos.setXYZ(
      i,
      centre.x + (pos.getX(i) - centre.x) * k,
      pos.getY(i),
      centre.z + (pos.getZ(i) - centre.z) * k,
    );
  }
  trunk.computeVertexNormals();
  const trunkMat = new THREE.MeshStandardMaterial({ map: bark, color: 0xb8a58a });
  trunkMat.name = 'palm_trunk';
  g.add(new THREE.Mesh(trunk, trunkMat));
  // Fronds.
  const top = curve.getPointAt(1);
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    color: 0xc8dc9a,
    side: THREE.DoubleSide,
  });
  leafMat.name = 'palm_leaves';
  const verts: number[] = [];
  const uvs: number[] = [];
  const N = 12;
  for (let f = 0; f < N; f++) {
    const yaw = (f / N) * Math.PI * 2 + rnd() * 0.3;
    const rise = f % 2 === 0 ? 0.55 : 0.15; // upper and lower crown
    const len = 3.4 + rnd() * 0.9;
    const dir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const stem = (t: number): THREE.Vector3 =>
      top
        .clone()
        .addScaledVector(dir, t * len)
        .add(new THREE.Vector3(0, (rise - t * (1.05 + rise)) * t * len * 0.9, 0));
    const STEPS = 16;
    for (let k = 1; k < STEPS; k++) {
      const t = k / STEPS;
      const p = stem(t);
      const ahead = stem(Math.min(1, t + 0.08))
        .sub(p)
        .normalize();
      const leaflet = (1 - Math.abs(t - 0.4) * 1.4) * 1.0 + 0.15;
      for (const sgn of [-1, 1]) {
        const tip = p
          .clone()
          .addScaledVector(side, sgn * leaflet)
          .addScaledVector(ahead, 0.35)
          .add(new THREE.Vector3(0, -0.35 * leaflet, 0));
        const w = ahead.clone().multiplyScalar(0.1);
        const a = p.clone().sub(w);
        const b = p.clone().add(w);
        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, tip.x, tip.y, tip.z);
        uvs.push(0.3, 0.3, 0.5, 0.3, 0.4, 0.7);
      }
    }
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  fg.computeVertexNormals();
  g.add(new THREE.Mesh(fg, leafMat));
  return g;
}

/** Renders every variant; `frame` is the side of one frame in pixels. */
async function bake(variants: BakeVariant[], frame: number): Promise<BakeResult> {
  const SS = 2; // render at twice the size, then average down: smoother edges
  const px = frame * SS;
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(1);
  renderer.setSize(px, px);
  renderer.setClearColor(0x000000, 0);
  const rtA = new THREE.WebGLRenderTarget(px, px);
  rtA.texture.colorSpace = THREE.SRGBColorSpace;
  const rtN = new THREE.WebGLRenderTarget(px, px);
  const cols = AZ * ELEV.length;
  const W = cols * frame;
  const H = variants.length * frame;
  const colour = new Float32Array(W * H * 3);
  const shape = new Float32Array(W * H * 3);
  const cover = new Float32Array(W * H);
  const bufA = new Uint8Array(px * px * 4);
  const bufN = new Uint8Array(px * px * 4);
  const frames: BakeResult['frames'] = [];

  for (let vi = 0; vi < variants.length; vi++) {
    const v = variants[vi]!;
    const root = await loadModel(v.url);
    const keep = new THREE.Group();
    const nodes = v.nodes.length
      ? v.nodes.map((n) => {
          const o = root.getObjectByName(n);
          if (!o) throw new Error(`${v.url}: no node ${n}`);
          return o;
        })
      : [...root.children];
    for (const o of nodes) {
      o.updateWorldMatrix(true, true);
      const c = o.clone(true);
      // Put each kept node at its world transform, centred on the origin later.
      c.matrixAutoUpdate = false;
      c.matrix.copy(o.matrixWorld);
      keep.add(c);
    }
    // Drop unwanted materials, set up the colour pass materials.
    const meshes: THREE.Mesh[] = [];
    keep.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (v.dropMaterials?.includes(mat.name)) {
        m.visible = false;
        return;
      }
      meshes.push(m);
    });
    keep.scale.set(v.squeeze ?? 1, 1, v.squeeze ?? 1);
    keep.updateMatrixWorld(true);
    // Centre the tree's foot on the origin.
    const box = new THREE.Box3();
    for (const m of meshes) box.expandByObject(m);
    const foot = new THREE.Vector3(
      (box.min.x + box.max.x) / 2,
      box.min.y,
      (box.min.z + box.max.z) / 2,
    );
    keep.position.sub(foot);
    keep.updateMatrixWorld(true);
    box.makeEmpty();
    for (const m of meshes) box.expandByObject(m);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const height = box.max.y - box.min.y;
    frames.push({ half: sphere.radius / height, centre: sphere.center.y / height, height });

    const albedoMats = new Map<THREE.Mesh, THREE.Material>();
    const normalMats = new Map<THREE.Mesh, THREE.Material>();
    for (const m of meshes) {
      const src = m.material as THREE.MeshStandardMaterial;
      const leafy = /leaf|leaves|twig|needle/i.test(src.name);
      const tint = leafy && v.tint ? new THREE.Color(...v.tint) : new THREE.Color(1, 1, 1);
      albedoMats.set(
        m,
        new THREE.MeshBasicMaterial({
          map: src.map,
          color: src.color.clone().multiply(tint),
          alphaTest: 0.5,
          side: THREE.DoubleSide,
        }),
      );
      normalMats.set(
        m,
        new THREE.ShaderMaterial({
          vertexShader: NORMAL_VS,
          fragmentShader: NORMAL_FS,
          side: THREE.DoubleSide,
          uniforms: {
            uMap: { value: src.map },
            uHasMap: { value: src.map ? 1 : 0 },
            uCentre: { value: sphere.center },
            uRadius: { value: sphere.radius },
          },
        }),
      );
    }

    const scene = new THREE.Scene();
    scene.add(keep);
    const r = sphere.radius;
    const cam = new THREE.OrthographicCamera(-r, r, r, -r, 0.01, r * 4);
    for (let e = 0; e < ELEV.length; e++) {
      for (let a = 0; a < AZ; a++) {
        const az = (a / AZ) * Math.PI * 2;
        const el = ELEV[e]!;
        cam.position.set(
          sphere.center.x + Math.sin(az) * Math.cos(el) * r * 2,
          sphere.center.y + Math.sin(el) * r * 2,
          sphere.center.z + Math.cos(az) * Math.cos(el) * r * 2,
        );
        cam.up.set(0, 1, 0);
        cam.lookAt(sphere.center);
        cam.updateMatrixWorld();
        const col = e * AZ + a;
        for (const m of meshes) m.material = albedoMats.get(m)!;
        renderer.setRenderTarget(rtA);
        renderer.clear();
        renderer.render(scene, cam);
        renderer.readRenderTargetPixels(rtA, 0, 0, px, px, bufA);
        for (const m of meshes) m.material = normalMats.get(m)!;
        renderer.setRenderTarget(rtN);
        renderer.clear();
        renderer.render(scene, cam);
        renderer.readRenderTargetPixels(rtN, 0, 0, px, px, bufN);
        renderer.setRenderTarget(null);
        // Average SS × SS blocks: colours weighted by coverage. Pixel rows come bottom-up.
        for (let y = 0; y < frame; y++)
          for (let x = 0; x < frame; x++) {
            let a = 0,
              r = 0,
              g = 0,
              b = 0,
              nx = 0,
              ny = 0,
              ao = 0;
            for (let sy = 0; sy < SS; sy++)
              for (let sx = 0; sx < SS; sx++) {
                const k = ((y * SS + sy) * px + x * SS + sx) * 4;
                // Coverage from the shape pass (alpha 1 wherever a surface was drawn).
                const w = bufN[k + 3]! / 255;
                a += w;
                r += bufA[k]! * w;
                g += bufA[k + 1]! * w;
                b += bufA[k + 2]! * w;
                nx += bufN[k]! * w;
                ny += bufN[k + 1]! * w;
                ao += bufN[k + 2]! * w;
              }
            const o = (vi * frame + (frame - 1 - y)) * W + col * frame + x;
            cover[o] = a / (SS * SS);
            if (a > 0) {
              const shade = ao / a / 255;
              colour[o * 3] = (r / a) * shade;
              colour[o * 3 + 1] = (g / a) * shade;
              colour[o * 3 + 2] = (b / a) * shade;
              shape[o * 3] = nx / a;
              shape[o * 3 + 1] = ny / a;
            }
          }
      }
    }
  }
  bleed(colour, shape, cover, W, H);
  return {
    albedo: encode(colour, null, W, H),
    normal: encode(shape, cover, W, H),
    frames,
    preview: previewOf(colour, cover, W, H),
  };
}

function previewOf(rgb: Float32Array, cover: Float32Array, w: number, h: number): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const a = cover[i]! >= 0.5 ? 1 : 0;
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] = a ? rgb[i * 3 + k]! : 225;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

/** Writes an opaque sheet; with `blue`, the blue channel carries coverage. */
function encode(rgb: Float32Array, blue: Float32Array | null, w: number, h: number): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    img.data[i * 4] = rgb[i * 3]!;
    img.data[i * 4 + 1] = rgb[i * 3 + 1]!;
    img.data[i * 4 + 2] = blue ? Math.round(blue[i]! * 255) : rgb[i * 3 + 2]!;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/webp', 0.92);
}

/** Spreads colours and directions into uncovered pixels (8 passes), so filtering never pulls in black. */
function bleed(
  colour: Float32Array,
  shape: Float32Array,
  cover: Float32Array,
  w: number,
  h: number,
): void {
  const filled = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    filled[i] = cover[i]! > 0 ? 1 : 0;
    if (!filled[i]) {
      shape[i * 3] = 128;
      shape[i * 3 + 1] = 128;
    }
  }
  for (let pass = 0; pass < 8; pass++) {
    const next = filled.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (filled[i]) continue;
        let n = 0;
        const acc: [number, number, number, number, number] = [0, 0, 0, 0, 0];
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = yy * w + xx;
          if (!filled[j]) continue;
          acc[0] += colour[j * 3]!;
          acc[1] += colour[j * 3 + 1]!;
          acc[2] += colour[j * 3 + 2]!;
          acc[3] += shape[j * 3]!;
          acc[4] += shape[j * 3 + 1]!;
          n++;
        }
        if (!n) continue;
        colour[i * 3] = acc[0]! / n;
        colour[i * 3 + 1] = acc[1]! / n;
        colour[i * 3 + 2] = acc[2]! / n;
        shape[i * 3] = acc[3]! / n;
        shape[i * 3 + 1] = acc[4]! / n;
        next[i] = 1;
      }
    filled.set(next);
  }
}

(window as unknown as { bake: typeof bake }).bake = bake;
(window as unknown as { ready: boolean }).ready = true;
